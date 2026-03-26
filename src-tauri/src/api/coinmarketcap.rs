use reqwest::Client;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

/// Pro API base URL — see https://coinmarketcap.com/api/documentation/v1/
const BASE_URL: &str = "https://pro-api.coinmarketcap.com/v1";

pub struct CoinMarketCapClient {
    client: Client,
    api_key: String,
    /// Set after the API rejects `address` (common on Basic / lower tiers — see CMC plan docs).
    skip_contract_address_quotes: AtomicBool,
}

impl CoinMarketCapClient {
    pub fn new(api_key: impl Into<String>) -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(45))
            .connect_timeout(Duration::from_secs(15))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            client,
            api_key: api_key.into(),
            skip_contract_address_quotes: AtomicBool::new(false),
        }
    }

    /// CMC `platform` slug for contract-address quotes (see quotes/latest `address` + `platform`).
    pub fn platform_slug_for_chain_id(chain_id: i64) -> &'static str {
        match chain_id {
            1 => "ethereum",
            42161 => "arbitrum",
            10 => "optimism",
            8453 => "base",
            137 => "polygon",
            _ => "ethereum",
        }
    }

    /// USD prices keyed by uppercase native symbol (e.g. ETH, MATIC).
    pub async fn get_native_prices_by_symbols(
        &self,
        symbols: &[String],
    ) -> Result<HashMap<String, f64>, String> {
        if self.api_key.trim().is_empty() {
            return Err("CoinMarketCap API key is not configured".into());
        }
        if symbols.is_empty() {
            return Ok(HashMap::new());
        }

        let mut seen = HashSet::new();
        let deduped: Vec<String> = symbols
            .iter()
            .map(|s| s.trim().to_uppercase())
            .filter(|s| !s.is_empty())
            .filter(|s| seen.insert(s.clone()))
            .collect();

        let mut prices = HashMap::new();
        for chunk in deduped.chunks(120) {
            let list = chunk.join(",");
            let body = self
                .call_quotes_latest(&[("symbol", list.as_str()), ("convert", "USD")])
                .await?;
            merge_symbol_quotes(&body, &mut prices)?;

            tokio::time::sleep(Duration::from_millis(300)).await;
        }

        Ok(prices)
    }

    /// USD prices keyed by lowercase contract address.
    ///
    /// Tries `address` + `platform` on [quotes/latest](https://coinmarketcap.com/api/documentation/v1/)
    /// when allowed by the API key's plan. Many lower tiers return `"address" is not allowed`; then we
    /// fall back to **symbol** quotes using `symbol_by_address` (from Alchemy metadata). That match is
    /// best-effort when several assets share a ticker.
    pub async fn get_token_prices(
        &self,
        platform: &str,
        contract_addresses: &[String],
        symbol_by_address: &HashMap<String, String>,
    ) -> Result<HashMap<String, f64>, String> {
        if self.api_key.trim().is_empty() {
            return Err("CoinMarketCap API key is not configured".into());
        }
        if contract_addresses.is_empty() {
            return Ok(HashMap::new());
        }

        let mut seen = HashSet::new();
        let deduped: Vec<String> = contract_addresses
            .iter()
            .map(|a| a.trim().to_lowercase())
            .filter(|a| is_valid_evm_address(a))
            .filter(|a| seen.insert(a.clone()))
            .collect();

        if deduped.is_empty() {
            return Ok(HashMap::new());
        }

        if self
            .skip_contract_address_quotes
            .load(Ordering::Relaxed)
        {
            return self
                .token_prices_by_symbol_fallback(&deduped, symbol_by_address)
                .await;
        }

        let mut prices = HashMap::new();
        for chunk in deduped.chunks(40) {
            let list = chunk.join(",");
            match self
                .call_quotes_latest(&[
                    ("address", list.as_str()),
                    ("platform", platform),
                    ("convert", "USD"),
                ])
                .await
            {
                Ok(body) => {
                    merge_address_quotes(&body, &mut prices)?;
                    tokio::time::sleep(Duration::from_millis(300)).await;
                }
                Err(e) if address_param_disallowed(&e) => {
                    self.skip_contract_address_quotes
                        .store(true, Ordering::Relaxed);
                    return self
                        .token_prices_by_symbol_fallback(&deduped, symbol_by_address)
                        .await;
                }
                Err(e) => return Err(e),
            }
        }

        Ok(prices)
    }

    async fn token_prices_by_symbol_fallback(
        &self,
        addresses: &[String],
        symbol_by_address: &HashMap<String, String>,
    ) -> Result<HashMap<String, f64>, String> {
        let mut sym_seen = HashSet::new();
        let mut symbols: Vec<String> = Vec::new();
        for addr in addresses {
            let sym = symbol_by_address
                .get(addr)
                .map(|s| s.trim().to_uppercase())
                .filter(|s| !s.is_empty() && s != "???" && s != "UNKNOWN");
            let Some(sym) = sym else {
                continue;
            };
            if sym_seen.insert(sym.clone()) {
                symbols.push(sym);
            }
        }

        if symbols.is_empty() {
            return Ok(HashMap::new());
        }

        let price_map = self.get_native_prices_by_symbols(&symbols).await?;
        let mut out = HashMap::new();
        for addr in addresses {
            let Some(sym_raw) = symbol_by_address.get(addr) else {
                continue;
            };
            let sym = sym_raw.trim().to_uppercase();
            if sym.is_empty() || sym == "???" {
                continue;
            }
            if let Some(&p) = price_map.get(&sym) {
                out.insert(addr.clone(), p);
            }
        }
        Ok(out)
    }

    /// Best-effort: first symbol match per ticker (CMC may return multiple assets per symbol).
    pub async fn get_symbol_prices(
        &self,
        symbols: &[String],
    ) -> Result<HashMap<String, f64>, String> {
        self.get_native_prices_by_symbols(symbols).await
    }

    async fn call_quotes_latest(&self, query: &[(&str, &str)]) -> Result<Value, String> {
        let url = format!("{}/cryptocurrency/quotes/latest", BASE_URL);
        const MAX_RETRIES_DEFAULT: u32 = 4;
        const MAX_RETRIES_RATE_LIMIT: u32 = 8;
        let mut attempt = 0u32;

        loop {
            let resp = self
                .client
                .get(&url)
                .query(query)
                .header("Accept", "application/json")
                .header("X-CMC_PRO_API_KEY", &self.api_key)
                .send()
                .await;

            match resp {
                Ok(resp) => {
                    let status = resp.status();
                    let code = status.as_u16();

                    let body_text = resp.text().await.map_err(|e| e.to_string())?;
                    let body: Value = serde_json::from_str(&body_text).map_err(|e| {
                        format!(
                            "CoinMarketCap invalid JSON (HTTP {}): {}",
                            code,
                            e.to_string()
                        )
                    })?;

                    if let Some(err) = body.get("status") {
                        if err.get("error_code").and_then(|c| c.as_i64()).unwrap_or(0) != 0 {
                            let msg = err
                                .get("error_message")
                                .and_then(|m| m.as_str())
                                .unwrap_or("Unknown API error");
                            return Err(format!("CoinMarketCap: {}", msg));
                        }
                    }

                    if status.is_success() {
                        return Ok(body);
                    }

                    if code == 429 {
                        if attempt < MAX_RETRIES_RATE_LIMIT {
                            let backoff = rate_limit_backoff_ms(attempt);
                            tokio::time::sleep(Duration::from_millis(backoff)).await;
                            attempt += 1;
                            continue;
                        }
                    } else if status.is_server_error() {
                        if attempt < MAX_RETRIES_DEFAULT {
                            tokio::time::sleep(Duration::from_millis(retry_delay_ms(attempt))).await;
                            attempt += 1;
                            continue;
                        }
                    }

                    return Err(format!(
                        "CoinMarketCap HTTP {} for request",
                        code
                    ));
                }
                Err(e) => {
                    if attempt < MAX_RETRIES_DEFAULT {
                        tokio::time::sleep(Duration::from_millis(retry_delay_ms(attempt))).await;
                        attempt += 1;
                        continue;
                    }
                    return Err(e.to_string());
                }
            }
        }
    }
}

fn merge_symbol_quotes(body: &Value, prices: &mut HashMap<String, f64>) -> Result<(), String> {
    let data = body
        .get("data")
        .ok_or_else(|| "CoinMarketCap: missing data in quotes response".to_string())?;

    if let Some(obj) = data.as_object() {
        for (key, val) in obj {
            let sym_key = key.to_uppercase();
            if prices.contains_key(&sym_key) {
                continue;
            }
            if let Some(price) = quote_usd_price(val) {
                prices.insert(sym_key, price);
            } else if let Some(arr) = val.as_array() {
                for item in arr {
                    if let Some(price) = quote_usd_price(item) {
                        prices.entry(sym_key.clone()).or_insert(price);
                        break;
                    }
                }
            }
        }
    }

    Ok(())
}

fn merge_address_quotes(body: &Value, prices: &mut HashMap<String, f64>) -> Result<(), String> {
    let data = body
        .get("data")
        .ok_or_else(|| "CoinMarketCap: missing data in quotes response".to_string())?;

    if let Some(obj) = data.as_object() {
        for (_id, val) in obj {
            let Some(price) = quote_usd_price(val) else {
                continue;
            };
            if let Some(addr) = val
                .get("platform")
                .and_then(|p| p.get("token_address"))
                .and_then(|t| t.as_str())
            {
                prices.insert(addr.to_lowercase(), price);
            }
        }
    }

    Ok(())
}

fn quote_usd_price(entry: &Value) -> Option<f64> {
    entry
        .get("quote")?
        .get("USD")?
        .get("price")?
        .as_f64()
}

fn rate_limit_backoff_ms(attempt: u32) -> u64 {
    let base = 2_000u64;
    let factor = 2u64.saturating_pow(attempt.min(8));
    (base.saturating_mul(factor)).min(60_000)
}

fn retry_delay_ms(attempt: u32) -> u64 {
    let base = 500u64;
    let factor = 2u64.saturating_pow(attempt);
    (base.saturating_mul(factor)).min(5_000)
}

fn is_valid_evm_address(addr: &str) -> bool {
    addr.starts_with("0x") && addr.len() == 42 && addr[2..].chars().all(|c| c.is_ascii_hexdigit())
}

fn address_param_disallowed(err: &str) -> bool {
    let e = err.to_lowercase();
    e.contains("address") && e.contains("not allowed")
}

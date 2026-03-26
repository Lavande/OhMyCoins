use futures::future::join_all;
use reqwest::Client;
use serde::Serialize;
use std::collections::HashMap;
use std::time::Duration;

#[derive(Debug, Serialize)]
struct JsonRpcRequest {
    jsonrpc: &'static str,
    id: u32,
    method: String,
    params: serde_json::Value,
}

#[derive(Debug, Clone)]
pub struct TokenBalance {
    pub contract_address: String,
    pub balance_hex: String,
}

#[derive(Debug, Clone)]
pub struct TokenMetadata {
    pub name: String,
    pub symbol: String,
    pub decimals: i32,
}

pub struct AlchemyClient {
    client: Client,
    api_key: String,
}

impl AlchemyClient {
    pub fn new(api_key: &str) -> Self {
        let normalized_key = normalize_api_key(api_key);
        let client = Client::builder()
            .timeout(Duration::from_secs(45))
            .connect_timeout(Duration::from_secs(15))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            client,
            api_key: normalized_key,
        }
    }

    fn get_url(&self, chain_suffix: &str) -> String {
        format!(
            "https://{}.g.alchemy.com/v2/{}",
            chain_suffix, self.api_key
        )
    }

    async fn call_rpc_with_retries(
        &self,
        chain_suffix: &str,
        method: &str,
        params: serde_json::Value,
    ) -> Result<serde_json::Value, String> {
        const MAX_RETRIES: u32 = 4;

        let url = self.get_url(chain_suffix);
        let req = JsonRpcRequest {
            jsonrpc: "2.0",
            id: 1,
            method: method.to_string(),
            params,
        };

        let mut attempt = 0;
        loop {
            let resp = self
                .client
                .post(&url)
                .header("Accept", "application/json")
                .json(&req)
                .send()
                .await;

            match resp {
                Ok(resp) => {
                    let status = resp.status();
                    if status.is_success() {
                        let body: serde_json::Value =
                            resp.json().await.map_err(|e| e.to_string())?;
                        if let Some(err) = body.get("error") {
                            if is_retryable_rpc_error(err) && attempt < MAX_RETRIES {
                                tokio::time::sleep(Duration::from_millis(retry_delay_ms(attempt)))
                                    .await;
                                attempt += 1;
                                continue;
                            }
                            return Err(format!("Alchemy RPC error: {}", err));
                        }
                        return Ok(body);
                    }

                    let body_text = resp.text().await.unwrap_or_default();
                    let retryable_http = status.as_u16() == 429 || status.is_server_error();
                    if retryable_http && attempt < MAX_RETRIES {
                        tokio::time::sleep(Duration::from_millis(retry_delay_ms(attempt))).await;
                        attempt += 1;
                        continue;
                    }
                    return Err(format!(
                        "Alchemy HTTP error {}: {}",
                        status.as_u16(),
                        body_text
                    ));
                }
                Err(e) => {
                    if attempt < MAX_RETRIES {
                        tokio::time::sleep(Duration::from_millis(retry_delay_ms(attempt))).await;
                        attempt += 1;
                        continue;
                    }
                    return Err(e.to_string());
                }
            }
        }
    }

    pub async fn get_native_balance(
        &self,
        address: &str,
        chain_suffix: &str,
    ) -> Result<f64, String> {
        let body = self
            .call_rpc_with_retries(
                chain_suffix,
                "eth_getBalance",
                serde_json::json!([address, "latest"]),
            )
            .await?;
        let hex_str = body
            .get("result")
            .and_then(|v| v.as_str())
            .ok_or("Invalid balance response")?;
        let balance = hex_to_f64(hex_str, 18);
        Ok(balance)
    }

    pub async fn get_token_balances(
        &self,
        address: &str,
        chain_suffix: &str,
    ) -> Result<Vec<TokenBalance>, String> {
        let body = self
            .call_rpc_with_retries(
                chain_suffix,
                "alchemy_getTokenBalances",
                serde_json::json!([address, "erc20"]),
            )
            .await?;
        let result = body.get("result").ok_or("Missing result in token balances")?;

        let token_balances = result
            .get("tokenBalances")
            .and_then(|v| v.as_array())
            .ok_or("Invalid token balances response")?;

        let mut results = Vec::new();
        for tb in token_balances {
            let contract = tb
                .get("contractAddress")
                .and_then(|v| v.as_str())
                .unwrap_or_default()
                .to_string();

            let balance_hex = tb
                .get("tokenBalance")
                .and_then(|v| v.as_str())
                .unwrap_or("0x0")
                .to_string();

            if balance_hex == "0x0" || balance_hex == "0x" {
                continue;
            }

            results.push(TokenBalance {
                contract_address: contract,
                balance_hex,
            });
        }

        Ok(results)
    }

    pub async fn get_token_metadata(
        &self,
        contract_address: &str,
        chain_suffix: &str,
    ) -> Result<TokenMetadata, String> {
        let body = self
            .call_rpc_with_retries(
                chain_suffix,
                "alchemy_getTokenMetadata",
                serde_json::json!([contract_address]),
            )
            .await?;
        let result = body.get("result").ok_or("Missing token metadata result")?;

        let name = result.get("name").and_then(|v| v.as_str()).unwrap_or("Unknown").to_string();
        let symbol = result.get("symbol").and_then(|v| v.as_str()).unwrap_or("???").to_string();
        let decimals = result.get("decimals").and_then(|v| v.as_i64()).unwrap_or(18) as i32;

        Ok(TokenMetadata {
            name,
            symbol,
            decimals,
        })
    }

    pub async fn get_token_metadata_batch(
        &self,
        contracts: &[String],
        chain_suffix: &str,
    ) -> Result<HashMap<String, TokenMetadata>, String> {
        const CONCURRENCY: usize = 16;
        let mut metadata_map = HashMap::new();
        for chunk in contracts.chunks(CONCURRENCY) {
            let futs: Vec<_> = chunk
                .iter()
                .map(|c| self.get_token_metadata(c, chain_suffix))
                .collect();
            let results = join_all(futs).await;
            for (contract, res) in chunk.iter().zip(results) {
                if let Ok(meta) = res {
                    metadata_map.insert(contract.to_lowercase(), meta);
                }
            }
        }
        Ok(metadata_map)
    }
}

pub fn hex_to_f64(hex: &str, decimals: i32) -> f64 {
    let hex = hex.trim_start_matches("0x");
    if hex.is_empty() {
        return 0.0;
    }
    let value = u128::from_str_radix(hex, 16).unwrap_or(0);
    let divisor = 10u128.pow(decimals as u32);
    (value as f64) / (divisor as f64)
}

fn normalize_api_key(raw: &str) -> String {
    let trimmed = raw.trim();
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return trimmed.to_string();
    }

    if let Some((_, suffix)) = trimmed.rsplit_once("/v2/") {
        let token = suffix.trim_matches('/');
        if !token.is_empty() {
            return token.to_string();
        }
    }

    trimmed
        .trim_end_matches('/')
        .rsplit('/')
        .next()
        .unwrap_or(trimmed)
        .to_string()
}

fn retry_delay_ms(attempt: u32) -> u64 {
    (300u64 * 2u64.pow(attempt)).min(5000)
}

fn is_retryable_rpc_error(err: &serde_json::Value) -> bool {
    let code = err.get("code").and_then(|v| v.as_i64()).unwrap_or_default();
    let msg = err
        .get("message")
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_ascii_lowercase();

    code == -32005
        || code == -32603
        || msg.contains("rate")
        || msg.contains("limit")
        || msg.contains("timeout")
        || msg.contains("temporar")
}

use crate::api::alchemy::{self, AlchemyClient};
use crate::api::coinmarketcap::CoinMarketCapClient;
use crate::db::Database;
use crate::models::*;
use std::collections::HashMap;
use tauri::{AppHandle, Emitter, State};

fn map_err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

fn emit_sync_progress(app: &AppHandle, message: impl Into<String>) {
    let _ = app.emit("sync-progress", message.into());
}

// --- Wallets ---

#[tauri::command]
pub fn get_wallets(db: State<'_, Database>) -> Result<Vec<Wallet>, String> {
    db.get_wallets().map_err(map_err)
}

#[tauri::command]
pub fn add_wallet(db: State<'_, Database>, address: String, label: String) -> Result<Wallet, String> {
    let addr = address.trim().to_lowercase();
    if !addr.starts_with("0x") || addr.len() != 42 {
        return Err("Invalid EVM address format".into());
    }
    if !addr[2..].chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("Address contains invalid characters".into());
    }
    db.add_wallet(&addr, &label).map_err(|e| {
        if e.to_string().contains("UNIQUE") {
            "Wallet address already exists".to_string()
        } else {
            e.to_string()
        }
    })
}

#[tauri::command]
pub fn update_wallet(db: State<'_, Database>, id: i64, label: String, enabled: bool) -> Result<(), String> {
    db.update_wallet(id, &label, enabled).map_err(map_err)
}

#[tauri::command]
pub fn delete_wallet(db: State<'_, Database>, id: i64) -> Result<(), String> {
    db.delete_wallet(id).map_err(map_err)
}

// --- Chains ---

#[tauri::command]
pub fn get_chains(db: State<'_, Database>) -> Result<Vec<Chain>, String> {
    db.get_chains().map_err(map_err)
}

#[tauri::command]
pub fn toggle_chain(db: State<'_, Database>, id: i64, enabled: bool) -> Result<(), String> {
    db.toggle_chain(id, enabled).map_err(map_err)
}

// --- Token Assets ---

#[tauri::command]
pub fn get_token_assets(db: State<'_, Database>) -> Result<Vec<TokenAsset>, String> {
    db.get_token_assets().map_err(map_err)
}

// --- Manual Assets ---

#[tauri::command]
pub fn get_manual_assets(db: State<'_, Database>) -> Result<Vec<ManualAsset>, String> {
    db.get_manual_assets().map_err(map_err)
}

#[tauri::command]
pub fn add_manual_asset(
    db: State<'_, Database>,
    name: String,
    symbol: String,
    quantity: f64,
    price: f64,
    category: String,
    notes: String,
    include_in_total: bool,
) -> Result<ManualAsset, String> {
    db.add_manual_asset(&name, &symbol, quantity, price, &category, &notes, include_in_total)
        .map_err(map_err)
}

#[tauri::command]
pub fn update_manual_asset(
    db: State<'_, Database>,
    id: i64,
    name: String,
    symbol: String,
    quantity: f64,
    price: f64,
    category: String,
    notes: String,
    include_in_total: bool,
) -> Result<(), String> {
    db.update_manual_asset(id, &name, &symbol, quantity, price, &category, &notes, include_in_total)
        .map_err(map_err)
}

#[tauri::command]
pub fn delete_manual_asset(db: State<'_, Database>, id: i64) -> Result<(), String> {
    db.delete_manual_asset(id).map_err(map_err)
}

// --- Settings ---

#[tauri::command]
pub fn get_settings(db: State<'_, Database>) -> Result<Settings, String> {
    db.get_settings().map_err(map_err)
}

#[tauri::command]
pub fn save_settings(
    db: State<'_, Database>,
    alchemy_api_key: String,
    coinmarketcap_api_key: String,
    refresh_interval: i64,
    hide_small_balances: bool,
    small_balance_threshold: f64,
) -> Result<(), String> {
    db.set_setting("alchemy_api_key", &alchemy_api_key)
        .map_err(map_err)?;
    db.set_setting("coinmarketcap_api_key", &coinmarketcap_api_key)
        .map_err(map_err)?;
    db.set_setting("refresh_interval", &refresh_interval.to_string())
        .map_err(map_err)?;
    db.set_setting("hide_small_balances", &hide_small_balances.to_string())
        .map_err(map_err)?;
    db.set_setting("small_balance_threshold", &small_balance_threshold.to_string())
        .map_err(map_err)?;
    Ok(())
}

// --- Portfolio ---

#[tauri::command]
pub fn get_portfolio_summary(db: State<'_, Database>) -> Result<PortfolioSummary, String> {
    db.get_portfolio_summary().map_err(map_err)
}

#[tauri::command]
pub fn get_chain_allocation(db: State<'_, Database>) -> Result<Vec<ChainAllocation>, String> {
    db.get_chain_allocation().map_err(map_err)
}

#[tauri::command]
pub fn get_token_allocation(db: State<'_, Database>) -> Result<Vec<TokenAllocation>, String> {
    db.get_token_allocation().map_err(map_err)
}

#[tauri::command]
pub fn get_wallet_allocation(db: State<'_, Database>) -> Result<Vec<WalletAllocation>, String> {
    db.get_wallet_allocation().map_err(map_err)
}

// --- Sync ---

#[tauri::command]
pub async fn sync_portfolio(app: AppHandle, db: State<'_, Database>) -> Result<String, String> {
    emit_sync_progress(&app, "Preparing sync...");

    let settings = db.get_settings().map_err(map_err)?;
    if settings.alchemy_api_key.is_empty() {
        return Err("Please configure your Alchemy API key in Settings".into());
    }
    if settings.coinmarketcap_api_key.trim().is_empty() {
        return Err("Please configure your CoinMarketCap API key in Settings".into());
    }

    let wallets = db.get_wallets().map_err(map_err)?;
    let chains = db.get_chains().map_err(map_err)?;

    let enabled_wallets: Vec<_> = wallets.into_iter().filter(|w| w.enabled).collect();
    let enabled_chains: Vec<_> = chains.iter().filter(|c| c.enabled).collect();

    if enabled_wallets.is_empty() {
        return Err("No wallets configured. Add a wallet first.".into());
    }

    if enabled_chains.is_empty() {
        return Err(
            "No chains enabled. Open Wallets and enable at least one network (e.g. Ethereum)."
                .into(),
        );
    }

    let alchemy = AlchemyClient::new(&settings.alchemy_api_key);
    let cmc = CoinMarketCapClient::new(settings.coinmarketcap_api_key.trim());

    let mut native_symbols: Vec<String> = enabled_chains
        .iter()
        .map(|c| c.native_symbol.trim().to_uppercase())
        .filter(|s| !s.is_empty())
        .collect();
    native_symbols.sort();
    native_symbols.dedup();
    let native_prices = match cmc.get_native_prices_by_symbols(&native_symbols).await {
        Ok(prices) => {
            emit_sync_progress(
                &app,
                format!("Native market prices loaded ({} assets).", prices.len()),
            );
            prices
        }
        Err(e) => {
            emit_sync_progress(
                &app,
                format!("Warning: failed to load native market prices ({})", e),
            );
            std::collections::HashMap::new()
        }
    };

    let mut synced_count = 0u32;
    let mut rpc_successes = 0u32;
    let mut rpc_failures = 0u32;
    let mut price_successes = 0u32;
    let mut price_failures = 0u32;
    let mut priced_assets_count = 0u32;
    let mut missing_price_assets_count = 0u32;
    let mut reused_price_count = 0u32;
    let mut token_price_cache: HashMap<(i64, String), f64> = HashMap::new();

    for (wallet_index, wallet) in enabled_wallets.iter().enumerate() {
        emit_sync_progress(
            &app,
            format!(
                "Wallet {}/{}: {}",
                wallet_index + 1,
                enabled_wallets.len(),
                wallet.label
            ),
        );
        for (chain_index, chain) in enabled_chains.iter().enumerate() {
            let previous_prices = db
                .get_existing_prices_for_wallet_chain(wallet.id, chain.id, &chain.native_symbol)
                .map_err(map_err)?;
            emit_sync_progress(
                &app,
                format!(
                    "  Chain {}/{} ({}): clearing old assets...",
                    chain_index + 1,
                    enabled_chains.len(),
                    chain.name
                ),
            );
            db.clear_token_assets_for_wallet_chain(wallet.id, chain.id)
                .map_err(map_err)?;

            emit_sync_progress(&app, format!("  {}: fetching native balance...", chain.name));
            match alchemy
                .get_native_balance(&wallet.address, &chain.rpc_suffix)
                .await
            {
                Ok(balance) => {
                    rpc_successes += 1;
                    let sym = chain.native_symbol.trim().to_uppercase();
                    let price = native_prices
                        .get(&sym)
                        .copied()
                        .or_else(|| previous_prices.get("__native__").copied())
                        .unwrap_or(0.0);
                    if balance > 0.0 {
                        if native_prices.get(&sym).is_some() {
                            price_successes += 1;
                        } else if previous_prices.get("__native__").is_some() {
                            reused_price_count += 1;
                        } else {
                            price_failures += 1;
                        }
                        if price > 0.0 {
                            priced_assets_count += 1;
                        } else {
                            missing_price_assets_count += 1;
                        }
                        db.upsert_token_asset(
                            wallet.id,
                            chain.id,
                            None,
                            &chain.native_symbol,
                            &chain.native_symbol,
                            18,
                            balance,
                            price,
                        )
                        .map_err(map_err)?;
                        synced_count += 1;
                    }
                }
                Err(e) => {
                    rpc_failures += 1;
                    emit_sync_progress(
                        &app,
                        format!("  {}: native balance failed ({})", chain.name, e),
                    );
                    eprintln!(
                        "Failed to fetch native balance for {} on {}: {}",
                        wallet.address, chain.name, e
                    );
                }
            }

            emit_sync_progress(&app, format!("  {}: fetching ERC-20 balances...", chain.name));
            match alchemy
                .get_token_balances(&wallet.address, &chain.rpc_suffix)
                .await
            {
                Ok(token_balances) => {
                    rpc_successes += 1;
                    if token_balances.is_empty() {
                        emit_sync_progress(
                            &app,
                            format!("  {}: no ERC-20 balances found.", chain.name),
                        );
                        continue;
                    }

                    let contracts: Vec<String> = token_balances
                        .iter()
                        .map(|t| t.contract_address.clone())
                        .collect();

                    emit_sync_progress(
                        &app,
                        format!(
                            "  {}: resolving metadata for {} tokens...",
                            chain.name,
                            contracts.len()
                        ),
                    );
                    let metadata = alchemy
                        .get_token_metadata_batch(&contracts, &chain.rpc_suffix)
                        .await
                        .unwrap_or_default();

                    emit_sync_progress(
                        &app,
                        format!("  {}: fetching token prices...", chain.name),
                    );
                    let mut unique_contracts = contracts.clone();
                    unique_contracts.sort();
                    unique_contracts.dedup();
                    let missing_contracts: Vec<String> = unique_contracts
                        .iter()
                        .filter(|addr| !token_price_cache.contains_key(&(chain.id, (*addr).clone())))
                        .cloned()
                        .collect();
                    if !missing_contracts.is_empty() {
                        let mut symbol_by_address: HashMap<String, String> = HashMap::new();
                        for addr in &missing_contracts {
                            let al = addr.to_lowercase();
                            if let Some(m) = metadata.get(&al) {
                                symbol_by_address.insert(al, m.symbol.clone());
                            }
                        }
                        let platform =
                            CoinMarketCapClient::platform_slug_for_chain_id(chain.chain_id);
                        match cmc
                            .get_token_prices(platform, &missing_contracts, &symbol_by_address)
                            .await
                        {
                            Ok(prices) => {
                                emit_sync_progress(
                                    &app,
                                    format!(
                                        "  {}: token prices resolved for {}/{} new contracts.",
                                        chain.name,
                                        prices.len(),
                                        missing_contracts.len()
                                    ),
                                );
                                for (addr, price) in prices {
                                    token_price_cache.insert((chain.id, addr), price);
                                }
                            }
                            Err(e) => {
                                emit_sync_progress(
                                    &app,
                                    format!("  {}: token price fetch failed ({})", chain.name, e),
                                );
                            }
                        }
                    } else {
                        emit_sync_progress(
                            &app,
                            format!("  {}: token price cache hit.", chain.name),
                        );
                    }

                    for tb in &token_balances {
                        let addr_lower = tb.contract_address.to_lowercase();
                        let meta = metadata.get(&addr_lower);
                        let decimals = meta.map(|m| m.decimals).unwrap_or(18);
                        let name = meta
                            .map(|m| m.name.clone())
                            .unwrap_or_else(|| "Unknown".to_string());
                        let symbol = meta
                            .map(|m| m.symbol.clone())
                            .unwrap_or_else(|| "???".to_string());

                        let balance = alchemy::hex_to_f64(&tb.balance_hex, decimals);
                        if balance <= 0.0 {
                            continue;
                        }

                        let (price, price_source) = if let Some(p) =
                            token_price_cache.get(&(chain.id, addr_lower.clone())).copied()
                        {
                            (p, "cmc")
                        } else if let Some(p) = previous_prices.get(&addr_lower).copied() {
                            (p, "previous")
                        } else {
                            (0.0, "missing")
                        };

                        match price_source {
                            "cmc" => price_successes += 1,
                            "previous" => reused_price_count += 1,
                            _ => price_failures += 1,
                        }
                        if price > 0.0 {
                            priced_assets_count += 1;
                        } else {
                            missing_price_assets_count += 1;
                        }

                        db.upsert_token_asset(
                            wallet.id,
                            chain.id,
                            Some(&addr_lower),
                            &name,
                            &symbol,
                            decimals,
                            balance,
                            price,
                        )
                        .map_err(map_err)?;
                        synced_count += 1;
                    }
                    emit_sync_progress(
                        &app,
                        format!("  {}: done.", chain.name),
                    );
                }
                Err(e) => {
                    rpc_failures += 1;
                    emit_sync_progress(
                        &app,
                        format!("  {}: token balance fetch failed ({})", chain.name, e),
                    );
                    eprintln!(
                        "Failed to fetch token balances for {} on {}: {}",
                        wallet.address, chain.name, e
                    );
                }
            }

            // Small delay between chains to avoid bursting third-party APIs.
            tokio::time::sleep(std::time::Duration::from_millis(120)).await;
        }
    }

    let now = chrono::Utc::now().to_rfc3339();
    db.set_setting("last_sync", &now).map_err(map_err)?;

    if rpc_successes == 0 && rpc_failures > 0 {
        return Err(
            "Sync failed: all RPC requests failed. Check your Alchemy key/endpoint and network."
                .into(),
        );
    }

    let manual_assets = db.get_manual_assets().map_err(map_err)?;
    if !manual_assets.is_empty() {
        let mut symbols: Vec<String> = manual_assets
            .iter()
            .map(|a| a.symbol.trim().to_uppercase())
            .filter(|s| !s.is_empty())
            .collect();
        symbols.sort();
        symbols.dedup();

        if !symbols.is_empty() {
            emit_sync_progress(
                &app,
                format!(
                    "Manual assets: fetching CoinMarketCap prices for {} symbols...",
                    symbols.len()
                ),
            );
            match cmc.get_symbol_prices(&symbols).await {
                Ok(symbol_prices) => {
                    let mut updated_assets = 0usize;
                    let mut hit_symbols = 0usize;
                    for symbol in &symbols {
                        if let Some(price) = symbol_prices.get(symbol.as_str()).copied() {
                            hit_symbols += 1;
                            updated_assets += db
                                .update_manual_asset_price_by_symbol(symbol, price)
                                .map_err(map_err)?;
                        }
                    }
                    emit_sync_progress(
                        &app,
                        format!(
                            "Manual assets: priced_symbols={}/{}, updated_assets={}.",
                            hit_symbols,
                            symbols.len(),
                            updated_assets
                        ),
                    );
                }
                Err(e) => {
                    emit_sync_progress(
                        &app,
                        format!("Manual assets: CoinMarketCap price fetch failed ({})", e),
                    );
                }
            }
        }
    }

    if priced_assets_count == 0 && missing_price_assets_count > 0 {
        return Err(
            "Sync incomplete: on-chain balances loaded, but token pricing failed (CoinMarketCap). Check your API key, plan credits, and network, then retry."
                .into(),
        );
    }

    let total_pricing_attempts = priced_assets_count + missing_price_assets_count;
    if total_pricing_attempts > 0 {
        let coverage = priced_assets_count as f64 / total_pricing_attempts as f64;
        if coverage < 0.3 {
            return Err(format!(
                "Sync incomplete: price coverage too low ({:.1}%). CoinMarketCap may be rate-limited or missing listings for some tokens. Retry later or reduce enabled wallets/chains.",
                coverage * 100.0
            ));
        }
    }

    emit_sync_progress(
        &app,
        format!(
            "Sync complete. {} assets updated. priced={}, missing_price={}, reused_old_price={}, price_ok_events={}, price_error_events={}.",
            synced_count,
            priced_assets_count,
            missing_price_assets_count,
            reused_price_count,
            price_successes,
            price_failures
        ),
    );
    Ok(format!("Synced {} assets", synced_count))
}

/// Refresh USD prices from CoinMarketCap for existing rows only (no Alchemy / balance sync).
#[tauri::command]
pub async fn sync_prices_only(app: AppHandle, db: State<'_, Database>) -> Result<String, String> {
    emit_sync_progress(&app, "Refreshing prices only (balances unchanged)...");

    let settings = db.get_settings().map_err(map_err)?;
    if settings.coinmarketcap_api_key.trim().is_empty() {
        return Err("Please configure your CoinMarketCap API key in Settings".into());
    }

    let rows = db.get_token_assets_for_price_refresh().map_err(map_err)?;
    let manual_assets = db.get_manual_assets().map_err(map_err)?;

    if rows.is_empty() && manual_assets.is_empty() {
        return Err("No assets to refresh. Add wallets and run a full sync first.".into());
    }

    let cmc = CoinMarketCapClient::new(settings.coinmarketcap_api_key.trim());

    let mut native_symbols: Vec<String> = rows
        .iter()
        .filter(|r| r.contract_address.is_none())
        .map(|r| r.native_symbol.trim().to_uppercase())
        .filter(|s| !s.is_empty())
        .collect();
    native_symbols.sort();
    native_symbols.dedup();

    let native_prices = if native_symbols.is_empty() {
        HashMap::new()
    } else {
        match cmc.get_native_prices_by_symbols(&native_symbols).await {
            Ok(prices) => {
                emit_sync_progress(
                    &app,
                    format!("Native market prices loaded ({} symbols).", prices.len()),
                );
                prices
            }
            Err(e) => {
                emit_sync_progress(
                    &app,
                    format!("Warning: failed to load native market prices ({})", e),
                );
                HashMap::new()
            }
        }
    };

    let mut token_price_cache: HashMap<(i64, String), f64> = HashMap::new();

    let mut chain_ids: Vec<i64> = rows
        .iter()
        .filter_map(|r| r.contract_address.as_ref().map(|_| r.chain_id))
        .collect();
    chain_ids.sort();
    chain_ids.dedup();

    for &cid in &chain_ids {
        let mut contracts: Vec<String> = Vec::new();
        let mut symbol_by_address: HashMap<String, String> = HashMap::new();
        let mut evm_chain_id = 1i64;
        for r in &rows {
            if r.chain_id != cid {
                continue;
            }
            if let Some(addr) = &r.contract_address {
                let al = addr.to_lowercase();
                if !symbol_by_address.contains_key(&al) {
                    contracts.push(al.clone());
                    symbol_by_address.insert(al, r.symbol.clone());
                }
                evm_chain_id = r.evm_chain_id;
            }
        }
        if contracts.is_empty() {
            continue;
        }
        let platform = CoinMarketCapClient::platform_slug_for_chain_id(evm_chain_id);
        match cmc
            .get_token_prices(platform, &contracts, &symbol_by_address)
            .await
        {
            Ok(prices) => {
                emit_sync_progress(
                    &app,
                    format!(
                        "Fetched fresh prices for {}/{} token contracts on chain id {}.",
                        prices.len(),
                        contracts.len(),
                        evm_chain_id
                    ),
                );
                for (addr, price) in prices {
                    token_price_cache.insert((cid, addr), price);
                }
            }
            Err(e) => {
                emit_sync_progress(
                    &app,
                    format!("Token price fetch failed for chain {} ({})", evm_chain_id, e),
                );
            }
        }
        tokio::time::sleep(std::time::Duration::from_millis(120)).await;
    }

    let mut updated_onchain = 0u32;
    for r in &rows {
        let price = if let Some(addr) = &r.contract_address {
            let al = addr.to_lowercase();
            token_price_cache
                .get(&(r.chain_id, al.clone()))
                .copied()
                .unwrap_or(r.previous_price)
        } else {
            let sym = r.native_symbol.trim().to_uppercase();
            native_prices
                .get(&sym)
                .copied()
                .unwrap_or(r.previous_price)
        };
        db.update_token_asset_price(r.id, price).map_err(map_err)?;
        updated_onchain += 1;
    }

    if !manual_assets.is_empty() {
        let mut symbols: Vec<String> = manual_assets
            .iter()
            .map(|a| a.symbol.trim().to_uppercase())
            .filter(|s| !s.is_empty())
            .collect();
        symbols.sort();
        symbols.dedup();

        if !symbols.is_empty() {
            emit_sync_progress(
                &app,
                format!(
                    "Manual assets: fetching prices for {} symbols...",
                    symbols.len()
                ),
            );
            match cmc.get_symbol_prices(&symbols).await {
                Ok(symbol_prices) => {
                    let mut updated_assets = 0usize;
                    let mut hit_symbols = 0usize;
                    for symbol in &symbols {
                        if let Some(price) = symbol_prices.get(symbol.as_str()).copied() {
                            hit_symbols += 1;
                            updated_assets += db
                                .update_manual_asset_price_by_symbol(symbol, price)
                                .map_err(map_err)?;
                        }
                    }
                    emit_sync_progress(
                        &app,
                        format!(
                            "Manual assets: priced_symbols={}/{}, updated_rows={}.",
                            hit_symbols,
                            symbols.len(),
                            updated_assets
                        ),
                    );
                }
                Err(e) => {
                    emit_sync_progress(
                        &app,
                        format!("Manual assets: price fetch failed ({})", e),
                    );
                }
            }
        }
    }

    let now = chrono::Utc::now().to_rfc3339();
    db.set_setting("last_sync", &now).map_err(map_err)?;

    emit_sync_progress(
        &app,
        format!(
            "Price refresh complete. {} on-chain positions re-priced (balances unchanged).",
            updated_onchain
        ),
    );
    Ok(format!(
        "Refreshed prices for {} on-chain assets",
        updated_onchain
    ))
}

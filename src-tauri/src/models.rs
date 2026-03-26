use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Wallet {
    pub id: i64,
    pub address: String,
    pub label: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Chain {
    pub id: i64,
    pub name: String,
    pub chain_id: i64,
    pub rpc_suffix: String,
    pub coingecko_id: String,
    pub native_symbol: String,
    pub enabled: bool,
}

/// Internal row for price-only sync (joins chain metadata).
#[derive(Debug, Clone)]
pub struct TokenAssetPriceRow {
    pub id: i64,
    pub chain_id: i64,
    pub evm_chain_id: i64,
    pub contract_address: Option<String>,
    pub symbol: String,
    pub previous_price: f64,
    pub native_symbol: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TokenAsset {
    pub id: i64,
    pub wallet_id: i64,
    pub chain_id: i64,
    pub contract_address: Option<String>,
    pub name: String,
    pub symbol: String,
    pub decimals: i32,
    pub balance: f64,
    pub price: f64,
    pub value: f64,
    pub last_updated: String,
    #[serde(skip_deserializing)]
    pub wallet_label: Option<String>,
    #[serde(skip_deserializing)]
    pub chain_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ManualAsset {
    pub id: i64,
    pub name: String,
    pub symbol: String,
    pub quantity: f64,
    pub price: f64,
    pub category: String,
    pub notes: String,
    pub include_in_total: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    pub alchemy_api_key: String,
    pub coinmarketcap_api_key: String,
    pub refresh_interval: i64,
    pub hide_small_balances: bool,
    pub small_balance_threshold: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortfolioSummary {
    pub total_value: f64,
    pub wallet_count: i64,
    pub token_count: i64,
    pub chain_count: i64,
    pub last_sync: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChainAllocation {
    pub chain_name: String,
    pub value: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TokenAllocation {
    pub symbol: String,
    pub value: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WalletAllocation {
    pub wallet_label: String,
    pub value: f64,
}

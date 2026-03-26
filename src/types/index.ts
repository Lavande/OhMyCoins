export interface Wallet {
  id: number;
  address: string;
  label: string;
  enabled: boolean;
}

export interface Chain {
  id: number;
  name: string;
  chain_id: number;
  rpc_suffix: string;
  coingecko_id: string;
  native_symbol: string;
  enabled: boolean;
}

export interface TokenAsset {
  id: number;
  wallet_id: number;
  chain_id: number;
  contract_address: string | null;
  name: string;
  symbol: string;
  decimals: number;
  balance: number;
  price: number;
  value: number;
  last_updated: string;
  wallet_label?: string;
  chain_name?: string;
}

export interface ManualAsset {
  id: number;
  name: string;
  symbol: string;
  quantity: number;
  price: number;
  category: string;
  notes: string;
  include_in_total: boolean;
}

export interface Settings {
  alchemy_api_key: string;
  coinmarketcap_api_key: string;
  refresh_interval: number;
  hide_small_balances: boolean;
  small_balance_threshold: number;
}

export interface PortfolioSummary {
  total_value: number;
  wallet_count: number;
  token_count: number;
  chain_count: number;
  last_sync: string | null;
}

export interface ChainAllocation {
  chain_name: string;
  value: number;
}

export interface TokenAllocation {
  symbol: string;
  value: number;
}

export interface WalletAllocation {
  wallet_label: string;
  value: number;
}

export type ManualAssetCategory =
  | "Token"
  | "Stablecoin"
  | "Exchange balance"
  | "Cash"
  | "Other";

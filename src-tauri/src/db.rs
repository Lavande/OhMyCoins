use rusqlite::{Connection, Result, params};
use std::path::PathBuf;
use std::sync::Mutex;

use crate::models::{Chain, ChainAllocation, ManualAsset, PortfolioSummary, Settings, TokenAllocation, TokenAsset, TokenAssetPriceRow, Wallet, WalletAllocation};

pub struct Database {
    pub conn: Mutex<Connection>,
}

impl Database {
    pub fn new(data_dir: PathBuf) -> Result<Self> {
        std::fs::create_dir_all(&data_dir).ok();
        let db_path = data_dir.join("ohmycoins.db");
        let conn = Connection::open(db_path)?;
        let db = Database {
            conn: Mutex::new(conn),
        };
        db.init_tables()?;
        Ok(db)
    }

    fn init_tables(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS wallets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                address TEXT NOT NULL UNIQUE,
                label TEXT NOT NULL DEFAULT '',
                enabled INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS chains (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                chain_id INTEGER NOT NULL UNIQUE,
                rpc_suffix TEXT NOT NULL,
                coingecko_id TEXT NOT NULL,
                native_symbol TEXT NOT NULL,
                enabled INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS token_assets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                wallet_id INTEGER NOT NULL,
                chain_id INTEGER NOT NULL,
                contract_address TEXT,
                name TEXT NOT NULL DEFAULT '',
                symbol TEXT NOT NULL,
                decimals INTEGER NOT NULL DEFAULT 18,
                balance REAL NOT NULL DEFAULT 0,
                price REAL NOT NULL DEFAULT 0,
                value REAL NOT NULL DEFAULT 0,
                last_updated TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE CASCADE,
                FOREIGN KEY (chain_id) REFERENCES chains(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS manual_assets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                symbol TEXT NOT NULL,
                quantity REAL NOT NULL DEFAULT 0,
                price REAL NOT NULL DEFAULT 0,
                category TEXT NOT NULL DEFAULT 'Token',
                notes TEXT NOT NULL DEFAULT '',
                include_in_total INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL DEFAULT ''
            );

            CREATE UNIQUE INDEX IF NOT EXISTS idx_token_assets_unique
                ON token_assets(wallet_id, chain_id, contract_address);
            ",
        )?;

        self.seed_chains(&conn)?;
        self.seed_settings(&conn)?;
        conn.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES ('coinmarketcap_api_key', '')",
            [],
        )?;
        Ok(())
    }

    fn seed_chains(&self, conn: &Connection) -> Result<()> {
        let count: i64 = conn.query_row("SELECT COUNT(*) FROM chains", [], |r| r.get(0))?;
        if count > 0 {
            return Ok(());
        }

        let chains = vec![
            ("Ethereum", 1, "eth-mainnet", "ethereum", "ETH"),
            ("Arbitrum", 42161, "arb-mainnet", "arbitrum-one", "ETH"),
            ("Optimism", 10, "opt-mainnet", "optimistic-ethereum", "ETH"),
            ("Base", 8453, "base-mainnet", "base", "ETH"),
            ("Polygon", 137, "polygon-mainnet", "polygon-pos", "MATIC"),
        ];

        for (name, chain_id, rpc_suffix, coingecko_id, native_symbol) in chains {
            conn.execute(
                "INSERT INTO chains (name, chain_id, rpc_suffix, coingecko_id, native_symbol, enabled) VALUES (?1, ?2, ?3, ?4, ?5, 1)",
                params![name, chain_id, rpc_suffix, coingecko_id, native_symbol],
            )?;
        }
        Ok(())
    }

    fn seed_settings(&self, conn: &Connection) -> Result<()> {
        let count: i64 = conn.query_row("SELECT COUNT(*) FROM settings", [], |r| r.get(0))?;
        if count > 0 {
            return Ok(());
        }

        conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('alchemy_api_key', '')", [])?;
        conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('refresh_interval', '300')", [])?;
        conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('hide_small_balances', 'false')", [])?;
        conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('small_balance_threshold', '1')", [])?;
        conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('last_sync', '')", [])?;
        Ok(())
    }

    // --- Wallets ---

    pub fn get_wallets(&self) -> Result<Vec<Wallet>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT id, address, label, enabled FROM wallets ORDER BY id")?;
        let wallets = stmt
            .query_map([], |row| {
                Ok(Wallet {
                    id: row.get(0)?,
                    address: row.get(1)?,
                    label: row.get(2)?,
                    enabled: row.get::<_, i32>(3)? != 0,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(wallets)
    }

    pub fn add_wallet(&self, address: &str, label: &str) -> Result<Wallet> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO wallets (address, label, enabled) VALUES (?1, ?2, 1)",
            params![address.to_lowercase(), label],
        )?;
        let id = conn.last_insert_rowid();
        Ok(Wallet {
            id,
            address: address.to_lowercase(),
            label: label.to_string(),
            enabled: true,
        })
    }

    pub fn update_wallet(&self, id: i64, label: &str, enabled: bool) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE wallets SET label = ?1, enabled = ?2 WHERE id = ?3",
            params![label, enabled as i32, id],
        )?;
        Ok(())
    }

    pub fn delete_wallet(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM token_assets WHERE wallet_id = ?1", params![id])?;
        conn.execute("DELETE FROM wallets WHERE id = ?1", params![id])?;
        Ok(())
    }

    // --- Chains ---

    pub fn get_chains(&self) -> Result<Vec<Chain>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, name, chain_id, rpc_suffix, coingecko_id, native_symbol, enabled FROM chains ORDER BY id",
        )?;
        let chains = stmt
            .query_map([], |row| {
                Ok(Chain {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    chain_id: row.get(2)?,
                    rpc_suffix: row.get(3)?,
                    coingecko_id: row.get(4)?,
                    native_symbol: row.get(5)?,
                    enabled: row.get::<_, i32>(6)? != 0,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(chains)
    }

    pub fn toggle_chain(&self, id: i64, enabled: bool) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE chains SET enabled = ?1 WHERE id = ?2",
            params![enabled as i32, id],
        )?;
        Ok(())
    }

    // --- Token Assets ---

    pub fn get_token_assets(&self) -> Result<Vec<TokenAsset>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT t.id, t.wallet_id, t.chain_id, t.contract_address, t.name, t.symbol,
                    t.decimals, t.balance, t.price, t.value, t.last_updated,
                    w.label as wallet_label, c.name as chain_name
             FROM token_assets t
             JOIN wallets w ON t.wallet_id = w.id
             JOIN chains c ON t.chain_id = c.id
             ORDER BY t.value DESC",
        )?;
        let assets = stmt
            .query_map([], |row| {
                Ok(TokenAsset {
                    id: row.get(0)?,
                    wallet_id: row.get(1)?,
                    chain_id: row.get(2)?,
                    contract_address: row.get(3)?,
                    name: row.get(4)?,
                    symbol: row.get(5)?,
                    decimals: row.get(6)?,
                    balance: row.get(7)?,
                    price: row.get(8)?,
                    value: row.get(9)?,
                    last_updated: row.get(10)?,
                    wallet_label: row.get(11)?,
                    chain_name: row.get(12)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(assets)
    }

    pub fn upsert_token_asset(
        &self,
        wallet_id: i64,
        chain_id: i64,
        contract_address: Option<&str>,
        name: &str,
        symbol: &str,
        decimals: i32,
        balance: f64,
        price: f64,
    ) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let value = balance * price;
        let now = chrono::Utc::now().to_rfc3339();

        conn.execute(
            "INSERT INTO token_assets (wallet_id, chain_id, contract_address, name, symbol, decimals, balance, price, value, last_updated)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(wallet_id, chain_id, contract_address)
             DO UPDATE SET name=?4, symbol=?5, decimals=?6, balance=?7, price=?8, value=?9, last_updated=?10",
            params![wallet_id, chain_id, contract_address, name, symbol, decimals, balance, price, value, now],
        )?;
        Ok(())
    }

    pub fn clear_token_assets_for_wallet_chain(&self, wallet_id: i64, chain_id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "DELETE FROM token_assets WHERE wallet_id = ?1 AND chain_id = ?2",
            params![wallet_id, chain_id],
        )?;
        Ok(())
    }

    /// Rows needed to refresh USD prices without re-fetching on-chain balances.
    pub fn get_token_assets_for_price_refresh(&self) -> Result<Vec<TokenAssetPriceRow>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT t.id, t.chain_id, c.chain_id, t.contract_address, t.symbol, t.price, c.native_symbol
             FROM token_assets t
             JOIN chains c ON t.chain_id = c.id",
        )?;
        let rows = stmt
            .query_map([], |row| {
                Ok(TokenAssetPriceRow {
                    id: row.get(0)?,
                    chain_id: row.get(1)?,
                    evm_chain_id: row.get(2)?,
                    contract_address: row.get(3)?,
                    symbol: row.get(4)?,
                    previous_price: row.get(5)?,
                    native_symbol: row.get(6)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(rows)
    }

    pub fn update_token_asset_price(&self, id: i64, price: f64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "UPDATE token_assets SET price = ?1, value = balance * ?1, last_updated = ?2 WHERE id = ?3",
            params![price, now, id],
        )?;
        Ok(())
    }

    pub fn get_existing_prices_for_wallet_chain(
        &self,
        wallet_id: i64,
        chain_id: i64,
        native_symbol: &str,
    ) -> Result<std::collections::HashMap<String, f64>> {
        let conn = self.conn.lock().unwrap();
        let mut prices = std::collections::HashMap::new();

        let mut stmt = conn.prepare(
            "SELECT contract_address, symbol, price
             FROM token_assets
             WHERE wallet_id = ?1 AND chain_id = ?2 AND price > 0",
        )?;
        let rows = stmt.query_map(params![wallet_id, chain_id], |row| {
            Ok((
                row.get::<_, Option<String>>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, f64>(2)?,
            ))
        })?;

        for row in rows {
            let (contract_address, symbol, price) = row?;
            if let Some(addr) = contract_address {
                prices.insert(addr.to_lowercase(), price);
            } else if symbol.eq_ignore_ascii_case(native_symbol) {
                prices.insert("__native__".to_string(), price);
            }
        }

        Ok(prices)
    }

    // --- Manual Assets ---

    pub fn get_manual_assets(&self) -> Result<Vec<ManualAsset>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, name, symbol, quantity, price, category, notes, include_in_total FROM manual_assets ORDER BY id",
        )?;
        let assets = stmt
            .query_map([], |row| {
                Ok(ManualAsset {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    symbol: row.get(2)?,
                    quantity: row.get(3)?,
                    price: row.get(4)?,
                    category: row.get(5)?,
                    notes: row.get(6)?,
                    include_in_total: row.get::<_, i32>(7)? != 0,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(assets)
    }

    pub fn add_manual_asset(
        &self,
        name: &str,
        symbol: &str,
        quantity: f64,
        price: f64,
        category: &str,
        notes: &str,
        include_in_total: bool,
    ) -> Result<ManualAsset> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO manual_assets (name, symbol, quantity, price, category, notes, include_in_total) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![name, symbol, quantity, price, category, notes, include_in_total as i32],
        )?;
        let id = conn.last_insert_rowid();
        Ok(ManualAsset {
            id,
            name: name.to_string(),
            symbol: symbol.to_string(),
            quantity,
            price,
            category: category.to_string(),
            notes: notes.to_string(),
            include_in_total,
        })
    }

    pub fn update_manual_asset(
        &self,
        id: i64,
        name: &str,
        symbol: &str,
        quantity: f64,
        price: f64,
        category: &str,
        notes: &str,
        include_in_total: bool,
    ) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE manual_assets SET name=?1, symbol=?2, quantity=?3, price=?4, category=?5, notes=?6, include_in_total=?7 WHERE id=?8",
            params![name, symbol, quantity, price, category, notes, include_in_total as i32, id],
        )?;
        Ok(())
    }

    pub fn update_manual_asset_price_by_symbol(&self, symbol: &str, price: f64) -> Result<usize> {
        let conn = self.conn.lock().unwrap();
        let changed = conn.execute(
            "UPDATE manual_assets SET price = ?1 WHERE lower(symbol) = lower(?2)",
            params![price, symbol],
        )?;
        Ok(changed)
    }

    pub fn delete_manual_asset(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM manual_assets WHERE id = ?1", params![id])?;
        Ok(())
    }

    // --- Settings ---

    pub fn get_setting(&self, key: &str) -> Result<String> {
        let conn = self.conn.lock().unwrap();
        let value: String = conn
            .query_row("SELECT value FROM settings WHERE key = ?1", params![key], |r| r.get(0))
            .unwrap_or_default();
        Ok(value)
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)",
            params![key, value],
        )?;
        Ok(())
    }

    pub fn get_settings(&self) -> Result<Settings> {
        let conn = self.conn.lock().unwrap();
        let get = |key: &str| -> String {
            conn.query_row("SELECT value FROM settings WHERE key = ?1", params![key], |r| r.get(0))
                .unwrap_or_default()
        };
        Ok(Settings {
            alchemy_api_key: get("alchemy_api_key"),
            coinmarketcap_api_key: get("coinmarketcap_api_key"),
            refresh_interval: get("refresh_interval").parse().unwrap_or(300),
            hide_small_balances: get("hide_small_balances").parse().unwrap_or(false),
            small_balance_threshold: get("small_balance_threshold").parse().unwrap_or(1.0),
        })
    }

    // --- Aggregations ---

    pub fn get_portfolio_summary(&self) -> Result<PortfolioSummary> {
        let conn = self.conn.lock().unwrap();

        let token_value: f64 = conn
            .query_row("SELECT COALESCE(SUM(value), 0) FROM token_assets", [], |r| r.get(0))
            .unwrap_or(0.0);

        let manual_value: f64 = conn
            .query_row(
                "SELECT COALESCE(SUM(quantity * price), 0) FROM manual_assets WHERE include_in_total = 1 AND (quantity * price) > 0",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0.0);

        // Distinct wallets with on-chain holdings + 1 if manual assets count toward total.
        let onchain_wallets: i64 = conn
            .query_row(
                "SELECT COUNT(DISTINCT wallet_id) FROM token_assets WHERE value > 0",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0);
        let wallet_count = onchain_wallets + if manual_value > 0.0 { 1 } else { 0 };

        // Distinct symbols across wallet tokens and manual entries (included in total).
        let token_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM (
                    SELECT UPPER(TRIM(symbol)) AS s FROM token_assets WHERE value > 0
                    UNION
                    SELECT UPPER(TRIM(symbol)) FROM manual_assets WHERE include_in_total = 1 AND (quantity * price) > 0
                )",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0);

        // Chains that actually hold value + manual/off-chain slice when present.
        let onchain_chains: i64 = conn
            .query_row(
                "SELECT COUNT(DISTINCT c.name) FROM token_assets t
                 JOIN chains c ON t.chain_id = c.id WHERE t.value > 0",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0);
        let chain_count = onchain_chains + if manual_value > 0.0 { 1 } else { 0 };

        let last_sync: String = conn
            .query_row("SELECT value FROM settings WHERE key = 'last_sync'", [], |r| r.get(0))
            .unwrap_or_default();

        Ok(PortfolioSummary {
            total_value: token_value + manual_value,
            wallet_count,
            token_count,
            chain_count,
            last_sync: if last_sync.is_empty() {
                None
            } else {
                Some(last_sync)
            },
        })
    }

    pub fn get_chain_allocation(&self) -> Result<Vec<ChainAllocation>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT c.name, COALESCE(SUM(t.value), 0) as total_value
             FROM token_assets t
             JOIN chains c ON t.chain_id = c.id
             GROUP BY c.name
             HAVING total_value > 0
             ORDER BY total_value DESC",
        )?;
        let mut allocations: Vec<ChainAllocation> = stmt
            .query_map([], |row| {
                Ok(ChainAllocation {
                    chain_name: row.get(0)?,
                    value: row.get(1)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;

        let manual_value: f64 = conn
            .query_row(
                "SELECT COALESCE(SUM(quantity * price), 0) FROM manual_assets WHERE include_in_total = 1 AND (quantity * price) > 0",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0.0);
        if manual_value > 0.0 {
            allocations.push(ChainAllocation {
                chain_name: "Manual & off-chain".to_string(),
                value: manual_value,
            });
            allocations.sort_by(|a, b| {
                b.value
                    .partial_cmp(&a.value)
                    .unwrap_or(std::cmp::Ordering::Equal)
            });
        }

        Ok(allocations)
    }

    pub fn get_token_allocation(&self) -> Result<Vec<TokenAllocation>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT symbol_key, SUM(line_value) AS total_value FROM (
                SELECT UPPER(TRIM(symbol)) AS symbol_key, value AS line_value
                FROM token_assets WHERE value > 0
                UNION ALL
                SELECT UPPER(TRIM(symbol)) AS symbol_key, (quantity * price) AS line_value
                FROM manual_assets WHERE include_in_total = 1 AND (quantity * price) > 0
            )
            GROUP BY symbol_key
            HAVING total_value > 0
            ORDER BY total_value DESC",
        )?;
        let allocations = stmt
            .query_map([], |row| {
                Ok(TokenAllocation {
                    symbol: row.get(0)?,
                    value: row.get(1)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(allocations)
    }

    pub fn get_wallet_allocation(&self) -> Result<Vec<WalletAllocation>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT w.label, COALESCE(SUM(t.value), 0) as total_value
             FROM token_assets t
             JOIN wallets w ON t.wallet_id = w.id
             GROUP BY w.label
             HAVING total_value > 0
             ORDER BY total_value DESC",
        )?;
        let mut allocations: Vec<WalletAllocation> = stmt
            .query_map([], |row| {
                Ok(WalletAllocation {
                    wallet_label: row.get(0)?,
                    value: row.get(1)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;

        let manual_value: f64 = conn
            .query_row(
                "SELECT COALESCE(SUM(quantity * price), 0) FROM manual_assets WHERE include_in_total = 1 AND (quantity * price) > 0",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0.0);
        if manual_value > 0.0 {
            allocations.push(WalletAllocation {
                wallet_label: "Manual assets".to_string(),
                value: manual_value,
            });
            allocations.sort_by(|a, b| {
                b.value
                    .partial_cmp(&a.value)
                    .unwrap_or(std::cmp::Ordering::Equal)
            });
        }

        Ok(allocations)
    }
}

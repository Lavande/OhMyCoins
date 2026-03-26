mod api;
mod commands;
mod db;
mod models;

use db::Database;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to get app data directory");
            let database =
                Database::new(data_dir).expect("Failed to initialize database");
            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_wallets,
            commands::add_wallet,
            commands::update_wallet,
            commands::delete_wallet,
            commands::get_chains,
            commands::toggle_chain,
            commands::get_token_assets,
            commands::get_manual_assets,
            commands::add_manual_asset,
            commands::update_manual_asset,
            commands::delete_manual_asset,
            commands::get_settings,
            commands::save_settings,
            commands::get_portfolio_summary,
            commands::get_chain_allocation,
            commands::get_token_allocation,
            commands::get_wallet_allocation,
            commands::sync_portfolio,
            commands::sync_prices_only,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

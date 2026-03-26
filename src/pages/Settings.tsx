import { useEffect, useState } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import { useWalletStore } from "../stores/walletStore";
import type { Settings } from "../types";

export default function SettingsPage() {
  const { settings, fetchSettings, saveSettings, error } = useSettingsStore();
  const { chains, fetchChains, toggleChain } = useWalletStore();
  const [form, setForm] = useState<Settings>({
    alchemy_api_key: "",
    coinmarketcap_api_key: "",
    refresh_interval: 300,
    hide_small_balances: false,
    small_balance_threshold: 1,
  });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    fetchSettings();
    fetchChains();
  }, [fetchSettings, fetchChains]);

  useEffect(() => {
    if (settings) {
      setForm(settings);
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      setSaveError("");
      await saveSettings(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setSaveError(String(e));
    }
  };

  return (
    <div className="max-w-[800px] mx-auto space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="text-sm text-charcoal-400 mt-1">
          Configure API keys and preferences
        </p>
      </div>

      {(error || saveError) && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
          {error || saveError}
        </div>
      )}

      {saved && (
        <div className="bg-sage-50 border border-sage-200 rounded-xl px-4 py-3 text-sm text-sage-600 animate-fade-in">
          Settings saved successfully
        </div>
      )}

      {/* API Keys */}
      <div className="card space-y-5">
        <div>
          <h2 className="section-title">API Configuration</h2>
          <p className="text-sm text-charcoal-400 mt-1">
            Connect data providers for fetching on-chain balances and prices
          </p>
        </div>

        <div>
          <label className="label">Alchemy API Key</label>
          <input
            type="password"
            value={form.alchemy_api_key}
            onChange={(e) => setForm({ ...form, alchemy_api_key: e.target.value })}
            placeholder="Enter your Alchemy API key"
            className="input-field font-mono text-xs"
          />
          <p className="text-xs text-charcoal-400 mt-1.5">
            Get a free key at{" "}
            <a
              href="https://dashboard.alchemy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-terracotta-400 hover:text-terracotta-500 underline decoration-dotted"
            >
              dashboard.alchemy.com
            </a>
            . Used for fetching wallet balances across EVM chains.
          </p>
        </div>

        <div>
          <label className="label">CoinMarketCap API Key</label>
          <input
            type="password"
            value={form.coinmarketcap_api_key}
            onChange={(e) =>
              setForm({ ...form, coinmarketcap_api_key: e.target.value })
            }
            placeholder="Enter your CoinMarketCap Pro API key"
            className="input-field font-mono text-xs"
          />
          <p className="text-xs text-charcoal-400 mt-1.5">
            Create a key at{" "}
            <a
              href="https://coinmarketcap.com/api/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-terracotta-400 hover:text-terracotta-500 underline decoration-dotted"
            >
              coinmarketcap.com/api
            </a>
            . Used for native and token USD prices (see{" "}
            <a
              href="https://coinmarketcap.com/api/documentation/v1"
              target="_blank"
              rel="noopener noreferrer"
              className="text-terracotta-400 hover:text-terracotta-500 underline decoration-dotted"
            >
              API documentation
            </a>
            ).
          </p>
        </div>
      </div>

      {/* Preferences */}
      <div className="card space-y-5">
        <h2 className="section-title">Preferences</h2>

        <div>
          <label className="label">Auto Refresh Interval</label>
          <select
            value={form.refresh_interval}
            onChange={(e) => setForm({ ...form, refresh_interval: Number(e.target.value) })}
            className="select-field w-64"
          >
            <option value={0}>Manual only</option>
            <option value={60}>Every 1 minute</option>
            <option value={300}>Every 5 minutes</option>
            <option value={600}>Every 10 minutes</option>
            <option value={1800}>Every 30 minutes</option>
            <option value={3600}>Every 1 hour</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-charcoal-700">
              Hide Small Balances
            </p>
            <p className="text-xs text-charcoal-400 mt-0.5">
              Hide tokens below a certain USD value
            </p>
          </div>
          <button
            onClick={() => setForm({ ...form, hide_small_balances: !form.hide_small_balances })}
            className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${
              form.hide_small_balances ? "bg-terracotta-400" : "bg-charcoal-200"
            }`}
          >
            <div
              className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${
                form.hide_small_balances ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {form.hide_small_balances && (
          <div>
            <label className="label">Minimum Value Threshold (USD)</label>
            <input
              type="number"
              value={form.small_balance_threshold}
              onChange={(e) =>
                setForm({ ...form, small_balance_threshold: Number(e.target.value) })
              }
              className="input-field w-32"
              min={0}
              step="0.1"
            />
          </div>
        )}
      </div>

      {/* Chain Configuration */}
      <div className="card space-y-4">
        <h2 className="section-title">Chain Configuration</h2>
        <div className="space-y-2">
          {chains.map((chain) => (
            <div
              key={chain.id}
              className="flex items-center justify-between py-2 px-3 rounded-xl hover:bg-cream-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white ${
                    chain.enabled ? "bg-sage-400" : "bg-charcoal-300"
                  }`}
                >
                  {chain.name[0]}
                </div>
                <div>
                  <p className="text-sm font-medium text-charcoal-700">{chain.name}</p>
                  <p className="text-xs text-charcoal-400">
                    Chain ID: {chain.chain_id} &middot; {chain.native_symbol}
                  </p>
                </div>
              </div>
              <button
                onClick={() => toggleChain(chain.id, !chain.enabled)}
                className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${
                  chain.enabled ? "bg-sage-400" : "bg-charcoal-200"
                }`}
              >
                <div
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${
                    chain.enabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Save */}
      <div className="flex justify-end">
        <button onClick={handleSave} className="btn-primary px-8">
          Save Settings
        </button>
      </div>
    </div>
  );
}

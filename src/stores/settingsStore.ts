import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Settings, ManualAsset } from "../types";

interface SettingsState {
  settings: Settings | null;
  manualAssets: ManualAsset[];
  loading: boolean;
  error: string | null;

  fetchSettings: () => Promise<void>;
  saveSettings: (settings: Settings) => Promise<void>;
  fetchManualAssets: () => Promise<void>;
  addManualAsset: (
    asset: Omit<ManualAsset, "id">
  ) => Promise<void>;
  updateManualAsset: (asset: ManualAsset) => Promise<void>;
  deleteManualAsset: (id: number) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  manualAssets: [],
  loading: false,
  error: null,

  fetchSettings: async () => {
    try {
      const settings = await invoke<Settings>("get_settings");
      set({ settings });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  saveSettings: async (settings: Settings) => {
    try {
      set({ error: null });
      await invoke("save_settings", {
        alchemyApiKey: settings.alchemy_api_key,
        coinmarketcapApiKey: settings.coinmarketcap_api_key,
        refreshInterval: settings.refresh_interval,
        hideSmallBalances: settings.hide_small_balances,
        smallBalanceThreshold: settings.small_balance_threshold,
      });
      set({ settings });
    } catch (e) {
      set({ error: String(e) });
      throw e;
    }
  },

  fetchManualAssets: async () => {
    try {
      const manualAssets = await invoke<ManualAsset[]>("get_manual_assets");
      set({ manualAssets });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  addManualAsset: async (asset) => {
    try {
      set({ error: null });
      await invoke("add_manual_asset", {
        name: asset.name,
        symbol: asset.symbol,
        quantity: asset.quantity,
        price: asset.price,
        category: asset.category,
        notes: asset.notes,
        includeInTotal: asset.include_in_total,
      });
      await get().fetchManualAssets();
    } catch (e) {
      set({ error: String(e) });
      throw e;
    }
  },

  updateManualAsset: async (asset) => {
    try {
      await invoke("update_manual_asset", {
        id: asset.id,
        name: asset.name,
        symbol: asset.symbol,
        quantity: asset.quantity,
        price: asset.price,
        category: asset.category,
        notes: asset.notes,
        includeInTotal: asset.include_in_total,
      });
      await get().fetchManualAssets();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  deleteManualAsset: async (id: number) => {
    try {
      await invoke("delete_manual_asset", { id });
      await get().fetchManualAssets();
    } catch (e) {
      set({ error: String(e) });
    }
  },
}));

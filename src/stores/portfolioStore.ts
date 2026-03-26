import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type {
  PortfolioSummary,
  TokenAsset,
  ChainAllocation,
  TokenAllocation,
  WalletAllocation,
} from "../types";

interface PortfolioState {
  summary: PortfolioSummary | null;
  tokenAssets: TokenAsset[];
  chainAllocation: ChainAllocation[];
  tokenAllocation: TokenAllocation[];
  walletAllocation: WalletAllocation[];
  syncLogs: string[];
  loading: boolean;
  syncing: boolean;
  syncMessage: string;
  error: string | null;

  fetchSummary: () => Promise<void>;
  fetchTokenAssets: () => Promise<void>;
  fetchAllocations: () => Promise<void>;
  fetchAll: () => Promise<void>;
  syncPortfolio: () => Promise<void>;
  syncPricesOnly: () => Promise<void>;
  appendSyncLog: (line: string) => void;
  clearSyncLogs: () => void;
}

export const usePortfolioStore = create<PortfolioState>((set) => ({
  summary: null,
  tokenAssets: [],
  chainAllocation: [],
  tokenAllocation: [],
  walletAllocation: [],
  syncLogs: [],
  loading: false,
  syncing: false,
  syncMessage: "",
  error: null,

  appendSyncLog: (line) => {
    set((state) => {
      const nextLogs = [...state.syncLogs, line];
      return { syncLogs: nextLogs.slice(-50) };
    });
  },

  clearSyncLogs: () => set({ syncLogs: [] }),

  fetchSummary: async () => {
    try {
      const summary = await invoke<PortfolioSummary>("get_portfolio_summary");
      set({ summary });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  fetchTokenAssets: async () => {
    try {
      const tokenAssets = await invoke<TokenAsset[]>("get_token_assets");
      set({ tokenAssets });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  fetchAllocations: async () => {
    try {
      const [chainAllocation, tokenAllocation, walletAllocation] =
        await Promise.all([
          invoke<ChainAllocation[]>("get_chain_allocation"),
          invoke<TokenAllocation[]>("get_token_allocation"),
          invoke<WalletAllocation[]>("get_wallet_allocation"),
        ]);
      set({ chainAllocation, tokenAllocation, walletAllocation });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  fetchAll: async () => {
    set({ loading: true, error: null });
    try {
      const [summary, tokenAssets, chainAllocation, tokenAllocation, walletAllocation] =
        await Promise.all([
          invoke<PortfolioSummary>("get_portfolio_summary"),
          invoke<TokenAsset[]>("get_token_assets"),
          invoke<ChainAllocation[]>("get_chain_allocation"),
          invoke<TokenAllocation[]>("get_token_allocation"),
          invoke<WalletAllocation[]>("get_wallet_allocation"),
        ]);
      set({
        summary,
        tokenAssets,
        chainAllocation,
        tokenAllocation,
        walletAllocation,
        loading: false,
      });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  syncPortfolio: async () => {
    set({
      syncing: true,
      syncMessage: "Syncing...",
      error: null,
      syncLogs: ["Starting sync..."],
    });
    try {
      const message = await invoke<string>("sync_portfolio");
      set((state) => ({
        syncMessage: message,
        syncLogs: [...state.syncLogs, message].slice(-50),
      }));
      await usePortfolioStore.getState().fetchAll();
    } catch (e) {
      set({ error: String(e), syncMessage: "" });
    } finally {
      set({ syncing: false });
    }
  },

  syncPricesOnly: async () => {
    set({
      syncing: true,
      syncMessage: "Refreshing prices...",
      error: null,
      syncLogs: ["Starting price refresh (balances unchanged)..."],
    });
    try {
      const message = await invoke<string>("sync_prices_only");
      set((state) => ({
        syncMessage: message,
        syncLogs: [...state.syncLogs, message].slice(-50),
      }));
      await usePortfolioStore.getState().fetchAll();
    } catch (e) {
      set({ error: String(e), syncMessage: "" });
    } finally {
      set({ syncing: false });
    }
  },
}));

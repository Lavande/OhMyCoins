import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Wallet, Chain } from "../types";

interface WalletState {
  wallets: Wallet[];
  chains: Chain[];
  loading: boolean;
  error: string | null;

  fetchWallets: () => Promise<void>;
  fetchChains: () => Promise<void>;
  addWallet: (address: string, label: string) => Promise<void>;
  updateWallet: (id: number, label: string, enabled: boolean) => Promise<void>;
  deleteWallet: (id: number) => Promise<void>;
  toggleChain: (id: number, enabled: boolean) => Promise<void>;
}

export const useWalletStore = create<WalletState>((set, get) => ({
  wallets: [],
  chains: [],
  loading: false,
  error: null,

  fetchWallets: async () => {
    try {
      const wallets = await invoke<Wallet[]>("get_wallets");
      set({ wallets });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  fetchChains: async () => {
    try {
      const chains = await invoke<Chain[]>("get_chains");
      set({ chains });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  addWallet: async (address: string, label: string) => {
    try {
      set({ error: null });
      await invoke("add_wallet", { address, label });
      await get().fetchWallets();
    } catch (e) {
      set({ error: String(e) });
      throw e;
    }
  },

  updateWallet: async (id: number, label: string, enabled: boolean) => {
    try {
      await invoke("update_wallet", { id, label, enabled });
      await get().fetchWallets();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  deleteWallet: async (id: number) => {
    try {
      await invoke("delete_wallet", { id });
      await get().fetchWallets();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  toggleChain: async (id: number, enabled: boolean) => {
    try {
      await invoke("toggle_chain", { id, enabled });
      await get().fetchChains();
    } catch (e) {
      set({ error: String(e) });
    }
  },
}));

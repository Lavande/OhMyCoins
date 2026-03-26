import { useEffect, useState } from "react";
import { useWalletStore } from "../stores/walletStore";
import Modal from "../components/Modal";
import { shortenAddress } from "../utils/format";

const ETH_ADDRESS_RE = /0x[0-9a-fA-F]{40}/g;

function extractAddresses(text: string): string[] {
  const matches = text.match(ETH_ADDRESS_RE) || [];
  const unique = [...new Set(matches.map((a) => a.toLowerCase()))];
  return unique;
}

export default function Wallets() {
  const { wallets, chains, fetchWallets, fetchChains, addWallet, updateWallet, deleteWallet, toggleChain, error } =
    useWalletStore();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [newAddress, setNewAddress] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [addError, setAddError] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [editLabel, setEditLabel] = useState("");

  const [bulkText, setBulkText] = useState("");
  const [bulkDetected, setBulkDetected] = useState<string[]>([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkResult, setBulkResult] = useState<{ added: number; skipped: number } | null>(null);

  useEffect(() => {
    fetchWallets();
    fetchChains();
  }, [fetchWallets, fetchChains]);

  const handleAdd = async () => {
    if (!newAddress.trim()) {
      setAddError("Address is required");
      return;
    }
    try {
      await addWallet(newAddress, newLabel || shortenAddress(newAddress));
      setShowAddModal(false);
      setNewAddress("");
      setNewLabel("");
      setAddError("");
    } catch (e) {
      setAddError(String(e));
    }
  };

  const handleSaveEdit = async (id: number, enabled: boolean) => {
    await updateWallet(id, editLabel, enabled);
    setEditId(null);
  };

  const handleBulkTextChange = (text: string) => {
    setBulkText(text);
    setBulkDetected(extractAddresses(text));
    setBulkResult(null);
  };

  const handleBulkImport = async () => {
    if (bulkDetected.length === 0) return;
    setBulkImporting(true);
    let added = 0;
    let skipped = 0;
    const existingAddrs = new Set(wallets.map((w) => w.address.toLowerCase()));

    for (const addr of bulkDetected) {
      if (existingAddrs.has(addr)) {
        skipped++;
        continue;
      }
      try {
        await addWallet(addr, shortenAddress(addr));
        added++;
        existingAddrs.add(addr);
      } catch {
        skipped++;
      }
    }

    setBulkImporting(false);
    setBulkResult({ added, skipped });
    if (added > 0) {
      setBulkText("");
      setBulkDetected([]);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Wallets</h1>
          <p className="text-sm text-charcoal-400 mt-1">
            Manage your EVM wallet addresses
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setBulkText("");
              setBulkDetected([]);
              setBulkResult(null);
              setShowBulkModal(true);
            }}
            className="btn-secondary"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12l-3-3m0 0l-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
            </svg>
            Bulk Import
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Wallet
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Wallets List */}
      <div className="space-y-3">
        {wallets.length === 0 ? (
          <div className="card text-center py-12">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-cream-200 flex items-center justify-center">
              <svg className="w-8 h-8 text-charcoal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3" />
              </svg>
            </div>
            <p className="text-charcoal-500 font-medium">No wallets added yet</p>
            <p className="text-sm text-charcoal-400 mt-1">
              Add your first EVM wallet address to get started
            </p>
          </div>
        ) : (
          wallets.map((wallet, i) => (
            <div
              key={wallet.id}
              className="card-hover flex items-center justify-between animate-slide-up"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-display font-bold text-sm ${
                    wallet.enabled
                      ? "bg-gradient-to-br from-sage-300 to-sage-500"
                      : "bg-charcoal-300"
                  }`}
                >
                  {wallet.label?.[0]?.toUpperCase() || "W"}
                </div>
                <div>
                  {editId === wallet.id ? (
                    <input
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveEdit(wallet.id, wallet.enabled);
                        if (e.key === "Escape") setEditId(null);
                      }}
                      className="input-field py-1 px-2 text-sm w-48"
                      autoFocus
                    />
                  ) : (
                    <p className="font-medium text-charcoal-800">
                      {wallet.label}
                    </p>
                  )}
                  <p className="text-xs text-charcoal-400 font-mono mt-0.5">
                    {wallet.address}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={wallet.enabled ? "badge-success" : "badge-warning"}
                >
                  {wallet.enabled ? "Active" : "Disabled"}
                </span>
                <button
                  onClick={() => updateWallet(wallet.id, wallet.label, !wallet.enabled)}
                  className="btn-ghost text-xs"
                >
                  {wallet.enabled ? "Disable" : "Enable"}
                </button>
                <button
                  onClick={() => {
                    setEditId(wallet.id);
                    setEditLabel(wallet.label);
                  }}
                  className="btn-ghost text-xs"
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    if (confirm("Delete this wallet? Associated assets will be removed.")) {
                      deleteWallet(wallet.id);
                    }
                  }}
                  className="btn-ghost text-xs text-red-500 hover:text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Chains Section */}
      <div>
        <h2 className="section-title mb-3">Supported Chains</h2>
        <div className="grid grid-cols-5 gap-3">
          {chains.map((chain) => (
            <button
              key={chain.id}
              onClick={() => toggleChain(chain.id, !chain.enabled)}
              className={`card-hover text-center py-4 cursor-pointer transition-all ${
                chain.enabled
                  ? "ring-2 ring-terracotta-300 bg-terracotta-50/30"
                  : "opacity-60"
              }`}
            >
              <p className="font-medium text-sm text-charcoal-700">
                {chain.name}
              </p>
              <p className="text-xs text-charcoal-400 mt-1">
                {chain.native_symbol}
              </p>
              <div
                className={`mt-2 w-2 h-2 rounded-full mx-auto ${
                  chain.enabled ? "bg-sage-400" : "bg-charcoal-300"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Add Wallet Modal */}
      <Modal
        open={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setAddError("");
        }}
        title="Add Wallet"
      >
        <div className="space-y-4">
          <div>
            <label className="label">Wallet Address</label>
            <input
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="0x..."
              className="input-field font-mono text-xs"
            />
          </div>
          <div>
            <label className="label">Label (optional)</label>
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. Main Wallet"
              className="input-field"
            />
          </div>
          {addError && (
            <p className="text-sm text-red-500">{addError}</p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => {
                setShowAddModal(false);
                setAddError("");
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button onClick={handleAdd} className="btn-primary">
              Add Wallet
            </button>
          </div>
        </div>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal
        open={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        title="Bulk Import Wallets"
      >
        <div className="space-y-4">
          <div>
            <label className="label">Paste text containing wallet addresses</label>
            <textarea
              value={bulkText}
              onChange={(e) => handleBulkTextChange(e.target.value)}
              placeholder={"Paste any text here — addresses like 0xABC...123 will be\nautomatically detected. Works with spreadsheets, chat logs,\nnotes, or any format."}
              className="input-field resize-none h-36 font-mono text-xs leading-relaxed"
              autoFocus
            />
          </div>

          {/* Detected addresses */}
          {bulkDetected.length > 0 && (
            <div className="bg-cream-50 rounded-xl border border-cream-300/60 p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-charcoal-700">
                  Detected {bulkDetected.length} address{bulkDetected.length > 1 ? "es" : ""}
                </p>
                <span className="badge-success">{bulkDetected.length} found</span>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {bulkDetected.map((addr, i) => {
                  const exists = wallets.some((w) => w.address.toLowerCase() === addr);
                  return (
                    <div
                      key={addr}
                      className={`flex items-center gap-2 text-xs font-mono py-1 px-2 rounded-lg ${
                        exists ? "bg-gold-50 text-charcoal-400" : "bg-white text-charcoal-700"
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                        exists ? "bg-gold-400" : "bg-sage-400"
                      }`} />
                      <span className="truncate">{addr}</span>
                      {exists && (
                        <span className="text-[10px] text-gold-500 font-body ml-auto flex-shrink-0">
                          already exists
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {bulkText.trim() && bulkDetected.length === 0 && (
            <p className="text-sm text-charcoal-400 italic">
              No valid Ethereum addresses detected in the text.
            </p>
          )}

          {bulkResult && (
            <div className="bg-sage-50 border border-sage-200 rounded-xl px-4 py-3 text-sm text-sage-600">
              Added {bulkResult.added} wallet{bulkResult.added !== 1 ? "s" : ""}.
              {bulkResult.skipped > 0 && ` ${bulkResult.skipped} skipped (duplicates).`}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={() => setShowBulkModal(false)} className="btn-secondary">
              {bulkResult ? "Done" : "Cancel"}
            </button>
            {!bulkResult && (
              <button
                onClick={handleBulkImport}
                disabled={bulkDetected.length === 0 || bulkImporting}
                className="btn-primary"
              >
                {bulkImporting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Importing...
                  </>
                ) : (
                  `Import ${bulkDetected.length} Address${bulkDetected.length !== 1 ? "es" : ""}`
                )}
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

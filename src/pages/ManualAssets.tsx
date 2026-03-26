import { useEffect, useState } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import Modal from "../components/Modal";
import { formatUSD } from "../utils/format";
import type { ManualAsset, ManualAssetCategory } from "../types";

const CATEGORIES: ManualAssetCategory[] = [
  "Token",
  "Stablecoin",
  "Exchange balance",
  "Cash",
  "Other",
];

const emptyForm = {
  name: "",
  symbol: "",
  quantity: 0,
  price: 0,
  category: "Token" as ManualAssetCategory,
  notes: "",
  include_in_total: true,
};

interface ParsedLine {
  symbol: string;
  quantity: number;
  raw: string;
}

function evalSimpleExpr(expr: string): number {
  const cleaned = expr.replace(/,/g, "").replace(/\s/g, "");
  if (!cleaned) return NaN;
  // Only allow digits, dots, +, - for safety
  if (!/^[\d.+\-]+$/.test(cleaned)) return NaN;
  const parts = cleaned.split(/(?=[+\-])/);
  let sum = 0;
  for (const p of parts) {
    const n = parseFloat(p);
    if (isNaN(n)) return NaN;
    sum += n;
  }
  return sum;
}

function parseBulkLines(text: string): ParsedLine[] {
  const results: ParsedLine[] = [];
  const lines = text.split("\n").filter((l) => l.trim());

  for (const raw of lines) {
    // Strip leading/trailing whitespace, commas, semicolons
    const trimmed = raw.trim().replace(/[,;]+$/, "").trim();

    // Extract the symbol: 1-10 letters, possibly wrapped in quotes
    const symbolMatch = trimmed.match(/['""'`]?([A-Za-z]{1,10})['""'`]?/);
    // Extract all numeric expressions (digits, dots, commas, +, -)
    const numberMatch = trimmed.match(/([\d,]+\.?\d*(?:\s*[+\-]\s*[\d,]+\.?\d*)*)/);

    if (symbolMatch && numberMatch) {
      const symbol = symbolMatch[1].toUpperCase();
      const qty = evalSimpleExpr(numberMatch[1]);
      if (!isNaN(qty) && qty > 0) {
        results.push({ symbol, quantity: qty, raw: trimmed });
      }
    }
  }

  return results;
}

export default function ManualAssets() {
  const { manualAssets, fetchManualAssets, addManualAsset, updateManualAsset, deleteManualAsset, error } =
    useSettingsStore();
  const [showModal, setShowModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<ManualAsset | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");

  const [bulkText, setBulkText] = useState("");
  const [bulkParsed, setBulkParsed] = useState<ParsedLine[]>([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkResult, setBulkResult] = useState<number | null>(null);

  useEffect(() => {
    fetchManualAssets();
  }, [fetchManualAssets]);

  const totalManualValue = manualAssets
    .filter((a) => a.include_in_total)
    .reduce((sum, a) => sum + a.quantity * a.price, 0);

  const openAdd = () => {
    setEditingAsset(null);
    setForm(emptyForm);
    setFormError("");
    setShowModal(true);
  };

  const openEdit = (asset: ManualAsset) => {
    setEditingAsset(asset);
    setForm({
      name: asset.name,
      symbol: asset.symbol,
      quantity: asset.quantity,
      price: asset.price,
      category: asset.category as ManualAssetCategory,
      notes: asset.notes,
      include_in_total: asset.include_in_total,
    });
    setFormError("");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.symbol.trim()) {
      setFormError("Name and symbol are required");
      return;
    }
    try {
      if (editingAsset) {
        await updateManualAsset({ ...form, id: editingAsset.id });
      } else {
        await addManualAsset(form);
      }
      setShowModal(false);
    } catch (e) {
      setFormError(String(e));
    }
  };

  const handleBulkTextChange = (text: string) => {
    setBulkText(text);
    setBulkParsed(parseBulkLines(text));
    setBulkResult(null);
  };

  const handleBulkImport = async () => {
    if (bulkParsed.length === 0) return;
    setBulkImporting(true);
    let added = 0;

    for (const item of bulkParsed) {
      try {
        await addManualAsset({
          name: item.symbol,
          symbol: item.symbol,
          quantity: item.quantity,
          price: 0,
          category: "Token",
          notes: "",
          include_in_total: true,
        });
        added++;
      } catch {
        // skip failures
      }
    }

    setBulkImporting(false);
    setBulkResult(added);
    if (added > 0) {
      setBulkText("");
      setBulkParsed([]);
    }
  };

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case "Token": return "bg-terracotta-50 text-terracotta-600";
      case "Stablecoin": return "bg-sage-50 text-sage-600";
      case "Exchange balance": return "bg-blue-50 text-blue-600";
      case "Cash": return "bg-gold-50 text-gold-500";
      default: return "bg-charcoal-50 text-charcoal-500";
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Manual Assets</h1>
          <p className="text-sm text-charcoal-400 mt-1">
            Track off-chain and unsupported assets
          </p>
          <p className="text-xs text-charcoal-400 mt-1">
            Prices are auto-refreshed from CoinGecko during Sync (symbol-based). You can still override manually.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setBulkText("");
              setBulkParsed([]);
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
          <button onClick={openAdd} className="btn-primary">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Asset
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Summary */}
      <div className="card">
        <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
          Manual Assets Total
        </p>
        <p className="stat-value mt-1">{formatUSD(totalManualValue)}</p>
        <p className="text-xs text-charcoal-400 mt-1">
          {manualAssets.length} asset{manualAssets.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Assets Grid */}
      {manualAssets.length === 0 ? (
        <div className="card text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-cream-200 flex items-center justify-center">
            <svg className="w-8 h-8 text-charcoal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
            </svg>
          </div>
          <p className="text-charcoal-500 font-medium">No manual assets</p>
          <p className="text-sm text-charcoal-400 mt-1">
            Add exchange balances, stablecoins, or other assets not tracked on-chain
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {manualAssets.map((asset, i) => (
            <div
              key={asset.id}
              className="card-hover animate-slide-up"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cream-200 flex items-center justify-center text-sm font-bold text-charcoal-600">
                    {asset.symbol.slice(0, 3)}
                  </div>
                  <div>
                    <p className="font-medium text-charcoal-800">{asset.name}</p>
                    <p className="text-xs text-charcoal-400">{asset.symbol}</p>
                  </div>
                </div>
                <span className={`badge text-xs ${getCategoryColor(asset.category)}`}>
                  {asset.category}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-charcoal-400">Quantity</p>
                  <p className="font-medium text-charcoal-700 text-sm">
                    {asset.quantity.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-charcoal-400">Price</p>
                  <p className="font-medium text-charcoal-700 text-sm">
                    {formatUSD(asset.price)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-charcoal-400">Value</p>
                  <p className="font-medium text-charcoal-800 text-sm">
                    {formatUSD(asset.quantity * asset.price)}
                  </p>
                </div>
              </div>
              {asset.notes && (
                <p className="text-xs text-charcoal-400 mt-3 italic">
                  {asset.notes}
                </p>
              )}
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-cream-200">
                <span className={`text-xs ${asset.include_in_total ? "text-sage-500" : "text-charcoal-400"}`}>
                  {asset.include_in_total ? "Included in total" : "Excluded"}
                </span>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(asset)} className="btn-ghost text-xs">
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Delete this asset?")) deleteManualAsset(asset.id);
                    }}
                    className="btn-ghost text-xs text-red-500 hover:text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingAsset ? "Edit Asset" : "Add Manual Asset"}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Bitcoin"
                className="input-field"
              />
            </div>
            <div>
              <label className="label">Symbol</label>
              <input
                value={form.symbol}
                onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                placeholder="e.g. BTC"
                className="input-field"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Quantity</label>
              <input
                type="number"
                value={form.quantity || ""}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                placeholder="0"
                className="input-field"
                step="any"
              />
            </div>
            <div>
              <label className="label">Price (USD)</label>
              <input
                type="number"
                value={form.price || ""}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                placeholder="0.00"
                className="input-field"
                step="any"
              />
            </div>
          </div>
          <div>
            <label className="label">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as ManualAssetCategory })}
              className="select-field"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional notes..."
              className="input-field resize-none h-20"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.include_in_total}
              onChange={(e) => setForm({ ...form, include_in_total: e.target.checked })}
              className="w-4 h-4 rounded border-cream-400 text-terracotta-400 focus:ring-terracotta-200"
            />
            <span className="text-sm text-charcoal-600">Include in total portfolio value</span>
          </label>
          {formError && (
            <p className="text-sm text-red-500">{formError}</p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={() => setShowModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleSave} className="btn-primary">
              {editingAsset ? "Save Changes" : "Add Asset"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal
        open={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        title="Bulk Import Assets"
      >
        <div className="space-y-4">
          <div>
            <label className="label">Enter assets, one per line</label>
            <textarea
              value={bulkText}
              onChange={(e) => handleBulkTextChange(e.target.value)}
              placeholder={"BTC 0.5\nETH 10\nUSDT 5000\nSOL 100\n\nAlso works:\n0.5 BTC\nETH: 10\n1000 USDT"}
              className="input-field resize-none h-44 font-mono text-xs leading-relaxed"
              autoFocus
            />
            <p className="text-xs text-charcoal-400 mt-1.5">
              Each line just needs a symbol (letters) and a number. Order and format are flexible.
            </p>
          </div>

          {/* Parsed preview */}
          {bulkParsed.length > 0 && (
            <div className="bg-cream-50 rounded-xl border border-cream-300/60 p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-charcoal-700">
                  Parsed {bulkParsed.length} asset{bulkParsed.length > 1 ? "s" : ""}
                </p>
                <span className="badge-success">{bulkParsed.length} ready</span>
              </div>
              <div className="max-h-40 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-charcoal-400 border-b border-cream-300/60">
                      <th className="text-left py-1.5 font-medium">Symbol</th>
                      <th className="text-right py-1.5 font-medium">Quantity</th>
                      <th className="text-right py-1.5 font-medium text-charcoal-300">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkParsed.map((item, i) => (
                      <tr key={i} className="border-b border-cream-200/60 last:border-0">
                        <td className="py-1.5 font-medium text-charcoal-800 font-mono">
                          {item.symbol}
                        </td>
                        <td className="py-1.5 text-right text-charcoal-600">
                          {item.quantity.toLocaleString()}
                        </td>
                        <td className="py-1.5 text-right text-charcoal-300 truncate max-w-[120px]">
                          {item.raw}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {bulkText.trim() && bulkParsed.length === 0 && (
            <p className="text-sm text-charcoal-400 italic">
              No valid entries detected. Each line needs a symbol (letters) and a number.
            </p>
          )}

          {bulkResult !== null && (
            <div className="bg-sage-50 border border-sage-200 rounded-xl px-4 py-3 text-sm text-sage-600">
              Successfully added {bulkResult} asset{bulkResult !== 1 ? "s" : ""}. You can edit prices individually afterwards.
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={() => setShowBulkModal(false)} className="btn-secondary">
              {bulkResult !== null ? "Done" : "Cancel"}
            </button>
            {bulkResult === null && (
              <button
                onClick={handleBulkImport}
                disabled={bulkParsed.length === 0 || bulkImporting}
                className="btn-primary"
              >
                {bulkImporting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Importing...
                  </>
                ) : (
                  `Import ${bulkParsed.length} Asset${bulkParsed.length !== 1 ? "s" : ""}`
                )}
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

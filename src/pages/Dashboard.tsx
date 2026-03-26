import { useEffect, useMemo, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { usePortfolioStore } from "../stores/portfolioStore";
import SyncButton from "../components/SyncButton";
import TokenPieChart from "../components/charts/TokenPieChart";
import ChainPieChart from "../components/charts/ChainPieChart";
import WalletBarChart from "../components/charts/WalletBarChart";
import { formatUSD, timeAgo } from "../utils/format";

export default function Dashboard() {
  const [showFullLogs, setShowFullLogs] = useState(false);
  const [copied, setCopied] = useState(false);
  const {
    summary,
    tokenAllocation,
    chainAllocation,
    walletAllocation,
    loading,
    syncing,
    syncLogs,
    error,
    fetchAll,
    appendSyncLog,
    clearSyncLogs,
  } = usePortfolioStore();

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;

    listen<string>("sync-progress", (event) => {
      if (active) {
        appendSyncLog(event.payload);
      }
    }).then((fn) => {
      if (active) {
        unlisten = fn;
      }
    });

    return () => {
      active = false;
      if (unlisten) {
        unlisten();
      }
    };
  }, [appendSyncLog]);

  useEffect(() => {
    if (syncing) {
      setShowFullLogs(false);
      setCopied(false);
    }
  }, [syncing]);

  const visibleLogs = useMemo(
    () => (showFullLogs ? syncLogs : syncLogs.slice(-3)),
    [showFullLogs, syncLogs]
  );

  const diagnosticsText = useMemo(() => {
    const lines = [
      `timestamp: ${new Date().toISOString()}`,
      `syncing: ${String(syncing)}`,
      `lastSync: ${summary?.last_sync ?? "none"}`,
      `sourceCount: ${summary?.wallet_count ?? 0}`,
      `chainCount: ${summary?.chain_count ?? 0}`,
      `tokenCount: ${summary?.token_count ?? 0}`,
      `totalValue: ${summary?.total_value ?? 0}`,
      `error: ${error ?? "none"}`,
      "logs:",
      ...syncLogs.map((l) => `- ${l}`),
    ];
    return lines.join("\n");
  }, [syncing, summary, error, syncLogs]);

  const canShowDiagnostics = syncing || syncLogs.length > 0 || Boolean(error);

  const handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(diagnosticsText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="text-sm text-charcoal-400 mt-1">
            {summary?.last_sync
              ? `Last synced ${timeAgo(summary.last_sync)}`
              : "Not synced yet"}
          </p>
        </div>
        <SyncButton showPriceOnlyOption />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="card animate-slide-up" style={{ animationDelay: "0ms" }}>
          <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
            Total Value
          </p>
          <p className="stat-value mt-2">
            {loading ? "..." : formatUSD(summary?.total_value ?? 0)}
          </p>
        </div>
        <div className="card animate-slide-up" style={{ animationDelay: "60ms" }}>
          <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
            Sources
          </p>
          <p className="stat-value mt-2">
            {loading ? "..." : summary?.wallet_count ?? 0}
          </p>
        </div>
        <div className="card animate-slide-up" style={{ animationDelay: "120ms" }}>
          <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
            Tokens
          </p>
          <p className="stat-value mt-2">
            {loading ? "..." : summary?.token_count ?? 0}
          </p>
        </div>
        <div className="card animate-slide-up" style={{ animationDelay: "180ms" }}>
          <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
            Chains
          </p>
          <p className="stat-value mt-2">
            {loading ? "..." : summary?.chain_count ?? 0}
          </p>
        </div>
      </div>

      {canShowDiagnostics && (
        <div className="card bg-terracotta-50 border-terracotta-200 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-5 h-5 border-2 border-terracotta-400 border-t-transparent rounded-full ${
                  syncing ? "animate-spin" : ""
                }`}
              />
              <p className="text-sm text-terracotta-600 font-medium">
                {syncing ? "Syncing portfolio data..." : "Latest sync diagnostics"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearSyncLogs}
                className="text-xs px-2 py-1 rounded border border-terracotta-200 text-terracotta-600 hover:bg-terracotta-100"
              >
                Clear logs
              </button>
              <button
                type="button"
                onClick={() => setShowFullLogs((v) => !v)}
                className="text-xs px-2 py-1 rounded border border-terracotta-200 text-terracotta-600 hover:bg-terracotta-100"
              >
                {showFullLogs ? "Hide details" : "Show details"}
              </button>
              <button
                type="button"
                onClick={handleCopyDiagnostics}
                className="text-xs px-2 py-1 rounded border border-terracotta-200 text-terracotta-600 hover:bg-terracotta-100"
              >
                {copied ? "Copied" : "Copy diagnostics"}
              </button>
            </div>
          </div>
          <div className="max-h-32 overflow-y-auto rounded-lg bg-white/70 border border-terracotta-100 px-3 py-2">
            <div className="space-y-1 text-xs text-charcoal-500 font-mono">
              {visibleLogs.length === 0 && <p>No logs yet...</p>}
              {visibleLogs.map((line, idx) => (
                <p key={`${idx}-${line}`}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card animate-slide-up" style={{ animationDelay: "200ms" }}>
          <h3 className="section-title mb-2">Token Allocation</h3>
          <TokenPieChart data={tokenAllocation} />
        </div>
        <div className="card animate-slide-up" style={{ animationDelay: "260ms" }}>
          <h3 className="section-title mb-2">Chain Allocation</h3>
          <ChainPieChart data={chainAllocation} />
        </div>
      </div>

      <div className="card animate-slide-up" style={{ animationDelay: "320ms" }}>
        <h3 className="section-title mb-2">Holdings by source</h3>
        <WalletBarChart data={walletAllocation} />
      </div>
    </div>
  );
}

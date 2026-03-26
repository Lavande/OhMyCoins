import { useEffect } from "react";
import { usePortfolioStore } from "../stores/portfolioStore";
import TokenPieChart from "../components/charts/TokenPieChart";
import ChainPieChart from "../components/charts/ChainPieChart";
import WalletBarChart from "../components/charts/WalletBarChart";
import { formatUSD } from "../utils/format";

export default function Analytics() {
  const {
    tokenAllocation,
    chainAllocation,
    walletAllocation,
    summary,
    fetchAll,
  } = usePortfolioStore();

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const topToken = tokenAllocation[0];
  const topChain = chainAllocation[0];
  const totalValue = summary?.total_value ?? 0;

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div>
        <h1 className="page-title">Analytics</h1>
        <p className="text-sm text-charcoal-400 mt-1">
          Visualize your portfolio distribution
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card animate-slide-up" style={{ animationDelay: "0ms" }}>
          <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
            Largest Token
          </p>
          <p className="text-xl font-display font-bold text-charcoal-800 mt-1.5">
            {topToken?.symbol ?? "—"}
          </p>
          <p className="text-sm text-charcoal-400 mt-0.5">
            {topToken
              ? `${formatUSD(topToken.value)} (${totalValue > 0 ? ((topToken.value / totalValue) * 100).toFixed(1) : 0}%)`
              : "No data"}
          </p>
        </div>
        <div className="card animate-slide-up" style={{ animationDelay: "60ms" }}>
          <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
            Top Chain
          </p>
          <p className="text-xl font-display font-bold text-charcoal-800 mt-1.5">
            {topChain?.chain_name ?? "—"}
          </p>
          <p className="text-sm text-charcoal-400 mt-0.5">
            {topChain
              ? `${formatUSD(topChain.value)} (${totalValue > 0 ? ((topChain.value / totalValue) * 100).toFixed(1) : 0}%)`
              : "No data"}
          </p>
        </div>
        <div className="card animate-slide-up" style={{ animationDelay: "120ms" }}>
          <p className="text-xs font-medium text-charcoal-400 uppercase tracking-wider">
            Diversification
          </p>
          <p className="text-xl font-display font-bold text-charcoal-800 mt-1.5">
            {tokenAllocation.length} tokens
          </p>
          <p className="text-sm text-charcoal-400 mt-0.5">
            across {chainAllocation.length} chain{chainAllocation.length !== 1 ? "s" : ""}{" "}
            &middot; {walletAllocation.length} source
            {walletAllocation.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card animate-slide-up" style={{ animationDelay: "160ms" }}>
          <h3 className="section-title mb-2">Token Allocation</h3>
          <TokenPieChart data={tokenAllocation} />
        </div>
        <div className="card animate-slide-up" style={{ animationDelay: "220ms" }}>
          <h3 className="section-title mb-2">Chain Allocation</h3>
          <ChainPieChart data={chainAllocation} />
        </div>
      </div>

      <div className="card animate-slide-up" style={{ animationDelay: "280ms" }}>
        <h3 className="section-title mb-2">Holdings by source</h3>
        <WalletBarChart data={walletAllocation} />
      </div>

      {/* Token Breakdown Table */}
      {tokenAllocation.length > 0 && (
        <div className="card animate-slide-up" style={{ animationDelay: "340ms" }}>
          <h3 className="section-title mb-4">Token Breakdown</h3>
          <div className="space-y-2">
            {tokenAllocation.map((token, i) => {
              const pct = totalValue > 0 ? (token.value / totalValue) * 100 : 0;
              return (
                <div key={token.symbol} className="flex items-center gap-4">
                  <span className="text-sm font-medium text-charcoal-700 w-16">
                    {token.symbol}
                  </span>
                  <div className="flex-1 h-3 bg-cream-200 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(pct, 0.5)}%`,
                        backgroundColor: `hsl(${(i * 37) % 360}, 55%, 55%)`,
                        animationDelay: `${i * 50}ms`,
                      }}
                    />
                  </div>
                  <span className="text-xs text-charcoal-500 w-12 text-right">
                    {pct.toFixed(1)}%
                  </span>
                  <span className="text-sm font-medium text-charcoal-800 w-24 text-right">
                    {formatUSD(token.value)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

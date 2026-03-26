import { useEffect, useState, useMemo } from "react";
import { usePortfolioStore } from "../stores/portfolioStore";
import SyncButton from "../components/SyncButton";
import { formatUSD, formatBalance, getChainColor } from "../utils/format";

type SortKey = "value" | "balance" | "price" | "symbol";
type SortDir = "asc" | "desc";

export default function Assets() {
  const { tokenAssets, loading, fetchTokenAssets } = usePortfolioStore();
  const [search, setSearch] = useState("");
  const [chainFilter, setChainFilter] = useState("");
  const [walletFilter, setWalletFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("value");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  useEffect(() => {
    fetchTokenAssets();
  }, [fetchTokenAssets]);

  const uniqueChains = useMemo(
    () => [...new Set(tokenAssets.map((a) => a.chain_name).filter(Boolean))],
    [tokenAssets]
  );

  const uniqueWallets = useMemo(
    () => [...new Set(tokenAssets.map((a) => a.wallet_label).filter(Boolean))],
    [tokenAssets]
  );

  const filtered = useMemo(() => {
    let items = [...tokenAssets];

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (a) =>
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q)
      );
    }
    if (chainFilter) {
      items = items.filter((a) => a.chain_name === chainFilter);
    }
    if (walletFilter) {
      items = items.filter((a) => a.wallet_label === walletFilter);
    }

    items.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "value":
          cmp = a.value - b.value;
          break;
        case "balance":
          cmp = a.balance - b.balance;
          break;
        case "price":
          cmp = a.price - b.price;
          break;
        case "symbol":
          cmp = a.symbol.localeCompare(b.symbol);
          break;
      }
      return sortDir === "desc" ? -cmp : cmp;
    });

    return items;
  }, [tokenAssets, search, chainFilter, walletFilter, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === "desc" ? "asc" : "desc");
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const SortIcon = ({ active, dir }: { active: boolean; dir: SortDir }) => (
    <svg
      className={`w-3.5 h-3.5 inline ml-1 transition-colors ${
        active ? "text-terracotta-400" : "text-charcoal-300"
      }`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      {dir === "desc" ? (
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
      ) : (
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
      )}
    </svg>
  );

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Assets</h1>
          <p className="text-sm text-charcoal-400 mt-1">
            {filtered.length} tokens across your wallets
          </p>
        </div>
        <SyncButton />
      </div>

      {/* Filters */}
      <div className="card flex items-center gap-4">
        <div className="flex-1 relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
            />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tokens..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={chainFilter}
          onChange={(e) => setChainFilter(e.target.value)}
          className="select-field w-40"
        >
          <option value="">All Chains</option>
          {uniqueChains.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={walletFilter}
          onChange={(e) => setWalletFilter(e.target.value)}
          className="select-field w-40"
        >
          <option value="">All Wallets</option>
          {uniqueWallets.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-terracotta-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-charcoal-400 text-sm">
              {tokenAssets.length === 0
                ? "No assets yet. Sync your portfolio to get started."
                : "No matching tokens found."}
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-cream-300/60 bg-cream-50/50">
                <th className="text-left px-6 py-3 font-medium text-charcoal-500 text-xs uppercase tracking-wider">
                  <button onClick={() => handleSort("symbol")} className="hover:text-charcoal-700">
                    Token
                    <SortIcon active={sortKey === "symbol"} dir={sortDir} />
                  </button>
                </th>
                <th className="text-left px-4 py-3 font-medium text-charcoal-500 text-xs uppercase tracking-wider">
                  Chain
                </th>
                <th className="text-left px-4 py-3 font-medium text-charcoal-500 text-xs uppercase tracking-wider">
                  Wallet
                </th>
                <th className="text-right px-4 py-3 font-medium text-charcoal-500 text-xs uppercase tracking-wider">
                  <button onClick={() => handleSort("balance")} className="hover:text-charcoal-700">
                    Balance
                    <SortIcon active={sortKey === "balance"} dir={sortDir} />
                  </button>
                </th>
                <th className="text-right px-4 py-3 font-medium text-charcoal-500 text-xs uppercase tracking-wider">
                  <button onClick={() => handleSort("price")} className="hover:text-charcoal-700">
                    Price
                    <SortIcon active={sortKey === "price"} dir={sortDir} />
                  </button>
                </th>
                <th className="text-right px-6 py-3 font-medium text-charcoal-500 text-xs uppercase tracking-wider">
                  <button onClick={() => handleSort("value")} className="hover:text-charcoal-700">
                    Value
                    <SortIcon active={sortKey === "value"} dir={sortDir} />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((asset, i) => (
                <tr
                  key={asset.id}
                  className="border-b border-cream-200/60 last:border-b-0 hover:bg-cream-50/50 transition-colors"
                >
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-cream-200 flex items-center justify-center text-xs font-bold text-charcoal-600">
                        {asset.symbol.slice(0, 3)}
                      </div>
                      <div>
                        <p className="font-medium text-charcoal-800">
                          {asset.symbol}
                        </p>
                        <p className="text-xs text-charcoal-400 truncate max-w-[120px]">
                          {asset.name}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="badge text-xs" style={{
                      backgroundColor: `${getChainColor(asset.chain_name || "")}15`,
                      color: getChainColor(asset.chain_name || ""),
                    }}>
                      {asset.chain_name}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-charcoal-500 text-xs">
                    {asset.wallet_label}
                  </td>
                  <td className="px-4 py-3.5 text-right text-charcoal-700 font-mono text-xs">
                    {formatBalance(asset.balance)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-charcoal-500 text-xs">
                    {formatUSD(asset.price)}
                  </td>
                  <td className="px-6 py-3.5 text-right font-medium text-charcoal-800">
                    {formatUSD(asset.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

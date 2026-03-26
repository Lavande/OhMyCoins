import { useEffect, useRef, useState } from "react";
import { usePortfolioStore } from "../stores/portfolioStore";

type Props = {
  /** Split button with menu (e.g. price-only sync). Default: single full-sync button. */
  showPriceOnlyOption?: boolean;
};

export default function SyncButton({ showPriceOnlyOption = false }: Props) {
  const { syncing, syncPortfolio, syncPricesOnly } = usePortfolioStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);

  const spinClass = syncing ? "animate-spin" : "";

  const syncIcon = (
    <svg
      className={`w-4 h-4 ${spinClass}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182M20.015 4.356v4.992"
      />
    </svg>
  );

  if (!showPriceOnlyOption) {
    return (
      <button
        type="button"
        onClick={syncPortfolio}
        disabled={syncing}
        className="btn-primary"
      >
        {syncIcon}
        {syncing ? "Syncing..." : "Sync"}
      </button>
    );
  }

  return (
    <div ref={wrapRef} className="relative inline-flex rounded-xl shadow-soft">
      <button
        type="button"
        onClick={() => {
          setMenuOpen(false);
          void syncPortfolio();
        }}
        disabled={syncing}
        className="btn-primary rounded-r-none pr-3 border-r border-white/25"
      >
        {syncIcon}
        {syncing ? "Syncing..." : "Sync"}
      </button>
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        disabled={syncing}
        onClick={() => setMenuOpen((o) => !o)}
        className="btn-primary rounded-l-none pl-2 pr-2.5 min-w-[2.25rem]"
        title="More sync options"
      >
        <svg
          className={`w-4 h-4 transition-transform ${menuOpen ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {menuOpen && !syncing && (
        <div
          className="absolute right-0 top-full mt-1 z-50 min-w-[13rem] py-1 rounded-xl bg-white border border-cream-300/80 shadow-card text-left"
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            className="w-full text-left px-4 py-2.5 text-sm text-charcoal-700 hover:bg-cream-100 transition-colors"
            onClick={() => {
              setMenuOpen(false);
              void syncPricesOnly();
            }}
          >
            <span className="font-medium block">Sync prices only</span>
            <span className="text-xs text-charcoal-400 mt-0.5 block">
              Update USD prices; no on-chain balance fetch
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

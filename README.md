# OhMyCoins

A local-first desktop crypto portfolio tracker built with [Tauri 2](https://v2.tauri.app). It aggregates EVM wallet balances across several chains, combines them with manually entered holdings, and shows totals and allocation charts. Data lives in a SQLite database on your machine.

### Screenshots (macOS)

**Dashboard** — totals, token/chain allocation, and holdings by source.

![OhMyCoins Dashboard](public/screenshots/dashboard.png)

**Assets** — searchable token table with chain and wallet filters.

![OhMyCoins Assets](public/screenshots/assets.png)

## Features

- **Multi-wallet EVM tracking** — Add multiple addresses; sync pulls token balances via Alchemy across enabled chains.
- **Supported chains** — Ethereum, Arbitrum, Optimism, Base, and Polygon (toggle per chain in Settings).
- **USD pricing** — Quotes from CoinMarketCap when an API key is set; sync can refresh prices without re-fetching on-chain balances.
- **Dashboard** — Total value, source/token/chain counts, token and chain pie charts, and a bar chart of value by wallet label.
- **Assets & manual entries** — Browse synced token lines; add off-chain or exchange-style positions under Manual so they roll into totals and charts.
- **Analytics** — Same allocation views plus quick stats (largest token, top chain, diversification summary).
- **Privacy** — Read-only: paste public addresses only; no private keys. No cloud account required for the app itself.

## Tech Stack

| Layer | Choice |
|--------|--------|
| Desktop shell | Tauri 2 (Rust) |
| UI | React 18, TypeScript, React Router |
| State | Zustand |
| Charts | ECharts (`echarts-for-react`) |
| Styling | Tailwind CSS |
| Local DB | SQLite via `rusqlite` |

## API Providers

| Provider | Role |
|----------|------|
| [Alchemy](https://dashboard.alchemy.com) | Multi-chain JSON-RPC / token balances for your wallets |
| [CoinMarketCap](https://coinmarketcap.com/api/) | USD (and related) quotes for tokens; optional API key in Settings |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) 18+
- [Rust](https://rustup.rs) stable
- [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS

### Install

```bash
npm install
```

### Development (desktop app)

```bash
npm run tauri dev
```

This starts the Vite dev server and opens the native window.

### Build

```bash
npm run tauri build
```

## Configuration

1. Create an Alchemy app and copy an API key from [dashboard.alchemy.com](https://dashboard.alchemy.com).
2. (Recommended) Add a [CoinMarketCap API](https://coinmarketcap.com/api/) key for reliable USD pricing.
3. In the app, open **Settings**, paste the keys, choose refresh and small-balance options, and enable the chains you use.
4. Add wallets under **Wallets** with optional labels.
5. Use **Sync** on the Dashboard (full sync or “Sync prices only” from the split button menu).

## License

MIT

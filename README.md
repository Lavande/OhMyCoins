# OhMyCoins

A local-first, open-source desktop crypto portfolio tracker built with Tauri 2. Aggregates multi-wallet EVM assets across chains and visualizes them with clean charts.

## Features

- Track multiple EVM wallet addresses across Ethereum, Arbitrum, Optimism, Base, and Polygon
- Real-time token balance and price fetching
- Asset distribution charts (by token, chain, and wallet)
- Manual asset tracking for off-chain holdings
- Local SQLite database — your data stays on your machine
- Read-only, privacy-first — no private keys needed

## Tech Stack

- **Desktop**: Tauri 2 (Rust)
- **Frontend**: React + TypeScript
- **State**: Zustand
- **Charts**: ECharts
- **Styling**: Tailwind CSS
- **Database**: SQLite (via rusqlite)

## API Providers

| Provider | Purpose | Cost |
|----------|---------|------|
| [Alchemy](https://dashboard.alchemy.com) | Wallet balance fetching | Free tier (300M compute units/month) |
| [CoinGecko](https://www.coingecko.com) | Token price data | Free (no API key required) |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) >= 18
- [Rust](https://rustup.rs) >= 1.70
- Tauri 2 system dependencies ([see docs](https://v2.tauri.app/start/prerequisites/))

### Setup

```bash
npm install
```

### Development

```bash
npm run tauri dev
```

### Build

```bash
npm run tauri build
```

## Configuration

1. Get a free Alchemy API key from [dashboard.alchemy.com](https://dashboard.alchemy.com)
2. Open the app and go to **Settings**
3. Paste your API key
4. Add wallet addresses in **Wallets**
5. Click **Sync** on the Dashboard

## License

MIT

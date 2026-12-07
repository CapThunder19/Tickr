<div align="center">

<a href="https://www.youtube.com/watch?v=LwUOVWbXjVw"><img src="docs/banner.jpg" alt="Tickr demo video" width="100%"></a>

# Tickr

**Every trader gets a ticker.**

Prediction markets on real perpetuals traders. Back them if you believe, fade them if you don't.<br>
Their on-chain PnL decides who wins.

[![Live demo](https://img.shields.io/badge/demo-tickr--beta.vercel.app-3dff9a?style=for-the-badge&labelColor=0b0a1a)](https://tickr-beta.vercel.app)
[![Watch the demo](https://img.shields.io/badge/▶%20watch-demo%20video-ff4f8b?style=for-the-badge&logo=youtube&logoColor=white&labelColor=0b0a1a)](https://www.youtube.com/watch?v=LwUOVWbXjVw)
[![Solana](https://img.shields.io/badge/Solana-devnet-b26bff?style=for-the-badge&logo=solana&logoColor=white&labelColor=0b0a1a)](https://solana.com)
[![pm-AMM](https://img.shields.io/badge/priced%20by-pm--AMM-3fd8ff?style=for-the-badge&labelColor=0b0a1a)](https://predict-pm-amm.dev)
[![License: MIT](https://img.shields.io/badge/license-MIT-ffcf3f?style=for-the-badge&labelColor=0b0a1a)](LICENSE)

[Live demo](https://tickr-beta.vercel.app) · [Demo video](https://www.youtube.com/watch?v=LwUOVWbXjVw) · [How it works](#how-it-works) · [Why the pm-AMM](#why-the-pm-amm) · [Run it locally](#getting-started)

</div>

---

## Overview

Tickr turns traders on [Phoenix](https://phoenix.trade), Solana's fully on-chain perpetuals exchange, into players in a prediction market. Each round asks one question about one trader:

> **Will this trader be in profit when the round closes?**

You buy **YES** to back them or **NO** to fade them. Prices come from the [pm-AMM](https://predict-pm-amm.dev), and every round is settled from Phoenix's published PnL. A weekly championship puts the top players in one multi-outcome market, and every trader can be shared as a Solana Blink so anyone can bet straight from a post on X.

Built for the Solana Foundation **Perps and Prediction Markets** hackathon, December 2026.

<div align="center">
  <img src="docs/screenshots/arena.jpg" alt="The Tickr arena: podium of top Phoenix traders" width="100%">
  <sub>The arena: live Phoenix traders ranked by PnL, each with a ticker, tier and level.</sub>
</div>

## The problem

Trader reputation in crypto runs on screenshots. PnL cards are cropped, cherry-picked or fabricated, and copy-trading platforms only show a track record after the fact. Nobody has a live, money-backed signal of whether a trader has an edge *right now*.

Phoenix settles every fill on chain, so every trader's PnL is public. Tickr puts a price on it:

| Who | What they get |
|---|---|
| **Spectators** | Live markets on the best traders on Phoenix, like fantasy sports for trading |
| **Traders** | A way to back themselves with a stake anyone can verify on chain |
| **Followers** | A hedge: fade the trader you copy in case they have a bad week |

The YES price becomes something that didn't exist before: the crowd's real-time estimate of a trader's edge.

## Screenshots

<table>
  <tr>
    <td width="62%"><img src="docs/screenshots/player.jpg" alt="Player page"></td>
    <td width="38%"><img src="docs/screenshots/trade-panel.jpg" alt="Back / Fade trade panel"></td>
  </tr>
  <tr>
    <td><sub><b>Player page.</b> Equity, PnL across periods, 30-day chart, round rules and match history.</sub></td>
    <td><sub><b>Back or fade.</b> Live quotes that mirror the on-chain pm-AMM math, fee included.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/championship.jpg" alt="Weekly championship"></td>
    <td><img src="docs/screenshots/player-card.jpg" alt="Player card"></td>
  </tr>
  <tr>
    <td><sub><b>Weekly Championship.</b> One pm-AMM group market, one leg per player, one winner.</sub></td>
    <td><sub><b>Player card.</b> Pixel avatar from the wallet, rarity tier, level, stats and a live Back/Fade meter.</sub></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    A[Phoenix leaderboard<br/>public PnL] --> B[Keeper opens market<br/>name = TKR:wallet:PnL at open]
    B --> C[Users back / fade<br/>pm-AMM swaps]
    C --> D[Round closes]
    D --> E[Keeper settles<br/>PnL now vs at open]
    E --> F[Receipt published<br/>winners claim 1:1]
```

1. **Open.** The keeper picks traders from the Phoenix leaderboard (by 7-day PnL, accounts over $1,000) and opens one binary pm-AMM market per trader. The trader's lifetime PnL at that moment is written into the market's on-chain name:

   ```
   TKR:TEY5zgBjT247DQ5n9EiHrLmHW6TZmxRFRqLqGf4FQNQ:30137248
       └──────────── Phoenix wallet ─────────────┘ └ PnL at open, in cents
   ```

   The starting line is fixed at creation and anyone can read it from the market account.

2. **Trade.** Users buy YES (back) or NO (fade) with USDC. The pm-AMM always quotes a price, so there is no order matching and no need for a market maker on every trader.

3. **Settle.** After close, the keeper waits for a Phoenix snapshot taken *after* the deadline, compares the trader's lifetime PnL with the opening figure and resolves YES if it rose, NO otherwise. Each settlement is appended to [`data/receipts.jsonl`](data/receipts.jsonl) with both PnL figures, the snapshot time and the resolve transaction.

4. **Claim.** Winning tokens redeem 1:1 for USDC.

**What counts as PnL:** Phoenix's own published lifetime PnL, realized plus unrealized, net of trading fees and funding. Deposits and withdrawals don't change it, so moving collateral can't swing a market.

## Why the pm-AMM

The pm-AMM ([Paradigm, 2024](https://www.paradigm.xyz/2024/11/pm-amm)) models an outcome as the sign of a quantity that moves like Brownian motion, and prices YES as

$$P(\text{YES}) = \Phi\left(\frac{y - x}{L\sqrt{T - t}}\right)$$

A trader's PnL over a fixed window is exactly that kind of quantity. It drifts with every fill and funding payment, and the only question is which side of zero it finishes on.

| | Order book | LMSR / constant product | **pm-AMM** |
|---|---|---|---|
| Liquidity on hundreds of small markets | Needs a market maker per trader | Always on | **Always on** |
| Behaviour near expiry | Spreads widen unpredictably | Price barely reacts as the outcome firms up | **Liquidity decays as √(T − t), so prices sharpen as the answer becomes known** |
| LP outcome at expiry | n/a | LPs routinely lose most of their deposit | **LPs keep half of initial wealth in expectation** |

Every trader needs their own small market. The pm-AMM is the only one of these designs that gives each of them sensible prices without a market maker behind it.

## Trust and manipulation

A market on a person invites the obvious question: can the trader throw the result?

- **Depth is small relative to the trader.** Seed liquidity sits far below leaderboard account sizes, so losing real money on purpose costs more than a thin NO position pays.
- **Self-stake is public.** A trader's YES holdings are read from their own wallet and shown on their page as *skin in the game*.
- **Opening terms are on chain.** The opening PnL is part of the market account, written at creation.
- **Settlement is reproducible.** Every resolution has a receipt with both PnL figures and the Phoenix snapshot it used. PnL can also be recomputed independently from Phoenix fill and funding events.

Resolution is signed by the keeper key, because that is how pm-AMM markets resolve today. Moving it to an on-chain verifier is on the roadmap.

## Verified on devnet

The full market lifecycle has run end to end on Solana devnet:

| Step | Result | Transaction |
|---|---|---|
| Open | Market on `$G1ET` with opening PnL `$587,027.66` written on chain | [view](https://solscan.io/tx/4qZZptHAd7HAiPH7HYLvaPe6YCbMxfryzUWA9RVRCgyThzP5LY6z2JkNPKXAvQEcj4L6xxToSPffPUgjWohFH13r?cluster=devnet) |
| Trade | YES and NO buys filled within 0.5% of the off-chain quote | |
| Settle | Trader closed at `$532,656.21` (−$54,371), market resolved **NO** | [view](https://solscan.io/tx/57dQHKapcUjet6j1Xjjcj96Kxu6V8ktyQDiRexnCRJdTG9uh7UzhsJm76ES9EQgaHWB7CpDH2skquvRCvnRVKQiu?cluster=devnet) |
| Claim | Winning NO tokens redeemed 1:1 for USDC | |

Receipt: [`data/receipts.jsonl`](data/receipts.jsonl)

## Features

| | |
|---|---|
| **Arena** | The Phoenix leaderboard by 24h, 7d or 30d PnL as a podium and a roster of player cards |
| **Player cards** | Pixel avatar generated from the wallet, rarity tier from lifetime PnL (Common → Legendary), level from account size, stat bars and a live Back/Fade meter |
| **Player pages** | Equity, PnL by period, 30-day chart, green-day streak, round rules, W/L match history and the trader's own stake |
| **Back / Fade** | Buy, sell and claim with Phantom, Solflare or Backpack via Wallet Standard |
| **Weekly Championship** | One pm-AMM group market with a leg per player; the biggest PnL gain over the week wins |
| **Blinks** | Every `/t/<wallet>` link unfurls on X into Back and Fade buttons for that trader's live round |
| **Keeper** | CLI that opens rounds and championships, settles them and writes receipts, on demand or on a loop |

## Architecture

```mermaid
flowchart TB
    subgraph Client["Next.js app (Vercel)"]
        UI[Arena · Player pages · Trade panel]
        API["/api/traders · /api/trader · /api/markets · /api/league"]
        BL["/api/actions · actions.json (Blinks)"]
    end
    subgraph Offchain
        PX[(Phoenix API<br/>leaderboard + PnL)]
        KP[Keeper CLI]
    end
    subgraph Solana
        PM[(pm-AMM program<br/>GV1FMG…N16y)]
    end
    UI --> API
    API --> PX
    API --> PM
    UI -- swaps / claims --> PM
    BL -- unsigned tx --> PM
    KP --> PX
    KP -- open / resolve --> PM
```

```
src/
  app/
    page.tsx                         arena
    t/[pubkey]/                      player page
    how-it-works/                    rulebook
    api/traders                      top traders from the Phoenix leaderboard
    api/trader/[pubkey]              one trader + daily PnL history
    api/markets                      Tickr markets read from the pm-AMM program
    api/league                       current and past weekly championships
    api/actions/trader/[pubkey]      Solana Action (Blink) for a trader
    actions.json                     Blink URL mapping
  components/                        trade panel, player cards, podium, championship, chart
  lib/
    phoenix.ts                       Phoenix API client with an in-memory leaderboard cache
    markets.ts                       market naming, decoding and listing
    league.ts                        weekly championship group markets
    curve.ts                         off-chain pm-AMM pricing and swap quotes
    game.ts                          tiers, levels, stats and pixel avatars
    config.ts                        cluster, program and mint configuration
scripts/
  keeper.ts                          init · status · open · league · resolve · run
  board.ts                           print the leaderboard and open markets
data/
  receipts.jsonl                     settlement log
```

**Stack:** Next.js 16 · React 19 · Tailwind CSS 4 · TypeScript · `@solana/web3.js` · `@pm-amm/sdk` · `@solana/actions` · Solana wallet adapter

**Program:** pm-AMM `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (same address on devnet and mainnet)

## Getting started

**Requirements:** Node 20+ and pnpm.

```bash
git clone https://github.com/CapThunder19/Tickr.git
cd Tickr
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_CLUSTER` | `devnet` (mock USDC) or `mainnet-beta` (USDC) |
| `NEXT_PUBLIC_RPC_URL` | RPC endpoint. Defaults to the public endpoint for the cluster |
| `NEXT_PUBLIC_TICKR_AUTHORITY` | Public key of the keeper. Only markets it created are listed |
| `KEEPER_KEYPAIR` | Path to the keeper keypair. Defaults to `.keys/keeper.json` |

### Running the keeper

```bash
pnpm keeper init                                 # create a keeper key (devnet: also claims mock USDC)
pnpm keeper status                               # balances and open markets
pnpm keeper open --count 8 --hours 24 --seed 25  # open daily rounds for the top traders
pnpm keeper league --size 8 --days 7 --seed 10   # open the weekly championship
pnpm keeper resolve                              # settle every expired round and championship
pnpm keeper run --every 10                       # settle and reopen on a loop
pnpm board week                                  # top traders and current markets
```

On devnet the keeper needs a little SOL for rent and fees (about 0.05 SOL per market) from [faucet.solana.com](https://faucet.solana.com). The pm-AMM faucet supplies mock USDC.

### Trying it as a player

1. Switch Phantom or Solflare to **devnet**.
2. Claim mock USDC from the pm-AMM faucet: `POST https://pm-amm-devnet.vercel.app/api/faucet` with `{"wallet": "<your address>"}`.
3. Open any player with a live round on [tickr-beta.vercel.app](https://tickr-beta.vercel.app) and back or fade them.

## Roadmap

- [x] Daily rounds on Phoenix traders, settled from published PnL
- [x] Weekly Championship as a pm-AMM group market
- [x] Blinks for every trader
- [ ] **Opt-in trader profiles.** Traders claim their ticker with their Phoenix wallet, lock a self-stake and earn a share of creator fees
- [ ] **Copy and hedge.** Follow a trader through Phoenix's delegated trading authority and hedge with NO on their market in one step
- [ ] **Trustless settlement.** Recompute PnL from Phoenix fill and funding events and resolve through an on-chain verifier
- [ ] **Mainnet launch** with real USDC

## Acknowledgements

Everything in this repository was written during the hackathon. It builds on:

- [pm-AMM](https://github.com/sparkfun-labs/pm-amm) program and SDK (MIT). `src/lib/curve.ts` adapts the team's published quote helpers.
- [Phoenix](https://docs.phoenix.trade) public trader and leaderboard API.
- [Solana Actions](https://solana.com/docs/advanced/actions) for Blinks.

## License

[MIT](LICENSE)

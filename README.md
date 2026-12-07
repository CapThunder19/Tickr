# Tickr

**Every trader gets a ticker.**

Tickr is a prediction market on the performance of real perpetuals traders. Each market asks one question about one trader on [Phoenix](https://phoenix.trade): *will they be in profit when the market closes?* You back the traders you believe in and fade the ones you don't. Markets are priced by the [pm-AMM](https://predict-pm-amm.dev) and settled from Phoenix's published PnL.

**Live demo:** [tickr-beta.vercel.app](https://tickr-beta.vercel.app) (Solana devnet)

Built for the Solana Foundation *Perps and Prediction Markets* hackathon (December 2026).

---

## Why

Trader reputation in crypto runs on screenshots. PnL cards are cropped, cherry-picked or fake, and copy-trading platforms show you a track record after the fact. There is no live, money-backed signal of whether a trader actually has an edge right now.

Phoenix is a fully on-chain order book, so every trader's PnL is public. Tickr puts a price on it:

- **Spectators** get a live market on the best traders on Phoenix, like fantasy sports for trading.
- **Traders** can back themselves from their own wallet. That stake is read from the chain and shown on their page, so conviction can't be faked.
- **Followers** of a trader can fade them to hedge a bad week.

The YES price becomes something that didn't exist before: the crowd's real-time estimate of a trader's edge.

## How it works

```
 Phoenix leaderboard ──► keeper opens market ──► users back / fade ──► market closes ──► keeper settles
   (public PnL)          name = TKR:<wallet>:<PnL at open>   (pm-AMM swaps)         (PnL now vs at open)
```

1. **Open.** The keeper picks traders from the Phoenix leaderboard (by 7-day PnL, accounts over $1,000) and opens one binary pm-AMM market per trader. The trader's lifetime PnL at that moment is encoded in the market name on chain:

   ```
   TKR:5FiG1F2BMEFzt1qH4FF1qdTsRo5NagK7tMELCKLCEXxh:28652269
   ```

   The starting line is fixed at creation and can be read by anyone from the market account.

2. **Trade.** Users buy YES (back) or NO (fade) with USDC. Prices come from the pm-AMM curve, so there is always liquidity and no counterparty matching.

3. **Settle.** After the market closes, the keeper waits for a Phoenix snapshot taken *after* the close, compares the trader's lifetime PnL with the opening figure and resolves YES if it went up, NO otherwise. Each settlement is appended to [`data/receipts.jsonl`](data/receipts.jsonl) with both PnL figures, the Phoenix snapshot time and the resolve transaction.

4. **Claim.** Winning tokens redeem 1:1 for USDC.

### What counts as PnL

Phoenix's own published lifetime PnL: realized plus unrealized, net of trading fees and funding. Deposits and withdrawals don't change it, so moving collateral in or out can't swing a market.

## Why the pm-AMM

The pm-AMM ([Paradigm, 2024](https://www.paradigm.xyz/2024/11/pm-amm)) assumes the outcome is the sign of a quantity that moves like Brownian motion and prices YES as `Φ((y − x) / L√(T − t))`.

A trader's PnL over a fixed window is exactly that kind of quantity. It drifts with every fill and funding payment, and the question is only which side of zero it ends on. That makes trader markets an unusually good fit:

| | Order book | LMSR / constant product | pm-AMM |
|---|---|---|---|
| Liquidity on long-tail markets | Needs market makers per trader | Always on | Always on |
| Behaviour near expiry | Spreads widen unpredictably | Price barely moves as the outcome firms up | Liquidity decays as √(T − t), so prices sharpen as the answer becomes known |
| LP outcome at expiry | n/a | LPs routinely lose most of their deposit | LPs keep half of initial wealth in expectation |

Hundreds of traders each need their own small market. The pm-AMM is the only design here that gives every one of them sensible prices without a market maker behind each.

## Manipulation and trust

A market on a person invites the obvious question: can the trader throw the result?

- **Depth is small relative to the trader.** Seed liquidity is set far below the account sizes on the leaderboard, so losing real trading money on purpose costs more than a thin NO position can pay.
- **Self-stake is public.** A trader's YES holdings are read from their own wallet and shown on their page.
- **Opening terms are on chain.** The opening PnL is part of the market account, written at creation.
- **Settlement is reproducible.** Every resolution has a receipt with both PnL figures and the Phoenix snapshot it used. PnL can also be recomputed independently from Phoenix fill and funding events on chain.

Resolution is signed by the keeper key, since that is how pm-AMM markets resolve today. Moving that to an on-chain verifier is on the roadmap.

## Features

Tickr plays like an arcade game on top of real trading data.

- **Arena:** the Phoenix leaderboard by 24h, 7d or 30d PnL as a podium and a roster of player cards. Each card shows a pixel avatar generated from the wallet, a rarity tier from lifetime PnL (Common, Rare, Epic, Legendary), a level from account size, stat bars and a live Back/Fade meter.
- **Weekly Championship:** one pm-AMM group market with a leg per player. Exactly one leg wins: the player whose PnL grows the most over the week. Each leg name carries the player's wallet and opening PnL on chain, like single markets.
- **Player pages:** equity, PnL across periods, a 30-day PnL chart, green-day streak, round rules, a W/L match history and the trader's own stake ("skin in the game").
- **Back / Fade:** buy and sell outcome tokens with any Solana wallet (Phantom, Solflare, Backpack) via Wallet Standard. Quotes mirror the on-chain math, fee included.
- **Blinks:** every trader has a Solana Action at `/t/<wallet>`, so a link posted on X unfurls into Back and Fade buttons for that trader's current market.
- **Keeper:** a CLI that opens markets, settles them and writes receipts. It can run on a loop.

## Architecture

```
src/
  app/
    page.tsx                         league
    t/[pubkey]/                      trader page
    how-it-works/                    explainer
    api/traders                      top traders from the Phoenix leaderboard
    api/trader/[pubkey]              one trader + daily PnL history
    api/markets                      Tickr markets read from the pm-AMM program
    api/league                       current and past weekly championships
    api/actions/trader/[pubkey]      Solana Action (Blink) for a trader
    actions.json                     Blink URL mapping
  components/                        trade panel, PnL chart, wallet providers
  lib/
    phoenix.ts                       Phoenix API client with an in-memory leaderboard cache
    markets.ts                       market naming, decoding and listing
    league.ts                        weekly championship group markets
    game.ts                          tiers, levels, stats and pixel avatars
    curve.ts                         off-chain pm-AMM pricing and swap quotes
    config.ts                        cluster, program and mint configuration
scripts/
  keeper.ts                          open, resolve, run
  board.ts                           print the leaderboard and open markets
data/
  receipts.jsonl                     settlement log
```

Stack: Next.js 16, React 19, Tailwind CSS 4, `@solana/web3.js`, `@pm-amm/sdk`, `@solana/actions`, Solana wallet adapter.

On-chain program: pm-AMM `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (same address on devnet and mainnet).

## Getting started

Requirements: Node 20+ and pnpm.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000.

### Environment

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_CLUSTER` | `devnet` (mock USDC) or `mainnet-beta` (USDC) |
| `NEXT_PUBLIC_RPC_URL` | RPC endpoint. Defaults to the public endpoint for the cluster. |
| `NEXT_PUBLIC_TICKR_AUTHORITY` | Public key of the keeper. Only markets it created are listed. |
| `KEEPER_KEYPAIR` | Path to the keeper keypair. Defaults to `.keys/keeper.json`. |

### Running the keeper

```bash
pnpm keeper init                               # create a keeper key (devnet: also claims mock USDC)
pnpm keeper status                             # balances and open markets
pnpm keeper open --count 5 --hours 24 --seed 25
pnpm keeper league --size 8 --days 7 --seed 10  # open the weekly championship
pnpm keeper resolve                            # settle every expired market
pnpm keeper run --every 10                     # settle and reopen on a loop
pnpm board week                                # top traders and current markets
```

On devnet the keeper needs a little SOL for rent and fees (about 0.05 SOL per market) from [faucet.solana.com](https://faucet.solana.com). The pm-AMM faucet supplies the mock USDC.

## Roadmap

- **Opt-in trader profiles.** Traders claim their ticker by signing with their Phoenix wallet, lock a self-stake and earn a share of the creator fees on their market.
- **Copy and hedge.** Follow a trader through Phoenix's delegated trading authority and hedge the position with NO on their market in one step.
- **Trustless settlement.** Recompute PnL from Phoenix fill and funding events and resolve through an on-chain verifier instead of a keeper key.

## Built during the hackathon

Everything in this repository was written during the hackathon window. Open-source work it relies on:

- [pm-AMM](https://github.com/sparkfun-labs/pm-amm) program and SDK (MIT). `src/lib/curve.ts` adapts the team's published quote helpers.
- [Phoenix](https://docs.phoenix.trade) public trader and leaderboard API.

## License

MIT

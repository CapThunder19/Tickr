import Link from "next/link";

export const metadata = { title: "How to play — Tickr" };

const steps = [
  {
    title: "A round opens on a real trader",
    body: "Every day the keeper picks traders from the Phoenix leaderboard and opens one market each: will this trader be in profit when the market closes? The trader's lifetime PnL at that moment is written into the market's name on chain, so the starting line can't be moved later.",
  },
  {
    title: "You back or fade",
    body: "Buy YES if you think they'll finish up, NO if you think they won't. Prices come from the pm-AMM, so there is always someone to trade with and the price is the crowd's live estimate of the trader's edge.",
  },
  {
    title: "The trader can put skin in the game",
    body: "A trader who backs themselves holds YES from their own Phoenix wallet. That stake is read straight from the chain and shown on their page. It can't be faked with a screenshot.",
  },
  {
    title: "The final whistle: settled from Phoenix",
    body: "When the market closes the keeper waits for a Phoenix snapshot taken after the close, compares PnL to the opening figure and settles YES or NO. Each settlement is logged with both numbers and the transaction, so anyone can re-check it.",
  },
];

const faq = [
  {
    q: "Why the pm-AMM and not an order book?",
    a: "A trader's PnL over a fixed window drifts like a random walk, which is the case the pm-AMM was designed for. Liquidity shrinks as the market nears expiry, so late trades move the price the way you'd expect when the outcome is nearly known, and liquidity providers aren't wiped out at close the way they are on a constant-product pool.",
  },
  {
    q: "Can a trader lose on purpose to win a NO bet?",
    a: "They could try, so market depth is kept small next to the trader's account, and any self-stake they put on YES is public. Throwing a day on purpose costs more in real trading losses than a thin market can pay out.",
  },
  {
    q: "What counts as PnL?",
    a: "Phoenix's own published lifetime PnL: realized and unrealized, net of fees and funding. Deposits and withdrawals don't change it, so moving money in or out can't swing a market.",
  },
  {
    q: "Who earns the fees?",
    a: "Each trade pays a 2% fee on the USDC side. Half goes to the pm-AMM protocol and half to the market creator, which is Tickr.",
  },
];

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-3xl space-y-14">
      <section className="space-y-4">
        <p className="pixel text-sm uppercase tracking-widest text-violet">Rulebook</p>
        <h1 className="pixel text-5xl">How to play</h1>
        <p className="text-lg text-dim">
          Tickr turns Phoenix traders into players. Every round asks one question with a clear,
          checkable answer: will this player finish green?
        </p>
      </section>

      <ol className="space-y-6">
        {steps.map((s, i) => (
          <li key={s.title} className="card flex gap-5 p-5">
            <span className="pixel grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-up/15 text-lg text-up">
              {i + 1}
            </span>
            <div>
              <h2 className="pixel text-lg">{s.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-dim">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="space-y-4">
        <h2 className="pixel text-3xl">FAQ</h2>
        <dl className="card divide-y divide-line">
          {faq.map((f) => (
            <div key={f.q} className="p-5">
              <dt className="font-medium">{f.q}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-dim">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Link href="/" className="btn h-12 bg-up px-6">
        Enter the arena
      </Link>
    </div>
  );
}

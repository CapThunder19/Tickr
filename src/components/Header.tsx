"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { CLUSTER } from "@/lib/config";

// The wallet button reads window on mount; rendering it on the server causes a
// hydration mismatch.
const WalletButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false },
);

export default function Header() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-up text-sm font-bold text-black">
            T
          </span>
          <span className="text-lg font-semibold tracking-tight">Tickr</span>
          {CLUSTER === "devnet" && (
            <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase text-dim">
              devnet
            </span>
          )}
        </Link>
        <nav className="flex items-center gap-6 text-sm text-dim">
          <Link href="/" className="hover:text-fg">
            League
          </Link>
          <Link href="/how-it-works" className="hover:text-fg">
            How it works
          </Link>
          <WalletButton />
        </nav>
      </div>
    </header>
  );
}

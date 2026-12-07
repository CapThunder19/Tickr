"use client";

import Link from "next/link";
import { Suspense } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { CLUSTER } from "@/lib/config";

// The wallet button reads window on mount; rendering it on the server causes a
// hydration mismatch.
const WalletButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false },
);

const NAV = [
  { href: "/", label: "Arena" },
  { href: "/how-it-works", label: "How to play" },
];

export default function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="pixel grid h-8 w-8 place-items-center rounded-lg bg-up text-lg text-bg shadow-[0_0_20px_-4px_var(--color-up)]">
            T
          </span>
          <span className="pixel text-2xl tracking-wide">TICKR</span>
          {CLUSTER === "devnet" && (
            <span className="pixel rounded border border-violet/60 px-1.5 text-[10px] uppercase text-violet">
              devnet
            </span>
          )}
        </Link>
        <nav className="flex items-center gap-1 sm:gap-4">
          <Suspense fallback={null}>
            <NavLinks />
          </Suspense>
          <WalletButton />
        </nav>
      </div>
    </header>
  );
}

function NavLinks() {
  const path = usePathname();
  return (
    <>
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          className={`pixel hidden rounded-md px-2 py-1 text-sm uppercase sm:block ${
            path === n.href ? "text-up" : "text-dim hover:text-fg"
          }`}
        >
          {n.label}
        </Link>
      ))}
    </>
  );
}

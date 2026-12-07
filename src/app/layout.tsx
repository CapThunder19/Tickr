import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Providers from "@/components/Providers";
import Header from "@/components/Header";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Tickr — every trader gets a ticker",
  description:
    "Prediction markets on real Phoenix perp traders. Back them if you believe, fade them if you don't.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Providers>
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">{children}</main>
          <footer className="border-t border-line py-6 text-center text-xs text-dim">
            Trader data from Phoenix. Markets run on the pm-AMM program on Solana.
          </footer>
        </Providers>
      </body>
    </html>
  );
}

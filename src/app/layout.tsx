import type { Metadata } from "next";
import { Geist, Geist_Mono, Pixelify_Sans } from "next/font/google";
import Providers from "@/components/Providers";
import Header from "@/components/Header";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const pixel = Pixelify_Sans({ variable: "--font-pixel", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Tickr — every trader gets a ticker",
  description:
    "Pick a player, back them or fade them. Prediction markets on real Phoenix perp traders, priced by the pm-AMM on Solana.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${pixel.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Providers>
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">{children}</main>
          <footer className="border-t border-line py-6 text-center text-xs text-dim">
            Player stats from Phoenix · Markets on the pm-AMM · Built on Solana
          </footer>
        </Providers>
      </body>
    </html>
  );
}

import { PublicKey } from "@solana/web3.js";

export type Cluster = "devnet" | "mainnet-beta";

export const CLUSTER: Cluster =
  process.env.NEXT_PUBLIC_CLUSTER === "mainnet-beta" ? "mainnet-beta" : "devnet";

export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ??
  (CLUSTER === "devnet" ? "https://api.devnet.solana.com" : "https://api.mainnet-beta.solana.com");

export const PM_AMM_PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");

const COLLATERAL = {
  devnet: "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ",
  "mainnet-beta": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
} as const;

export const COLLATERAL_MINT = new PublicKey(COLLATERAL[CLUSTER]);
export const COLLATERAL_SYMBOL = CLUSTER === "devnet" ? "mUSDC" : "USDC";

// Only markets opened by this key are listed. Set it to the keeper's public key.
export const TICKR_AUTHORITY = process.env.NEXT_PUBLIC_TICKR_AUTHORITY
  ? new PublicKey(process.env.NEXT_PUBLIC_TICKR_AUTHORITY)
  : null;

export const PHOENIX_API = "https://perp-api.phoenix.trade";

export function explorerTx(sig: string) {
  const suffix = CLUSTER === "devnet" ? "?cluster=devnet" : "";
  return `https://solscan.io/tx/${sig}${suffix}`;
}

export function explorerAccount(address: string) {
  const suffix = CLUSTER === "devnet" ? "?cluster=devnet" : "";
  return `https://solscan.io/account/${address}${suffix}`;
}

import fs from "node:fs";
import path from "node:path";
import { Connection, Keypair } from "@solana/web3.js";
import { AnchorProvider, Wallet } from "@anchor-lang/core";
import { PmAmmClient } from "@pm-amm/sdk";
import { COLLATERAL_MINT, PM_AMM_PROGRAM_ID, RPC_URL } from "../../src/lib/config";

export const KEY_PATH = process.env.KEEPER_KEYPAIR ?? path.resolve(".keys/keeper.json");

export function loadKeypair(): Keypair {
  if (!fs.existsSync(KEY_PATH)) {
    throw new Error(`No keeper key at ${KEY_PATH}. Run: pnpm keeper init`);
  }
  const secret = JSON.parse(fs.readFileSync(KEY_PATH, "utf8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

export function keeperClient(kp = loadKeypair()) {
  const connection = new Connection(RPC_URL, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" });
  return PmAmmClient.fromProvider(provider, PM_AMM_PROGRAM_ID, COLLATERAL_MINT);
}

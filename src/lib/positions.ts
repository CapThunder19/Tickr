import { Connection, PublicKey } from "@solana/web3.js";

// Token balance of `owner` for `mint`, whichever token program issued it.
export async function tokenBalance(connection: Connection, owner: PublicKey, mint: PublicKey) {
  const res = await connection.getParsedTokenAccountsByOwner(owner, { mint });
  return res.value.reduce(
    (sum, a) => sum + Number(a.account.data.parsed.info.tokenAmount.uiAmount ?? 0),
    0,
  );
}

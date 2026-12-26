const crypto = require("crypto");
const StellarSdk = require("@stellar/stellar-sdk");
const { splitAmount } = require("./split");

const HORIZON_TESTNET = "https://horizon-testnet.stellar.org";
const FRIENDBOT = "https://friendbot.stellar.org";

// Horizon via this network occasionally drops sockets; retry transient failures.
async function fetchRetry(url, opts = {}, tries = 6) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fetch(url, { ...opts, signal: AbortSignal.timeout(60000) }); }
    catch (e) { last = e; await new Promise(r => setTimeout(r, 1000 * (i + 1))); }
  }
  throw last;
}
function invoiceHash(invoice) {
  // Canonical JSON (sorted keys) -> sha256, used as the tx memo hash so the
  // on-chain payment is bound to the off-chain invoice without leaking it.
  const canon = JSON.stringify(invoice, Object.keys(invoice).sort());
  return crypto.createHash("sha256").update(canon).digest();
}

async function fundTestnet(publicKey) {
  const res = await fetchRetry(`${FRIENDBOT}/?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) throw new Error(`friendbot failed: HTTP ${res.status}`);
  return res.json();
}

// One atomic Stellar transaction paying every recipient their share.
// If any leg fails, none settle — no partial splits.
async function paySplit({ secret, invoice, recipients, network = "testnet" }) {
  if (network !== "testnet") throw new Error("OrbitReceipt demo is testnet-only by design");
  const source = StellarSdk.Keypair.fromSecret(secret);
  const amounts = splitAmount(invoice.totalXlm, recipients.map(r => r.shareBps));
  const acctRes = await fetchRetry(`${HORIZON_TESTNET}/accounts/${source.publicKey()}`);
  if (!acctRes.ok) throw new Error(`loadAccount HTTP ${acctRes.status}`);
  const acctJson = await acctRes.json();
  const account = new StellarSdk.Account(source.publicKey(), acctJson.sequence);
  const builder = new StellarSdk.TransactionBuilder(account, {
    fee: "10000", networkPassphrase: StellarSdk.Networks.TESTNET,
  });
  recipients.forEach((r, i) => {
    if (!StellarSdk.StrKey.isValidEd25519PublicKey(r.address)) throw new Error(`invalid address: ${r.address}`);
    builder.addOperation(StellarSdk.Operation.payment({
      destination: r.address, asset: StellarSdk.Asset.native(), amount: amounts[i],
    }));
  });
  const tx = builder
    .addMemo(StellarSdk.Memo.hash(invoiceHash(invoice).toString("hex")))
    .setTimeout(120).build();
  tx.sign(source);
  // Submit via fetch instead of server.submitTransaction: the SDK HTTP client
  // timed out at 60s against Horizon testnet in our 26 Dec 2026 runs while a
  // plain POST of the same signed XDR returned in ~4s.
  const res = await fetchRetry(`${HORIZON_TESTNET}/transactions`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ tx: tx.toXDR() }),
  });
  const result = await res.json();
  if (!res.ok || !result.successful) throw new Error(`submit failed: ${JSON.stringify(result.extras?.result_codes || result)}`);
  return { hash: result.hash, ledger: result.ledger, amounts, memoHash: invoiceHash(invoice).toString("hex") };
}

// Anyone can verify a receipt: fetch the tx from Horizon and check that its
// payment operations and memo hash match the invoice they were given.
async function verifyReceipt(hash, invoice, recipients) {
  const get = async (path) => {
    const res = await fetchRetry(`${HORIZON_TESTNET}${path}`);
    if (!res.ok) throw new Error(`Horizon GET ${path}: HTTP ${res.status}`);
    return res.json();
  };
  const tx = await get(`/transactions/${hash}`);
  const ops = await get(`/transactions/${hash}/operations?limit=100`);
  const payments = ops._embedded.records.filter(o => o.type === "payment");
  const amounts = splitAmount(invoice.totalXlm, recipients.map(r => r.shareBps));
  const legsOk = recipients.every((r, i) =>
    payments.some(p => p.to === r.address && p.amount === Number(amounts[i]).toFixed(7) && p.asset_type === "native"));
  const memoOk = tx.memo_type === "hash" &&
    Buffer.from(tx.memo, "base64").toString("hex") === invoiceHash(invoice).toString("hex");
  return { successful: tx.successful, ledger: tx.ledger, legsOk, memoOk, payments: payments.length };
}
module.exports = { fundTestnet, paySplit, verifyReceipt, invoiceHash, HORIZON_TESTNET };

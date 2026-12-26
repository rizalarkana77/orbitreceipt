// End-to-end testnet demo: fresh keypairs -> friendbot -> atomic split -> verify.
// Secrets are written to .secrets.local.json (gitignored), never printed.
const fs = require("fs"), path = require("path");
const StellarSdk = require("@stellar/stellar-sdk");
const { fundTestnet, paySplit, verifyReceipt } = require("./orbitreceipt");
(async () => {
  const payer = StellarSdk.Keypair.random();
  const creator = StellarSdk.Keypair.random();
  const platform = StellarSdk.Keypair.random();
  console.log("payer   ", payer.publicKey());
  console.log("creator ", creator.publicKey());
  console.log("platform", platform.publicKey());
  fs.writeFileSync(path.join(__dirname, "..", ".secrets.local.json"),
    JSON.stringify({ payer: payer.secret(), creator: creator.secret(), platform: platform.secret() }, null, 2), { mode: 0o600 });
  await fundTestnet(payer.publicKey());
  await fundTestnet(creator.publicKey());
  await fundTestnet(platform.publicKey());
  console.log("friendbot funded all three testnet accounts");
  const invoice = { id: "INV-2026-001", item: "Design commission", totalXlm: "10", currency: "XLM" };
  const recipients = [
    { name: "creator", address: creator.publicKey(), shareBps: 7000 },
    { name: "platform", address: platform.publicKey(), shareBps: 3000 },
  ];
  const paid = await paySplit({ secret: payer.secret(), invoice, recipients });
  console.log("split tx hash:", paid.hash, "ledger:", paid.ledger, "amounts:", paid.amounts.join(" + "), "XLM");
  const check = await verifyReceipt(paid.hash, invoice, recipients);
  console.log("verify:", JSON.stringify(check));
  if (!check.successful || !check.legsOk || !check.memoOk) process.exit(1);
  const record = { network: "testnet", invoice, recipients, payer: payer.publicKey(), ...paid, verify: check, at: new Date().toISOString() };
  fs.writeFileSync(path.join(__dirname, "..", "receipt.json"), JSON.stringify(record, null, 2));
  fs.writeFileSync(path.join(__dirname, "..", ".secrets.local.json"),
    JSON.stringify({ payer: payer.secret(), creator: creator.secret(), platform: platform.secret() }, null, 2), { mode: 0o600 });
  console.log("wrote receipt.json (public) and .secrets.local.json (gitignored)");
})().catch(e => { console.error(e.response?.data?.extras?.result_codes || e.message); process.exit(1); });

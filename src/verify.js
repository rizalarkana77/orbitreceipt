// Usage: node src/verify.js [txHash]  (defaults to receipt.json)
const fs = require("fs"), path = require("path");
const { verifyReceipt } = require("./orbitreceipt");
(async () => {
  const r = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "receipt.json"), "utf8"));
  const hash = process.argv[2] || r.hash;
  console.log(hash, JSON.stringify(await verifyReceipt(hash, r.invoice, r.recipients)));
})().catch(e => { console.error(e.message); process.exit(1); });

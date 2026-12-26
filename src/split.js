// Exact split of an XLM amount into stroops (1 XLM = 10^7 stroops).
// Percentages are basis points summing to 10000. Remainder stroops go to
// the first recipients in order, so the parts always sum to the total.
function toStroops(xlm) {
  const s = String(xlm).trim();
  if (!/^\d+(\.\d{1,7})?$/.test(s)) throw new Error(`invalid XLM amount: ${xlm}`);
  const [whole, frac = ""] = s.split(".");
  return BigInt(whole) * 10000000n + BigInt(frac.padEnd(7, "0"));
}
function fromStroops(stroops) {
  const v = BigInt(stroops);
  const whole = v / 10000000n, frac = (v % 10000000n).toString().padStart(7, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}
function splitAmount(totalXlm, sharesBps) {
  if (!Array.isArray(sharesBps) || sharesBps.length === 0) throw new Error("shares required");
  if (sharesBps.some(b => !Number.isInteger(b) || b <= 0)) throw new Error("shares must be positive integers (bps)");
  const sum = sharesBps.reduce((a, b) => a + b, 0);
  if (sum !== 10000) throw new Error(`shares must sum to 10000 bps, got ${sum}`);
  const total = toStroops(totalXlm);
  const parts = sharesBps.map(b => (total * BigInt(b)) / 10000n);
  let remainder = total - parts.reduce((a, b) => a + b, 0n);
  for (let i = 0; remainder > 0n; i = (i + 1) % parts.length) { parts[i] += 1n; remainder -= 1n; }
  return parts.map(fromStroops);
}
module.exports = { toStroops, fromStroops, splitAmount };

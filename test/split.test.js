const { test } = require("node:test");
const assert = require("node:assert");
const { splitAmount, toStroops } = require("../src/split");
test("70/30 split of 10 XLM", () => assert.deepStrictEqual(splitAmount("10", [7000, 3000]), ["7", "3"]));
test("parts always sum to total (odd stroops)", () => {
  for (const [total, shares] of [["0.0000003", [3333, 3333, 3334]], ["123.4567891", [1, 9999]], ["1", [3333, 3333, 3334]]]) {
    const parts = splitAmount(total, shares);
    assert.strictEqual(parts.reduce((a, p) => a + toStroops(p), 0n), toStroops(total));
  }
});
test("rejects shares not summing to 10000", () => assert.throws(() => splitAmount("1", [5000, 4000])));
test("rejects >7 decimal places", () => assert.throws(() => splitAmount("1.00000001", [10000])));

# OrbitReceipt — atomic split payments with verifiable receipts on Stellar

**Who it is for:** freelancers, creators, and small platforms (built with Indonesian
creators in mind) who split a payment — e.g. 70% creator / 30% platform — and need a
receipt both sides can verify without trusting a screenshot or a database.

**What it does**

1. Splits an XLM amount by basis-point shares with exact stroop arithmetic
   (parts always sum to the total; remainder stroops are distributed deterministically).
2. Pays **all recipients in one atomic Stellar transaction** — if any leg fails, none settle.
3. Binds the payment to the off-chain invoice with a **memo hash** (SHA-256 of the
   canonical invoice JSON), so the invoice itself stays private.
4. Lets **anyone verify** a receipt: fetch the tx from Horizon, check every payment
   leg and the memo hash against the invoice they were given.

## On-chain proof (Stellar testnet, 26 Dec 2026)

- Split tx (10 XLM → 7 creator + 3 platform, one transaction):
  `741d62fe6dcd2a23f9d9b9883230956c5b9284b84e61a9dc7ddc5e9d3161155a`
  https://stellar.expert/explorer/testnet/tx/741d62fe6dcd2a23f9d9b9883230956c5b9284b84e61a9dc7ddc5e9d3161155a
- Payer: `GA3TGBQ5TNEFSERCCHIQAK2OEATRZC56CYMW5WCQ2J62B7QQNC4BL4FW`
- Creator (70%): `GBQSR3CX4QF5CWP4T5DF5JMZMC2BK2HMSSYBFZZLOP6P7NABKDJSCKOO`
- Platform (30%): `GC63ZWFNGGFFRAZQL26AS7PNBLD54EDG4IRZFF6M75PFEHXSZR4OTXEQ`
- Full record: [`receipt.json`](receipt.json) · verify result:
  `{"successful":true,"ledger":6451070,"legsOk":true,"memoOk":true,"payments":2}`

## How to run

```sh
npm install
npm test          # unit tests for the exact split arithmetic
npm run verify    # re-verify the testnet receipt above against Horizon
npm run demo      # fresh keypairs -> friendbot -> new atomic split -> verify
npx serve .       # static page showing the receipt (public/index.html)
```

No environment variables, no secrets in the repo. `npm run demo` writes the fresh
testnet secrets to `.secrets.local.json` (gitignored, mode 600) and overwrites
`receipt.json` with the new run. Testnet only by design — `paySplit` refuses
any other network.

## Honest limitations

- Native XLM only (no trustline assets like USDC yet — same code path, asset param).
- Invoice canonicalisation is sorted-key JSON; nested objects need a canonicaliser.
- Horizon access uses plain `fetch` with retries: the SDK HTTP client timed out at
  60s against Horizon testnet in our runs while a direct POST returned in ~4s.

Built during Stellar Hacks: Full Orbit (submission period 14–29 Dec 2026).
MIT license. Author: Rizal Arkana (GitHub: rizalarkana77).

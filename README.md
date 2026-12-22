# Sable

Sable is a one-job private crew payment sheet for studios on BNB Chain using Anoma. It is not a payroll system.

A client pays **Studio North** one public invoice. The studio then pays the crew who actually did the work (motion, engineering, design). The client deposit stays public and auditable. Individual contractor rates and studio margin do not.

---

## The Problem (Subtraction Attack)

On BNB Chain, ordinary USDT transfers leave a transparent trail:

1. Client sends **14,100 USDT** to Studio North.
2. Studio North sends **4,200 USDT** to Motion, **6,100 USDT** to Engineering, and **3,800 USDT** to Design.

Anyone with BscScan can subtract those transfers and recover every rate permanently. Those rates follow contractors into future negotiations, let coworkers compare deals they were never shown, and expose studio margin.

---

## Privacy Model in Plain Language

### What is public
- Client name and job title
- Studio name
- Total USDT amount deposited into the AnomaPay pool
- Deposit timestamp, pool address, and BNB Chain transaction hash

### What is private
- Individual crew rates and roles
- Headcount on the job
- Studio margin between the invoice and crew payouts
- Links between jobs (each job uses a fresh one-job Anoma pay address so old receipts cannot be correlated)

### How the seam works
1. **Rate sealing (before any money moves):** Each crew member generates a fresh, job-specific Anoma address (`anoma1q...`) and seals their agreed rate with a random blinding salt. Sable stores a Keccak-256 commitment. The studio can pay against that commitment but cannot rewrite it.
2. **Single client deposit:** The client deposits one invoice total into the AnomaPay pool via Permit2. The shareable public job page (`#/public/:publicPageId`) shows only that deposit.
3. **Selective-disclosure receipt:** When the studio pays against a sealed commitment, the worker gets a receipt stating whether they were **Paid in full** or **Paid short**. The actual dollar amount stays hidden until the worker explicitly chooses to reveal it. **Sharing the receipt link (`#/receipt/:jobId/:workerId`) does not share the rate.**

### What Sable explicitly does not do
- It does **not** make the studio anonymous. The client deposit is public.
- It does **not** file taxes, run recurring payroll, or replace contracts.
- Sealing a rate and opening a receipt are **not** the same as moving money. The studio wallet still has to sign every deposit and payout.

---

## Data Model

Defined in `src/types/sable.ts`:

- `Job`: `id`, `title`, `client`, `studioName`, `totalExpected`, `depositTx`, `depositedAt`, `status`, `publicPageId`, `poolAddress`, `currency`, `publicScopeNote`
- `SealedRate`: `jobId`, `workerId`, `commitment`, `anomaAddress`, `salt`, `sealedAmount`, `sealedAt`, `signatureHash`
- `Receipt`: `jobId`, `workerId`, `paidInFull`, `paidAmount`, `revealedAmount?`, `proof`, `nullifier`, `txHash`, `anomaAddress`, `commitment`, `issuedAt`

---

## Anoma SDK Adapter (Mock Mode)

`src/lib/anoma.ts` implements a clean mock adapter so the full workflow can be demoed without live Anoma credentials while performing real cryptographic Keccak-256 hashing via **Viem**:

- `generateJobPayAddress(jobId, workerId)` — creates an unlinkable job-specific address
- `createRateCommitment({ jobId, workerId, anomaAddress, amount, salt })` — Keccak-256 binding commitment
- `buildPermit2DepositMessage(...)` — formats the client Permit2 deposit payload for wallet signing
- `issueSelectiveDisclosureReceipt(...)` — compares payout against the sealed rate (`paidInFull`), creates a nullifier and proof envelope, and leaves `revealedAmount` undefined by default
- `verifyReceiptIntegrity(receipt, sealedRate)` — independently verifies commitment, nullifier, and Anoma address in the browser

To connect live credentials, replace those four functions inside `src/lib/anoma.ts` with calls to the AnomaPay SDK targeting your BNB Chain deployment.

---

## Wallet Integration

`src/lib/wallet.ts` uses **Viem** to connect injected EIP-1193 wallets on BNB Smart Chain (`56`) or BNB Testnet (`97`). When no browser wallet is available, a clearly labeled **Demo wallet (mock mode)** is provided so every signing step works immediately.

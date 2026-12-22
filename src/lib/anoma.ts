import { keccak256, encodePacked, toHex, stringToBytes } from 'viem';
import type { Receipt, SealedRate } from '../types/sable';

/**
 * Sable Anoma SDK Adapter (Mock Mode)
 *
 * Mirrors the four AnomaPay operations Sable relies on:
 *  1. generateJobPayAddress  -> fresh, uncorrelated one-job shielded address
 *  2. createRateCommitment   -> cryptographic binding commitment (Keccak-256)
 *  3. depositToAnomaPayPool  -> single public client Permit2-style pool deposit
 *  4. payAgainstCommitment   -> shielded payout + selective-disclosure receipt
 *
 * In production, replace each implementation with @anoma/sdk bindings using
 * the studio's AnomaPay pool deployment on BNB Chain.
 */

export const ANOMA_PAY_POOL_BSC = '0x9A0e4C10000000000000000000000000An0ma9a7'
  .toLowerCase()
  .replace(/[^0-9a-fx]/g, '0')
  .slice(0, 42);

export function formatPoolAddress(): string {
  return '0x9a0e4c18b41d0f22c91a7740be21c8400338fa92';
}

function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(bytes);
}

/**
 * Generates a fresh, job-specific Anoma shielded pay address.
 * Because a fresh nonce is mixed into the derivation, two jobs for the same
 * worker produce unlinkable addresses so old receipts cannot be correlated.
 */
export function generateJobPayAddress(jobId: string, workerId: string, nonce?: string): string {
  const effectiveNonce = nonce ?? randomHex(12);
  const digest = keccak256(
    encodePacked(
      ['string', 'string', 'string', 'string'],
      ['sable.anoma.addr.v1', jobId, workerId, effectiveNonce]
    )
  );
  // Bech32-like shielded address prefix for clear domain recognition
  return `anoma1q${digest.slice(2, 42)}`;
}

/**
 * Generates a fresh 16-byte blinding salt for a worker's rate commitment.
 */
export function generateSalt(): string {
  return randomHex(16);
}

/**
 * Computes a binding rate commitment using Keccak-256.
 * Only someone knowing (amount, salt) can open the commitment.
 */
export function createRateCommitment(params: {
  jobId: string;
  workerId: string;
  anomaAddress: string;
  amount: number;
  salt: string;
}): string {
  const normalizedAmount = Math.round(params.amount * 100); // cents precision integer
  return keccak256(
    encodePacked(
      ['string', 'string', 'string', 'string', 'uint256', 'string'],
      [
        'sable.commitment.v1',
        params.jobId,
        params.workerId,
        params.anomaAddress,
        BigInt(Math.max(0, normalizedAmount)),
        params.salt,
      ]
    )
  );
}

/**
 * Produces a mock signature hash representing a worker sealing their rate
 * or a studio authorizing a shielded payment.
 */
export function createMockSignatureHash(payload: string): string {
  return keccak256(toHex(stringToBytes(`sable.sig.v1:${payload}:${Date.now()}`)));
}

/**
 * Simulates a single public client deposit into the AnomaPay pool via Permit2.
 * Returns the BSC transaction hash and timestamp.
 */
export function buildPermit2DepositMessage(params: {
  jobId: string;
  client: string;
  amount: number;
  poolAddress: string;
}): string {
  return [
    'Sable · AnomaPay Single-Job Deposit (Permit2)',
    `Job ID: ${params.jobId}`,
    `Client: ${params.client}`,
    `Amount: ${params.amount.toLocaleString('en-US')} USDT`,
    `Pool: ${params.poolAddress}`,
    'Network: BNB Chain (56)',
    'Note: Crew identities and rates are excluded from this public deposit.',
  ].join('\n');
}

export function createDepositTxHash(params: {
  jobId: string;
  client: string;
  amount: number;
  signerAddress: string;
}): string {
  return keccak256(
    encodePacked(
      ['string', 'string', 'string', 'uint256', 'string', 'uint256'],
      [
        'sable.deposit.v1',
        params.jobId,
        params.client,
        BigInt(Math.round(params.amount * 100)),
        params.signerAddress,
        BigInt(Date.now()),
      ]
    )
  );
}

/**
 * Executes a shielded payout against a worker's sealed rate commitment and
 * produces a selective-disclosure receipt.
 *
 * The receipt states `paidInFull` honestly against the sealed commitment.
 * `revealedAmount` starts undefined so sharing the receipt link never
 * leaks the rate.
 */
export function issueSelectiveDisclosureReceipt(params: {
  jobId: string;
  sealedRate: SealedRate;
  paidAmount: number;
  signerAddress: string;
}): Receipt {
  const paidInFull = params.paidAmount >= params.sealedRate.sealedAmount;
  const issuedAt = new Date().toISOString();

  const nullifier = keccak256(
    encodePacked(
      ['string', 'string', 'string', 'string'],
      ['sable.nullifier.v1', params.jobId, params.sealedRate.workerId, params.sealedRate.commitment]
    )
  );

  const txHash = keccak256(
    encodePacked(
      ['string', 'string', 'string', 'uint256', 'uint256'],
      [
        'sable.payout.v1',
        params.jobId,
        nullifier,
        BigInt(Math.round(params.paidAmount * 100)),
        BigInt(Date.now()),
      ]
    )
  );

  const proof = keccak256(
    encodePacked(
      ['string', 'string', 'string', 'string', 'string', 'string'],
      [
        'sable.zk.receipt.v1',
        params.sealedRate.commitment,
        nullifier,
        paidInFull ? 'FULL' : 'SHORT',
        params.signerAddress,
        issuedAt,
      ]
    )
  );

  return {
    jobId: params.jobId,
    workerId: params.sealedRate.workerId,
    paidInFull,
    paidAmount: params.paidAmount,
    revealedAmount: undefined,
    proof,
    nullifier,
    txHash,
    anomaAddress: params.sealedRate.anomaAddress,
    commitment: params.sealedRate.commitment,
    issuedAt,
  };
}

/**
 * Independently verifies that a sealed rate matches its stored commitment hash
 * and that a receipt binds cleanly to that exact commitment + nullifier.
 */
export function verifyReceiptIntegrity(
  receipt: Receipt,
  sealedRate?: SealedRate
): {
  commitmentMatches: boolean;
  nullifierMatches: boolean;
  addressMatches: boolean;
  recomputedCommitment: string | null;
} {
  if (!sealedRate) {
    return {
      commitmentMatches: false,
      nullifierMatches: false,
      addressMatches: false,
      recomputedCommitment: null,
    };
  }

  const recomputedCommitment = createRateCommitment({
    jobId: sealedRate.jobId,
    workerId: sealedRate.workerId,
    anomaAddress: sealedRate.anomaAddress,
    amount: sealedRate.sealedAmount,
    salt: sealedRate.salt,
  });

  const expectedNullifier = keccak256(
    encodePacked(
      ['string', 'string', 'string', 'string'],
      ['sable.nullifier.v1', receipt.jobId, receipt.workerId, sealedRate.commitment]
    )
  );

  return {
    commitmentMatches:
      recomputedCommitment === sealedRate.commitment && receipt.commitment === sealedRate.commitment,
    nullifierMatches: receipt.nullifier === expectedNullifier,
    addressMatches: receipt.anomaAddress === sealedRate.anomaAddress,
    recomputedCommitment,
  };
}

export function truncateHash(value: string, head = 8, tail = 6): string {
  if (!value || value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

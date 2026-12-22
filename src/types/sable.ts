export type JobStatus = 'draft' | 'sealing' | 'deposited' | 'settled';

export interface Job {
  id: string;
  title: string;
  client: string;
  studioName: string;
  totalExpected: number;
  depositTx: string | null;
  depositedAt: string | null;
  status: JobStatus;
  publicPageId: string;
  poolAddress: string;
  currency: 'USDT';
  createdAt: string;
  updatedAt: string;
  /** Optional client-facing scope note shown on public page */
  publicScopeNote: string;
}

export interface CrewSlot {
  id: string;
  jobId: string;
  role: string;
  displayName: string;
  /** Private planning estimate used to prefill mock flows; never shown on public page */
  plannedRate: number;
  /** Public-chain wallet address shown only in the ordinary USDT leak comparison */
  ordinaryBscAddress: string;
}

export interface SealedRate {
  jobId: string;
  workerId: string;
  commitment: string;
  anomaAddress: string;
  /** Worker's private blinding salt */
  salt: string;
  /** Worker's sealed rate in whole USDT; kept inside worker private vault */
  sealedAmount: number;
  sealedAt: string;
  /** Wallet signature (or mock signature) authorizing the seal */
  signatureHash: string;
}

export interface Receipt {
  jobId: string;
  workerId: string;
  paidInFull: boolean;
  /** Actual amount transferred into the shielded note (never shown until revealed) */
  paidAmount: number;
  /** Present only when the worker explicitly chooses to reveal their amount */
  revealedAmount?: number;
  /** Selective-disclosure proof bundle hash binding payment to the sealed commitment */
  proof: string;
  nullifier: string;
  txHash: string;
  anomaAddress: string;
  commitment: string;
  issuedAt: string;
}

export interface SableState {
  jobs: Job[];
  crew: CrewSlot[];
  sealedRates: SealedRate[];
  receipts: Receipt[];
  mode: 'mock' | 'live';
}

export type WalletMode = 'disconnected' | 'injected' | 'demo';

export interface ConnectedWallet {
  address: string;
  chainId: number;
  chainName: string;
  mode: WalletMode;
}

export type AppRoute =
  | { view: 'studio'; jobId?: string }
  | { view: 'crew'; jobId?: string; workerId?: string }
  | { view: 'public'; publicPageId: string }
  | { view: 'receipt'; jobId: string; workerId: string }
  | { view: 'compare'; jobId?: string };

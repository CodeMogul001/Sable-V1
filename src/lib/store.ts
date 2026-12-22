import type { CrewSlot, Job, Receipt, SableState, SealedRate } from '../types/sable';
import {
  createDepositTxHash,
  createMockSignatureHash,
  createRateCommitment,
  formatPoolAddress,
  generateJobPayAddress,
  issueSelectiveDisclosureReceipt,
} from './anoma';

const STORAGE_KEY = 'sable_studio_state_v2';

export const PRIMARY_JOB_ID = 'job-studio-north-launch';

export function buildSeedState(): SableState {
  const poolAddress = formatPoolAddress();

  const job1Id = PRIMARY_JOB_ID;
  const job2Id = 'job-kestrel-identity';

  const job1: Job = {
    id: job1Id,
    title: 'Studio North Launch Film & Site',
    client: 'Meridian Labs',
    studioName: 'Studio North',
    totalExpected: 14100,
    depositTx: createDepositTxHash({
      jobId: job1Id,
      client: 'Meridian Labs',
      amount: 14100,
      signerAddress: '0x2d8b4100e4a97f31a11c8b0239c5711d4e60a214',
    }),
    depositedAt: '2026-12-18T14:22:00.000Z',
    status: 'deposited',
    publicPageId: job1Id,
    poolAddress,
    currency: 'USDT',
    createdAt: '2026-12-15T09:00:00.000Z',
    updatedAt: '2026-12-19T11:45:00.000Z',
    publicScopeNote:
      'Single invoice settlement for the Studio North launch film, web engineering, and design.',
  };

  const job2: Job = {
    id: job2Id,
    title: 'Kestrel Identity & Spec Microsite',
    client: 'Kestrel Robotics',
    studioName: 'Studio North',
    totalExpected: 18500,
    depositTx: null,
    depositedAt: null,
    status: 'sealing',
    publicPageId: job2Id,
    poolAddress,
    currency: 'USDT',
    createdAt: '2026-12-20T10:15:00.000Z',
    updatedAt: '2026-12-21T16:30:00.000Z',
    publicScopeNote:
      'Brand architecture, hardware launch microsite, and technical documentation design.',
  };

  const crew: CrewSlot[] = [
    {
      id: 'w-motion',
      jobId: job1Id,
      role: 'Motion',
      displayName: 'Maya Chen',
      plannedRate: 4200,
      ordinaryBscAddress: '0x4B1c902a8d11F394b002c618a7D28E11c9307e9A',
    },
    {
      id: 'w-engineering',
      jobId: job1Id,
      role: 'Engineering',
      displayName: 'Tomas Lind',
      plannedRate: 6100,
      ordinaryBscAddress: '0x8F20d319c140e557A612B9e04877C012b5413a0D',
    },
    {
      id: 'w-design',
      jobId: job1Id,
      role: 'Design',
      displayName: 'Ines Duarte',
      plannedRate: 3800,
      ordinaryBscAddress: '0x1C77a0b49280e164F332d79c18a5B2046109c4E2',
    },
    {
      id: 'w-kestrel-eng',
      jobId: job2Id,
      role: 'Engineering',
      displayName: 'Tomas Lind',
      plannedRate: 8500,
      ordinaryBscAddress: '0x8F20d319c140e557A612B9e04877C012b5413a0D',
    },
    {
      id: 'w-kestrel-design',
      jobId: job2Id,
      role: 'Design',
      displayName: 'Nadia Okafor',
      plannedRate: 6200,
      ordinaryBscAddress: '0x6E39f10b7312c884D005a41e92b1C7753218f9B1',
    },
    {
      id: 'w-kestrel-motion',
      jobId: job2Id,
      role: 'Motion',
      displayName: 'Kenji Sato',
      plannedRate: 3800,
      ordinaryBscAddress: '0x3A55b821d409f117E290c33a61d8A4409821d7C6',
    },
  ];

  // Motion is sealed + paid (demonstrates receipt & selective disclosure immediately).
  // Engineering is sealed + unpaid (demonstrates studio paying against commitment without seeing rate).
  // Design starts UNSEALED so a user visiting Crew can immediately enter a rate & click "Generate job address & seal".
  const sealSpecs: Array<{
    jobId: string;
    workerId: string;
    amount: number;
    salt: string;
    nonce: string;
    sealedAt: string;
  }> = [
    {
      jobId: job1Id,
      workerId: 'w-motion',
      amount: 4200,
      salt: '0x9a11e4028f71c033b42a19d07c88e501',
      nonce: '0x110044aa88110044aa881101',
      sealedAt: '2026-12-16T10:12:00.000Z',
    },
    {
      jobId: job1Id,
      workerId: 'w-engineering',
      amount: 6100,
      salt: '0x4b77c8102d94e501a33f88201b66c402',
      nonce: '0x220055bb99220055bb992202',
      sealedAt: '2026-12-16T12:40:00.000Z',
    },
  ];

  const sealedRates: SealedRate[] = sealSpecs.map((spec) => {
    const anomaAddress = generateJobPayAddress(spec.jobId, spec.workerId, spec.nonce);
    const commitment = createRateCommitment({
      jobId: spec.jobId,
      workerId: spec.workerId,
      anomaAddress,
      amount: spec.amount,
      salt: spec.salt,
    });
    return {
      jobId: spec.jobId,
      workerId: spec.workerId,
      anomaAddress,
      salt: spec.salt,
      sealedAmount: spec.amount,
      commitment,
      sealedAt: spec.sealedAt,
      signatureHash: createMockSignatureHash(`${spec.jobId}:${spec.workerId}:${commitment}`),
    };
  });

  const motionSeal = sealedRates[0];
  const motionReceipt: Receipt = {
    ...issueSelectiveDisclosureReceipt({
      jobId: job1Id,
      sealedRate: motionSeal,
      paidAmount: 4200,
      signerAddress: '0x71C4e8A2b9031D5e6F1284c90bA7295E44193d08',
    }),
    issuedAt: '2026-12-19T11:45:00.000Z',
  };

  return {
    jobs: [job1, job2],
    crew,
    sealedRates,
    receipts: [motionReceipt],
    mode: 'mock',
  };
}

export function loadState(): SableState {
  if (typeof window === 'undefined') return buildSeedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as SableState;
    if (!Array.isArray(parsed.jobs) || parsed.jobs.length === 0) {
      return buildSeedState();
    }
    return parsed;
  } catch {
    return buildSeedState();
  }
}

export function saveState(state: SableState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function resetState(): SableState {
  const seed = buildSeedState();
  saveState(seed);
  return seed;
}

export function formatUsdt(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })} · ${d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  })} UTC`;
}

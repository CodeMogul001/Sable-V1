import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import type { CrewSlot, Job, Receipt, SealedRate } from '../types/sable';
import {
  createRateCommitment,
  generateJobPayAddress,
  generateSalt,
  truncateHash,
} from '../lib/anoma';
import { formatTimestamp, formatUsdt } from '../lib/store';
import { Avatar } from './Avatar';
import { CopyButton } from './CopyButton';

interface CrewViewProps {
  jobs: Job[];
  activeJobId: string;
  activeWorkerId: string;
  crew: CrewSlot[];
  sealedRates: SealedRate[];
  receipts: Receipt[];
  onSelectJobWorker: (jobId: string, workerId: string) => void;
  onSealRate: (params: {
    jobId: string;
    workerId: string;
    anomaAddress: string;
    amount: number;
    salt: string;
  }) => Promise<void>;
  onRevealToggle: (jobId: string, workerId: string, reveal: boolean) => void;
  onOpenReceiptShare: (jobId: string, workerId: string) => void;
}

/**
 * Focused flow: narrow centred column (~740px) with generous periwinkle margins.
 */
export function CrewView({
  jobs,
  activeJobId,
  activeWorkerId,
  crew,
  sealedRates,
  receipts,
  onSelectJobWorker,
  onSealRate,
  onRevealToggle,
  onOpenReceiptShare,
}: CrewViewProps) {
  const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0];
  const jobCrew = useMemo(() => crew.filter((c) => c.jobId === job.id), [crew, job.id]);
  const worker = jobCrew.find((w) => w.id === activeWorkerId) ?? jobCrew[0];

  const existingSeal = useMemo(
    () => sealedRates.find((s) => s.jobId === job.id && s.workerId === worker.id),
    [sealedRates, job.id, worker.id]
  );

  const existingReceipt = useMemo(
    () => receipts.find((r) => r.jobId === job.id && r.workerId === worker.id),
    [receipts, job.id, worker.id]
  );

  const [rateInput, setRateInput] = useState<string>('');
  const [sealingBusy, setSealingBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    setRateInput('');
    setInputError(null);
    setStatusNote(null);
  }, [job.id, worker.id]);

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const receiptShareUrl = `${baseUrl}#/receipt/${job.id}/${worker.id}`;

  const handleGenerateAndSeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setInputError(null);
    setStatusNote(null);

    const parsed = Number(rateInput);
    if (!rateInput.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setInputError('Enter a valid rate in USDT greater than 0.');
      return;
    }

    setSealingBusy(true);
    try {
      const freshAddress = generateJobPayAddress(job.id, worker.id);
      const freshSalt = generateSalt();

      createRateCommitment({
        jobId: job.id,
        workerId: worker.id,
        anomaAddress: freshAddress,
        amount: parsed,
        salt: freshSalt,
      });

      await onSealRate({
        jobId: job.id,
        workerId: worker.id,
        anomaAddress: freshAddress,
        amount: parsed,
        salt: freshSalt,
      });

      setRateInput('');
      setStatusNote(
        'Fresh job-specific Anoma address generated and commitment locked in your vault.'
      );
    } catch (err) {
      setInputError(err instanceof Error ? err.message : 'Unable to seal rate.');
    } finally {
      setSealingBusy(false);
    }
  };

  const isRevealed = Boolean(existingReceipt?.revealedAmount !== undefined);

  return (
    <div className="mx-auto max-w-[740px] space-y-8">
      {/* Header */}
      <header>
        <div className="flex items-center gap-3">
          <Avatar name={worker.displayName} size={32} />
          <span className="text-[13px] text-[#5A6484]">
            {worker.role} · <span className="font-data">{job.id}</span>
          </span>
        </div>
        <h1 className="mt-3 text-[38px] font-bold text-[#0E1A45]">
          {worker.displayName}
        </h1>
        <p className="mt-1.5 text-[15px] text-[#4F5B85]">
          Seal your rate to a fresh job address before money moves. Only your vault sees the amount.
        </p>

        {/* Filter / switcher row */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-b border-[#CCD3E9] py-3">
          <div
            role="radiogroup"
            aria-label="Select crew member"
            className="inline-flex flex-wrap items-center gap-0.5 rounded-[8px] bg-[#D6DEFA] p-1"
          >
            {jobCrew.map((member) => {
              const active = member.id === worker.id;
              const isMemberSealed = sealedRates.some(
                (s) => s.jobId === job.id && s.workerId === member.id
              );
              return (
                <button
                  key={member.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectJobWorker(job.id, member.id)}
                  className={`rounded-[6px] px-3 py-1 text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white font-medium text-[#0E1A45]'
                      : 'text-[#4F5B85] hover:text-[#0E1A45]'
                  }`}
                >
                  {member.role}
                  {!isMemberSealed ? ' · open' : ''}
                </button>
              );
            })}
          </div>

          <div
            role="radiogroup"
            aria-label="Select job"
            className="inline-flex items-center gap-0.5 rounded-[8px] bg-[#D6DEFA] p-1"
          >
            {jobs.map((j) => {
              const active = j.id === job.id;
              const firstUnsealed = crew.find(
                (c) =>
                  c.jobId === j.id &&
                  !sealedRates.some((s) => s.jobId === j.id && s.workerId === c.id)
              );
              const target = firstUnsealed ?? crew.find((c) => c.jobId === j.id);
              return (
                <button
                  key={j.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    if (target) onSelectJobWorker(j.id, target.id);
                  }}
                  className={`rounded-[6px] px-2.5 py-1 text-[12px] font-data transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white font-medium text-[#0E1A45]'
                      : 'text-[#4F5B85] hover:text-[#0E1A45]'
                  }`}
                >
                  {j.client}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {statusNote && (
        <p role="status" className="border-b border-[#0A7A3D]/30 pb-3 text-[13px] text-[#0A7A3D]">
          {statusNote}
        </p>
      )}

      {/* Rate Sealing Card */}
      <section className="rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-5 md:p-6">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#CCD3E9] pb-3">
          <h2 className="text-[20px] font-semibold text-[#0E1A45]">
            {existingSeal ? 'Sealed commitment' : 'Seal your rate'}
          </h2>
          {existingSeal ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-[#0A7A3D]">
              <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Locked</span>
            </span>
          ) : (
            <span className="text-[13px] text-[#5A6484]">Mock mode</span>
          )}
        </div>

        {existingSeal ? (
          <div className="mt-5 space-y-5">
            <div>
              <p className="text-[12px] text-[#5A6484]">Your rate (worker vault only)</p>
              <p className="font-data mt-1 text-[34px] font-medium text-[#0E1A45]">
                {formatUsdt(existingSeal.sealedAmount)} <span className="text-[16px] text-[#5A6484]">USDT</span>
              </p>
            </div>

            <dl className="divide-y divide-[#CCD3E9] border-t border-[#CCD3E9] text-[13px]">
              <div className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#5A6484]">One-job Anoma address</dt>
                  <CopyButton value={existingSeal.anomaAddress} label="Copy" />
                </div>
                <dd className="font-data mt-1 text-[#0E1A45] break-all">
                  {existingSeal.anomaAddress}
                </dd>
              </div>
              <div className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#5A6484]">Salted commitment hash (shared with studio)</dt>
                  <CopyButton value={existingSeal.commitment} label="Copy" />
                </div>
                <dd className="font-data mt-1 text-[#0E1A45] break-all">
                  {existingSeal.commitment}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-[#5A6484]">Blinding salt (private)</dt>
                <dd className="font-data mt-1 text-[#4F5B85] break-all">{existingSeal.salt}</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#5A6484]">Sealed at</dt>
                <dd className="font-data text-[#0E1A45]">{formatTimestamp(existingSeal.sealedAt)}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <form onSubmit={handleGenerateAndSeal} className="mt-5 space-y-5">
            <div>
              <label htmlFor="seal-amount-input" className="block text-[13px] font-medium text-[#0E1A45]">
                Rate (USDT)
              </label>
              <input
                id="seal-amount-input"
                type="number"
                min={1}
                step="any"
                required
                value={rateInput}
                onChange={(e) => {
                  setRateInput(e.target.value);
                  if (inputError) setInputError(null);
                }}
                placeholder="Enter agreed rate, e.g. 3800"
                className="font-data mt-1.5 w-full rounded-[10px] border border-[#CCD3E9] bg-white px-3.5 py-2.5 text-[20px] text-[#0E1A45] placeholder:font-sans placeholder:text-[14px] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
              />
              {inputError && <p className="mt-2 text-[13px] text-[#D92D20]">{inputError}</p>}
            </div>

            <p className="text-[14px] leading-relaxed text-[#4F5B85]">
              Clicking seal generates a fresh, unlinkable Anoma pay address in your browser and
              locks the salted hash of your rate. After locking, the rate cannot be edited and stays
              visible only in this vault.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CCD3E9] pt-4">
              <span className="text-[12px] text-[#5A6484]">
                Sealing does not move money.
              </span>
              <button
                type="submit"
                disabled={sealingBusy}
                className="rounded-[8px] bg-[#2B4BFF] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#223ED6] disabled:opacity-50 cursor-pointer"
              >
                {sealingBusy ? 'Generating & sealing…' : 'Generate job address & seal'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Selective-disclosure Receipt section (hairline separated, flat) */}
      <section className="rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-5 md:p-6">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#CCD3E9] pb-3">
          <h2 className="text-[20px] font-semibold text-[#0E1A45]">Payment receipt</h2>
          {existingReceipt ? (
            <span
              className={`text-[13px] font-medium ${
                existingReceipt.paidInFull ? 'text-[#0A7A3D]' : 'text-[#D92D20]'
              }`}
            >
              {existingReceipt.paidInFull ? 'Paid in full' : 'Paid short'}
            </span>
          ) : (
            <span className="text-[13px] text-[#5A6484]">Not issued</span>
          )}
        </div>

        {existingReceipt ? (
          <div className="mt-5 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[12px] text-[#5A6484]">
                  {isRevealed ? 'Revealed amount' : 'Amount hidden by default'}
                </p>
                <p className="font-data mt-1 text-[32px] font-medium text-[#0E1A45]">
                  {isRevealed ? `${formatUsdt(existingReceipt.revealedAmount!)} USDT` : '••••• USDT'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRevealToggle(job.id, worker.id, !isRevealed)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#CCD3E9] bg-transparent px-3.5 py-2 text-[13px] font-medium text-[#0E1A45] transition-colors hover:bg-white cursor-pointer"
              >
                {isRevealed ? (
                  <>
                    <EyeOff className="h-4 w-4 text-[#4F5B85]" strokeWidth={1.5} aria-hidden="true" />
                    <span>Hide amount</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4 text-[#4F5B85]" strokeWidth={1.5} aria-hidden="true" />
                    <span>Reveal amount</span>
                  </>
                )}
              </button>
            </div>

            <dl className="divide-y divide-[#CCD3E9] border-t border-[#CCD3E9] text-[13px]">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#5A6484]">Proof envelope</dt>
                <dd className="font-data text-[#0E1A45]">
                  {truncateHash(existingReceipt.proof, 10, 6)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#5A6484]">Nullifier</dt>
                <dd className="font-data text-[#0E1A45]">
                  {truncateHash(existingReceipt.nullifier, 10, 6)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#5A6484]">Issued</dt>
                <dd className="font-data text-[#0E1A45]">
                  {formatTimestamp(existingReceipt.issuedAt)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CCD3E9] pt-4">
              <p className="text-[12px] text-[#5A6484]">
                Sharing the receipt link is not sharing the rate.
              </p>
              <div className="flex items-center gap-2">
                <CopyButton value={receiptShareUrl} label="Copy link" />
                <button
                  type="button"
                  onClick={() => onOpenReceiptShare(job.id, worker.id)}
                  className="rounded-[8px] bg-[#2B4BFF] px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#223ED6] cursor-pointer"
                >
                  Open shared view
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-[14px] text-[#4F5B85]">
            {existingSeal
              ? 'Your rate is locked. Once the studio pays against your commitment, your receipt appears here.'
              : 'Generate a job address and seal your rate above first.'}
          </p>
        )}
      </section>
    </div>
  );
}

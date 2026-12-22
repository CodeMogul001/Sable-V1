import { useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react';
import type { CrewSlot, Job, Receipt, SealedRate } from '../types/sable';
import { verifyReceiptIntegrity } from '../lib/anoma';
import { formatTimestamp, formatUsdt } from '../lib/store';
import { Avatar } from './Avatar';
import { CopyButton } from './CopyButton';

interface ReceiptShareViewProps {
  job: Job | undefined;
  worker: CrewSlot | undefined;
  sealedRate: SealedRate | undefined;
  receipt: Receipt | undefined;
  onBackToCrew: () => void;
}

/**
 * Standalone shareable selective-disclosure receipt (~740px focused column).
 * Always hides the payout amount by default when opened.
 */
export function ReceiptShareView({
  job,
  worker,
  sealedRate,
  receipt,
  onBackToCrew,
}: ReceiptShareViewProps) {
  const [localReveal, setLocalReveal] = useState(false);
  const [verified, setVerified] = useState<ReturnType<typeof verifyReceiptIntegrity> | null>(null);

  if (!job || !worker || !receipt) {
    return (
      <div className="mx-auto max-w-[740px] rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-8">
        <h1 className="text-[28px] font-bold text-[#0E1A45]">Receipt not available</h1>
        <p className="mt-2 text-[15px] text-[#4F5B85]">
          No selective-disclosure receipt has been issued for this link yet.
        </p>
        <button
          type="button"
          onClick={onBackToCrew}
          className="mt-5 rounded-[8px] bg-[#2B4BFF] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#223ED6] cursor-pointer"
        >
          Go to crew view
        </button>
      </div>
    );
  }

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const shareUrl = `${baseUrl}#/receipt/${job.id}/${worker.id}`;

  const handleVerify = () => {
    setVerified(verifyReceiptIntegrity(receipt, sealedRate));
  };

  return (
    <div className="mx-auto max-w-[740px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToCrew}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2B4BFF] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Crew vault</span>
        </button>
        <CopyButton value={shareUrl} label="Copy receipt link" />
      </div>

      <article className="rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-6 md:p-8">
        <header className="flex flex-col gap-4 border-b border-[#CCD3E9] pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <Avatar name={worker.displayName} size={28} />
              <span className="text-[13px] text-[#5A6484]">
                {job.studioName} → {worker.role} · <span className="font-data">{job.id}</span>
              </span>
            </div>
            <h1 className="mt-3 text-[34px] font-bold text-[#0E1A45]">{job.title}</h1>
            <p className="mt-1 text-[14px] text-[#4F5B85]">
              Issued <span className="font-data">{formatTimestamp(receipt.issuedAt)}</span>
            </p>
          </div>
          <span
            className={`shrink-0 text-[14px] font-medium whitespace-nowrap ${
              receipt.paidInFull ? 'text-[#0A7A3D]' : 'text-[#D92D20]'
            }`}
          >
            {receipt.paidInFull ? 'Paid in full' : 'Paid short'}
          </span>
        </header>

        <section className="flex flex-col gap-4 border-b border-[#CCD3E9] py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[12px] text-[#5A6484]">
              {localReveal ? 'Disclosed by worker' : 'Amount withheld from shared link'}
            </p>
            <p className="font-data mt-1 text-[34px] font-medium text-[#0E1A45]">
              {localReveal ? `${formatUsdt(receipt.paidAmount)} USDT` : '••••• USDT'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLocalReveal((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#CCD3E9] bg-transparent px-4 py-2 text-[13px] font-medium text-[#0E1A45] transition-colors hover:bg-white cursor-pointer"
          >
            {localReveal ? (
              <>
                <EyeOff className="h-4 w-4 text-[#4F5B85]" strokeWidth={1.5} aria-hidden="true" />
                <span>Hide rate</span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4 text-[#4F5B85]" strokeWidth={1.5} aria-hidden="true" />
                <span>Reveal rate</span>
              </>
            )}
          </button>
        </section>

        <p className="mt-4 text-[13px] text-[#4F5B85]">
          Sharing the receipt link is not sharing the rate. Anyone opening this URL sees only the
          paid-in-full check and cryptographic proof unless the worker discloses the number.
        </p>

        <dl className="mt-6 divide-y divide-[#CCD3E9] border-t border-[#CCD3E9] text-[13px]">
          <div className="py-3">
            <dt className="text-[#5A6484]">One-job Anoma address</dt>
            <dd className="font-data mt-1 text-[#0E1A45] break-all">{receipt.anomaAddress}</dd>
          </div>
          <div className="py-3">
            <dt className="text-[#5A6484]">Sealed rate commitment</dt>
            <dd className="font-data mt-1 text-[#0E1A45] break-all">{receipt.commitment}</dd>
          </div>
          <div className="py-3">
            <dt className="text-[#5A6484]">Nullifier</dt>
            <dd className="font-data mt-1 text-[#0E1A45] break-all">{receipt.nullifier}</dd>
          </div>
          <div className="py-3">
            <dt className="text-[#5A6484]">Proof envelope</dt>
            <dd className="font-data mt-1 text-[#0E1A45] break-all">{receipt.proof}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#CCD3E9] pt-5">
          <button
            type="button"
            onClick={handleVerify}
            className="rounded-[8px] bg-[#2B4BFF] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#223ED6] cursor-pointer"
          >
            Verify proof in browser
          </button>

          {verified && (
            <span
              className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${
                verified.commitmentMatches && verified.nullifierMatches && verified.addressMatches
                  ? 'text-[#0A7A3D]'
                  : 'text-[#D92D20]'
              }`}
            >
              <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {verified.commitmentMatches && verified.nullifierMatches && verified.addressMatches
                  ? 'Commitment, nullifier, and address verified'
                  : 'Verification mismatch'}
              </span>
            </span>
          )}
        </div>
      </article>
    </div>
  );
}

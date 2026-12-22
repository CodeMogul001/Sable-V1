import { ArrowLeft } from 'lucide-react';
import type { Job } from '../types/sable';
import { formatTimestamp, formatUsdt } from '../lib/store';
import { CopyButton } from './CopyButton';

interface PublicJobViewProps {
  job: Job | undefined;
  onBackToStudio: () => void;
}

/**
 * STRICT PUBLIC SURFACE (~740px focused editorial column).
 * Shows ONLY: client, title, studio, total deposited, timestamp, tx hash, pool address.
 * Excludes all crew identities, roles, headcount, and individual rates.
 */
export function PublicJobView({ job, onBackToStudio }: PublicJobViewProps) {
  if (!job) {
    return (
      <div className="mx-auto max-w-[740px] rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-8">
        <h1 className="text-[28px] font-bold text-[#0E1A45]">Public job page not found</h1>
        <p className="mt-2 text-[15px] text-[#4F5B85]">
          This link does not match a published job record.
        </p>
        <button
          type="button"
          onClick={onBackToStudio}
          className="mt-5 rounded-[8px] bg-[#2B4BFF] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#223ED6] cursor-pointer"
        >
          Back to studio
        </button>
      </div>
    );
  }

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const shareUrl = `${baseUrl}#/public/${job.publicPageId}`;

  return (
    <div className="mx-auto max-w-[740px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStudio}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2B4BFF] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Studio sheet</span>
        </button>
        <CopyButton value={shareUrl} label="Copy public link" />
      </div>

      <article className="rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-6 md:p-8">
        <header className="border-b border-[#CCD3E9] pb-6">
          <p className="font-data text-[12px] text-[#5A6484]">
            {job.publicPageId} · public invoice record
          </p>
          <h1 className="mt-2 text-[38px] font-bold text-[#0E1A45]">{job.title}</h1>
          <p className="mt-2 text-[15px] text-[#4F5B85]">{job.publicScopeNote}</p>
        </header>

        <section className="flex flex-col gap-4 border-b border-[#CCD3E9] py-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[12px] text-[#5A6484]">Total landed in AnomaPay pool</p>
            <p className="font-data mt-1 text-[44px] font-medium leading-none text-[#0E1A45]">
              {formatUsdt(job.totalExpected)}{' '}
              <span className="text-[18px] text-[#5A6484]">USDT</span>
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-[12px] text-[#5A6484]">Status</p>
            <p
              className={`mt-1 text-[15px] font-medium ${
                job.depositTx ? 'text-[#0A7A3D]' : 'text-[#5A6484]'
              }`}
            >
              {job.depositTx ? 'Confirmed' : 'Awaiting deposit'}
            </p>
          </div>
        </section>

        <dl className="divide-y divide-[#CCD3E9] text-[14px]">
          <div className="grid gap-1 py-3.5 sm:grid-cols-3 sm:gap-4">
            <dt className="text-[#5A6484]">Client</dt>
            <dd className="font-medium text-[#0E1A45] sm:col-span-2">{job.client}</dd>
          </div>
          <div className="grid gap-1 py-3.5 sm:grid-cols-3 sm:gap-4">
            <dt className="text-[#5A6484]">Studio</dt>
            <dd className="font-medium text-[#0E1A45] sm:col-span-2">{job.studioName}</dd>
          </div>
          <div className="grid gap-1 py-3.5 sm:grid-cols-3 sm:gap-4">
            <dt className="text-[#5A6484]">AnomaPay pool</dt>
            <dd className="font-data text-[13px] text-[#0E1A45] break-all sm:col-span-2">
              {job.poolAddress}
            </dd>
          </div>
          <div className="grid gap-1 py-3.5 sm:grid-cols-3 sm:gap-4">
            <dt className="text-[#5A6484]">Deposit transaction</dt>
            <dd className="font-data text-[13px] text-[#0E1A45] break-all sm:col-span-2">
              {job.depositTx ?? 'Pending client Permit2 signature'}
            </dd>
          </div>
          <div className="grid gap-1 py-3.5 sm:grid-cols-3 sm:gap-4">
            <dt className="text-[#5A6484]">Timestamp</dt>
            <dd className="font-data text-[13px] text-[#0E1A45] sm:col-span-2">
              {job.depositedAt ? formatTimestamp(job.depositedAt) : 'Not deposited yet'}
            </dd>
          </div>
        </dl>

        <p className="mt-6 border-t border-[#CCD3E9] pt-4 text-[12px] leading-relaxed text-[#5A6484]">
          This public record shows only the client deposit. Crew names, roles, headcount, and
          individual rates are intentionally excluded.
        </p>
      </article>
    </div>
  );
}

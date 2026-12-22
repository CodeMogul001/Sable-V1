import { X } from 'lucide-react';

interface PrivacyModelModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyModelModal({ open, onClose }: PrivacyModelModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1A45]/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-model-title"
    >
      <div className="max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-6 md:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#CCD3E9] pb-4">
          <div>
            <h2 id="privacy-model-title" className="text-[22px] font-semibold text-[#0E1A45]">
              What Sable hides, and what stays public
            </h2>
            <p className="mt-1 text-[13px] text-[#5A6484]">
              Privacy model in plain language
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy model dialog"
            className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#CCD3E9] text-[#0E1A45] transition-colors hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="mt-6 space-y-6 text-[14px] leading-relaxed text-[#4F5B85]">
          <section className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[#0E1A45]">Public by design</h3>
              <ul className="mt-2.5 divide-y divide-[#CCD3E9] border-t border-[#CCD3E9] text-[13px]">
                <li className="py-2">Client name and job title</li>
                <li className="py-2">Studio receiving the single invoice</li>
                <li className="py-2">Total USDT deposited into AnomaPay pool</li>
                <li className="py-2">Deposit timestamp and transaction hash</li>
              </ul>
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-[#0E1A45]">Private by design</h3>
              <ul className="mt-2.5 divide-y divide-[#CCD3E9] border-t border-[#CCD3E9] text-[13px]">
                <li className="py-2">Individual crew rates and roles</li>
                <li className="py-2">Headcount on the job</li>
                <li className="py-2">Studio margin between invoice and payouts</li>
                <li className="py-2">Cross-job receipt linkability</li>
              </ul>
            </div>
          </section>

          <section className="border-t border-[#CCD3E9] pt-5">
            <h3 className="text-[16px] font-semibold text-[#0E1A45]">How the seam works</h3>
            <div className="mt-3 space-y-2.5 text-[14px]">
              <p>
                <span className="font-medium text-[#0E1A45]">1. Rate sealing:</span> Before money
                moves, each worker generates a fresh job-specific Anoma pay address and seals their
                rate with a random blinding salt. The studio stores only the commitment hash.
              </p>
              <p>
                <span className="font-medium text-[#0E1A45]">2. Single client deposit:</span> The
                client sends one auditable USDT deposit into the AnomaPay pool via Permit2.
              </p>
              <p>
                <span className="font-medium text-[#0E1A45]">3. Selective-disclosure receipt:</span>{' '}
                The worker receives a receipt confirming paid in full or paid short. Sharing the
                receipt link does not share the rate.
              </p>
            </div>
          </section>

          <section className="border-t border-[#CCD3E9] pt-5">
            <h3 className="text-[16px] font-semibold text-[#0E1A45]">What Sable does not do</h3>
            <ul className="mt-2.5 space-y-1.5 text-[14px]">
              <li>It does not make the studio anonymous; the client deposit is public.</li>
              <li>It does not file taxes, run payroll schedules, or replace contracts.</li>
              <li>Sealing a rate and opening a receipt are not the same as moving money.</li>
            </ul>
          </section>

          <div className="flex items-center justify-between border-t border-[#CCD3E9] pt-4">
            <p className="text-[12px] text-[#5A6484]">
              Running in mock mode with local Keccak-256 commitments via Viem.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-[8px] bg-[#2B4BFF] px-5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#223ED6] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

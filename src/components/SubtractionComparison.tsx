import { useState } from 'react';
import type { CrewSlot, Job, SealedRate } from '../types/sable';
import { formatUsdt } from '../lib/store';
import { truncateHash } from '../lib/anoma';
import { DotLattice } from './DotLattice';

interface SubtractionComparisonProps {
  job: Job;
  crew: CrewSlot[];
  sealedRates: SealedRate[];
  embedded?: boolean;
}

/**
 * Editorial data-journalism subtraction attack comparison using the
 * signature dot-matrix lattice motif.
 *
 * 1 dot = 100 USDT (141 dots total for the canonical 14,100 USDT job).
 * Left column:  Ordinary BNB Chain USDT transfers — all three slices are
 *               visible and subtractable from the deposit.
 * Right column: Sable — uniform dot pool with three sealed commitments
 *               and zero visible amounts.
 */
export function SubtractionComparison({
  job,
  crew,
  sealedRates,
  embedded = false,
}: SubtractionComparisonProps) {
  const [selectedSlice, setSelectedSlice] = useState<number | null>(null);

  const isCanonicalLaunch = job.id === 'job-studio-north-launch';
  const displayTotal = isCanonicalLaunch ? 14100 : job.totalExpected;
  const unitValue = isCanonicalLaunch ? 100 : Math.max(100, Math.round(displayTotal / 141));
  const totalDots = isCanonicalLaunch ? 141 : Math.min(180, Math.max(40, Math.round(displayTotal / unitValue)));

  const rows = isCanonicalLaunch
    ? [
        { id: 'w-motion', role: 'Motion', amount: 4200, dots: 42, color: '#2B4BFF' },
        { id: 'w-engineering', role: 'Engineering', amount: 6100, dots: 61, color: '#0E1A45' },
        { id: 'w-design', role: 'Design', amount: 3800, dots: 38, color: '#7D8BC0' },
      ]
    : crew.slice(0, 3).map((member, idx) => ({
        id: member.id,
        role: member.role,
        amount: member.plannedRate,
        dots: Math.max(1, Math.round(member.plannedRate / unitValue)),
        color: idx === 0 ? '#2B4BFF' : idx === 1 ? '#0E1A45' : '#7D8BC0',
      }));

  const publicCommitments = rows.map((row) => {
    const seal = sealedRates.find((s) => s.jobId === job.id && s.workerId === row.id);
    return {
      id: row.id,
      hash: seal ? truncateHash(seal.commitment, 10, 6) : 'Pending seal',
      isSealed: Boolean(seal),
    };
  });

  return (
    <section
      aria-label="Subtraction attack comparison"
      className={embedded ? 'border-t border-[#CCD3E9] pt-10' : ''}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className={embedded ? 'text-[22px] font-semibold text-[#0E1A45]' : 'text-[38px] font-bold text-[#0E1A45]'}>
            {embedded ? 'Same job, two trails' : 'Subtraction attack'}
          </h2>
          <p className="mt-1 text-[15px] text-[#4F5B85]">
            Each dot represents <span className="font-data text-[#0E1A45]">{formatUsdt(unitValue)} USDT</span> across{' '}
            <span className="font-data text-[#0E1A45]">{job.id}</span>.
          </p>
        </div>
        <span className="font-data text-[12px] text-[#5A6484]">
          {totalDots} units · {formatUsdt(displayTotal)} USDT
        </span>
      </div>

      {/* Side-by-side flat cards with 6px gutter */}
      <div className="mt-6 grid gap-[6px] lg:grid-cols-2">
        {/* LEFT: Ordinary BNB Chain USDT */}
        <article className="flex flex-col justify-between rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-4 md:p-5">
          <div>
            <div className="flex items-baseline justify-between gap-4 border-b border-[#CCD3E9] pb-3">
              <h3 className="text-[16px] font-semibold text-[#0E1A45]">
                Ordinary BNB Chain USDT
              </h3>
              <span className="text-[13px] text-[#D92D20]">All rates exposed</span>
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-3">
              <span className="text-[13px] text-[#4F5B85]">Client → {job.studioName}</span>
              <span className="font-data text-[24px] font-medium text-[#0E1A45]">
                {formatUsdt(displayTotal)}
              </span>
            </div>

            <div className="mt-4 rounded-[3px] border border-[#CCD3E9] bg-white p-3.5">
              <DotLattice
                total={totalDots}
                columns={24}
                slices={rows.map((r) => ({ count: r.dots, color: r.color, label: r.role }))}
                activeSliceIndex={selectedSlice}
                ariaLabel={`Ordinary BNB Chain transfer lattice splitting ${formatUsdt(displayTotal)} USDT into ${rows.map((r) => `${r.role} ${formatUsdt(r.amount)}`).join(', ')}`}
              />
            </div>

            {/* Newspaper hairline table */}
            <table className="mt-4 w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#CCD3E9] text-[12px] font-normal text-[#5A6484]">
                  <th className="py-2 pr-3 font-normal">Transfer</th>
                  <th className="py-2 pr-3 text-right font-normal">Share</th>
                  <th className="py-2 text-right font-normal">Amount (USDT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CCD3E9] text-[14px]">
                {rows.map((row, idx) => {
                  const pct = ((row.amount / displayTotal) * 100).toFixed(1);
                  const active = selectedSlice === idx;
                  return (
                    <tr
                      key={row.id}
                      onMouseEnter={() => setSelectedSlice(idx)}
                      onMouseLeave={() => setSelectedSlice(null)}
                      onClick={() => setSelectedSlice(active ? null : idx)}
                      className={`transition-colors cursor-pointer ${
                        active ? 'bg-white' : 'hover:bg-white'
                      }`}
                    >
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex items-center gap-2 text-[#0E1A45]">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: row.color }}
                            aria-hidden="true"
                          />
                          <span>
                            {job.studioName} → {row.role}
                          </span>
                        </span>
                      </td>
                      <td className="font-data py-2.5 pr-3 text-right text-[13px] text-[#5A6484]">
                        {pct}%
                      </td>
                      <td className="font-data py-2.5 text-right text-[14px] text-[#0E1A45]">
                        {formatUsdt(row.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="mt-4 border-t border-[#CCD3E9] pt-3 text-[13px] text-[#4F5B85]">
            Anyone with BscScan can subtract and recover every rate
          </p>
        </article>

        {/* RIGHT: Sable */}
        <article className="flex flex-col justify-between rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-4 md:p-5">
          <div>
            <div className="flex items-baseline justify-between gap-4 border-b border-[#CCD3E9] pb-3">
              <h3 className="text-[16px] font-semibold text-[#0E1A45]">Sable</h3>
              <span className="text-[13px] text-[#0A7A3D]">Rates sealed</span>
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-3">
              <span className="text-[13px] text-[#4F5B85]">
                Client → AnomaPay pool (public)
              </span>
              <span className="font-data text-[24px] font-medium text-[#0E1A45]">
                {formatUsdt(displayTotal)}
              </span>
            </div>

            <div className="mt-4 rounded-[3px] border border-[#CCD3E9] bg-white p-3.5">
              <DotLattice
                total={totalDots}
                columns={24}
                ariaLabel={`Sable shielded pool lattice showing ${formatUsdt(displayTotal)} USDT total with no individual transfer boundaries`}
              />
            </div>

            {/* Newspaper hairline table showing commitments only */}
            <table className="mt-4 w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#CCD3E9] text-[12px] font-normal text-[#5A6484]">
                  <th className="py-2 pr-3 font-normal">Sealed slot</th>
                  <th className="py-2 pr-3 font-normal">Commitment</th>
                  <th className="py-2 text-right font-normal">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CCD3E9] text-[14px]">
                {publicCommitments.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3 text-[#0E1A45]">Commitment {idx + 1}</td>
                    <td className="font-data py-2.5 pr-3 text-[13px] text-[#5A6484]">
                      {item.isSealed ? item.hash : 'Awaiting seal'}
                    </td>
                    <td className="font-data py-2.5 text-right text-[13px] text-[#5A6484]">
                      Sealed
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 border-t border-[#CCD3E9] pt-3 text-[13px] text-[#4F5B85]">
            Only the total is public. Rates stay sealed.
          </p>
        </article>
      </div>
    </section>
  );
}

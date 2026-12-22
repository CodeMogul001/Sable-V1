import { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, X } from 'lucide-react';
import type { ConnectedWallet, CrewSlot, Job, Receipt, SealedRate } from '../types/sable';
import { formatShortDate, formatUsdt } from '../lib/store';
import { truncateHash } from '../lib/anoma';
import { Avatar } from './Avatar';
import { CopyButton } from './CopyButton';
import { SubtractionComparison } from './SubtractionComparison';

interface StudioViewProps {
  jobs: Job[];
  activeJobId: string;
  crew: CrewSlot[];
  sealedRates: SealedRate[];
  receipts: Receipt[];
  wallet: ConnectedWallet | null;
  onSelectJob: (jobId: string) => void;
  onOpenPublic: (publicPageId: string) => void;
  onOpenCrew: (jobId: string, workerId: string) => void;
  onOpenReceipt: (jobId: string, workerId: string) => void;
  onRecordDeposit: (job: Job) => Promise<void>;
  onPayWorker: (job: Job, sealedRate: SealedRate, paidAmount: number) => Promise<void>;
  onCreateJob: (input: {
    title: string;
    client: string;
    totalExpected: number;
    publicScopeNote: string;
    crew: Array<{ role: string; displayName: string; plannedRate: number }>;
  }) => void;
}

type CrewFilter = 'all' | 'unsealed' | 'sealed' | 'receipt';

export function StudioView({
  jobs,
  activeJobId,
  crew,
  sealedRates,
  receipts,
  wallet,
  onSelectJob,
  onOpenPublic,
  onOpenCrew,
  onOpenReceipt,
  onRecordDeposit,
  onPayWorker,
  onCreateJob,
}: StudioViewProps) {
  const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0];

  const jobCrew = useMemo(() => crew.filter((c) => c.jobId === job.id), [crew, job.id]);
  const jobSeals = useMemo(
    () => sealedRates.filter((s) => s.jobId === job.id),
    [sealedRates, job.id]
  );
  const jobReceipts = useMemo(
    () => receipts.filter((r) => r.jobId === job.id),
    [receipts, job.id]
  );

  const sealedCount = jobCrew.filter((c) => jobSeals.some((s) => s.workerId === c.id)).length;
  const paidCount = jobCrew.filter((c) => jobReceipts.some((r) => r.workerId === c.id)).length;

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CrewFilter>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [payModalWorker, setPayModalWorker] = useState<{
    member: CrewSlot;
    seal: SealedRate;
  } | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [showCreateJob, setShowCreateJob] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newClient, setNewClient] = useState('');
  const [newTotal, setNewTotal] = useState('12000');
  const [newScope, setNewScope] = useState('');
  const [newRoles, setNewRoles] = useState([
    { role: 'Motion', displayName: 'Maya Chen' },
    { role: 'Engineering', displayName: 'Tomas Lind' },
    { role: 'Design', displayName: 'Ines Duarte' },
  ]);

  const filteredCrew = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobCrew.filter((member) => {
      const hasSeal = jobSeals.some((s) => s.workerId === member.id);
      const hasReceipt = jobReceipts.some((r) => r.workerId === member.id);
      if (filter === 'unsealed' && hasSeal) return false;
      if (filter === 'sealed' && (!hasSeal || hasReceipt)) return false;
      if (filter === 'receipt' && !hasReceipt) return false;
      if (!q) return true;
      return (
        member.displayName.toLowerCase().includes(q) ||
        member.role.toLowerCase().includes(q)
      );
    });
  }, [jobCrew, jobSeals, jobReceipts, query, filter]);

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const publicUrl = `${baseUrl}#/public/${job.publicPageId}`;

  const handleDeposit = async () => {
    setActionMessage(null);
    setBusyKey('deposit');
    try {
      await onRecordDeposit(job);
      setActionMessage(
        `Public deposit of ${formatUsdt(job.totalExpected)} USDT settled into the AnomaPay pool (mock mode).`
      );
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Deposit failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const openPayDialog = (member: CrewSlot, seal: SealedRate) => {
    setPayModalWorker({ member, seal });
    setPayAmountInput('');
    setActionMessage(null);
  };

  const handleConfirmPay = async () => {
    if (!payModalWorker) return;
    const numeric = Number(payAmountInput);
    if (!payAmountInput.trim() || !Number.isFinite(numeric) || numeric <= 0) return;

    setBusyKey(`pay-${payModalWorker.member.id}`);
    try {
      await onPayWorker(job, payModalWorker.seal, numeric);
      setActionMessage(
        `Payout signed against commitment for ${payModalWorker.member.role}. Selective-disclosure receipt delivered to the worker vault.`
      );
      setPayModalWorker(null);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(newTotal);
    if (!newTitle.trim() || !newClient.trim() || !Number.isFinite(total) || total <= 0) return;

    const validRoles = newRoles.filter((r) => r.role.trim());
    if (validRoles.length === 0) return;

    onCreateJob({
      title: newTitle.trim(),
      client: newClient.trim(),
      totalExpected: total,
      publicScopeNote:
        newScope.trim() || `Single invoice settlement for ${newClient.trim()} project delivery.`,
      crew: validRoles.map((r) => ({
        role: r.role.trim(),
        displayName: r.displayName.trim() || r.role.trim(),
        plannedRate: Math.round(total / validRoles.length),
      })),
    });

    setShowCreateJob(false);
    setNewTitle('');
    setNewClient('');
    setNewScope('');
    setActionMessage('New job sheet created. Crew members can now seal their rates.');
  };

  return (
    <div className="space-y-10">
      {/* Page Header: H1 + one-line instruction subhead */}
      <section>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[38px] font-bold text-[#0E1A45]">{job.title}</h1>
            <p className="mt-1.5 text-[15px] text-[#4F5B85]">
              One-job private crew sheet for {job.client}. Public client invoice, sealed contractor rates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenPublic(job.publicPageId)}
              className="rounded-[8px] border border-[#CCD3E9] bg-transparent px-3.5 py-2 text-[13px] font-medium text-[#0E1A45] transition-colors hover:bg-white whitespace-nowrap cursor-pointer"
            >
              Public page
            </button>
            <button
              type="button"
              onClick={() => setShowCreateJob(true)}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#2B4BFF] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#223ED6] whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>New job</span>
            </button>
          </div>
        </div>

        {/* Hairline summary metrics (large mono figures as decoration) */}
        <div className="mt-8 grid grid-cols-2 gap-6 border-t border-b border-[#CCD3E9] py-5 md:grid-cols-4">
          <div>
            <p className="text-[12px] text-[#5A6484]">Public deposit (USDT)</p>
            <p className="font-data mt-1 text-[28px] font-medium text-[#0E1A45]">
              {formatUsdt(job.totalExpected)}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[#5A6484]">Deposit status</p>
            <p
              className={`font-data mt-1 text-[22px] font-medium ${
                job.depositTx ? 'text-[#0A7A3D]' : 'text-[#5A6484]'
              }`}
            >
              {job.depositTx ? 'Confirmed' : 'Pending'}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[#5A6484]">Sealed commitments</p>
            <p className="font-data mt-1 text-[28px] font-medium text-[#0E1A45]">
              {sealedCount}/{jobCrew.length}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[#5A6484]">Receipts issued</p>
            <p className="font-data mt-1 text-[28px] font-medium text-[#0E1A45]">
              {paidCount}/{jobCrew.length}
            </p>
          </div>
        </div>

        {/* Job selector & deposit row */}
        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div role="radiogroup" aria-label="Select active job" className="flex flex-wrap items-center gap-1 rounded-[8px] bg-[#D6DEFA] p-1">
            {jobs.map((item) => {
              const active = item.id === job.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setActionMessage(null);
                    onSelectJob(item.id);
                  }}
                  className={`rounded-[6px] px-3 py-1 text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white font-medium text-[#0E1A45]'
                      : 'text-[#4F5B85] hover:text-[#0E1A45]'
                  }`}
                >
                  <span className="font-data text-[12px]">{item.id}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!job.depositTx ? (
              <button
                type="button"
                onClick={handleDeposit}
                disabled={busyKey === 'deposit'}
                className="rounded-[8px] bg-[#2B4BFF] px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#223ED6] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {busyKey === 'deposit'
                  ? 'Signing…'
                  : wallet?.mode === 'injected'
                    ? 'Sign client deposit'
                    : 'Simulate client deposit'}
              </button>
            ) : (
              <span className="font-data text-[12px] text-[#5A6484]">
                tx {truncateHash(job.depositTx, 8, 6)} · {formatShortDate(job.depositedAt)}
              </span>
            )}
            <CopyButton value={publicUrl} label="Copy public link" />
          </div>
        </div>

        {actionMessage && (
          <div
            role="status"
            className="mt-4 flex items-center justify-between gap-4 border-t border-b border-[#2B4BFF]/30 bg-white/60 px-3 py-2.5 text-[13px] text-[#0E1A45]"
          >
            <span>{actionMessage}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-[12px] text-[#2B4BFF] hover:underline whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Search / Filter Row + Counter */}
      <section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <label htmlFor="crew-search" className="sr-only">
              Filter crew by name or role
            </label>
            <div className="relative w-full sm:max-w-[280px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6484]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                id="crew-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search crew or role"
                className="w-full rounded-[10px] border border-[#CCD3E9] bg-white py-2 pl-9 pr-3 text-[14px] text-[#0E1A45] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
              />
            </div>

            <div
              role="radiogroup"
              aria-label="Filter by commitment status"
              className="inline-flex items-center gap-0.5 rounded-[8px] bg-[#D6DEFA] p-1"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unsealed', label: 'Open' },
                  { id: 'sealed', label: 'Sealed' },
                  { id: 'receipt', label: 'Paid' },
                ] as Array<{ id: CrewFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={filter === opt.id}
                  onClick={() => setFilter(opt.id)}
                  className={`rounded-[6px] px-2.5 py-1 text-[13px] transition-colors cursor-pointer ${
                    filter === opt.id
                      ? 'bg-white font-medium text-[#0E1A45]'
                      : 'text-[#4F5B85] hover:text-[#0E1A45]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <span className="font-data text-[12px] text-[#5A6484]">
            {filteredCrew.length} of {jobCrew.length} crew
          </span>
        </div>

        {/* Clickable flat list cards (radius 3px, 6px gutter, 32px avatar, bare right affordance) */}
        <div className="mt-4 grid gap-[6px] md:grid-cols-3">
          {filteredCrew.map((member) => {
            const seal = jobSeals.find((s) => s.workerId === member.id);
            const receipt = jobReceipts.find((r) => r.workerId === member.id);

            const handleCardClick = () => {
              if (!seal) {
                onOpenCrew(job.id, member.id);
              } else if (!receipt) {
                if (job.depositTx) {
                  openPayDialog(member, seal);
                } else {
                  onOpenCrew(job.id, member.id);
                }
              } else {
                onOpenReceipt(job.id, member.id);
              }
            };

            return (
              <button
                key={member.id}
                type="button"
                onClick={handleCardClick}
                className="flex w-full items-center justify-between gap-3 rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-3.5 text-left transition-colors hover:bg-white cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={member.displayName} size={32} />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[#0E1A45]">
                      {member.displayName}
                    </p>
                    <p className="truncate text-[12px] text-[#5A6484]">
                      {member.role} ·{' '}
                      <span
                        className={
                          receipt
                            ? 'text-[#0A7A3D]'
                            : seal
                              ? 'text-[#0E1A45]'
                              : 'text-[#5A6484]'
                        }
                      >
                        {receipt ? 'Receipt issued' : seal ? 'Sealed' : 'Awaiting seal'}
                      </span>
                    </p>
                  </div>
                </div>
                {!seal ? (
                  <Plus
                    className="h-4 w-4 shrink-0 text-[#4F5B85]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[#4F5B85]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Newspaper hairline commitment table — commitments only, NEVER amounts */}
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#CCD3E9] text-[12px] text-[#5A6484]">
                <th className="py-2.5 pr-4 font-normal">Crew member</th>
                <th className="py-2.5 pr-4 font-normal">Role</th>
                <th className="py-2.5 pr-4 font-normal">One-job Anoma address</th>
                <th className="py-2.5 pr-4 font-normal">Commitment hash</th>
                <th className="py-2.5 pr-4 font-normal">Status</th>
                <th className="py-2.5 text-right font-normal">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CCD3E9] text-[14px]">
              {filteredCrew.map((member) => {
                const seal = jobSeals.find((s) => s.workerId === member.id);
                const receipt = jobReceipts.find((r) => r.workerId === member.id);

                return (
                  <tr key={member.id} className="transition-colors hover:bg-white/60">
                    <td className="py-3 pr-4 font-medium text-[#0E1A45]">
                      {member.displayName}
                    </td>
                    <td className="py-3 pr-4 text-[#4F5B85]">{member.role}</td>
                    <td className="font-data py-3 pr-4 text-[13px] text-[#4F5B85]">
                      {seal ? truncateHash(seal.anomaAddress, 11, 5) : '—'}
                    </td>
                    <td className="font-data py-3 pr-4 text-[13px] text-[#0E1A45]">
                      {seal ? truncateHash(seal.commitment, 11, 5) : 'Unsealed'}
                    </td>
                    <td className="py-3 pr-4 text-[13px]">
                      {receipt ? (
                        <span className="text-[#0A7A3D]">Receipt issued</span>
                      ) : seal ? (
                        <span className="text-[#0E1A45]">Sealed · ready</span>
                      ) : (
                        <span className="text-[#5A6484]">Awaiting seal</span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {!seal && (
                        <button
                          type="button"
                          onClick={() => onOpenCrew(job.id, member.id)}
                          className="text-[13px] font-medium text-[#2B4BFF] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Open seal view
                        </button>
                      )}
                      {seal && !receipt && (
                        <button
                          type="button"
                          onClick={() => openPayDialog(member, seal)}
                          disabled={!job.depositTx}
                          title={!job.depositTx ? 'Settle client deposit first' : undefined}
                          className="text-[13px] font-medium text-[#2B4BFF] hover:underline disabled:text-[#5A6484] disabled:no-underline whitespace-nowrap cursor-pointer"
                        >
                          Pay commitment
                        </button>
                      )}
                      {seal && receipt && (
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(job.id, member.id)}
                          className="text-[13px] font-medium text-[#2B4BFF] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Receipt link
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-[12px] text-[#5A6484]">
          Studio sees commitment hashes only. Sealed rates remain exclusively inside each worker’s vault.
        </p>
      </section>

      {/* Dot-matrix subtraction attack comparison */}
      <SubtractionComparison
        key={job.id}
        job={job}
        crew={jobCrew}
        sealedRates={jobSeals}
        embedded
      />

      {/* Disclosure & Honest edges */}
      <section className="border-t border-[#CCD3E9] pt-8">
        <h2 className="text-[20px] font-semibold text-[#0E1A45]">Honest edges</h2>
        <div className="mt-4 grid gap-6 text-[14px] leading-relaxed text-[#4F5B85] md:grid-cols-3">
          <div>
            <p className="font-medium text-[#0E1A45]">Not anonymous</p>
            <p className="mt-1">
              The client deposit into the AnomaPay pool is public on BNB Chain. Only crew rates and
              split stay sealed.
            </p>
          </div>
          <div>
            <p className="font-medium text-[#0E1A45]">Not payroll software</p>
            <p className="mt-1">
              Sable handles one job at a time. It does not file taxes or replace written contracts.
            </p>
          </div>
          <div>
            <p className="font-medium text-[#0E1A45]">Signing moves money</p>
            <p className="mt-1">
              Sealing a rate and opening a receipt do not move funds. The studio wallet signs every
              deposit and payout.
            </p>
          </div>
        </div>
      </section>

      {/* Pay against commitment modal — zero sealed amount leakage */}
      {payModalWorker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1A45]/30 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-modal-title"
        >
          <div className="w-full max-w-[440px] rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#CCD3E9] pb-4">
              <div className="flex items-center gap-3">
                <Avatar name={payModalWorker.member.displayName} size={32} />
                <div>
                  <h3 id="pay-modal-title" className="text-[18px] font-semibold text-[#0E1A45]">
                    {payModalWorker.member.displayName}
                  </h3>
                  <p className="text-[12px] text-[#5A6484]">
                    Pay against commitment · {payModalWorker.member.role}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayModalWorker(null)}
                aria-label="Close pay dialog"
                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#CCD3E9] text-[#0E1A45] hover:bg-white cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <p className="text-[12px] text-[#5A6484]">Locked commitment</p>
                <p className="font-data mt-1 text-[12px] text-[#0E1A45] break-all">
                  {payModalWorker.seal.commitment}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[#5A6484]">One-job Anoma address</p>
                <p className="font-data mt-1 text-[12px] text-[#4F5B85] break-all">
                  {payModalWorker.seal.anomaAddress}
                </p>
              </div>

              <div>
                <label
                  htmlFor="payout-amount-input"
                  className="block text-[13px] font-medium text-[#0E1A45]"
                >
                  Payout amount (USDT)
                </label>
                <input
                  id="payout-amount-input"
                  type="number"
                  min={1}
                  step="any"
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  placeholder="Enter agreed amount"
                  className="font-data mt-1.5 w-full rounded-[10px] border border-[#CCD3E9] bg-white px-3 py-2.5 text-[16px] text-[#0E1A45] placeholder:font-sans placeholder:text-[14px] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
                />
                <p className="mt-2 text-[12px] leading-relaxed text-[#5A6484]">
                  The worker’s sealed rate is never shown here. After signing, their receipt records
                  whether the payout was paid in full or short.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModalWorker(null)}
                  className="rounded-[8px] border border-[#CCD3E9] bg-transparent px-4 py-2 text-[13px] font-medium text-[#0E1A45] hover:bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPay}
                  disabled={busyKey !== null || !(Number(payAmountInput) > 0)}
                  className="rounded-[8px] bg-[#2B4BFF] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#223ED6] disabled:opacity-50 cursor-pointer"
                >
                  {busyKey !== null ? 'Signing…' : 'Sign & issue receipt'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create New Job Modal */}
      {showCreateJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1A45]/30 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-job-title"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[90vh] w-full max-w-[540px] overflow-y-auto rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#CCD3E9] pb-4">
              <div>
                <h3 id="create-job-title" className="text-[20px] font-semibold text-[#0E1A45]">
                  New job sheet
                </h3>
                <p className="mt-1 text-[13px] text-[#5A6484]">
                  Studio North · mock mode
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateJob(false)}
                aria-label="Close new job dialog"
                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#CCD3E9] text-[#0E1A45] hover:bg-white cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-job-title" className="block text-[13px] font-medium text-[#0E1A45]">
                    Job title
                  </label>
                  <input
                    id="new-job-title"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Solstice launch film"
                    className="mt-1.5 w-full rounded-[10px] border border-[#CCD3E9] bg-white px-3 py-2 text-[14px] text-[#0E1A45] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-job-client" className="block text-[13px] font-medium text-[#0E1A45]">
                    Client (public)
                  </label>
                  <input
                    id="new-job-client"
                    required
                    value={newClient}
                    onChange={(e) => setNewClient(e.target.value)}
                    placeholder="Solstice Hardware"
                    className="mt-1.5 w-full rounded-[10px] border border-[#CCD3E9] bg-white px-3 py-2 text-[14px] text-[#0E1A45] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-job-total" className="block text-[13px] font-medium text-[#0E1A45]">
                    Public deposit (USDT)
                  </label>
                  <input
                    id="new-job-total"
                    type="number"
                    min={1}
                    required
                    value={newTotal}
                    onChange={(e) => setNewTotal(e.target.value)}
                    className="font-data mt-1.5 w-full rounded-[10px] border border-[#CCD3E9] bg-white px-3 py-2 text-[15px] text-[#0E1A45] focus:border-[#2B4BFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-job-scope" className="block text-[13px] font-medium text-[#0E1A45]">
                    Scope note (public)
                  </label>
                  <input
                    id="new-job-scope"
                    value={newScope}
                    onChange={(e) => setNewScope(e.target.value)}
                    placeholder="Single invoice settlement"
                    className="mt-1.5 w-full rounded-[10px] border border-[#CCD3E9] bg-white px-3 py-2 text-[14px] text-[#0E1A45] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-[#CCD3E9] pt-4">
                <p className="text-[13px] font-medium text-[#0E1A45]">
                  Crew slots (rates are sealed privately by each worker)
                </p>
                <div className="mt-2.5 space-y-2">
                  {newRoles.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2">
                      <input
                        aria-label={`Role ${idx + 1}`}
                        value={row.role}
                        onChange={(e) => {
                          const next = [...newRoles];
                          next[idx] = { ...next[idx], role: e.target.value };
                          setNewRoles(next);
                        }}
                        placeholder="Role"
                        className="rounded-[10px] border border-[#CCD3E9] bg-white px-3 py-2 text-[13px] text-[#0E1A45] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
                      />
                      <input
                        aria-label={`Crew name ${idx + 1}`}
                        value={row.displayName}
                        onChange={(e) => {
                          const next = [...newRoles];
                          next[idx] = { ...next[idx], displayName: e.target.value };
                          setNewRoles(next);
                        }}
                        placeholder="Crew name"
                        className="rounded-[10px] border border-[#CCD3E9] bg-white px-3 py-2 text-[13px] text-[#0E1A45] placeholder:text-[#5A6484] focus:border-[#2B4BFF] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#CCD3E9] pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateJob(false)}
                  className="rounded-[8px] border border-[#CCD3E9] bg-transparent px-4 py-2 text-[13px] font-medium text-[#0E1A45] hover:bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-[8px] bg-[#2B4BFF] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#223ED6] cursor-pointer"
                >
                  Create job sheet
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

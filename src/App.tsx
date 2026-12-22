import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppRoute, ConnectedWallet, Job, SableState, SealedRate } from './types/sable';
import {
  buildPermit2DepositMessage,
  createDepositTxHash,
  createRateCommitment,
  formatPoolAddress,
  issueSelectiveDisclosureReceipt,
  truncateHash,
} from './lib/anoma';
import { loadState, resetState, saveState } from './lib/store';
import { connectInjectedBscWallet, DEMO_STUDIO_WALLET, signWithWallet } from './lib/wallet';
import { SableLogoMark } from './components/DotLattice';
import { StudioView } from './components/StudioView';
import { CrewView } from './components/CrewView';
import { PublicJobView } from './components/PublicJobView';
import { ReceiptShareView } from './components/ReceiptShareView';
import { SubtractionComparison } from './components/SubtractionComparison';
import { WalletModal } from './components/WalletModal';
import { PrivacyModelModal } from './components/PrivacyModelModal';

function parseHashRoute(hash: string, jobs: Job[]): AppRoute {
  const clean = hash.replace(/^#\/?/, '').trim();
  const parts = clean.split('/').filter(Boolean);

  if (parts[0] === 'public' && parts[1]) {
    return { view: 'public', publicPageId: parts[1] };
  }
  if (parts[0] === 'receipt' && parts[1] && parts[2]) {
    return { view: 'receipt', jobId: parts[1], workerId: parts[2] };
  }
  if (parts[0] === 'crew') {
    return { view: 'crew', jobId: parts[1], workerId: parts[2] };
  }
  if (parts[0] === 'compare') {
    return { view: 'compare', jobId: parts[1] };
  }
  if (parts[0] === 'studio') {
    return { view: 'studio', jobId: parts[1] };
  }
  return { view: 'studio', jobId: jobs[0]?.id };
}

function routeToHash(route: AppRoute): string {
  switch (route.view) {
    case 'public':
      return `#/public/${route.publicPageId}`;
    case 'receipt':
      return `#/receipt/${route.jobId}/${route.workerId}`;
    case 'crew':
      if (route.jobId && route.workerId) return `#/crew/${route.jobId}/${route.workerId}`;
      if (route.jobId) return `#/crew/${route.jobId}`;
      return '#/crew';
    case 'compare':
      return route.jobId ? `#/compare/${route.jobId}` : '#/compare';
    case 'studio':
    default:
      return route.jobId ? `#/studio/${route.jobId}` : '#/studio';
  }
}

export default function App() {
  const [state, setState] = useState<SableState>(() => loadState());
  const [route, setRoute] = useState<AppRoute>(() => {
    const initial = loadState();
    return parseHashRoute(
      typeof window !== 'undefined' ? window.location.hash : '',
      initial.jobs
    );
  });

  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletConnecting, setWalletConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash, state.jobs));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [state.jobs]);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    if (typeof window !== 'undefined') {
      const target = routeToHash(next);
      if (window.location.hash !== target) {
        window.location.hash = target;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const activeJobId = useMemo(() => {
    if (route.view === 'studio' && route.jobId && state.jobs.some((j) => j.id === route.jobId)) {
      return route.jobId;
    }
    if (route.view === 'crew' && route.jobId && state.jobs.some((j) => j.id === route.jobId)) {
      return route.jobId;
    }
    if (route.view === 'compare' && route.jobId && state.jobs.some((j) => j.id === route.jobId)) {
      return route.jobId;
    }
    if (route.view === 'receipt' && state.jobs.some((j) => j.id === route.jobId)) {
      return route.jobId;
    }
    return state.jobs[0].id;
  }, [route, state.jobs]);

  const activeJob = useMemo(
    () => state.jobs.find((j) => j.id === activeJobId) ?? state.jobs[0],
    [state.jobs, activeJobId]
  );

  const activeWorkerId = useMemo(() => {
    if (
      route.view === 'crew' &&
      route.workerId &&
      state.crew.some((c) => c.jobId === activeJob.id && c.id === route.workerId)
    ) {
      return route.workerId;
    }
    const firstUnsealed = state.crew.find(
      (c) =>
        c.jobId === activeJob.id &&
        !state.sealedRates.some((s) => s.jobId === activeJob.id && s.workerId === c.id)
    );
    return firstUnsealed?.id ?? state.crew.find((c) => c.jobId === activeJob.id)?.id ?? '';
  }, [route, state.crew, state.sealedRates, activeJob.id]);

  const handleConnectInjected = async () => {
    setWalletConnecting(true);
    setWalletError(null);
    try {
      const connected = await connectInjectedBscWallet();
      setWallet(connected);
      setWalletModalOpen(false);
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : 'Could not connect wallet. Try demo mode instead.'
      );
    } finally {
      setWalletConnecting(false);
    }
  };

  const handleConnectDemo = () => {
    setWallet(DEMO_STUDIO_WALLET);
    setWalletError(null);
    setWalletModalOpen(false);
  };

  const handleDisconnectWallet = () => {
    setWallet(null);
    setWalletModalOpen(false);
  };

  const handleSealRate = async (params: {
    jobId: string;
    workerId: string;
    anomaAddress: string;
    amount: number;
    salt: string;
  }) => {
    const commitment = createRateCommitment(params);
    const signPayload = [
      'Sable · Seal rate commitment',
      `Job: ${params.jobId}`,
      `Worker: ${params.workerId}`,
      `Anoma address: ${params.anomaAddress}`,
      `Commitment: ${commitment}`,
      'Note: Sealing locks your rate. It does not move money.',
    ].join('\n');

    const { signature } = await signWithWallet(wallet, signPayload);
    const sealedAt = new Date().toISOString();

    const newSeal: SealedRate = {
      jobId: params.jobId,
      workerId: params.workerId,
      anomaAddress: params.anomaAddress,
      salt: params.salt,
      sealedAmount: params.amount,
      commitment,
      sealedAt,
      signatureHash: signature,
    };

    setState((prev) => ({
      ...prev,
      sealedRates: [
        ...prev.sealedRates.filter(
          (s) => !(s.jobId === params.jobId && s.workerId === params.workerId)
        ),
        newSeal,
      ],
      jobs: prev.jobs.map((j) =>
        j.id === params.jobId
          ? {
              ...j,
              status: j.status === 'draft' ? 'sealing' : j.status,
              updatedAt: sealedAt,
            }
          : j
      ),
    }));
  };

  const handleRecordDeposit = async (job: Job) => {
    const message = buildPermit2DepositMessage({
      jobId: job.id,
      client: job.client,
      amount: job.totalExpected,
      poolAddress: job.poolAddress,
    });

    const { signerAddress } = await signWithWallet(wallet, message);
    const txHash = createDepositTxHash({
      jobId: job.id,
      client: job.client,
      amount: job.totalExpected,
      signerAddress,
    });
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === job.id
          ? {
              ...j,
              depositTx: txHash,
              depositedAt: now,
              status: 'deposited',
              updatedAt: now,
            }
          : j
      ),
    }));
  };

  const handlePayWorker = async (job: Job, sealedRate: SealedRate, paidAmount: number) => {
    const message = [
      'Sable · Studio payout authorization',
      `Job: ${job.id}`,
      `Anoma address: ${sealedRate.anomaAddress}`,
      `Commitment: ${sealedRate.commitment}`,
      `Amount: ${paidAmount} USDT`,
    ].join('\n');

    const { signerAddress } = await signWithWallet(wallet, message);
    const receipt = issueSelectiveDisclosureReceipt({
      jobId: job.id,
      sealedRate,
      paidAmount,
      signerAddress,
    });

    setState((prev) => {
      const nextReceipts = [
        ...prev.receipts.filter(
          (r) => !(r.jobId === job.id && r.workerId === sealedRate.workerId)
        ),
        receipt,
      ];
      const jobCrew = prev.crew.filter((c) => c.jobId === job.id);
      const allPaid =
        jobCrew.length > 0 &&
        jobCrew.every((m) => nextReceipts.some((r) => r.jobId === job.id && r.workerId === m.id));

      return {
        ...prev,
        receipts: nextReceipts,
        jobs: prev.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                status: allPaid ? 'settled' : j.status,
                updatedAt: receipt.issuedAt,
              }
            : j
        ),
      };
    });
  };

  const handleRevealToggle = (jobId: string, workerId: string, reveal: boolean) => {
    setState((prev) => ({
      ...prev,
      receipts: prev.receipts.map((r) =>
        r.jobId === jobId && r.workerId === workerId
          ? { ...r, revealedAmount: reveal ? r.paidAmount : undefined }
          : r
      ),
    }));
  };

  const handleCreateJob = (input: {
    title: string;
    client: string;
    totalExpected: number;
    publicScopeNote: string;
    crew: Array<{ role: string; displayName: string; plannedRate: number }>;
  }) => {
    const now = new Date().toISOString();
    const slug = input.client
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 14);
    const suffix = String(Math.floor(100 + Math.random() * 899));
    const jobId = `job-${slug || 'work'}-${suffix}`;

    const newJob: Job = {
      id: jobId,
      title: input.title,
      client: input.client,
      studioName: 'Studio North',
      totalExpected: input.totalExpected,
      depositTx: null,
      depositedAt: null,
      status: 'sealing',
      publicPageId: jobId,
      poolAddress: formatPoolAddress(),
      currency: 'USDT',
      createdAt: now,
      updatedAt: now,
      publicScopeNote: input.publicScopeNote,
    };

    const sampleAddresses = [
      '0x4B1c902a8d11F394b002c618a7D28E11c9307e9A',
      '0x8F20d319c140e557A612B9e04877C012b5413a0D',
      '0x1C77a0b49280e164F332d79c18a5B2046109c4E2',
      '0x6E39f10b7312c884D005a41e92b1C7753218f9B1',
    ];

    const newCrew = input.crew.map((member, idx) => ({
      id: `w-${slug || 'crew'}-${suffix}-${idx + 1}`,
      jobId,
      role: member.role,
      displayName: member.displayName,
      plannedRate: member.plannedRate,
      ordinaryBscAddress: sampleAddresses[idx % sampleAddresses.length],
    }));

    setState((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      crew: [...prev.crew, ...newCrew],
    }));

    navigate({ view: 'studio', jobId });
  };

  const handleResetDemo = () => {
    const fresh = resetState();
    setState(fresh);
    navigate({ view: 'studio', jobId: fresh.jobs[0].id });
  };

  const navTabClass = (active: boolean) =>
    `rounded-[6px] px-3 py-1 text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
      active
        ? 'bg-white font-medium text-[#0E1A45]'
        : 'text-[#4F5B85] hover:text-[#0E1A45]'
    }`;

  const publicJobForRoute =
    route.view === 'public'
      ? state.jobs.find((j) => j.publicPageId === route.publicPageId)
      : undefined;

  const receiptJob =
    route.view === 'receipt' ? state.jobs.find((j) => j.id === route.jobId) : undefined;
  const receiptWorker =
    route.view === 'receipt'
      ? state.crew.find((c) => c.jobId === route.jobId && c.id === route.workerId)
      : undefined;
  const receiptSeal =
    route.view === 'receipt'
      ? state.sealedRates.find((s) => s.jobId === route.jobId && s.workerId === route.workerId)
      : undefined;
  const receiptRecord =
    route.view === 'receipt'
      ? state.receipts.find((r) => r.jobId === route.jobId && r.workerId === route.workerId)
      : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-[#E9EEFF] text-[#0E1A45]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-[8px] focus:bg-[#2B4BFF] focus:px-3 focus:py-1.5 focus:text-[13px] focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      {/* Sticky 56px top bar — same flat background, 1px hairline bottom border, no blur */}
      <header className="sticky top-0 z-40 h-14 border-b border-[#CCD3E9] bg-[#E9EEFF]">
        <div className="mx-auto flex h-full max-w-[1210px] items-center justify-between gap-4 px-5 md:px-6">
          <div className="flex items-center gap-5 min-w-0">
            <button
              type="button"
              onClick={() => navigate({ view: 'studio', jobId: activeJob.id })}
              className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] text-[#0E1A45] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SableLogoMark />
              <span>Sable</span>
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden sm:inline-flex items-center gap-0.5 rounded-[8px] bg-[#D6DEFA] p-0.5"
            >
              <button
                type="button"
                onClick={() => navigate({ view: 'studio', jobId: activeJob.id })}
                className={navTabClass(route.view === 'studio')}
              >
                Studio
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    view: 'crew',
                    jobId: activeJob.id,
                    workerId: activeWorkerId,
                  })
                }
                className={navTabClass(route.view === 'crew' || route.view === 'receipt')}
              >
                Crew
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({ view: 'public', publicPageId: activeJob.publicPageId })
                }
                className={navTabClass(route.view === 'public')}
              >
                Public
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'compare', jobId: activeJob.id })}
                className={navTabClass(route.view === 'compare')}
              >
                Leak test
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-[12px] text-[#5A6484] whitespace-nowrap">
              Studio North · mock mode
            </span>
            <button
              type="button"
              onClick={() => setWalletModalOpen(true)}
              className="rounded-[8px] border border-[#CCD3E9] bg-transparent px-3 py-1.5 text-[13px] font-medium text-[#0E1A45] transition-colors hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {wallet ? (
                <span className="font-data text-[12px]">
                  {truncateHash(wallet.address, 6, 4)}
                </span>
              ) : (
                'Connect wallet'
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex sm:hidden items-center gap-1 overflow-x-auto border-b border-[#CCD3E9] bg-[#E9EEFF] px-5 py-2"
      >
        <div className="inline-flex items-center gap-0.5 rounded-[8px] bg-[#D6DEFA] p-0.5">
          <button
            type="button"
            onClick={() => navigate({ view: 'studio', jobId: activeJob.id })}
            className={navTabClass(route.view === 'studio')}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() =>
              navigate({ view: 'crew', jobId: activeJob.id, workerId: activeWorkerId })
            }
            className={navTabClass(route.view === 'crew' || route.view === 'receipt')}
          >
            Crew
          </button>
          <button
            type="button"
            onClick={() => navigate({ view: 'public', publicPageId: activeJob.publicPageId })}
            className={navTabClass(route.view === 'public')}
          >
            Public
          </button>
          <button
            type="button"
            onClick={() => navigate({ view: 'compare', jobId: activeJob.id })}
            className={navTabClass(route.view === 'compare')}
          >
            Leak test
          </button>
        </div>
      </nav>

      {/* Main Content — 1210px for data pages; focused views self-centre at 740px */}
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1210px] flex-1 px-5 py-10 md:px-6 md:py-12"
      >
        {route.view === 'studio' && (
          <StudioView
            jobs={state.jobs}
            activeJobId={activeJob.id}
            crew={state.crew}
            sealedRates={state.sealedRates}
            receipts={state.receipts}
            wallet={wallet}
            onSelectJob={(jobId) => navigate({ view: 'studio', jobId })}
            onOpenPublic={(publicPageId) => navigate({ view: 'public', publicPageId })}
            onOpenCrew={(jobId, workerId) => navigate({ view: 'crew', jobId, workerId })}
            onOpenReceipt={(jobId, workerId) => navigate({ view: 'receipt', jobId, workerId })}
            onRecordDeposit={handleRecordDeposit}
            onPayWorker={handlePayWorker}
            onCreateJob={handleCreateJob}
          />
        )}

        {route.view === 'crew' && (
          <CrewView
            jobs={state.jobs}
            activeJobId={activeJob.id}
            activeWorkerId={activeWorkerId}
            crew={state.crew}
            sealedRates={state.sealedRates}
            receipts={state.receipts}
            onSelectJobWorker={(jobId, workerId) => navigate({ view: 'crew', jobId, workerId })}
            onSealRate={handleSealRate}
            onRevealToggle={handleRevealToggle}
            onOpenReceiptShare={(jobId, workerId) =>
              navigate({ view: 'receipt', jobId, workerId })
            }
          />
        )}

        {route.view === 'public' && (
          <PublicJobView
            job={publicJobForRoute}
            onBackToStudio={() => navigate({ view: 'studio', jobId: activeJob.id })}
          />
        )}

        {route.view === 'receipt' && (
          <ReceiptShareView
            job={receiptJob}
            worker={receiptWorker}
            sealedRate={receiptSeal}
            receipt={receiptRecord}
            onBackToCrew={() =>
              navigate({
                view: 'crew',
                jobId: receiptJob?.id ?? activeJob.id,
                workerId: receiptWorker?.id ?? activeWorkerId,
              })
            }
          />
        )}

        {route.view === 'compare' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="radiogroup"
                aria-label="Select job to compare"
                className="inline-flex flex-wrap items-center gap-0.5 rounded-[8px] bg-[#D6DEFA] p-1"
              >
                {state.jobs.map((item) => {
                  const active = item.id === activeJob.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => navigate({ view: 'compare', jobId: item.id })}
                      className={`rounded-[6px] px-3 py-1 text-[12px] font-data transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white font-medium text-[#0E1A45]'
                          : 'text-[#4F5B85] hover:text-[#0E1A45]'
                      }`}
                    >
                      {item.id}
                    </button>
                  );
                })}
              </div>
              <span className="text-[12px] text-[#5A6484]">
                BNB Chain subtraction attack
              </span>
            </div>

            <SubtractionComparison
              key={activeJob.id}
              job={activeJob}
              crew={state.crew.filter((c) => c.jobId === activeJob.id)}
              sealedRates={state.sealedRates.filter((s) => s.jobId === activeJob.id)}
            />
          </div>
        )}
      </main>

      {/* Minimal footer: hairline above, muted attribution left, disclaimer right */}
      <footer className="border-t border-[#CCD3E9] bg-[#E9EEFF]">
        <div className="mx-auto flex max-w-[1210px] flex-col gap-3 px-5 py-5 text-[12px] text-[#5A6484] sm:flex-row sm:items-center sm:justify-between md:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <span>Sable · Studio North on BNB Chain using Anoma</span>
            <button
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
              className="text-[#2B4BFF] hover:underline cursor-pointer"
            >
              Privacy model
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="hover:text-[#0E1A45] cursor-pointer"
            >
              Reset demo
            </button>
          </div>
          <span>Mock mode — local Keccak-256 commitments via Viem, no live funds move.</span>
        </div>
      </footer>

      <WalletModal
        open={walletModalOpen}
        wallet={wallet}
        connecting={walletConnecting}
        error={walletError}
        onClose={() => setWalletModalOpen(false)}
        onConnectInjected={handleConnectInjected}
        onConnectDemo={handleConnectDemo}
        onDisconnect={handleDisconnectWallet}
      />

      <PrivacyModelModal open={privacyModalOpen} onClose={() => setPrivacyModalOpen(false)} />
    </div>
  );
}

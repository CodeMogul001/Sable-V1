import { X } from 'lucide-react';
import type { ConnectedWallet } from '../types/sable';
import { DEMO_STUDIO_WALLET, hasInjectedWallet } from '../lib/wallet';
import { truncateHash } from '../lib/anoma';

interface WalletModalProps {
  open: boolean;
  wallet: ConnectedWallet | null;
  connecting: boolean;
  error: string | null;
  onClose: () => void;
  onConnectInjected: () => void;
  onConnectDemo: () => void;
  onDisconnect: () => void;
}

export function WalletModal({
  open,
  wallet,
  connecting,
  error,
  onClose,
  onConnectInjected,
  onConnectDemo,
  onDisconnect,
}: WalletModalProps) {
  if (!open) return null;

  const injectedAvailable = hasInjectedWallet();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1A45]/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
    >
      <div className="w-full max-w-[440px] rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#CCD3E9] pb-4">
          <div>
            <h2 id="wallet-modal-title" className="text-[20px] font-semibold text-[#0E1A45]">
              {wallet ? 'Connected wallet' : 'Connect wallet'}
            </h2>
            <p className="mt-1 text-[13px] text-[#5A6484]">
              BNB Chain signer · mock mode available
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet dialog"
            className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#CCD3E9] text-[#0E1A45] transition-colors hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {wallet ? (
          <div className="mt-5 space-y-5">
            <div className="border-b border-[#CCD3E9] pb-4">
              <p className="text-[12px] text-[#5A6484]">Address</p>
              <p className="font-data mt-1 text-[13px] text-[#0E1A45] break-all">
                {wallet.address}
              </p>
              <p className="mt-2 text-[13px] text-[#4F5B85]">
                {wallet.chainName} · {wallet.mode === 'demo' ? 'Mock mode signer' : 'Browser wallet'}
              </p>
            </div>

            <p className="text-[14px] leading-relaxed text-[#4F5B85]">
              Sealing a rate and opening a receipt do not move funds. The studio wallet signs every
              client deposit and payout.
            </p>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onDisconnect}
                className="rounded-[8px] border border-[#CCD3E9] bg-transparent px-4 py-2 text-[13px] font-medium text-[#0E1A45] transition-colors hover:bg-white cursor-pointer"
              >
                Disconnect
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-[8px] bg-[#2B4BFF] px-5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#223ED6] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <p className="text-[14px] leading-relaxed text-[#4F5B85]">
              Connect a BNB Chain wallet to sign messages via Viem, or use the Studio North demo
              wallet in mock mode.
            </p>

            {error && (
              <p className="border-t border-b border-[#D92D20]/30 py-2.5 text-[13px] text-[#D92D20]">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={onConnectInjected}
              disabled={connecting}
              className="flex w-full items-center justify-between rounded-[3px] border border-[#CCD3E9] bg-[#F4F6FF] px-4 py-3 text-left text-[14px] font-medium text-[#0E1A45] transition-colors hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              <span>{connecting ? 'Waiting for wallet…' : 'Browser wallet (BNB Chain)'}</span>
              <span className="text-[12px] font-normal text-[#5A6484]">
                {injectedAvailable ? 'Detected' : 'Not detected'}
              </span>
            </button>

            <button
              type="button"
              onClick={onConnectDemo}
              className="flex w-full items-center justify-between rounded-[8px] bg-[#2B4BFF] px-4 py-3 text-left text-[14px] font-medium text-white transition-colors hover:bg-[#223ED6] cursor-pointer"
            >
              <span>Demo wallet (mock mode)</span>
              <span className="font-data text-[12px] text-white/90">
                {truncateHash(DEMO_STUDIO_WALLET.address, 6, 4)}
              </span>
            </button>

            <p className="pt-2 text-[12px] leading-relaxed text-[#5A6484]">
              Mock mode computes Keccak-256 commitments in your browser and stores state in
              localStorage.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

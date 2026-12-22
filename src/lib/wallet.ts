import { createWalletClient, custom, type Address } from 'viem';
import { bsc, bscTestnet } from 'viem/chains';
import type { ConnectedWallet } from '../types/sable';
import { createMockSignatureHash } from './anoma';

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

export const DEMO_STUDIO_WALLET: ConnectedWallet = {
  address: '0x71C4e8A2b9031D5e6F1284c90bA7295E44193d08',
  chainId: bsc.id,
  chainName: 'BNB Chain (Demo)',
  mode: 'demo',
};

export function hasInjectedWallet(): boolean {
  return typeof window !== 'undefined' && Boolean(window.ethereum);
}

/**
 * Attempts to connect an injected browser wallet on BNB Smart Chain (chain 56).
 * Falls back gracefully with a readable error if rejected or missing.
 */
export async function connectInjectedBscWallet(): Promise<ConnectedWallet> {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('No browser wallet detected. Use Demo wallet to explore in mock mode.');
  }

  const accounts = (await window.ethereum.request({
    method: 'eth_requestAccounts',
  })) as string[];

  if (!accounts || accounts.length === 0) {
    throw new Error('Wallet returned no accounts.');
  }

  const rawChainId = (await window.ethereum.request({
    method: 'eth_chainId',
  })) as string;

  const chainId = Number.parseInt(rawChainId, 16);
  const chainName =
    chainId === bsc.id
      ? 'BNB Chain'
      : chainId === bscTestnet.id
        ? 'BNB Testnet'
        : `Chain ${chainId}`;

  return {
    address: accounts[0],
    chainId,
    chainName,
    mode: 'injected',
  };
}

export async function switchToBnbChain(): Promise<void> {
  if (typeof window === 'undefined' || !window.ethereum) return;
  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: `0x${bsc.id.toString(16)}` }],
    });
  } catch {
    await window.ethereum.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: `0x${bsc.id.toString(16)}`,
          chainName: 'BNB Smart Chain',
          nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
          rpcUrls: ['https://bsc-dataseed.binance.org/'],
          blockExplorerUrls: ['https://bscscan.com/'],
        },
      ],
    });
  }
}

/**
 * Signs an authorization message using either the real EIP-1193 BNB Chain
 * wallet via viem or the deterministic mock signer in demo mode.
 */
export async function signWithWallet(
  wallet: ConnectedWallet | null,
  message: string
): Promise<{ signature: string; signerAddress: string; isMock: boolean }> {
  if (wallet && wallet.mode === 'injected' && window.ethereum) {
    const chain = wallet.chainId === bscTestnet.id ? bscTestnet : bsc;
    const client = createWalletClient({
      account: wallet.address as Address,
      chain,
      transport: custom(window.ethereum),
    });

    const signature = await client.signMessage({
      account: wallet.address as Address,
      message,
    });

    return { signature, signerAddress: wallet.address, isMock: false };
  }

  const signerAddress = wallet?.address ?? DEMO_STUDIO_WALLET.address;
  return {
    signature: createMockSignatureHash(`${signerAddress}:${message}`),
    signerAddress,
    isMock: true,
  };
}

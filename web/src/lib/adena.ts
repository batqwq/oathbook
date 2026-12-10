import { CHAIN_ID, DEFAULT_GAS_FEE, DEFAULT_GAS_WANTED } from './constants';
import type { ContractCallSpec } from './gnokey';
import type { WalletAccount } from './types';

interface AdenaResponse<T = unknown> {
  code: number;
  status: 'success' | 'failure';
  type: string;
  message: string;
  data?: T;
}

interface AdenaAccountData {
  accountNumber: string;
  address: string;
  coins: string;
  chainId: string;
  sequence: string;
  status: string;
}

interface AdenaTxData {
  hash?: string;
  height?: string;
  check_tx?: unknown;
  deliver_tx?: unknown;
}

interface AdenaProvider {
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<AdenaAccountData>>;
  SwitchNetwork?(chainId: string): Promise<AdenaResponse>;
  DoContract(params: {
    messages: Array<{
      type: '/vm.m_call';
      value: {
        caller: string;
        send: string;
        pkg_path: string;
        func: string;
        args: string[];
      };
    }>;
    gasFee?: number;
    gasWanted?: number;
    memo?: string;
  }): Promise<AdenaResponse<AdenaTxData>>;
  On?(event: 'changedAccount' | 'changedNetwork', listener: (value: string) => void): void;
}

declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}

export function isAdenaInstalled(): boolean {
  return typeof window !== 'undefined' && typeof window.adena !== 'undefined';
}

export async function connectAdenaWallet(): Promise<WalletAccount> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error(
      'Adena Wallet extension not detected. Install Adena or use the copyable gnokey CLI command.'
    );
  }

  const establish = await window.adena.AddEstablish('Oathbook');
  // Code 0 = newly established, Code 4001 = already connected
  if (establish.status !== 'success' && establish.code !== 4001) {
    throw new Error(establish.message || 'Wallet connection was rejected.');
  }

  const accountRes = await window.adena.GetAccount();
  if (accountRes.status !== 'success' || !accountRes.data?.address) {
    throw new Error(accountRes.message || 'Failed to read Adena account.');
  }

  const data = accountRes.data;
  return {
    address: data.address,
    coins: data.coins ?? '',
    chainId: data.chainId ?? CHAIN_ID,
    accountNumber: data.accountNumber ?? '0',
    sequence: data.sequence ?? '0',
  };
}

export async function switchAdenaToOnyx(): Promise<void> {
  if (!isAdenaInstalled() || !window.adena?.SwitchNetwork) {
    throw new Error('Adena SwitchNetwork API is unavailable.');
  }
  const res = await window.adena.SwitchNetwork(CHAIN_ID);
  if (res.status !== 'success') {
    throw new Error(res.message || `Could not switch Adena network to ${CHAIN_ID}.`);
  }
}

export interface ContractTxResult {
  hash: string | null;
  message: string;
}

export async function executeAdenaContractCall(
  callerAddress: string,
  spec: ContractCallSpec,
  memo = 'Oathbook'
): Promise<ContractTxResult> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error(
      'Adena Wallet extension is not installed. Copy the gnokey CLI command below to broadcast directly.'
    );
  }

  const response = await window.adena.DoContract({
    messages: [
      {
        type: '/vm.m_call',
        value: {
          caller: callerAddress,
          send: spec.send,
          pkg_path: spec.pkgPath,
          func: spec.func,
          args: spec.args,
        },
      },
    ],
    gasFee: DEFAULT_GAS_FEE,
    gasWanted: DEFAULT_GAS_WANTED,
    memo,
  });

  if (response.status !== 'success') {
    throw new Error(response.message || `${spec.func} transaction was not accepted.`);
  }

  return {
    hash: response.data?.hash ?? null,
    message: response.message || `${spec.func} broadcast to ${CHAIN_ID}.`,
  };
}

import { ExternalLink, LogOut, Plus, Radio, Wallet } from 'lucide-react';
import { CHAIN_ID, GNOWEB_BASE_URL } from '../lib/constants';
import { formatGnot, parseUgnotFromCoins, shortAddr } from '../lib/format';
import type { ConnectionDiagnostics, WalletAccount } from '../lib/types';

interface HeaderProps {
  diagnostics: ConnectionDiagnostics;
  isPreviewMode: boolean;
  wallet: WalletAccount | null;
  walletBusy: boolean;
  onConnectWallet: () => void;
  onDisconnectWallet: () => void;
  onOpenCreate: () => void;
  onOpenRpcInspector: () => void;
}

export function Header({
  diagnostics,
  isPreviewMode,
  wallet,
  walletBusy,
  onConnectWallet,
  onDisconnectWallet,
  onOpenCreate,
  onOpenRpcInspector,
}: HeaderProps) {
  const walletUgnot = wallet ? parseUgnotFromCoins(wallet.coins) : null;

  const pillConfig = (() => {
    if (diagnostics.state === 'checking') {
      return {
        dot: 'bg-[#8A6218] animate-pulse',
        border: 'border-[#E3DACB] bg-[#F3EDE3] text-[#5C554E]',
        label: `Probing ${CHAIN_ID}…`,
      };
    }
    if (diagnostics.state === 'live' && !isPreviewMode) {
      return {
        dot: 'bg-[#1F6E4A]',
        border: 'border-[#1F6E4A]/30 bg-[#EBF5EF] text-[#18573A]',
        label: diagnostics.chainStatus
          ? `${CHAIN_ID} · #${diagnostics.chainStatus.latestBlockHeight.toLocaleString('en-US')}`
          : `${CHAIN_ID} Live`,
      };
    }
    if (diagnostics.state === 'realm_not_deployed') {
      return {
        dot: 'bg-[#C2591A]',
        border: 'border-[#C2591A]/35 bg-[#FDF2EA] text-[#9A4210]',
        label: diagnostics.chainStatus
          ? `${CHAIN_ID} RPC · Preview`
          : `${CHAIN_ID} · Pending Deploy`,
      };
    }
    return {
      dot: 'bg-[#A82A2A]',
      border: 'border-[#A82A2A]/30 bg-[#FBECEC] text-[#8E2222]',
      label: isPreviewMode ? 'Demo Preview' : 'RPC Offline',
    };
  })();

  return (
    <header className="sticky top-0 z-30 border-b border-[#E3DACB] bg-[#FAF7F2]/95 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Mark — strictly "Oathbook" */}
        <a href="#top" className="flex items-center gap-3 group shrink-0">
          <div className="w-9 h-9 rounded-lg border border-[#C2591A]/30 bg-[#FDF2EA] flex items-center justify-center shadow-[0_1px_2px_rgba(24,22,21,0.06)] group-hover:border-[#C2591A]/60 transition-colors">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 5.5C4 4.67 4.67 4 5.5 4H11C12.1 4 13 4.9 13 6V19.5C13 18.67 12.1 18 11 18H5.5C4.67 18 4 17.33 4 16.5V5.5Z"
                stroke="#181615"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M20 5.5C20 4.67 19.33 4 18.5 4H13C11.9 4 11 4.9 11 6V19.5C11 18.67 11.9 18 13 18H18.5C19.33 18 20 17.33 20 16.5V5.5Z"
                stroke="#181615"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <circle cx="16.2" cy="11.2" r="2.3" fill="#C2591A" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="font-editorial text-xl font-semibold tracking-tight text-[#181615]">
              Oathbook
            </div>
            <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#7A7168] hidden sm:block">
              Accountability Escrow
            </div>
          </div>
        </a>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Live onyx-1 Connection Pill */}
          <button
            type="button"
            onClick={onOpenRpcInspector}
            title="Inspect live onyx-1 RPC status & toggle preview mode"
            className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full border text-xs font-mono transition-colors hover:opacity-90 cursor-pointer ${pillConfig.border}`}
          >
            <span className={`w-2 h-2 rounded-full ${pillConfig.dot}`} />
            <span className="hidden md:inline">{pillConfig.label}</span>
            <span className="md:hidden">{CHAIN_ID}</span>
            <Radio className="w-3 h-3 opacity-70" />
          </button>

          {/* Direct gnoweb Explorer Link */}
          <a
            href={GNOWEB_BASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3DACB] bg-white hover:border-[#CEC2AE] text-xs font-medium text-[#46403A] transition-colors"
            title="Open realm in gnoweb explorer"
          >
            <span>gnoweb</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#847B71]" />
          </a>

          {/* Primary Create Oath Button */}
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C2591A] hover:bg-[#A04610] text-[#FAF7F2] text-xs sm:text-sm font-medium shadow-[0_1px_2px_rgba(24,22,21,0.12)] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Swear Oath</span>
          </button>

          {/* Adena Wallet Button */}
          {wallet ? (
            <div className="inline-flex items-center rounded-lg border border-[#D4C8B8] bg-white overflow-hidden">
              <div className="px-2.5 py-1.5 flex items-center gap-2 text-xs">
                <span className="w-2 h-2 rounded-full bg-[#1F6E4A]" />
                <span className="font-mono font-medium text-[#181615]">
                  {shortAddr(wallet.address)}
                </span>
                {walletUgnot !== null && (
                  <span className="hidden lg:inline font-mono text-[#5C554E] border-l border-[#E3DACB] pl-2">
                    {formatGnot(walletUgnot)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onDisconnectWallet}
                title="Disconnect wallet"
                className="px-2 py-1.5 border-l border-[#E3DACB] text-[#7A7168] hover:text-[#A82A2A] hover:bg-[#FBECEC]/60 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnectWallet}
              disabled={walletBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#181615] bg-[#181615] hover:bg-[#2F2B28] text-[#FAF7F2] text-xs sm:text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {walletBusy ? 'Connecting…' : 'Connect Adena'}
              </span>
              <span className="sm:hidden">Adena</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

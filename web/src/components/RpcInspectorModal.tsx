import { ExternalLink, RefreshCw, Server, X } from 'lucide-react';
import { CHAIN_ID, GNOWEB_BASE_URL, REALM_PKG_PATH, RPC_URL } from '../lib/constants';
import type { ConnectionDiagnostics } from '../lib/types';

interface RpcInspectorModalProps {
  open: boolean;
  diagnostics: ConnectionDiagnostics;
  isPreviewMode: boolean;
  isRefreshing: boolean;
  onClose: () => void;
  onRetryLive: () => void;
  onTogglePreview: (preview: boolean) => void;
}

export function RpcInspectorModal({
  open,
  diagnostics,
  isPreviewMode,
  isRefreshing,
  onClose,
  onRetryLive,
  onTogglePreview,
}: RpcInspectorModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181615]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Live onyx-1 RPC Status"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#D4C8B8] bg-[#FAF7F2] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3DACB] bg-[#F3EDE3]">
          <div className="flex items-center gap-2.5">
            <Server className="w-4 h-4 text-[#C2591A]" />
            <h2 className="font-editorial text-lg font-semibold text-[#181615]">
              Live {CHAIN_ID} RPC Diagnostics
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5C554E] hover:bg-[#E3DACB]/60 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          {/* Status Summary */}
          <div className="rounded-lg border border-[#E3DACB] bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#7A7168]">
                RPC Endpoint
              </span>
              <span className="font-mono text-xs text-[#181615]">{RPC_URL}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#7A7168]">
                Chain Status
              </span>
              {diagnostics.chainStatus ? (
                <span className="font-mono text-xs text-[#1F6E4A] font-medium">
                  {diagnostics.chainStatus.network} · Block #
                  {diagnostics.chainStatus.latestBlockHeight.toLocaleString('en-US')} (
                  {diagnostics.chainStatus.latencyMs}ms)
                </span>
              ) : (
                <span className="font-mono text-xs text-[#A82A2A]">
                  Unreachable / not probed
                </span>
              )}
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-xs font-mono uppercase tracking-wider text-[#7A7168] shrink-0">
                Realm Path
              </span>
              <span className="font-mono text-[11px] text-[#181615] text-right break-all">
                {REALM_PKG_PATH}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#EFE7DB]">
              <span className="text-xs font-mono uppercase tracking-wider text-[#7A7168]">
                vm/qeval Probe
              </span>
              {diagnostics.state === 'live' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[#1F6E4A]">
                  <span className="w-2 h-2 rounded-full bg-[#1F6E4A]" />
                  Live On-Chain
                </span>
              ) : diagnostics.state === 'realm_not_deployed' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[#C2591A]">
                  <span className="w-2 h-2 rounded-full bg-[#C2591A]" />
                  Pending Deployment ({diagnostics.realmErrorType ?? 'InvalidPkgPath'})
                </span>
              ) : diagnostics.state === 'checking' ? (
                <span className="text-xs font-mono text-[#8A6218]">Probing…</span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[#A82A2A]">
                  <span className="w-2 h-2 rounded-full bg-[#A82A2A]" />
                  RPC Unreachable
                </span>
              )}
            </div>
          </div>

          {diagnostics.realmErrorDetail && diagnostics.state !== 'live' && (
            <div className="rounded-lg border border-[#E3DACB] bg-[#F3EDE3] p-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#7A7168] mb-1">
                Last ABCI / RPC Response
              </div>
              <p className="font-mono text-xs text-[#46403A] break-words">
                {diagnostics.realmErrorDetail}
              </p>
            </div>
          )}

          {/* Data Source Mode Toggle */}
          <div className="rounded-lg border border-[#E3DACB] bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium text-[#181615]">Data Source Mode</div>
                <p className="text-xs text-[#5C554E] mt-0.5">
                  Automatically uses live <code className="font-mono">{CHAIN_ID}</code>{' '}
                  state once deployed; falls back honestly to local demo preview otherwise.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[#D4C8B8] bg-[#F3EDE3] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onTogglePreview(false)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    !isPreviewMode
                      ? 'bg-[#181615] text-[#FAF7F2]'
                      : 'text-[#5C554E] hover:text-[#181615]'
                  }`}
                >
                  Live RPC
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePreview(true)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isPreviewMode
                      ? 'bg-[#C2591A] text-[#FAF7F2]'
                      : 'text-[#5C554E] hover:text-[#181615]'
                  }`}
                >
                  Demo
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <a
              href={GNOWEB_BASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2591A] hover:underline"
            >
              <span>Verify on gnoweb explorer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onRetryLive}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#181615] hover:bg-[#2F2B28] text-[#FAF7F2] text-xs font-medium transition-colors disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Re-probe Live RPC</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

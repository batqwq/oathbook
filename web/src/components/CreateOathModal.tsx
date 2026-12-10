import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Shield, Wallet, X } from 'lucide-react';
import { executeAdenaContractCall, isAdenaInstalled } from '../lib/adena';
import {
  MAX_DESC_LEN,
  MAX_TARGET_COUNT,
  MAX_TITLE_LEN,
  MAX_WINDOW_HOURS,
  MIN_TARGET_COUNT,
  MIN_WINDOW_HOURS,
} from '../lib/constants';
import { computeDefaultCooldownSecs, formatDuration } from '../lib/format';
import {
  buildCreateOathCall,
  buildGnokeyCommand,
  validateCreateOath,
} from '../lib/gnokey';
import type { WalletAccount } from '../lib/types';
import { CliCommandBox } from './CliCommandBox';

interface CreateOathModalProps {
  open: boolean;
  wallet: WalletAccount | null;
  isLiveRealm: boolean;
  onClose: () => void;
  onConnectWallet: () => Promise<WalletAccount | null>;
  onTxSuccess: (message: string) => void;
}

const DEFAULT_BENEFICIARY_PLACEHOLDER = 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5';

export function CreateOathModal({
  open,
  wallet,
  isLiveRealm,
  onClose,
  onConnectWallet,
  onTxSuccess,
}: CreateOathModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetCount, setTargetCount] = useState(7);
  const [windowHours, setWindowHours] = useState(24);
  const [stakeGnot, setStakeGnot] = useState('1');
  const [beneficiary, setBeneficiary] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);
  const [txSuccess, setTxSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const validation = useMemo(
    () =>
      validateCreateOath(
        {
          title,
          description,
          targetCount,
          windowHours,
          beneficiary,
          stakeGnot,
        },
        wallet?.address
      ),
    [title, description, targetCount, windowHours, beneficiary, stakeGnot, wallet?.address]
  );

  const cooldownSecs = useMemo(
    () => computeDefaultCooldownSecs(windowHours),
    [windowHours]
  );

  const cliCommand = useMemo(() => {
    const spec = buildCreateOathCall({
      title: title.trim() || 'Ship 7 consecutive days of Gno commits',
      description: description.trim() || 'Daily public PR or commit proof.',
      targetCount: Number.isInteger(targetCount) ? targetCount : 7,
      windowHours: Number.isInteger(windowHours) ? windowHours : 24,
      beneficiary: beneficiary.trim() || DEFAULT_BENEFICIARY_PLACEHOLDER,
      stakeUgnot: validation.stakeUgnot ?? 1_000_000,
    });
    return buildGnokeyCommand(spec);
  }, [title, description, targetCount, windowHours, beneficiary, validation.stakeUgnot]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setTxError(null);
    setTxSuccess(null);

    if (!validation.valid || validation.stakeUgnot === undefined) {
      return;
    }

    if (!isLiveRealm) {
      setTxError(
        'The onyx-1 realm is pending deployment. Your exact gnokey CLI command below is ready as soon as the realm is live.'
      );
      return;
    }

    if (!isAdenaInstalled()) {
      setTxError(
        'Adena Wallet extension not detected. Copy the gnokey CLI command below to broadcast directly.'
      );
      return;
    }

    setSubmitting(true);
    try {
      let account = wallet;
      if (!account) {
        account = await onConnectWallet();
      }
      if (!account) {
        setSubmitting(false);
        return;
      }

      // Re-check non-self beneficiary once wallet is connected
      const finalCheck = validateCreateOath(
        {
          title,
          description,
          targetCount,
          windowHours,
          beneficiary,
          stakeGnot,
        },
        account.address
      );
      if (!finalCheck.valid || finalCheck.stakeUgnot === undefined) {
        setTxError(Object.values(finalCheck.errors)[0] ?? 'Validation failed.');
        setSubmitting(false);
        return;
      }

      const spec = buildCreateOathCall({
        title,
        description,
        targetCount,
        windowHours,
        beneficiary,
        stakeUgnot: finalCheck.stakeUgnot,
      });

      const res = await executeAdenaContractCall(account.address, spec, 'Oathbook CreateOath');
      const msg = res.hash
        ? `Oath sworn on onyx-1! Tx: ${res.hash.slice(0, 14)}…`
        : res.message;
      setTxSuccess(msg);
      onTxSuccess(msg);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181615]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Swear a New Oath"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] rounded-xl border border-[#D4C8B8] bg-[#FAF7F2] shadow-2xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E3DACB] bg-[#F3EDE3]">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#181615]">
              Swear a New Oath
            </h2>
            <p className="text-xs text-[#5C554E] mt-0.5">
              Escrow GNOT behind a windowed streak. Claim 100% on completion or forfeit 90/10.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#5C554E] hover:bg-[#E3DACB]/70 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
          {/* Title */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="oath-title" className="text-xs font-medium text-[#181615]">
                Commitment Title *
              </label>
              <span className="text-[11px] font-mono text-[#7A7168]">
                {title.trim().length}/{MAX_TITLE_LEN}
              </span>
            </div>
            <input
              id="oath-title"
              type="text"
              maxLength={MAX_TITLE_LEN}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Ship 14 consecutive days of verified Gno realm tests"
              className="w-full rounded-lg border border-[#D4C8B8] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#C2591A]"
            />
            {touched && validation.errors.title && (
              <p className="mt-1 text-xs text-[#A82A2A]">{validation.errors.title}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="oath-desc" className="text-xs font-medium text-[#181615]">
                Proof Criteria &amp; Description
              </label>
              <span className="text-[11px] font-mono text-[#7A7168]">
                {description.trim().length}/{MAX_DESC_LEN}
              </span>
            </div>
            <textarea
              id="oath-desc"
              rows={2}
              maxLength={MAX_DESC_LEN}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what verifiable evidence counts for each check-in..."
              className="w-full rounded-lg border border-[#D4C8B8] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#C2591A]"
            />
            {touched && validation.errors.description && (
              <p className="mt-1 text-xs text-[#A82A2A]">{validation.errors.description}</p>
            )}
          </div>

          {/* Streak Terms Row */}
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="oath-target" className="block text-xs font-medium text-[#181615] mb-1">
                Target Check-Ins *
              </label>
              <input
                id="oath-target"
                type="number"
                min={MIN_TARGET_COUNT}
                max={MAX_TARGET_COUNT}
                value={targetCount}
                onChange={(e) => setTargetCount(Number(e.target.value))}
                className="w-full rounded-lg border border-[#D4C8B8] bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#C2591A]"
              />
              <div className="mt-1.5 flex items-center gap-1">
                {[3, 7, 14, 30].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetCount(preset)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                      targetCount === preset
                        ? 'bg-[#181615] text-[#FAF7F2] border-[#181615]'
                        : 'bg-[#F3EDE3] text-[#5C554E] border-[#DFD5C5] hover:border-[#C2591A]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              {touched && validation.errors.targetCount && (
                <p className="mt-1 text-xs text-[#A82A2A]">{validation.errors.targetCount}</p>
              )}
            </div>

            <div>
              <label htmlFor="oath-window" className="block text-xs font-medium text-[#181615] mb-1">
                Window (Hours) *
              </label>
              <input
                id="oath-window"
                type="number"
                min={MIN_WINDOW_HOURS}
                max={MAX_WINDOW_HOURS}
                value={windowHours}
                onChange={(e) => setWindowHours(Number(e.target.value))}
                className="w-full rounded-lg border border-[#D4C8B8] bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#C2591A]"
              />
              <div className="mt-1.5 flex items-center gap-1">
                {[
                  { h: 24, label: '24h' },
                  { h: 48, label: '48h' },
                  { h: 168, label: '7d' },
                ].map((p) => (
                  <button
                    key={p.h}
                    type="button"
                    onClick={() => setWindowHours(p.h)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                      windowHours === p.h
                        ? 'bg-[#181615] text-[#FAF7F2] border-[#181615]'
                        : 'bg-[#F3EDE3] text-[#5C554E] border-[#DFD5C5] hover:border-[#C2591A]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {touched && validation.errors.windowHours && (
                <p className="mt-1 text-xs text-[#A82A2A]">{validation.errors.windowHours}</p>
              )}
            </div>

            <div>
              <label htmlFor="oath-stake" className="block text-xs font-medium text-[#181615] mb-1">
                Stake (GNOT) *
              </label>
              <input
                id="oath-stake"
                type="text"
                inputMode="decimal"
                value={stakeGnot}
                onChange={(e) => setStakeGnot(e.target.value)}
                placeholder="1.0"
                className="w-full rounded-lg border border-[#D4C8B8] bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#C2591A]"
              />
              <div className="mt-1.5 text-[11px] font-mono text-[#7A7168]">
                Min: 0.1 GNOT (100,000 ugnot)
              </div>
              {touched && validation.errors.stakeGnot && (
                <p className="mt-1 text-xs text-[#A82A2A]">{validation.errors.stakeGnot}</p>
              )}
            </div>
          </div>

          {/* Beneficiary */}
          <div>
            <label
              htmlFor="oath-beneficiary"
              className="block text-xs font-medium text-[#181615] mb-1"
            >
              Beneficiary Address (Receives 90% on Missed Window) *
            </label>
            <input
              id="oath-beneficiary"
              type="text"
              value={beneficiary}
              onChange={(e) => setBeneficiary(e.target.value)}
              placeholder={DEFAULT_BENEFICIARY_PLACEHOLDER}
              className="w-full rounded-lg border border-[#D4C8B8] bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#C2591A]"
            />
            {touched && validation.errors.beneficiary && (
              <p className="mt-1 text-xs text-[#A82A2A]">{validation.errors.beneficiary}</p>
            )}
          </div>

          {/* Contract Rules Preview Strip */}
          <div className="rounded-lg border border-[#E3DACB] bg-[#F3EDE3] p-3 text-xs text-[#46403A] flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-[#C2591A] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div>
                <strong>On-Chain Invariants:</strong> First check-in allowed immediately; subsequent
                check-ins enforce an anti-spam cooldown of{' '}
                <span className="font-mono font-medium text-[#181615]">
                  {formatDuration(cooldownSecs)}
                </span>{' '}
                (<code className="font-mono">min(window/4, 6h)</code>).
              </div>
              <div>
                Self-beneficiary is rejected on-chain. Only <code className="font-mono">ugnot</code>{' '}
                is accepted via direct EOA call.
              </div>
            </div>
          </div>

          {txError && (
            <div className="rounded-lg border border-[#A82A2A]/30 bg-[#FBECEC] px-3 py-2.5 text-xs text-[#8E2222] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{txError}</span>
            </div>
          )}

          {txSuccess && (
            <div className="rounded-lg border border-[#1F6E4A]/30 bg-[#EBF5EF] px-3 py-2.5 text-xs text-[#18573A] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{txSuccess}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C2591A] hover:bg-[#A04610] text-[#FAF7F2] text-sm font-medium shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wallet className="w-4 h-4" />
              )}
              <span>{wallet ? 'Sign CreateOath with Adena' : 'Connect Adena & Swear Oath'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#D4C8B8] text-xs font-medium text-[#5C554E] hover:bg-[#F3EDE3] transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <CliCommandBox
            command={cliCommand}
            title="Exact gnokey maketx call · CreateOath"
            compact
          />
        </form>
      </div>
    </div>
  );
}

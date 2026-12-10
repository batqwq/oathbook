import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Gift,
  Heart,
  Link2,
  Loader2,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import { executeAdenaContractCall, isAdenaInstalled } from '../lib/adena';
import { GNOWEB_BASE_URL, MAX_CHEER_LEN, MAX_NOTE_LEN, MAX_URL_LEN } from '../lib/constants';
import {
  computeSlashSplit,
  formatDuration,
  formatGnot,
  formatRelativeTime,
  formatUtcTimestamp,
  getLiveOathTiming,
  getSafeHttpUrl,
  shortAddr,
} from '../lib/format';
import {
  buildCheckInCall,
  buildCheerCall,
  buildClaimCall,
  buildExpireCall,
  buildGnokeyCommand,
  buildSponsorCall,
  validateCheckIn,
  validateCheer,
  validateSponsor,
} from '../lib/gnokey';
import type { OathDetail, WalletAccount } from '../lib/types';
import { CliCommandBox } from './CliCommandBox';
import { StatusBadge } from './StatusBadge';
import { StreakHeatmap } from './StreakHeatmap';

type ActionTab = 'checkin' | 'sponsor' | 'cheer' | 'claim' | 'expire';

interface OathDetailDrawerProps {
  oath: OathDetail | null;
  loading: boolean;
  nowUnix: number;
  wallet: WalletAccount | null;
  isLiveRealm: boolean;
  onClose: () => void;
  onConnectWallet: () => Promise<WalletAccount | null>;
  onTxSuccess: (message: string) => void;
}

export function OathDetailDrawer({
  oath,
  loading,
  nowUnix,
  wallet,
  isLiveRealm,
  onClose,
  onConnectWallet,
  onTxSuccess,
}: OathDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<ActionTab>('checkin');
  const [proofUrl, setProofUrl] = useState('');
  const [checkInNote, setCheckInNote] = useState('');
  const [sponsorAmount, setSponsorAmount] = useState('0.5');
  const [sponsorNote, setSponsorNote] = useState('');
  const [cheerMsg, setCheerMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);
  const [txSuccess, setTxSuccess] = useState<string | null>(null);

  // Pick the most helpful default action tab whenever a new oath is opened
  useEffect(() => {
    if (!oath) return;
    const timing = getLiveOathTiming(oath, nowUnix);
    if (timing.isClaimable) {
      setActiveTab('claim');
    } else if (timing.isExpirable) {
      setActiveTab('expire');
    } else if (timing.effectiveStatus === 'active') {
      setActiveTab('checkin');
    } else {
      setActiveTab('cheer');
    }
    setProofUrl('');
    setCheckInNote('');
    setSponsorAmount('0.5');
    setSponsorNote('');
    setCheerMsg('');
    setTxError(null);
    setTxSuccess(null);
  }, [oath?.id]);

  // Close drawer on Escape
  useEffect(() => {
    if (!oath) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [oath, onClose]);

  const timing = useMemo(
    () => (oath ? getLiveOathTiming(oath, nowUnix) : null),
    [oath, nowUnix]
  );

  const currentCallSpec = useMemo(() => {
    if (!oath) return null;
    switch (activeTab) {
      case 'checkin':
        return buildCheckInCall({
          oathID: oath.id,
          proofURL: proofUrl || 'https://github.com/batqwq/oathbook',
          note: checkInNote || 'Daily verified proof submitted.',
        });
      case 'sponsor': {
        const parsed = validateSponsor(sponsorAmount, sponsorNote);
        return buildSponsorCall({
          oathID: oath.id,
          note: sponsorNote,
          amountUgnot: parsed.amountUgnot ?? 500_000,
        });
      }
      case 'cheer':
        return buildCheerCall({
          oathID: oath.id,
          message: cheerMsg || 'Keep the streak alive!',
        });
      case 'claim':
        return buildClaimCall(oath.id);
      case 'expire':
        return buildExpireCall(oath.id);
    }
  }, [oath, activeTab, proofUrl, checkInNote, sponsorAmount, sponsorNote, cheerMsg]);

  const cliCommand = useMemo(
    () => (currentCallSpec ? buildGnokeyCommand(currentCallSpec) : ''),
    [currentCallSpec]
  );

  if (!oath || !timing) return null;

  const slashSplit = computeSlashSplit(oath.total_pool_ugnot);
  const isWalletCreator = wallet?.address === oath.creator;
  const pct =
    oath.target_count > 0
      ? Math.min(100, Math.floor((oath.count * 100) / oath.target_count))
      : 0;

  const handleSubmitAction = async () => {
    setTxError(null);
    setTxSuccess(null);

    if (!isLiveRealm) {
      setTxError(
        'The onyx-1 realm is pending deployment. Copy the gnokey CLI command below once deployed, or re-probe live RPC.'
      );
      return;
    }

    // Validate form inputs against contract rules before prompting Adena
    let spec;
    if (activeTab === 'checkin') {
      const err = validateCheckIn(proofUrl, checkInNote);
      if (err) {
        setTxError(err);
        return;
      }
      spec = buildCheckInCall({ oathID: oath.id, proofURL: proofUrl, note: checkInNote });
    } else if (activeTab === 'sponsor') {
      const { error, amountUgnot } = validateSponsor(sponsorAmount, sponsorNote);
      if (error || amountUgnot === null) {
        setTxError(error ?? 'Invalid sponsor amount.');
        return;
      }
      spec = buildSponsorCall({ oathID: oath.id, note: sponsorNote, amountUgnot });
    } else if (activeTab === 'cheer') {
      const err = validateCheer(cheerMsg);
      if (err) {
        setTxError(err);
        return;
      }
      spec = buildCheerCall({ oathID: oath.id, message: cheerMsg });
    } else if (activeTab === 'claim') {
      spec = buildClaimCall(oath.id);
    } else {
      spec = buildExpireCall(oath.id);
    }

    if (!isAdenaInstalled()) {
      setTxError(
        'Adena Wallet extension not found in this browser. Copy the gnokey CLI command below to broadcast from terminal.'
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

      const result = await executeAdenaContractCall(
        account.address,
        spec,
        `Oathbook ${spec.func} #${oath.id}`
      );
      const msg = result.hash
        ? `${spec.func} broadcast! Tx: ${result.hash.slice(0, 14)}…`
        : result.message;
      setTxSuccess(msg);
      onTxSuccess(msg);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: ActionTab; label: string; badge?: string }> = [
    { id: 'checkin', label: 'Check In' },
    { id: 'sponsor', label: 'Sponsor' },
    { id: 'cheer', label: 'Cheer' },
    { id: 'claim', label: 'Claim', badge: timing.isClaimable ? '100%' : undefined },
    { id: 'expire', label: 'Expire', badge: timing.isExpirable ? '10%' : undefined },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#181615]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Oath #${oath.id} Details`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl h-full bg-[#FAF7F2] border-l border-[#D4C8B8] shadow-2xl flex flex-col overflow-hidden">
        {/* Sticky Drawer Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#E3DACB] bg-[#F3EDE3] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-semibold text-[#7A7168]">
                FOLIO · OATH #{oath.id}
              </span>
              <StatusBadge
                effectiveStatus={timing.effectiveStatus}
                claimed={oath.claimed}
                settled={oath.settled}
                size="md"
              />
              <a
                href={`${GNOWEB_BASE_URL}:oath/${oath.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-mono text-[#7A7168] hover:text-[#C2591A] transition-colors"
              >
                <span>gnoweb</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <h2 className="mt-2 font-editorial text-2xl font-semibold text-[#181615] leading-snug">
              {oath.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#5C554E] hover:bg-[#E3DACB]/70 transition-colors shrink-0 cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {oath.description && (
            <p className="text-sm text-[#46403A] leading-relaxed">{oath.description}</p>
          )}

          {/* Escrow Ledger Summary */}
          <div className="rounded-xl border border-[#DFD5C5] bg-white p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[#EFE8DC]">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#7A7168]">
                  Creator Stake
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-[#181615]">
                  {formatGnot(oath.stake_ugnot)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#7A7168]">
                  Sponsor Pool
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-[#8A6218]">
                  +{formatGnot(oath.sponsor_pool_ugnot)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#7A7168]">
                  Total Escrow
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-[#1F6E4A]">
                  {formatGnot(oath.total_pool_ugnot)}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A7168]">Creator</span>
                <span className="font-mono text-[#181615]" title={oath.creator}>
                  {shortAddr(oath.creator)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A7168]">Beneficiary (90%)</span>
                <span className="font-mono text-[#181615]" title={oath.beneficiary}>
                  {shortAddr(oath.beneficiary)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A7168]">Window / Cooldown</span>
                <span className="font-mono text-[#181615]">
                  {formatDuration(oath.window_secs)} / {formatDuration(oath.cooldown_secs)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A7168]">Created Height</span>
                <span className="font-mono text-[#181615]">
                  #{oath.created_height.toLocaleString('en-US')}
                </span>
              </div>
              {timing.effectiveStatus === 'active' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#7A7168]">Next Deadline</span>
                    <span className="font-mono text-[#C2591A] font-medium">
                      {formatDuration(timing.remainingSecs)} remaining
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#7A7168]">Check-In Cooldown</span>
                    <span className="font-mono text-[#181615]">
                      {timing.cooldownRemainingSecs > 0
                        ? `Wait ${formatDuration(timing.cooldownRemainingSecs)}`
                        : 'Open now'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Final Settlement Receipt if Claimed or Slashed */}
            {oath.claimed && (
              <div className="rounded-lg bg-[#EBF5EF] border border-[#1F6E4A]/25 p-3 text-xs text-[#18573A] flex items-center gap-2">
                <Award className="w-4 h-4 shrink-0" />
                <span>
                  <strong>100% Claimed:</strong> {formatGnot(oath.total_pool_ugnot)} released to{' '}
                  <code className="font-mono">{shortAddr(oath.creator)}</code> on{' '}
                  {formatUtcTimestamp(oath.settled_at_unix)}.
                </span>
              </div>
            )}
            {oath.settled && !oath.claimed && (
              <div className="rounded-lg bg-[#FBECEC] border border-[#A82A2A]/25 p-3 text-xs text-[#8E2222] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Slashed 90/10:</strong> {formatGnot(oath.beneficiary_payout_ugnot)} to
                  beneficiary, {formatGnot(oath.keeper_reward_ugnot)} keeper reward to{' '}
                  <code className="font-mono">{shortAddr(oath.keeper)}</code> on{' '}
                  {formatUtcTimestamp(oath.settled_at_unix)}.
                </span>
              </div>
            )}
          </div>

          {/* Contribution Heatmap Grid */}
          <section className="rounded-xl border border-[#DFD5C5] bg-white p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#181615]">
                Streak Contribution Heatmap
              </h3>
              <span className="font-mono text-xs font-medium text-[#5C554E]">
                {oath.count}/{oath.target_count} ({pct}%)
              </span>
            </div>
            <StreakHeatmap
              count={oath.count}
              target={oath.target_count}
              expired={timing.effectiveStatus === 'expired'}
              checkIns={oath.check_ins}
            />
          </section>

          {/* Interactive On-Chain Actions + Copyable gnokey CLI */}
          <section className="rounded-xl border border-[#DFD5C5] bg-white overflow-hidden">
            <div className="px-4 sm:px-5 pt-4 border-b border-[#EAE1D3] bg-[#F8F4EC]">
              <div className="text-[11px] font-mono uppercase tracking-[0.09em] text-[#7A7168] mb-2.5">
                On-Chain Actions · Adena &amp; gnokey CLI
              </div>
              <div className="flex items-center gap-1 overflow-x-auto -mb-px">
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setTxError(null);
                        setTxSuccess(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-[#C2591A] text-[#181615] bg-white rounded-t-md'
                          : 'border-transparent text-[#5C554E] hover:text-[#181615]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.badge && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[#C2591A]/15 text-[#A04610]">
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {activeTab === 'checkin' && (
                <div className="space-y-3">
                  {timing.effectiveStatus !== 'active' && (
                    <div className="rounded-lg bg-[#F3EDE3] border border-[#E3DACB] px-3 py-2 text-xs text-[#5C554E]">
                      This Oath is no longer active ({timing.effectiveStatus}). Check-ins are only
                      accepted while active.
                    </div>
                  )}
                  {timing.effectiveStatus === 'active' && timing.cooldownRemainingSecs > 0 && (
                    <div className="rounded-lg bg-[#FDF2EA] border border-[#C2591A]/30 px-3 py-2 text-xs text-[#9A4210] flex items-center gap-2">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>
                        Anti-spam cooldown active: next check-in opens in{' '}
                        <strong>{formatDuration(timing.cooldownRemainingSecs)}</strong>.
                      </span>
                    </div>
                  )}
                  {wallet && !isWalletCreator && (
                    <div className="rounded-lg bg-[#FBF5E6] border border-[#8A6218]/25 px-3 py-2 text-xs text-[#7A5512]">
                      Only the Oath creator (<code className="font-mono">{shortAddr(oath.creator)}</code>)
                      can call <code className="font-mono">CheckIn</code>.
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-[#46403A] mb-1">
                      Verifiable Proof URL <span className="text-[#847B71]">(commit, PR, Strava, IPFS)</span>
                    </label>
                    <input
                      type="url"
                      maxLength={MAX_URL_LEN}
                      value={proofUrl}
                      onChange={(e) => setProofUrl(e.target.value)}
                      placeholder="https://github.com/..."
                      className="w-full rounded-lg border border-[#D4C8B8] bg-[#FAF7F2] px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#C2591A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#46403A] mb-1">
                      Progress Note <span className="text-[#847B71]">({checkInNote.length}/{MAX_NOTE_LEN})</span>
                    </label>
                    <textarea
                      rows={2}
                      maxLength={MAX_NOTE_LEN}
                      value={checkInNote}
                      onChange={(e) => setCheckInNote(e.target.value)}
                      placeholder="Summarize what you shipped or completed in this window..."
                      className="w-full rounded-lg border border-[#D4C8B8] bg-[#FAF7F2] px-3 py-2 text-sm focus:outline-none focus:border-[#C2591A]"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'sponsor' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#5C554E]">
                    Add bonus GNOT to boost this creator&apos;s reward pool (min{' '}
                    <span className="font-mono">0.01 GNOT</span>, active Oaths only). If the creator
                    completes the streak, they claim 100%; if they miss a window, the entire pool
                    slashes 90/10.
                  </p>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#46403A] mb-1">
                        Bonus (GNOT)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={sponsorAmount}
                        onChange={(e) => setSponsorAmount(e.target.value)}
                        placeholder="0.5"
                        className="w-full rounded-lg border border-[#D4C8B8] bg-[#FAF7F2] px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#C2591A]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#46403A] mb-1">
                        Sponsor Note <span className="text-[#847B71]">(optional)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={MAX_NOTE_LEN}
                        value={sponsorNote}
                        onChange={(e) => setSponsorNote(e.target.value)}
                        placeholder="Backing your milestone — finish strong!"
                        className="w-full rounded-lg border border-[#D4C8B8] bg-[#FAF7F2] px-3 py-2 text-sm focus:outline-none focus:border-[#C2591A]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'cheer' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#5C554E]">
                    Post a permanent on-chain encouragement note to this Oath&apos;s ledger (no GNOT
                    stake required).
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#46403A] mb-1">
                      Encouragement Message{' '}
                      <span className="text-[#847B71]">({cheerMsg.length}/{MAX_CHEER_LEN})</span>
                    </label>
                    <textarea
                      rows={2}
                      maxLength={MAX_CHEER_LEN}
                      value={cheerMsg}
                      onChange={(e) => setCheerMsg(e.target.value)}
                      placeholder="Keep going — only two check-ins left!"
                      className="w-full rounded-lg border border-[#D4C8B8] bg-[#FAF7F2] px-3 py-2 text-sm focus:outline-none focus:border-[#C2591A]"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'claim' && (
                <div className="rounded-lg border border-[#1F6E4A]/25 bg-[#EBF5EF] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-medium text-sm text-[#18573A]">
                    <Award className="w-4 h-4" />
                    <span>Claim 100% Escrow Pool + Verified Finisher Badge</span>
                  </div>
                  <p className="text-xs text-[#1F5E41] leading-relaxed">
                    Creator <code className="font-mono">{shortAddr(oath.creator)}</code> receives{' '}
                    <strong>{formatGnot(oath.total_pool_ugnot)}</strong> (
                    {formatGnot(oath.stake_ugnot)} stake + {formatGnot(oath.sponsor_pool_ugnot)}{' '}
                    sponsor pool) once all {oath.target_count} check-ins are complete.
                  </p>
                </div>
              )}

              {activeTab === 'expire' && (
                <div className="rounded-lg border border-[#A82A2A]/25 bg-[#FBECEC] p-4 space-y-2">
                  <div className="flex items-center gap-2 font-medium text-sm text-[#8E2222]">
                    <Flame className="w-4 h-4" />
                    <span>Permissionless Keeper Settlement (90% / 10% Split)</span>
                  </div>
                  <p className="text-xs text-[#7D2222] leading-relaxed">
                    Anyone may call <code className="font-mono">Expire({oath.id})</code> once the
                    check-in deadline passes. Zero-dust exact integer split:
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
                    <div className="rounded bg-white/80 px-2.5 py-1.5 border border-[#A82A2A]/20">
                      <div className="text-[10px] text-[#7A7168] uppercase">Beneficiary (90%)</div>
                      <div className="font-semibold text-[#181615]">
                        {formatGnot(slashSplit.beneficiaryPayoutUgnot)}
                      </div>
                    </div>
                    <div className="rounded bg-white/80 px-2.5 py-1.5 border border-[#A82A2A]/20">
                      <div className="text-[10px] text-[#7A7168] uppercase">Keeper Reward (10%)</div>
                      <div className="font-semibold text-[#A82A2A]">
                        +{formatGnot(slashSplit.keeperRewardUgnot)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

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

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSubmitAction}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C2591A] hover:bg-[#A04610] text-[#FAF7F2] text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wallet className="w-4 h-4" />
                  )}
                  <span>
                    {wallet ? `Sign ${currentCallSpec?.func} with Adena` : 'Connect Adena & Sign'}
                  </span>
                </button>
                <span className="text-[11px] font-mono text-[#7A7168]">
                  or run via gnokey below
                </span>
              </div>

              <CliCommandBox
                command={cliCommand}
                title={`gnokey maketx call · ${currentCallSpec?.func}`}
                compact
              />
            </div>
          </section>

          {/* Verifiable Proof Timeline */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#181615]">
                Verifiable Proof Timeline
              </h3>
              <span className="font-mono text-xs text-[#7A7168]">
                {oath.check_ins.length} recorded
              </span>
            </div>

            {loading ? (
              <div className="rounded-xl border border-[#E3DACB] bg-white p-6 flex items-center justify-center gap-2 text-sm text-[#5C554E]">
                <Loader2 className="w-4 h-4 animate-spin text-[#C2591A]" />
                <span>Loading check-in proofs from onyx-1…</span>
              </div>
            ) : oath.check_ins.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4C8B8] bg-[#F8F4EC] p-5 text-sm text-[#5C554E]">
                No check-ins submitted yet. The creator&apos;s first check-in is open immediately
                without cooldown.
              </div>
            ) : (
              <ol className="space-y-2.5">
                {[...oath.check_ins].reverse().map((entry) => {
                  const safeUrl = getSafeHttpUrl(entry.proof_url);
                  return (
                    <li
                      key={`${entry.index}-${entry.timestamp_unix}`}
                      className="rounded-xl border border-[#E3DACB] bg-white p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F6E4A]">
                          <span className="w-5 h-5 rounded-full bg-[#EBF5EF] border border-[#1F6E4A]/30 flex items-center justify-center text-[11px]">
                            {entry.index}
                          </span>
                          <span>Check-In #{entry.index}</span>
                        </span>
                        <span className="text-[#7A7168]">
                          {formatUtcTimestamp(entry.timestamp_unix)} · block #
                          {entry.block_height.toLocaleString('en-US')}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="text-sm text-[#181615] leading-relaxed">{entry.note}</p>
                      )}
                      {entry.proof_url && (
                        <div className="pt-0.5">
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-mono text-[#C2591A] hover:underline break-all"
                            >
                              <Link2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{entry.proof_url}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#5C554E] break-all">
                              <Link2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{entry.proof_url}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Sponsors & Community Cheers */}
          <div className="grid sm:grid-cols-2 gap-4 pb-6">
            <section className="rounded-xl border border-[#DFD5C5] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-editorial text-base font-semibold text-[#181615] inline-flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-[#8A6218]" />
                  <span>Sponsors</span>
                </h4>
                <span className="font-mono text-xs text-[#7A7168]">{oath.sponsors.length}</span>
              </div>
              {oath.sponsors.length === 0 ? (
                <p className="text-xs text-[#7A7168]">No community sponsors yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {oath.sponsors.map((sp, i) => (
                    <li
                      key={`${sp.sponsor}-${i}`}
                      className="text-xs border-b border-[#F3EDE3] last:border-0 pb-2 last:pb-0"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="text-[#181615] font-medium">{shortAddr(sp.sponsor)}</span>
                        <span className="text-[#8A6218] font-semibold">
                          +{formatGnot(sp.amount_ugnot)}
                        </span>
                      </div>
                      {sp.note && <p className="text-[#5C554E] mt-1 leading-snug">“{sp.note}”</p>}
                      <div className="text-[10px] font-mono text-[#847B71] mt-1">
                        {formatRelativeTime(sp.timestamp_unix, nowUnix)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-[#DFD5C5] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-editorial text-base font-semibold text-[#181615] inline-flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-[#C2591A]" />
                  <span>Community Cheers</span>
                </h4>
                <span className="font-mono text-xs text-[#7A7168]">{oath.cheers.length}</span>
              </div>
              {oath.cheers.length === 0 ? (
                <p className="text-xs text-[#7A7168]">No cheers yet. Be the first to encourage!</p>
              ) : (
                <ul className="space-y-2.5">
                  {oath.cheers.map((ch, i) => (
                    <li
                      key={`${ch.author}-${i}`}
                      className="text-xs border-b border-[#F3EDE3] last:border-0 pb-2 last:pb-0"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="text-[#181615] font-medium">{shortAddr(ch.author)}</span>
                        <span className="text-[10px] text-[#847B71]">
                          {formatRelativeTime(ch.timestamp_unix, nowUnix)}
                        </span>
                      </div>
                      <p className="text-[#46403A] mt-1 leading-snug">{ch.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

import { ArrowUpRight, Clock, Heart, ShieldCheck, Sparkles, Users } from 'lucide-react';
import {
  computeSlashSplit,
  formatDuration,
  formatGnot,
  getLiveOathTiming,
  shortAddr,
} from '../lib/format';
import type { OathSummary } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { StreakHeatmap } from './StreakHeatmap';

interface OathCardProps {
  oath: OathSummary;
  nowUnix: number;
  onSelect: (oath: OathSummary) => void;
}

export function OathCard({ oath, nowUnix, onSelect }: OathCardProps) {
  const timing = getLiveOathTiming(oath, nowUnix);
  const pct =
    oath.target_count > 0
      ? Math.min(100, Math.floor((oath.count * 100) / oath.target_count))
      : 0;
  const slashSplit = computeSlashSplit(oath.total_pool_ugnot);

  const barColor =
    timing.effectiveStatus === 'completed'
      ? 'bg-[#1F6E4A]'
      : timing.effectiveStatus === 'expired'
        ? 'bg-[#A82A2A]'
        : 'bg-[#C2591A]';

  return (
    <article
      onClick={() => onSelect(oath)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(oath);
        }
      }}
      tabIndex={0}
      role="button"
      className="group relative flex flex-col justify-between rounded-xl border border-[#DFD5C5] bg-white p-5 text-left shadow-[0_1px_2px_rgba(24,22,21,0.04)] hover:border-[#C2591A]/55 hover:shadow-[0_6px_20px_rgba(24,22,21,0.07)] transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#C2591A]/40"
    >
      <div>
        {/* Top Folio Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#7A7168] tracking-wide">
              OATH #{String(oath.id).padStart(2, '0')}
            </span>
            <StatusBadge
              effectiveStatus={timing.effectiveStatus}
              claimed={oath.claimed}
              settled={oath.settled}
            />
          </div>

          {/* Live Countdown / Outcome Indicator */}
          <div className="flex items-center gap-1 text-xs font-mono shrink-0">
            {timing.effectiveStatus === 'active' ? (
              <span
                className={`inline-flex items-center gap-1 ${
                  timing.remainingSecs < 6 * 3600 ? 'text-[#A82A2A] font-medium' : 'text-[#5C554E]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatDuration(timing.remainingSecs)} left</span>
              </span>
            ) : timing.isClaimable ? (
              <span className="inline-flex items-center gap-1 text-[#1F6E4A] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Ready to claim</span>
              </span>
            ) : timing.isExpirable ? (
              <span className="inline-flex items-center gap-1 text-[#A82A2A] font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                <span>+{formatGnot(slashSplit.keeperRewardUgnot)} bounty</span>
              </span>
            ) : oath.claimed ? (
              <span className="text-[#1F6E4A]">100% released</span>
            ) : (
              <span className="text-[#847B71]">90/10 settled</span>
            )}
          </div>
        </div>

        {/* Title & Description */}
        <h3 className="mt-3 font-editorial text-xl font-semibold leading-snug text-[#181615] group-hover:text-[#A04610] transition-colors">
          {oath.title}
        </h3>
        {oath.description && (
          <p className="mt-1.5 text-sm text-[#5C554E] line-clamp-2 leading-relaxed">
            {oath.description}
          </p>
        )}

        {/* Visual Streak Progress Bar & Compact Heatmap */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-[#181615] font-medium">
              {oath.count} / {oath.target_count} check-ins
            </span>
            <span className="text-[#7A7168] tabular-nums">{pct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#EFE8DC] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <StreakHeatmap
              count={oath.count}
              target={oath.target_count}
              expired={timing.effectiveStatus === 'expired'}
              compact
            />
            <span className="text-[11px] font-mono text-[#7A7168]">
              {Math.round(oath.window_secs / 3600)}h window
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Escrow Pool & Metadata Strip */}
      <div className="mt-5 pt-3.5 border-t border-[#EFE8DC] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3EDE3] border border-[#E3DACB] font-mono text-xs font-medium text-[#181615]">
              Stake {formatGnot(oath.stake_ugnot)}
            </span>
            {oath.sponsor_pool_ugnot > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FBF5E6] border border-[#8A6218]/25 font-mono text-xs font-medium text-[#7A5512]">
                +{formatGnot(oath.sponsor_pool_ugnot)} sponsor
                {oath.sponsor_count > 1 ? `s (${oath.sponsor_count})` : ''}
              </span>
            )}
          </div>
          <div className="font-mono text-sm font-semibold text-[#181615] tabular-nums">
            {formatGnot(oath.total_pool_ugnot)}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#7A7168]">
          <div className="flex items-center gap-3 font-mono min-w-0">
            <span title={`Creator: ${oath.creator}`} className="truncate">
              by <span className="text-[#46403A]">{shortAddr(oath.creator)}</span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Users className="w-3 h-3" />
              {oath.sponsor_count}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Heart className="w-3 h-3" />
              {oath.cheer_count}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 font-medium text-[#C2591A] group-hover:translate-x-0.5 transition-transform shrink-0">
            Inspect
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </article>
  );
}

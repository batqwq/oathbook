import type { StreakStatus } from '../lib/types';

interface StatusBadgeProps {
  effectiveStatus: StreakStatus;
  claimed: boolean;
  settled: boolean;
  size?: 'sm' | 'md';
}

export function StatusBadge({
  effectiveStatus,
  claimed,
  settled,
  size = 'sm',
}: StatusBadgeProps) {
  const pad = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  if (effectiveStatus === 'completed') {
    if (claimed) {
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-medium border border-[#1F6E4A]/25 bg-[#EBF5EF] text-[#18573A] ${pad}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#1F6E4A]" />
          Verified · Claimed
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full font-medium border border-[#1F6E4A]/40 bg-[#EBF5EF] text-[#18573A] ${pad}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#1F6E4A] animate-pulse" />
        Completed · Claimable
      </span>
    );
  }

  if (effectiveStatus === 'expired') {
    if (settled) {
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-medium border border-[#A82A2A]/25 bg-[#FBECEC] text-[#8E2222] ${pad}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#A82A2A]" />
          Expired · Slashed
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full font-medium border border-[#A82A2A]/40 bg-[#FBECEC] text-[#8E2222] ${pad}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#A82A2A] animate-pulse" />
        Expirable · 10% Keeper
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium border border-[#C2591A]/30 bg-[#FDF2EA] text-[#A04610] ${pad}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#C2591A]" />
      Active Streak
    </span>
  );
}

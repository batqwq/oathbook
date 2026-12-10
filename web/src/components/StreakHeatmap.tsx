import { formatUtcTimestamp } from '../lib/format';
import type { CheckInEntry } from '../lib/types';

interface StreakHeatmapProps {
  count: number;
  target: number;
  expired: boolean;
  checkIns?: CheckInEntry[];
  compact?: boolean;
}

export function StreakHeatmap({
  count,
  target,
  expired,
  checkIns = [],
  compact = false,
}: StreakHeatmapProps) {
  const safeTarget = Math.max(1, target);
  const safeCount = Math.max(0, Math.min(safeTarget, count));

  if (compact) {
    // Compact single-row preview for cards (capped at 14 cells with overflow indicator)
    const displayMax = 14;
    const cells = Math.min(safeTarget, displayMax);
    const ratio = safeTarget > displayMax ? cells / safeTarget : 1;
    const filledCells = Math.min(cells, Math.round(safeCount * ratio));

    return (
      <div className="flex items-center gap-1" aria-label={`Streak progress ${safeCount} of ${safeTarget}`}>
        {Array.from({ length: cells }, (_, idx) => {
          let colorClass = 'bg-[#EAE1D3] border-[#DDD2BF]';
          if (idx < filledCells) {
            colorClass = 'bg-[#1F6E4A] border-[#195B3D]';
          } else if (idx === filledCells && safeCount < safeTarget) {
            colorClass = expired
              ? 'bg-[#A82A2A] border-[#8A2222]'
              : 'bg-[#D9822B] border-[#C2591A]';
          }
          return (
            <span
              key={idx}
              className={`w-2.5 h-2.5 rounded-[2px] border ${colorClass}`}
            />
          );
        })}
        {safeTarget > displayMax && (
          <span className="text-[10px] font-mono text-[#847B71] ml-0.5">
            +{safeTarget - displayMax}
          </span>
        )}
      </div>
    );
  }

  // Full 7-column archival contribution grid matching p/streak RenderStreakGrid
  const checkInByIndex = new Map<number, CheckInEntry>();
  for (const entry of checkIns) {
    checkInByIndex.set(entry.index, entry);
  }

  const maxVisibleCells = Math.min(safeTarget, 140);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 max-w-[340px]">
        {Array.from({ length: maxVisibleCells }, (_, i) => {
          const slotNum = i + 1;
          const entry = checkInByIndex.get(slotNum);
          const isCompleted = i < safeCount;
          const isCurrent = i === safeCount && safeCount < safeTarget;

          let cellStyle =
            'bg-[#F3EDE3] border-[#DFD5C5] text-[#9A9085]';
          let label = `Slot #${slotNum}: Pending future check-in`;

          if (isCompleted) {
            cellStyle =
              'bg-[#1F6E4A] border-[#18563A] text-[#FAF7F2] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]';
            label = entry
              ? `Check-in #${slotNum} · ${formatUtcTimestamp(entry.timestamp_unix)}${
                  entry.note ? ` — ${entry.note}` : ''
                }`
              : `Check-in #${slotNum} completed`;
          } else if (isCurrent) {
            if (expired) {
              cellStyle =
                'bg-[#A82A2A] border-[#861F1F] text-[#FAF7F2]';
              label = `Slot #${slotNum}: Window missed (expired)`;
            } else {
              cellStyle =
                'bg-[#FDF2EA] border-[#C2591A] text-[#A04610] ring-1 ring-[#C2591A]/25';
              label = `Slot #${slotNum}: Current active check-in window`;
            }
          }

          return (
            <div
              key={slotNum}
              title={label}
              className={`h-8 rounded flex items-center justify-center font-mono text-[11px] font-medium border transition-transform hover:scale-105 ${cellStyle}`}
            >
              {slotNum}
            </div>
          );
        })}
      </div>

      {safeTarget > maxVisibleCells && (
        <p className="text-xs font-mono text-[#7A7168]">
          Showing first {maxVisibleCells} of {safeTarget} target slots.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#5C554E] pt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[2px] bg-[#1F6E4A] border border-[#18563A]" />
          Verified Check-In
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[2px] bg-[#FDF2EA] border border-[#C2591A]" />
          Current Window
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[2px] bg-[#A82A2A] border border-[#861F1F]" />
          Missed / Expired
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[2px] bg-[#F3EDE3] border border-[#DFD5C5]" />
          Remaining
        </span>
      </div>
    </div>
  );
}

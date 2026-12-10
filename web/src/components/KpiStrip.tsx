import { formatGnot } from '../lib/format';
import type { ProtocolStats } from '../lib/types';

interface KpiStripProps {
  stats: ProtocolStats;
}

export function KpiStrip({ stats }: KpiStripProps) {
  const items = [
    {
      label: 'Total Escrowed GNOT',
      value: formatGnot(stats.total_escrowed_ugnot, false),
      unit: 'GNOT',
      sub: `${formatGnot(stats.total_volume_ugnot)} lifetime volume`,
      accent: 'text-[#181615]',
    },
    {
      label: 'Active Oaths',
      value: stats.active_oaths.toLocaleString('en-US'),
      unit: null,
      sub: `${stats.total_oaths} sworn · ${stats.expired_oaths} slashed`,
      accent: 'text-[#C2591A]',
    },
    {
      label: 'Verified Completions',
      value: stats.completed_oaths.toLocaleString('en-US'),
      unit: null,
      sub: `${formatGnot(stats.total_claimed_ugnot)} claimed 100%`,
      accent: 'text-[#1F6E4A]',
    },
    {
      label: 'Total Check-Ins',
      value: stats.total_check_ins.toLocaleString('en-US'),
      unit: null,
      sub: `${stats.total_cheers} on-chain cheers`,
      accent: 'text-[#181615]',
    },
  ];

  return (
    <section
      aria-label="Protocol Metrics"
      className="rounded-xl border border-[#DFD5C5] bg-white shadow-[0_1px_3px_rgba(24,22,21,0.04)] overflow-hidden"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EAE1D3]">
        {items.map((item, idx) => (
          <div
            key={item.label}
            className={`p-4 sm:p-5 ${idx % 2 === 1 ? 'border-l lg:border-l-0 border-[#EAE1D3]' : ''}`}
          >
            <div className="text-[11px] font-mono uppercase tracking-[0.09em] text-[#7A7168]">
              {item.label}
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span
                className={`font-mono text-2xl sm:text-[28px] font-semibold tracking-tight tabular-nums ${item.accent}`}
              >
                {item.value}
              </span>
              {item.unit && (
                <span className="font-mono text-xs font-medium text-[#7A7168]">
                  {item.unit}
                </span>
              )}
            </div>
            <div className="mt-1.5 text-xs text-[#5C554E] font-mono">{item.sub}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

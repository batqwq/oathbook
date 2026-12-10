import { useState } from 'react';
import { Award, Check, Code2, Copy, ExternalLink, Package } from 'lucide-react';
import { GNOWEB_STREAK_URL, STREAK_PKG_PATH } from '../lib/constants';
import { formatGnot, renderStreakProgressBar, shortAddr } from '../lib/format';
import type { UserProfile } from '../lib/types';

interface LeaderboardSectionProps {
  profiles: UserProfile[];
  onFilterByAddress: (addr: string) => void;
}

const STREAK_SNIPPET = `import "${STREAK_PKG_PATH}"

// Inside any Gno.land realm:
windowSecs := int64(24 * 3600)
cooldown := streak.DefaultCooldownSecs(windowSecs) // 6h cap
tracker, err := streak.NewTracker(7, windowSecs, cooldown, time.Now().Unix())

// Record a check-in with built-in anti-spam & expiry enforcement:
if err := tracker.RecordCheckIn(time.Now().Unix()); err != nil {
    panic(err.Error())
}

// Deterministic Markdown for gnoweb Render():
md := tracker.RenderSummary(time.Now().Unix())`;

export function LeaderboardSection({
  profiles,
  onFilterByAddress,
}: LeaderboardSectionProps) {
  const [copied, setCopied] = useState(false);
  const [demoCount, setDemoCount] = useState(5);
  const demoTarget = 7;

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(STREAK_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const el = document.createElement('textarea');
      el.value = STREAK_SNIPPET;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section
      id="ecosystem"
      className="grid lg:grid-cols-12 gap-6 items-start pt-2"
      aria-label="Leaderboard and Reusable Streak Package"
    >
      {/* Left 7 Cols: Top Verified Finishers Leaderboard */}
      <div className="lg:col-span-7 rounded-xl border border-[#DFD5C5] bg-white shadow-[0_1px_2px_rgba(24,22,21,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAE1D3] bg-[#F8F4EC] flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.09em] text-[#7A7168]">
              On-Chain Reputation Ledger
            </div>
            <h2 className="font-editorial text-xl font-semibold text-[#181615] mt-0.5">
              Top Verified Finishers &amp; Keepers
            </h2>
          </div>
          <Award className="w-5 h-5 text-[#1F6E4A] shrink-0" />
        </div>

        {profiles.length === 0 ? (
          <div className="p-6 text-sm text-[#5C554E]">
            No participants recorded on-chain yet. Swear the first Oath to appear on the ledger.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EAE1D3] text-[11px] font-mono uppercase tracking-wider text-[#7A7168] bg-[#FAF7F2]">
                  <th className="py-2.5 px-4">Rank</th>
                  <th className="py-2.5 px-3">Participant</th>
                  <th className="py-2.5 px-3 text-right">Badges</th>
                  <th className="py-2.5 px-3 text-right">Best Streak</th>
                  <th className="py-2.5 px-3 text-right">Claimed</th>
                  <th className="py-2.5 px-4 text-right">Keeper</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9DD] text-xs font-mono">
                {profiles.slice(0, 10).map((u, idx) => (
                  <tr
                    key={u.address}
                    className="hover:bg-[#FAF7F2] transition-colors"
                  >
                    <td className="py-3 px-4 font-semibold text-[#7A7168]">#{idx + 1}</td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onFilterByAddress(u.address)}
                        title={`Filter board by ${u.address}`}
                        className="text-[#181615] hover:text-[#C2591A] hover:underline font-medium cursor-pointer"
                      >
                        {shortAddr(u.address)}
                      </button>
                      <div className="text-[10px] text-[#847B71] mt-0.5">
                        {u.created_count} sworn · {formatGnot(u.total_sponsored_ugnot)} sponsored
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {u.completed_count > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EBF5EF] border border-[#1F6E4A]/25 text-[#18573A] font-semibold">
                          ★ {u.completed_count}
                        </span>
                      ) : (
                        <span className="text-[#9A9085]">0</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right text-[#181615] tabular-nums">
                      {u.best_streak}
                    </td>
                    <td className="py-3 px-3 text-right text-[#1F6E4A] font-medium tabular-nums">
                      {formatGnot(u.total_claimed_ugnot)}
                    </td>
                    <td className="py-3 px-4 text-right text-[#8A6218] tabular-nums">
                      {u.total_keeper_earned_ugnot > 0
                        ? formatGnot(u.total_keeper_earned_ugnot)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Right 5 Cols: Ecosystem Reusable Pure Package (p/streak) Card */}
      <div className="lg:col-span-5 rounded-xl border border-[#DFD5C5] bg-white shadow-[0_1px_2px_rgba(24,22,21,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAE1D3] bg-[#F8F4EC] flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.09em] text-[#C2591A]">
              <Package className="w-3.5 h-3.5" />
              <span>Reusable Pure Package · p/streak</span>
            </div>
            <h2 className="font-editorial text-xl font-semibold text-[#181615] mt-0.5">
              Composable Streak Primitives
            </h2>
          </div>
          <a
            href={GNOWEB_STREAK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-mono text-[#5C554E] hover:text-[#C2591A]"
            title="Inspect p/streak on gnoweb"
          >
            <span>Source</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-[#5C554E] leading-relaxed">
            Zero-dependency pure package providing windowed streak state machines, anti-spam
            cooldown guards, and deterministic <code className="font-mono">gnoweb</code> Markdown
            progress bars &amp; heatmaps for any Gno.land realm.
          </p>

          {/* Interactive RenderProgressBar Preview */}
          <div className="rounded-lg border border-[#E3DACB] bg-[#FAF7F2] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#7A7168]">
              <span>streak.RenderProgressBar({demoCount}, {demoTarget}, 12)</span>
              <input
                type="range"
                min={0}
                max={demoTarget}
                value={demoCount}
                onChange={(e) => setDemoCount(Number(e.target.value))}
                aria-label="Preview check-in count"
                className="w-20 accent-[#C2591A] cursor-pointer"
              />
            </div>
            <div className="font-mono text-xs text-[#181615] bg-white rounded border border-[#E3DACB] px-2.5 py-1.5 overflow-x-auto">
              {renderStreakProgressBar(demoCount, demoTarget, 12)}
            </div>
          </div>

          {/* Copyable Import & Usage Snippet */}
          <div className="rounded-lg border border-[#D9CEBC] bg-[#1C1917] text-[#F5EFE6] overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#2F2A26] bg-[#24201D]">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#CFC4B4]">
                <Code2 className="w-3.5 h-3.5 text-[#E08A4F]" />
                <span>realm.gno</span>
              </span>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-[#332D29] hover:bg-[#433B35] text-[#F5EFE6] transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-[#58C48B]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Import</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 text-[11px] font-mono leading-relaxed overflow-x-auto text-[#ECE4D8]">
              <code>{STREAK_SNIPPET}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Info,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { CreateOathModal } from './components/CreateOathModal';
import { Header } from './components/Header';
import { KpiStrip } from './components/KpiStrip';
import { LeaderboardSection } from './components/LeaderboardSection';
import { OathCard } from './components/OathCard';
import { OathDetailDrawer } from './components/OathDetailDrawer';
import { RpcInspectorModal } from './components/RpcInspectorModal';
import { buildDemoDataset } from './data/demoData';
import { connectAdenaWallet } from './lib/adena';
import {
  CHAIN_ID,
  GNOWEB_BASE_URL,
  GNOWEB_STREAK_URL,
  REALM_PKG_PATH,
  RPC_URL,
  STREAK_PKG_PATH,
} from './lib/constants';
import { getLiveOathTiming } from './lib/format';
import { defaultGnoClient, GnoRpcError } from './lib/gno';
import type {
  ConnectionDiagnostics,
  OathDetail,
  OathStatusFilter,
  OathSummary,
  ProtocolStats,
  UserProfile,
  WalletAccount,
} from './lib/types';

const FILTER_TABS: Array<{ id: OathStatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'expired', label: 'Expired' },
  { id: 'claimable', label: 'Claimable' },
  { id: 'expirable', label: 'Expirable' },
];

export default function App() {
  const [nowUnix, setNowUnix] = useState(() => Math.floor(Date.now() / 1000));

  // Build fresh demo dataset anchored to load time
  const demoData = useMemo(() => buildDemoDataset(), []);

  // Live chain state
  const [liveStats, setLiveStats] = useState<ProtocolStats | null>(null);
  const [liveOaths, setLiveOaths] = useState<OathSummary[]>([]);
  const [liveLeaderboard, setLiveLeaderboard] = useState<UserProfile[]>([]);

  // Diagnostics & honest mode selection
  const [diagnostics, setDiagnostics] = useState<ConnectionDiagnostics>({
    state: 'checking',
    rpcUrl: RPC_URL,
    pkgPath: REALM_PKG_PATH,
    chainStatus: null,
    realmErrorType: null,
    realmErrorDetail: null,
    checkedAtIso: null,
  });
  const [userPreviewOverride, setUserPreviewOverride] = useState<boolean | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & search
  const [statusFilter, setStatusFilter] = useState<OathStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Drawer & modals
  const [selectedOath, setSelectedOath] = useState<OathDetail | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [rpcModalOpen, setRpcModalOpen] = useState(false);

  // Wallet & toast
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [walletBusy, setWalletBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  // Live 1s ticker for countdown timers
  useEffect(() => {
    const id = setInterval(() => {
      setNowUnix(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const probeLiveChain = useCallback(async () => {
    setRefreshing(true);

    // Probe chain status & realm queries concurrently
    const [statusRes, realmRes] = await Promise.allSettled([
      defaultGnoClient.fetchChainStatus(),
      Promise.all([
        defaultGnoClient.fetchStats(),
        defaultGnoClient.fetchOaths(0, 100, 'all'),
      ]),
    ]);

    const chainStatus = statusRes.status === 'fulfilled' ? statusRes.value : null;
    const checkedAtIso = new Date().toISOString();

    if (realmRes.status === 'fulfilled') {
      const [stats, list] = realmRes.value;
      setLiveStats(stats);
      setLiveOaths(list.items);
      setDiagnostics({
        state: 'live',
        rpcUrl: RPC_URL,
        pkgPath: REALM_PKG_PATH,
        chainStatus,
        realmErrorType: null,
        realmErrorDetail: null,
        checkedAtIso,
      });

      // Populate live leaderboard asynchronously without blocking board render
      defaultGnoClient
        .fetchLeaderboardFromOaths(list.items)
        .then((profiles) => setLiveLeaderboard(profiles))
        .catch(() => {
          // Non-fatal: board remains live
        });
    } else {
      const err = realmRes.reason;
      const isNotDeployed =
        err instanceof GnoRpcError && err.kind === 'realm_not_deployed';
      setDiagnostics({
        state: isNotDeployed ? 'realm_not_deployed' : 'rpc_unreachable',
        rpcUrl: RPC_URL,
        pkgPath: REALM_PKG_PATH,
        chainStatus,
        realmErrorType: err instanceof GnoRpcError ? err.errorType : null,
        realmErrorDetail: err instanceof Error ? err.message : String(err),
        checkedAtIso,
      });
    }

    setRefreshing(false);
  }, []);

  useEffect(() => {
    probeLiveChain();
  }, [probeLiveChain]);

  // Decide honestly whether we are showing live chain data or local demo preview
  const isLiveRealmAvailable = diagnostics.state === 'live' && liveStats !== null;
  const isPreviewMode =
    userPreviewOverride !== null ? userPreviewOverride : !isLiveRealmAvailable;

  const activeStats = !isPreviewMode && liveStats ? liveStats : demoData.stats;
  const activeOaths: OathSummary[] = !isPreviewMode && isLiveRealmAvailable
    ? liveOaths
    : demoData.oaths;
  const activeLeaderboard = !isPreviewMode && isLiveRealmAvailable
    ? liveLeaderboard
    : demoData.leaderboard;

  // Compute live filter counts
  const filterCounts = useMemo(() => {
    const counts: Record<OathStatusFilter, number> = {
      all: activeOaths.length,
      active: 0,
      completed: 0,
      expired: 0,
      claimable: 0,
      expirable: 0,
    };
    for (const o of activeOaths) {
      const t = getLiveOathTiming(o, nowUnix);
      if (t.effectiveStatus === 'active' && !o.settled) counts.active++;
      if (t.effectiveStatus === 'completed') counts.completed++;
      if (t.effectiveStatus === 'expired') counts.expired++;
      if (t.isClaimable) counts.claimable++;
      if (t.isExpirable) counts.expirable++;
    }
    return counts;
  }, [activeOaths, nowUnix]);

  const filteredOaths = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeOaths.filter((o) => {
      const t = getLiveOathTiming(o, nowUnix);
      let statusOk = true;
      switch (statusFilter) {
        case 'active':
          statusOk = t.effectiveStatus === 'active' && !o.settled;
          break;
        case 'completed':
          statusOk = t.effectiveStatus === 'completed';
          break;
        case 'expired':
          statusOk = t.effectiveStatus === 'expired';
          break;
        case 'claimable':
          statusOk = t.isClaimable;
          break;
        case 'expirable':
          statusOk = t.isExpirable;
          break;
        default:
          statusOk = true;
      }
      if (!statusOk) return false;

      if (!q) return true;
      return (
        o.title.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.creator.toLowerCase().includes(q) ||
        o.beneficiary.toLowerCase().includes(q) ||
        `#${o.id}` === q ||
        String(o.id) === q
      );
    });
  }, [activeOaths, statusFilter, searchQuery, nowUnix]);

  const handleConnectWallet = useCallback(async (): Promise<WalletAccount | null> => {
    setWalletBusy(true);
    setNotice(null);
    try {
      const account = await connectAdenaWallet();
      setWallet(account);
      setNotice({
        kind: 'info',
        text: `Connected Adena account ${account.address.slice(0, 10)}… on ${account.chainId}.`,
      });
      return account;
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
      return null;
    } finally {
      setWalletBusy(false);
    }
  }, []);

  const handleDisconnectWallet = useCallback(() => {
    setWallet(null);
  }, []);

  const handleSelectOath = useCallback(
    async (oath: OathSummary) => {
      if (isPreviewMode) {
        const found = demoData.oaths.find((item) => item.id === oath.id);
        if (found) {
          setSelectedOath(found);
        }
        return;
      }

      // Optimistically open drawer with summary fields, then load full proof timeline via vm/qeval
      setSelectedOath({
        ...oath,
        check_ins: [],
        sponsors: [],
        cheers: [],
      });
      setDrawerLoading(true);
      try {
        const full = await defaultGnoClient.fetchOath(oath.id);
        setSelectedOath(full);
      } catch (err) {
        setNotice({
          kind: 'error',
          text: `Failed to fetch Oath #${oath.id} details: ${
            err instanceof Error ? err.message : String(err)
          }`,
        });
      } finally {
        setDrawerLoading(false);
      }
    },
    [isPreviewMode, demoData.oaths]
  );

  const handleTxSuccess = useCallback(
    (msg: string) => {
      setNotice({ kind: 'info', text: msg });
      if (!isPreviewMode) {
        setTimeout(() => {
          probeLiveChain();
        }, 2500);
      }
    },
    [isPreviewMode, probeLiveChain]
  );

  const handleFilterByAddress = useCallback((addr: string) => {
    setStatusFilter('all');
    setSearchQuery(addr);
    document.getElementById('oath-board')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#181615]">
      <Header
        diagnostics={diagnostics}
        isPreviewMode={isPreviewMode}
        wallet={wallet}
        walletBusy={walletBusy}
        onConnectWallet={handleConnectWallet}
        onDisconnectWallet={handleDisconnectWallet}
        onOpenCreate={() => setCreateOpen(true)}
        onOpenRpcInspector={() => setRpcModalOpen(true)}
      />

      {/* Honest Live-RPC / Pre-Deploy Preview Banner */}
      {isPreviewMode && (
        <div className="border-b border-[#D8BFA4] bg-[#FDF2EA]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#7C360E]">
              <Info className="w-4 h-4 shrink-0 text-[#C2591A]" />
              <span>
                {diagnostics.state === 'realm_not_deployed' ? (
                  <>
                    <strong>Live {CHAIN_ID} realm pending deployment</strong> — previewing local
                    demo state.
                    {diagnostics.chainStatus && (
                      <span className="ml-1.5 font-mono text-[11px] text-[#9A4A1B]">
                        (RPC online · block #
                        {diagnostics.chainStatus.latestBlockHeight.toLocaleString('en-US')})
                      </span>
                    )}
                  </>
                ) : diagnostics.state === 'rpc_unreachable' ? (
                  <>
                    <strong>Unable to reach {CHAIN_ID} RPC</strong> — previewing local demo state.
                  </>
                ) : diagnostics.state === 'checking' ? (
                  <>
                    <strong>Probing live {CHAIN_ID} RPC…</strong> showing preview until query
                    resolves.
                  </>
                ) : (
                  <>
                    <strong>Demo Preview Mode enabled</strong> — live {CHAIN_ID} realm is
                    reachable.
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRpcModalOpen(true)}
                className="px-2.5 py-1 rounded-md border border-[#C2591A]/35 bg-white/80 hover:bg-white text-[#8F3E10] font-medium transition-colors cursor-pointer"
              >
                Inspect Live RPC
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserPreviewOverride(null);
                  probeLiveChain();
                }}
                disabled={refreshing}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#C2591A] hover:bg-[#A04610] text-[#FAF7F2] font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Retry Live</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transient Wallet / Tx Notice */}
      {notice && (
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            className={`rounded-lg border px-4 py-2.5 text-xs flex items-center justify-between gap-3 ${
              notice.kind === 'error'
                ? 'border-[#A82A2A]/30 bg-[#FBECEC] text-[#8E2222]'
                : 'border-[#1F6E4A]/30 bg-[#EBF5EF] text-[#18573A]'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-9 space-y-8">
        {/* Editorial Intro & Mechanics */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-2 border-b border-[#E3DACB]">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#C2591A]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Public Accountability Ledger · {CHAIN_ID}</span>
            </div>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#181615] leading-[1.15]">
              Put GNOT behind your word.
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#5C554E] leading-relaxed">
              Swear a public commitment with escrowed GNOT, submit verifiable proof check-ins on a
              windowed streak, attract community sponsors &amp; cheers, and claim{' '}
              <strong className="font-medium text-[#181615]">100%</strong> upon completion — or
              face permissionless <strong className="font-medium text-[#181615]">90/10</strong>{' '}
              beneficiary &amp; keeper slashing if your window lapses.
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-[#5C554E] shrink-0">
            <div className="px-3 py-2 rounded-lg border border-[#E3DACB] bg-[#F3EDE3]/70">
              <div className="text-[10px] uppercase tracking-wider text-[#7A7168]">Slash Split</div>
              <div className="font-semibold text-[#181615] mt-0.5">90% Beneficiary · 10% Keeper</div>
            </div>
            <div className="px-3 py-2 rounded-lg border border-[#E3DACB] bg-[#F3EDE3]/70">
              <div className="text-[10px] uppercase tracking-wider text-[#7A7168]">Min Stake</div>
              <div className="font-semibold text-[#181615] mt-0.5">0.1 GNOT</div>
            </div>
          </div>
        </section>

        {/* KPI Ledger Strip */}
        <KpiStrip stats={activeStats} />

        {/* Filterable Oath Board */}
        <section id="oath-board" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Status Filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {FILTER_TABS.map((tab) => {
                const active = statusFilter === tab.id;
                const count = filterCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#181615] text-[#FAF7F2] border-[#181615]'
                        : 'bg-white text-[#5C554E] border-[#DFD5C5] hover:border-[#C2591A]/50 hover:text-[#181615]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        active ? 'text-[#D6CBB9]' : 'text-[#847B71]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#847B71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, #id, or g1…"
                className="w-full rounded-lg border border-[#DFD5C5] bg-white pl-8 pr-8 py-1.5 text-xs focus:outline-none focus:border-[#C2591A]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#847B71] hover:text-[#181615] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Oath Cards Grid */}
          {filteredOaths.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4C8B8] bg-[#F8F4EC] p-10 text-center space-y-2">
              <p className="font-editorial text-lg text-[#181615]">
                No Oaths match this filter.
              </p>
              <p className="text-xs text-[#5C554E]">
                Try clearing your search or swear a new commitment on {CHAIN_ID}.
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                {(statusFilter !== 'all' || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setSearchQuery('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#D4C8B8] bg-white text-xs font-medium text-[#181615] hover:bg-[#F3EDE3] cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#C2591A] text-[#FAF7F2] text-xs font-medium hover:bg-[#A04610] cursor-pointer"
                >
                  Swear an Oath
                </button>
              </div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredOaths.map((oath) => (
                <OathCard
                  key={oath.id}
                  oath={oath}
                  nowUnix={nowUnix}
                  onSelect={handleSelectOath}
                />
              ))}
            </div>
          )}
        </section>

        {/* Leaderboard & Ecosystem p/streak Package Showcase */}
        <LeaderboardSection
          profiles={activeLeaderboard}
          onFilterByAddress={handleFilterByAddress}
        />
      </main>

      {/* Archival Footer */}
      <footer className="border-t border-[#E3DACB] bg-[#F3EDE3]/70 mt-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5C554E]">
          <div className="space-y-1">
            <div className="font-editorial text-base font-semibold text-[#181615]">
              Oathbook
            </div>
            <div className="font-mono text-[11px] text-[#7A7168] break-all">
              Realm: {REALM_PKG_PATH}
            </div>
            <div className="font-mono text-[11px] text-[#7A7168] break-all">
              Package: {STREAK_PKG_PATH}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <a
              href={GNOWEB_BASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#C2591A]"
            >
              <span>gnoweb Realm</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={GNOWEB_STREAK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#C2591A]"
            >
              <span>p/streak Package</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://github.com/batqwq/oathbook"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#C2591A]"
            >
              <span>GitHub</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>

      {/* Slide-over Oath Detail Drawer */}
      <OathDetailDrawer
        oath={selectedOath}
        loading={drawerLoading}
        nowUnix={nowUnix}
        wallet={wallet}
        isLiveRealm={isLiveRealmAvailable && !isPreviewMode}
        onClose={() => setSelectedOath(null)}
        onConnectWallet={handleConnectWallet}
        onTxSuccess={handleTxSuccess}
      />

      {/* Create Oath Modal */}
      <CreateOathModal
        open={createOpen}
        wallet={wallet}
        isLiveRealm={isLiveRealmAvailable && !isPreviewMode}
        onClose={() => setCreateOpen(false)}
        onConnectWallet={handleConnectWallet}
        onTxSuccess={(msg) => {
          handleTxSuccess(msg);
        }}
      />

      {/* Live RPC Diagnostics & Preview Mode Modal */}
      <RpcInspectorModal
        open={rpcModalOpen}
        diagnostics={diagnostics}
        isPreviewMode={isPreviewMode}
        isRefreshing={refreshing}
        onClose={() => setRpcModalOpen(false)}
        onRetryLive={() => {
          setUserPreviewOverride(null);
          probeLiveChain();
        }}
        onTogglePreview={(preview) => {
          setUserPreviewOverride(preview);
          if (!preview && !isLiveRealmAvailable) {
            probeLiveChain();
          }
        }}
      />
    </div>
  );
}

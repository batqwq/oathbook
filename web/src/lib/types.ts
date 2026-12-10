export type StreakStatus = 'active' | 'completed' | 'expired';

export type OathStatusFilter =
  | 'all'
  | 'active'
  | 'completed'
  | 'expired'
  | 'claimable'
  | 'expirable';

export interface CheckInEntry {
  index: number;
  timestamp_unix: number;
  block_height: number;
  proof_url: string;
  note: string;
}

export interface SponsorEntry {
  sponsor: string;
  amount_ugnot: number;
  note: string;
  timestamp_unix: number;
}

export interface CheerEntry {
  author: string;
  message: string;
  timestamp_unix: number;
}

/** Matches marshalOathJSON(o, nowUnix, false) in gno/r/oathbook/query.gno */
export interface OathSummary {
  id: number;
  creator: string;
  beneficiary: string;
  title: string;
  description: string;
  stake_ugnot: number;
  sponsor_pool_ugnot: number;
  total_pool_ugnot: number;
  status: StreakStatus;
  effective_status: StreakStatus;
  count: number;
  target_count: number;
  best_streak: number;
  progress_percent: number;
  window_secs: number;
  cooldown_secs: number;
  created_at_unix: number;
  created_height: number;
  last_checkin_unix: number;
  completed_at_unix: number;
  deadline_unix: number;
  next_checkin_unix: number;
  remaining_secs: number;
  cooldown_remaining_secs: number;
  claimed: boolean;
  settled: boolean;
  settled_at_unix: number;
  keeper: string;
  keeper_reward_ugnot: number;
  beneficiary_payout_ugnot: number;
  checkin_count: number;
  sponsor_count: number;
  cheer_count: number;
}

/** Matches marshalOathJSON(o, nowUnix, true) in gno/r/oathbook/query.gno */
export interface OathDetail extends OathSummary {
  check_ins: CheckInEntry[];
  sponsors: SponsorEntry[];
  cheers: CheerEntry[];
}

/** Matches ListOathsJSON(...) in gno/r/oathbook/query.gno */
export interface OathListResponse {
  total: number;
  offset: number;
  limit: number;
  items: OathSummary[];
}

/** Matches GetStatsJSON() in gno/r/oathbook/query.gno */
export interface ProtocolStats {
  total_oaths: number;
  active_oaths: number;
  completed_oaths: number;
  expired_oaths: number;
  total_escrowed_ugnot: number;
  total_volume_ugnot: number;
  total_claimed_ugnot: number;
  total_slashed_ugnot: number;
  total_keeper_rewards_ugnot: number;
  total_check_ins: number;
  total_cheers: number;
  min_stake_ugnot: number;
  min_sponsor_ugnot: number;
  beneficiary_bps: number;
  keeper_bps: number;
}

/** Matches GetUserJSON(addr) in gno/r/oathbook/query.gno */
export interface UserProfile {
  address: string;
  found: boolean;
  created_count: number;
  completed_count: number;
  expired_count: number;
  best_streak: number;
  total_staked_ugnot: number;
  total_claimed_ugnot: number;
  total_slashed_ugnot: number;
  total_sponsored_ugnot: number;
  total_keeper_earned_ugnot: number;
  oath_ids: number[];
}

export interface ChainNodeStatus {
  network: string;
  latestBlockHeight: number;
  latestBlockTime: string;
  catchingUp: boolean;
  latencyMs: number;
}

export type RealmConnectionState =
  | 'checking'
  | 'live'
  | 'realm_not_deployed'
  | 'rpc_unreachable';

export interface ConnectionDiagnostics {
  state: RealmConnectionState;
  rpcUrl: string;
  pkgPath: string;
  chainStatus: ChainNodeStatus | null;
  realmErrorType: string | null;
  realmErrorDetail: string | null;
  checkedAtIso: string | null;
}

export interface WalletAccount {
  address: string;
  coins: string;
  chainId: string;
  accountNumber: string;
  sequence: string;
}

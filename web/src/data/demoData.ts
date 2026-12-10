import {
  BENEFICIARY_BPS,
  DEPLOYER_ADDRESS,
  KEEPER_BPS,
  MIN_SPONSOR_UGNOT,
  MIN_STAKE_UGNOT,
} from '../lib/constants';
import { computeSlashSplit } from '../lib/format';
import { sortLeaderboard } from '../lib/gno';
import type { OathDetail, ProtocolStats, UserProfile } from '../lib/types';

// Realistic valid bech32 Gno testnet demo addresses (clearly labeled preview data)
const ADDR_ALICE = DEPLOYER_ADDRESS;
const ADDR_MARA = 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5';
const ADDR_KAI = 'g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj';
const ADDR_ORIN = 'g125em6arxsnj49vx3egjr0hykt8d349z5j57q2h';
const ADDR_VERA = 'g1vh7krmhyjvn59v47k67f54d84d3w7e2x9j6y3m';

export interface DemoDataset {
  stats: ProtocolStats;
  oaths: OathDetail[];
  leaderboard: UserProfile[];
}

export function buildDemoDataset(nowUnix = Math.floor(Date.now() / 1000)): DemoDataset {
  const hour = 3600;
  const day = 86400;

  // Oath #6: Active, 5/7 check-ins, 2 sponsors, healthy pool, 14h remaining
  const o6CheckIns = [
    {
      index: 1,
      timestamp_unix: nowUnix - 5 * day + 2 * hour,
      block_height: 1712040,
      proof_url: 'https://github.com/batqwq/oathbook/commit/a1b2c3d',
      note: 'Designed pure p/streak tracker state machine & cooldown invariants.',
    },
    {
      index: 2,
      timestamp_unix: nowUnix - 4 * day + 1 * hour,
      block_height: 1721880,
      proof_url: 'https://github.com/batqwq/oathbook/pull/1',
      note: 'Added deterministic UTF-8 progress bar and 7-column streak heatmap.',
    },
    {
      index: 3,
      timestamp_unix: nowUnix - 3 * day + 3 * hour,
      block_height: 1730912,
      proof_url: 'https://github.com/batqwq/oathbook/commit/f4e5d6c',
      note: 'Implemented GNOT escrow vault with checks-effects-interactions.',
    },
    {
      index: 4,
      timestamp_unix: nowUnix - 2 * day + 4 * hour,
      block_height: 1740205,
      proof_url: 'https://github.com/batqwq/oathbook/commit/98ab76c',
      note: 'Wrote 28 unit tests covering zero-dust 90/10 slashing & re-entrancy guards.',
    },
    {
      index: 5,
      timestamp_unix: nowUnix - 10 * hour,
      block_height: 1751990,
      proof_url: 'https://github.com/batqwq/oathbook/actions',
      note: 'Shipped vm/qeval JSON endpoints and native Render() Markdown views.',
    },
  ];
  const o6Last = o6CheckIns[o6CheckIns.length - 1].timestamp_unix;
  const o6Window = 24 * hour;
  const o6Cooldown = 6 * hour;
  const oath6: OathDetail = {
    id: 6,
    creator: ADDR_ALICE,
    beneficiary: ADDR_MARA,
    title: 'Ship 7 consecutive days of open-source Gno realm commits',
    description:
      'Commit audited Gno code with passing tests every 24 hours for 7 days straight. Every check-in links to a public commit or PR.',
    stake_ugnot: 5_000_000,
    sponsor_pool_ugnot: 2_500_000,
    total_pool_ugnot: 7_500_000,
    status: 'active',
    effective_status: 'active',
    count: 5,
    target_count: 7,
    best_streak: 5,
    progress_percent: Math.floor((5 * 100) / 7),
    window_secs: o6Window,
    cooldown_secs: o6Cooldown,
    created_at_unix: nowUnix - 5 * day,
    created_height: 1711800,
    last_checkin_unix: o6Last,
    completed_at_unix: 0,
    deadline_unix: o6Last + o6Window,
    next_checkin_unix: o6Last + o6Cooldown,
    remaining_secs: o6Last + o6Window - nowUnix,
    cooldown_remaining_secs: Math.max(0, o6Last + o6Cooldown - nowUnix),
    claimed: false,
    settled: false,
    settled_at_unix: 0,
    keeper: '',
    keeper_reward_ugnot: 0,
    beneficiary_payout_ugnot: 0,
    checkin_count: o6CheckIns.length,
    sponsor_count: 2,
    cheer_count: 3,
    check_ins: o6CheckIns,
    sponsors: [
      {
        sponsor: ADDR_KAI,
        amount_ugnot: 1_500_000,
        note: 'Rooting for clean zero-dust escrow math — finish strong!',
        timestamp_unix: nowUnix - 3 * day,
      },
      {
        sponsor: ADDR_ORIN,
        amount_ugnot: 1_000_000,
        note: 'Love the reusable p/streak package design.',
        timestamp_unix: nowUnix - 1 * day,
      },
    ],
    cheers: [
      {
        author: ADDR_MARA,
        message: 'Two more days to go — do not make me collect the beneficiary payout!',
        timestamp_unix: nowUnix - 8 * hour,
      },
      {
        author: ADDR_KAI,
        message: 'That heatmap looks crisp on gnoweb.',
        timestamp_unix: nowUnix - 2 * day,
      },
      {
        author: ADDR_VERA,
        message: 'Importing p/streak into our community guild realm next week.',
        timestamp_unix: nowUnix - 4 * hour,
      },
    ],
  };

  // Oath #5: Expirable (window elapsed 3h ago, unsettled -> 10% keeper bounty ready!)
  const o5Last = nowUnix - 27 * hour;
  const o5Window = 24 * hour;
  const o5Pool = 4_000_000;
  const oath5: OathDetail = {
    id: 5,
    creator: ADDR_KAI,
    beneficiary: ADDR_ORIN,
    title: 'Run 5 km before 08:00 UTC for 14 mornings',
    description:
      'Morning trail run logged via Strava activity link every 24h window. Miss a day and 90% goes to Orin with a 10% keeper bounty.',
    stake_ugnot: 3_000_000,
    sponsor_pool_ugnot: 1_000_000,
    total_pool_ugnot: o5Pool,
    status: 'active',
    effective_status: 'expired',
    count: 6,
    target_count: 14,
    best_streak: 6,
    progress_percent: Math.floor((6 * 100) / 14),
    window_secs: o5Window,
    cooldown_secs: 6 * hour,
    created_at_unix: nowUnix - 7 * day,
    created_height: 1692100,
    last_checkin_unix: o5Last,
    completed_at_unix: 0,
    deadline_unix: o5Last + o5Window,
    next_checkin_unix: o5Last + 6 * hour,
    remaining_secs: 0,
    cooldown_remaining_secs: 0,
    claimed: false,
    settled: false,
    settled_at_unix: 0,
    keeper: '',
    keeper_reward_ugnot: 0,
    beneficiary_payout_ugnot: 0,
    checkin_count: 6,
    sponsor_count: 1,
    cheer_count: 1,
    check_ins: Array.from({ length: 6 }, (_, i) => ({
      index: i + 1,
      timestamp_unix: nowUnix - (7 - i) * day + 2 * hour,
      block_height: 1694000 + i * 9400,
      proof_url: `https://www.strava.com/activities/1200450${i + 1}`,
      note: `Morning 5.2 km split — steady pace (${5 - (i % 2)}:${18 + i} /km).`,
    })),
    sponsors: [
      {
        sponsor: ADDR_ALICE,
        amount_ugnot: 1_000_000,
        note: 'Extra 1 GNOT if you hit all 14 mornings!',
        timestamp_unix: nowUnix - 6 * day,
      },
    ],
    cheers: [
      {
        author: ADDR_ORIN,
        message: 'Rainy Tuesday is the real test — keep lacing up.',
        timestamp_unix: nowUnix - 3 * day,
      },
    ],
  };

  // Oath #4: Completed & Claimable (ready for 100% claim!)
  const o4Completed = nowUnix - 5 * hour;
  const oath4: OathDetail = {
    id: 4,
    creator: ADDR_MARA,
    beneficiary: ADDR_ALICE,
    title: 'Publish 5 technical security reviews of TM2 & Gno realms',
    description:
      'Deep-dive audit notes covering banker guards, AVL key ordering, and deterministic rendering across five public realms.',
    stake_ugnot: 8_000_000,
    sponsor_pool_ugnot: 4_500_000,
    total_pool_ugnot: 12_500_000,
    status: 'completed',
    effective_status: 'completed',
    count: 5,
    target_count: 5,
    best_streak: 5,
    progress_percent: 100,
    window_secs: 48 * hour,
    cooldown_secs: 6 * hour,
    created_at_unix: nowUnix - 8 * day,
    created_height: 1681400,
    last_checkin_unix: o4Completed,
    completed_at_unix: o4Completed,
    deadline_unix: o4Completed + 48 * hour,
    next_checkin_unix: o4Completed + 6 * hour,
    remaining_secs: 0,
    cooldown_remaining_secs: 0,
    claimed: false,
    settled: false,
    settled_at_unix: 0,
    keeper: '',
    keeper_reward_ugnot: 0,
    beneficiary_payout_ugnot: 0,
    checkin_count: 5,
    sponsor_count: 2,
    cheer_count: 2,
    check_ins: [
      {
        index: 1,
        timestamp_unix: nowUnix - 7 * day,
        block_height: 1689500,
        proof_url: 'https://github.com/gnolang/gno/discussions/101',
        note: 'Review #1: OriginSend denom checks and phantom envelope prevention.',
      },
      {
        index: 2,
        timestamp_unix: nowUnix - 5 * day,
        block_height: 1706200,
        proof_url: 'https://github.com/gnolang/gno/discussions/102',
        note: 'Review #2: Zero-padded uint64 keys for deterministic AVL iteration.',
      },
      {
        index: 3,
        timestamp_unix: nowUnix - 4 * day,
        block_height: 1718400,
        proof_url: 'https://github.com/gnolang/gno/discussions/103',
        note: 'Review #3: Integer bps payout conservation and rounding edge cases.',
      },
      {
        index: 4,
        timestamp_unix: nowUnix - 2 * day,
        block_height: 1736900,
        proof_url: 'https://github.com/gnolang/gno/discussions/104',
        note: 'Review #4: Crossing realm authorization via cur.Previous().IsUserCall().',
      },
      {
        index: 5,
        timestamp_unix: o4Completed,
        block_height: 1753400,
        proof_url: 'https://github.com/gnolang/gno/discussions/105',
        note: 'Review #5: Final checklist published — all 5 audits complete.',
      },
    ],
    sponsors: [
      {
        sponsor: ADDR_VERA,
        amount_ugnot: 2_500_000,
        note: 'Public security notes make the whole ecosystem stronger.',
        timestamp_unix: nowUnix - 6 * day,
      },
      {
        sponsor: ADDR_ALICE,
        amount_ugnot: 2_000_000,
        note: 'Thank you for auditing the banker send patterns!',
        timestamp_unix: nowUnix - 4 * day,
      },
    ],
    cheers: [
      {
        author: ADDR_VERA,
        message: 'Clean sweep! Claim that 12.5 GNOT pool.',
        timestamp_unix: nowUnix - 3 * hour,
      },
      {
        author: ADDR_KAI,
        message: 'Bookmarked review #2 for our next realm.',
        timestamp_unix: nowUnix - 2 * hour,
      },
    ],
  };

  // Oath #3: Active, early progress (2/10), inside cooldown window
  const o3Last = nowUnix - 2 * hour;
  const o3Window = 48 * hour;
  const o3Cooldown = 6 * hour;
  const oath3: OathDetail = {
    id: 3,
    creator: ADDR_VERA,
    beneficiary: ADDR_KAI,
    title: 'Draw and publish 10 tavern character illustrations',
    description:
      'Original ink-and-wash character sketches posted every 48 hours for the community lorebook.',
    stake_ugnot: 2_000_000,
    sponsor_pool_ugnot: 500_000,
    total_pool_ugnot: 2_500_000,
    status: 'active',
    effective_status: 'active',
    count: 2,
    target_count: 10,
    best_streak: 2,
    progress_percent: 20,
    window_secs: o3Window,
    cooldown_secs: o3Cooldown,
    created_at_unix: nowUnix - 3 * day,
    created_height: 1726000,
    last_checkin_unix: o3Last,
    completed_at_unix: 0,
    deadline_unix: o3Last + o3Window,
    next_checkin_unix: o3Last + o3Cooldown,
    remaining_secs: o3Last + o3Window - nowUnix,
    cooldown_remaining_secs: Math.max(0, o3Last + o3Cooldown - nowUnix),
    claimed: false,
    settled: false,
    settled_at_unix: 0,
    keeper: '',
    keeper_reward_ugnot: 0,
    beneficiary_payout_ugnot: 0,
    checkin_count: 2,
    sponsor_count: 1,
    cheer_count: 1,
    check_ins: [
      {
        index: 1,
        timestamp_unix: nowUnix - 2 * day,
        block_height: 1735100,
        proof_url: 'https://ipfs.io/ipfs/bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi',
        note: 'Plate 01 — The Archivist with brass ledger scales.',
      },
      {
        index: 2,
        timestamp_unix: o3Last,
        block_height: 1754500,
        proof_url: 'https://ipfs.io/ipfs/bafybeihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku',
        note: 'Plate 02 — Tavern Quartermaster & wax-seal press.',
      },
    ],
    sponsors: [
      {
        sponsor: ADDR_MARA,
        amount_ugnot: 500_000,
        note: 'Cannot wait to see Plate 10!',
        timestamp_unix: nowUnix - 1 * day,
      },
    ],
    cheers: [
      {
        author: ADDR_ALICE,
        message: 'Plate 02 ink work is gorgeous.',
        timestamp_unix: nowUnix - 1 * hour,
      },
    ],
  };

  // Oath #2: Completed & Claimed (Verified Finisher!)
  const o2Done = nowUnix - 4 * day;
  const oath2: OathDetail = {
    id: 2,
    creator: ADDR_ALICE,
    beneficiary: ADDR_ORIN,
    title: 'Zero-missed-days reading: Go Language Specification cover-to-cover',
    description:
      'Summarize one specification section per day for 12 days with public study notes.',
    stake_ugnot: 4_000_000,
    sponsor_pool_ugnot: 1_500_000,
    total_pool_ugnot: 5_500_000,
    status: 'completed',
    effective_status: 'completed',
    count: 12,
    target_count: 12,
    best_streak: 12,
    progress_percent: 100,
    window_secs: 24 * hour,
    cooldown_secs: 6 * hour,
    created_at_unix: nowUnix - 16 * day,
    created_height: 1610000,
    last_checkin_unix: o2Done,
    completed_at_unix: o2Done,
    deadline_unix: o2Done + 24 * hour,
    next_checkin_unix: o2Done + 6 * hour,
    remaining_secs: 0,
    cooldown_remaining_secs: 0,
    claimed: true,
    settled: true,
    settled_at_unix: o2Done + 1200,
    keeper: '',
    keeper_reward_ugnot: 0,
    beneficiary_payout_ugnot: 0,
    checkin_count: 12,
    sponsor_count: 1,
    cheer_count: 2,
    check_ins: Array.from({ length: 12 }, (_, i) => ({
      index: i + 1,
      timestamp_unix: nowUnix - (15 - i) * day,
      block_height: 1618000 + i * 9000,
      proof_url: `https://go.dev/ref/spec#section-${i + 1}`,
      note: `Completed study summary #${i + 1} with deterministic Gno VM comparison notes.`,
    })),
    sponsors: [
      {
        sponsor: ADDR_MARA,
        amount_ugnot: 1_500_000,
        note: 'Backing deep language mastery.',
        timestamp_unix: nowUnix - 14 * day,
      },
    ],
    cheers: [
      {
        author: ADDR_ORIN,
        message: '12/12! Well earned Verified Finisher badge.',
        timestamp_unix: o2Done + 600,
      },
      {
        author: ADDR_VERA,
        message: 'Those memory model notes saved me hours.',
        timestamp_unix: o2Done + 1800,
      },
    ],
  };

  // Oath #1: Expired & Slashed (settled 90/10 by keeper!)
  const o1Pool = 3_500_000;
  const o1Split = computeSlashSplit(o1Pool);
  const o1Settled = nowUnix - 6 * day;
  const oath1: OathDetail = {
    id: 1,
    creator: ADDR_ORIN,
    beneficiary: ADDR_VERA,
    title: 'Ship daily 1-minute Mandarin pronunciation drills for 10 days',
    description: 'Upload one spoken audio note every 24 hours without breaking the chain.',
    stake_ugnot: 3_000_000,
    sponsor_pool_ugnot: 500_000,
    total_pool_ugnot: o1Pool,
    status: 'expired',
    effective_status: 'expired',
    count: 4,
    target_count: 10,
    best_streak: 4,
    progress_percent: 40,
    window_secs: 24 * hour,
    cooldown_secs: 6 * hour,
    created_at_unix: nowUnix - 11 * day,
    created_height: 1650100,
    last_checkin_unix: o1Settled - 26 * hour,
    completed_at_unix: 0,
    deadline_unix: o1Settled - 2 * hour,
    next_checkin_unix: o1Settled - 20 * hour,
    remaining_secs: 0,
    cooldown_remaining_secs: 0,
    claimed: false,
    settled: true,
    settled_at_unix: o1Settled,
    keeper: ADDR_MARA,
    keeper_reward_ugnot: o1Split.keeperRewardUgnot,
    beneficiary_payout_ugnot: o1Split.beneficiaryPayoutUgnot,
    checkin_count: 4,
    sponsor_count: 1,
    cheer_count: 1,
    check_ins: Array.from({ length: 4 }, (_, i) => ({
      index: i + 1,
      timestamp_unix: nowUnix - (11 - i) * day + hour,
      block_height: 1653000 + i * 9100,
      proof_url: `https://oathbook.example/drills/day-${i + 1}`,
      note: `Tone pair drill session #${i + 1} recorded.`,
    })),
    sponsors: [
      {
        sponsor: ADDR_KAI,
        amount_ugnot: 500_000,
        note: '加油!',
        timestamp_unix: nowUnix - 10 * day,
      },
    ],
    cheers: [
      {
        author: ADDR_VERA,
        message: 'Missed day 5 on a flight — next oath is yours!',
        timestamp_unix: o1Settled + 500,
      },
    ],
  };

  const oaths = [oath6, oath5, oath4, oath3, oath2, oath1];

  const stats: ProtocolStats = {
    total_oaths: 6,
    active_oaths: 3, // on-chain active counter decrements when Expire() settles oath5
    completed_oaths: 2,
    expired_oaths: 1,
    total_escrowed_ugnot:
      oath6.total_pool_ugnot +
      oath5.total_pool_ugnot +
      oath4.total_pool_ugnot +
      oath3.total_pool_ugnot,
    total_volume_ugnot: oaths.reduce((acc, o) => acc + o.total_pool_ugnot, 0),
    total_claimed_ugnot: oath2.total_pool_ugnot,
    total_slashed_ugnot: o1Split.beneficiaryPayoutUgnot,
    total_keeper_rewards_ugnot: o1Split.keeperRewardUgnot,
    total_check_ins: oaths.reduce((acc, o) => acc + o.checkin_count, 0),
    total_cheers: oaths.reduce((acc, o) => acc + o.cheer_count, 0),
    min_stake_ugnot: MIN_STAKE_UGNOT,
    min_sponsor_ugnot: MIN_SPONSOR_UGNOT,
    beneficiary_bps: BENEFICIARY_BPS,
    keeper_bps: KEEPER_BPS,
  };

  const leaderboard = sortLeaderboard([
    {
      address: ADDR_ALICE,
      found: true,
      created_count: 2,
      completed_count: 1,
      expired_count: 0,
      best_streak: 12,
      total_staked_ugnot: 9_000_000,
      total_claimed_ugnot: 5_500_000,
      total_slashed_ugnot: 0,
      total_sponsored_ugnot: 3_000_000,
      total_keeper_earned_ugnot: 0,
      oath_ids: [2, 6],
    },
    {
      address: ADDR_MARA,
      found: true,
      created_count: 1,
      completed_count: 0, // completed oath #4 not yet claimed
      expired_count: 0,
      best_streak: 5,
      total_staked_ugnot: 8_000_000,
      total_claimed_ugnot: 0,
      total_slashed_ugnot: 0,
      total_sponsored_ugnot: 2_000_000,
      total_keeper_earned_ugnot: o1Split.keeperRewardUgnot,
      oath_ids: [4],
    },
    {
      address: ADDR_KAI,
      found: true,
      created_count: 1,
      completed_count: 0,
      expired_count: 0,
      best_streak: 6,
      total_staked_ugnot: 3_000_000,
      total_claimed_ugnot: 0,
      total_slashed_ugnot: 0,
      total_sponsored_ugnot: 2_000_000,
      total_keeper_earned_ugnot: 0,
      oath_ids: [5],
    },
    {
      address: ADDR_ORIN,
      found: true,
      created_count: 1,
      completed_count: 0,
      expired_count: 1,
      best_streak: 4,
      total_staked_ugnot: 3_000_000,
      total_claimed_ugnot: 0,
      total_slashed_ugnot: o1Pool,
      total_sponsored_ugnot: 1_000_000,
      total_keeper_earned_ugnot: 0,
      oath_ids: [1],
    },
    {
      address: ADDR_VERA,
      found: true,
      created_count: 1,
      completed_count: 0,
      expired_count: 0,
      best_streak: 2,
      total_staked_ugnot: 2_000_000,
      total_claimed_ugnot: 0,
      total_slashed_ugnot: 0,
      total_sponsored_ugnot: 2_500_000,
      total_keeper_earned_ugnot: 0,
      oath_ids: [3],
    },
  ]);

  return { stats, oaths, leaderboard };
}

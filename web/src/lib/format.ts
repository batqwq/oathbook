import {
  BPS_DENOMINATOR,
  KEEPER_BPS,
  MAX_DEFAULT_COOLDOWN_SECS,
  UGNOT_PER_GNOT,
} from './constants';
import type { OathSummary, StreakStatus } from './types';

/** Formats integer ugnot identically to formatGNOT in gno/r/oathbook/render.gno */
export function formatGnot(ugnot: number, withUnit = true): string {
  if (!Number.isFinite(ugnot)) {
    return withUnit ? '0 GNOT' : '0';
  }
  const rounded = Math.trunc(ugnot);
  const neg = rounded < 0;
  const abs = Math.abs(rounded);
  const whole = Math.floor(abs / UGNOT_PER_GNOT);
  const frac = abs % UGNOT_PER_GNOT;
  const prefix = neg ? '-' : '';
  const suffix = withUnit ? ' GNOT' : '';

  if (frac === 0) {
    return `${prefix}${whole.toLocaleString('en-US')}${suffix}`;
  }

  const fracStr = String(frac).padStart(6, '0').replace(/0+$/, '');
  return `${prefix}${whole.toLocaleString('en-US')}.${fracStr}${suffix}`;
}

/**
 * Parses a decimal GNOT string (e.g. "1.25") into exact integer ugnot without
 * IEEE-754 floating-point drift. Returns null if invalid or negative.
 */
export function parseGnotToUgnot(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed || !/^\d+(\.\d{0,6})?$/.test(trimmed)) {
    return null;
  }
  const [wholePart, fracPart = ''] = trimmed.split('.');
  const whole = Number(wholePart);
  const frac = Number(fracPart.padEnd(6, '0'));
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return null;
  }
  const total = whole * UGNOT_PER_GNOT + frac;
  return Number.isSafeInteger(total) ? total : null;
}

/** Formats duration matching streak.FormatDuration in gno/p/streak/render.gno */
export function formatDuration(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  if (s <= 0) return '0s';

  const days = Math.floor(s / 86400);
  let rem = s % 86400;
  const hours = Math.floor(rem / 3600);
  rem = rem % 3600;
  const mins = Math.floor(rem / 60);
  const sec = rem % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (sec > 0 && days === 0 && hours === 0) parts.push(`${sec}s`);
  return parts.length > 0 ? parts.join(' ') : '0s';
}

/** Computes default cooldown matching streak.DefaultCooldownSecs */
export function computeDefaultCooldownSecs(windowHours: number): number {
  const windowSecs = Math.max(0, Math.floor(windowHours)) * 3600;
  if (windowSecs < 4) return 0;
  const cd = Math.floor(windowSecs / 4);
  return Math.min(cd, MAX_DEFAULT_COOLDOWN_SECS);
}

/** Exact integer 90/10 split matching Expire() in gno/r/oathbook/oathbook.gno */
export function computeSlashSplit(totalPoolUgnot: number): {
  keeperRewardUgnot: number;
  beneficiaryPayoutUgnot: number;
} {
  const pool = Math.max(0, Math.trunc(totalPoolUgnot));
  const keeperRewardUgnot = Math.floor((pool * KEEPER_BPS) / BPS_DENOMINATOR);
  const beneficiaryPayoutUgnot = pool - keeperRewardUgnot;
  return { keeperRewardUgnot, beneficiaryPayoutUgnot };
}

export function shortAddr(addr: string): string {
  if (!addr) return '—';
  if (addr.length <= 16) return addr;
  return `${addr.slice(0, 9)}…${addr.slice(-5)}`;
}

/** Basic Gno bech32 address format check (`g1` + 38 lowercase alphanumeric chars) */
export function isValidGnoAddress(addr: string): boolean {
  const trimmed = addr.trim();
  return /^g1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{38}$/.test(trimmed);
}

export function formatUtcTimestamp(unixSecs: number): string {
  if (!unixSecs || unixSecs <= 0) return '—';
  const d = new Date(unixSecs * 1000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi} UTC`;
}

export function formatRelativeTime(unixSecs: number, nowUnix: number): string {
  if (!unixSecs || unixSecs <= 0) return '—';
  const diff = nowUnix - unixSecs;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

/** Computes live effective status & countdown from wall-clock nowUnix */
export function getLiveOathTiming(oath: OathSummary, nowUnix: number): {
  effectiveStatus: StreakStatus;
  remainingSecs: number;
  cooldownRemainingSecs: number;
  isClaimable: boolean;
  isExpirable: boolean;
} {
  let effectiveStatus: StreakStatus = oath.status;
  if (oath.status === 'active' && nowUnix > oath.deadline_unix) {
    effectiveStatus = 'expired';
  }

  const remainingSecs =
    effectiveStatus === 'active' ? Math.max(0, oath.deadline_unix - nowUnix) : 0;

  const cooldownRemainingSecs =
    effectiveStatus === 'active' && oath.last_checkin_unix > 0
      ? Math.max(0, oath.next_checkin_unix - nowUnix)
      : 0;

  const isClaimable =
    oath.status === 'completed' && !oath.claimed && !oath.settled;
  const isExpirable = effectiveStatus === 'expired' && !oath.settled;

  return {
    effectiveStatus,
    remainingSecs,
    cooldownRemainingSecs,
    isClaimable,
    isExpirable,
  };
}

/** Validates external proof links so only safe http(s) URLs become clickable anchors */
export function getSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/** Deterministic UTF-8 progress bar matching gno/p/streak/render.gno */
export function renderStreakProgressBar(
  current: number,
  target: number,
  width = 12
): string {
  const safeWidth = width > 0 ? width : 10;
  if (target <= 0) {
    return `[${'░'.repeat(safeWidth)}] 0/0 (0%)`;
  }
  const clamped = Math.max(0, Math.min(target, Math.floor(current)));
  const filled = Math.min(safeWidth, Math.floor((clamped * safeWidth) / target));
  const pct = Math.floor((clamped * 100) / target);
  return `[${'█'.repeat(filled)}${'░'.repeat(safeWidth - filled)}] ${clamped}/${target} (${pct}%)`;
}

/** Parses Adena coins string like "4250000ugnot" into ugnot number */
export function parseUgnotFromCoins(coins: string): number | null {
  if (!coins) return null;
  const match = coins.match(/(\d+)\s*ugnot/i);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isSafeInteger(n) ? n : null;
}

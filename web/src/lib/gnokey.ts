import {
  CHAIN_ID,
  DEFAULT_GAS_FEE,
  DEFAULT_GAS_WANTED,
  DENOM,
  MAX_CHEER_LEN,
  MAX_DESC_LEN,
  MAX_NOTE_LEN,
  MAX_TARGET_COUNT,
  MAX_TITLE_LEN,
  MAX_URL_LEN,
  MAX_WINDOW_HOURS,
  MIN_SPONSOR_UGNOT,
  MIN_STAKE_UGNOT,
  MIN_TARGET_COUNT,
  MIN_WINDOW_HOURS,
  REALM_PKG_PATH,
  RPC_URL,
} from './constants';
import { isValidGnoAddress, parseGnotToUgnot } from './format';

export type OathbookFuncName =
  | 'CreateOath'
  | 'CheckIn'
  | 'Sponsor'
  | 'Cheer'
  | 'Claim'
  | 'Expire';

export interface ContractCallSpec {
  pkgPath: string;
  func: OathbookFuncName;
  args: string[];
  send: string; // e.g. "5000000ugnot" or ""
}

export interface CreateOathInput {
  title: string;
  description: string;
  targetCount: number;
  windowHours: number;
  beneficiary: string;
  stakeGnot: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  stakeUgnot?: number;
}

/** POSIX single-quote shell escaping: wraps in '...' and replaces ' with '\'' */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** Validates CreateOath inputs identically to CreateOath() in gno/r/oathbook/oathbook.gno */
export function validateCreateOath(
  input: CreateOathInput,
  creatorAddress?: string | null
): ValidationResult {
  const errors: Record<string, string> = {};

  const title = input.title.trim();
  const desc = input.description.trim();
  const beneficiary = input.beneficiary.trim();

  if (!title) {
    errors.title = 'Title is required.';
  } else if (title.length > MAX_TITLE_LEN) {
    errors.title = `Title must be ${MAX_TITLE_LEN} characters or fewer (${title.length}/${MAX_TITLE_LEN}).`;
  }

  if (desc.length > MAX_DESC_LEN) {
    errors.description = `Description must be ${MAX_DESC_LEN} characters or fewer (${desc.length}/${MAX_DESC_LEN}).`;
  }

  if (
    !Number.isInteger(input.targetCount) ||
    input.targetCount < MIN_TARGET_COUNT ||
    input.targetCount > MAX_TARGET_COUNT
  ) {
    errors.targetCount = `Target check-ins must be an integer between ${MIN_TARGET_COUNT} and ${MAX_TARGET_COUNT}.`;
  }

  if (
    !Number.isInteger(input.windowHours) ||
    input.windowHours < MIN_WINDOW_HOURS ||
    input.windowHours > MAX_WINDOW_HOURS
  ) {
    errors.windowHours = `Check-in window must be an integer between ${MIN_WINDOW_HOURS} and ${MAX_WINDOW_HOURS} hours.`;
  }

  const stakeUgnot = parseGnotToUgnot(input.stakeGnot);
  if (stakeUgnot === null) {
    errors.stakeGnot = 'Enter a valid GNOT amount (up to 6 decimal places).';
  } else if (stakeUgnot < MIN_STAKE_UGNOT) {
    errors.stakeGnot = 'Minimum stake is 0.1 GNOT (100,000 ugnot).';
  }

  if (!beneficiary) {
    errors.beneficiary = 'Beneficiary Gno address is required.';
  } else if (!isValidGnoAddress(beneficiary)) {
    errors.beneficiary = 'Enter a valid Gno address starting with g1 (40 chars).';
  } else if (creatorAddress && beneficiary === creatorAddress.trim()) {
    errors.beneficiary = 'Beneficiary cannot be the creator address (enforced on-chain).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    stakeUgnot: stakeUgnot ?? undefined,
  };
}

export function validateCheckIn(proofURL: string, note: string): string | null {
  const url = proofURL.trim();
  const n = note.trim();
  if (!url && !n) return 'Provide a proof URL, a progress note, or both.';
  if (url.length > MAX_URL_LEN) return `Proof URL exceeds ${MAX_URL_LEN} characters.`;
  if (n.length > MAX_NOTE_LEN) return `Note exceeds ${MAX_NOTE_LEN} characters.`;
  return null;
}

export function validateSponsor(amountGnot: string, note: string): {
  error: string | null;
  amountUgnot: number | null;
} {
  const amountUgnot = parseGnotToUgnot(amountGnot);
  if (amountUgnot === null) {
    return { error: 'Enter a valid GNOT amount (up to 6 decimal places).', amountUgnot: null };
  }
  if (amountUgnot < MIN_SPONSOR_UGNOT) {
    return { error: 'Minimum sponsor pledge is 0.01 GNOT (10,000 ugnot).', amountUgnot: null };
  }
  if (note.trim().length > MAX_NOTE_LEN) {
    return { error: `Sponsor note exceeds ${MAX_NOTE_LEN} characters.`, amountUgnot };
  }
  return { error: null, amountUgnot };
}

export function validateCheer(message: string): string | null {
  const msg = message.trim();
  if (!msg) return 'Cheer message cannot be empty.';
  if (msg.length > MAX_CHEER_LEN) return `Cheer message exceeds ${MAX_CHEER_LEN} characters.`;
  return null;
}

// Contract call spec builders matching gno/r/oathbook/oathbook.gno parameter order verbatim

export function buildCreateOathCall(params: {
  title: string;
  description: string;
  targetCount: number;
  windowHours: number;
  beneficiary: string;
  stakeUgnot: number;
}): ContractCallSpec {
  return {
    pkgPath: REALM_PKG_PATH,
    func: 'CreateOath',
    args: [
      params.title.trim(),
      params.description.trim(),
      String(Math.trunc(params.targetCount)),
      String(Math.trunc(params.windowHours)),
      params.beneficiary.trim(),
    ],
    send: `${Math.trunc(params.stakeUgnot)}${DENOM}`,
  };
}

export function buildCheckInCall(params: {
  oathID: number;
  proofURL: string;
  note: string;
}): ContractCallSpec {
  return {
    pkgPath: REALM_PKG_PATH,
    func: 'CheckIn',
    args: [String(Math.trunc(params.oathID)), params.proofURL.trim(), params.note.trim()],
    send: '',
  };
}

export function buildSponsorCall(params: {
  oathID: number;
  note: string;
  amountUgnot: number;
}): ContractCallSpec {
  return {
    pkgPath: REALM_PKG_PATH,
    func: 'Sponsor',
    args: [String(Math.trunc(params.oathID)), params.note.trim()],
    send: `${Math.trunc(params.amountUgnot)}${DENOM}`,
  };
}

export function buildCheerCall(params: {
  oathID: number;
  message: string;
}): ContractCallSpec {
  return {
    pkgPath: REALM_PKG_PATH,
    func: 'Cheer',
    args: [String(Math.trunc(params.oathID)), params.message.trim()],
    send: '',
  };
}

export function buildClaimCall(oathID: number): ContractCallSpec {
  return {
    pkgPath: REALM_PKG_PATH,
    func: 'Claim',
    args: [String(Math.trunc(oathID))],
    send: '',
  };
}

export function buildExpireCall(oathID: number): ContractCallSpec {
  return {
    pkgPath: REALM_PKG_PATH,
    func: 'Expire',
    args: [String(Math.trunc(oathID))],
    send: '',
  };
}

export interface GnokeyCommandOptions {
  keyName?: string;
  remote?: string;
  chainId?: string;
  gasFeeUgnot?: number;
  gasWanted?: number;
}

/**
 * Generates an exact, copy-pasteable `gnokey maketx call` command for onyx-1.
 */
export function buildGnokeyCommand(
  spec: ContractCallSpec,
  options: GnokeyCommandOptions = {}
): string {
  const remote = options.remote ?? RPC_URL;
  const chainId = options.chainId ?? CHAIN_ID;
  const gasFee = options.gasFeeUgnot ?? DEFAULT_GAS_FEE;
  const gasWanted = options.gasWanted ?? DEFAULT_GAS_WANTED;
  const keyName = options.keyName?.trim() || '<YOUR_KEY_NAME>';

  const lines: string[] = [
    'gnokey maketx call \\',
    `  -pkgpath ${shellQuote(spec.pkgPath)} \\`,
    `  -func ${shellQuote(spec.func)} \\`,
  ];

  for (const arg of spec.args) {
    lines.push(`  -args ${shellQuote(arg)} \\`);
  }

  if (spec.send) {
    lines.push(`  -send ${shellQuote(spec.send)} \\`);
  }

  lines.push(`  -gas-fee ${shellQuote(`${gasFee}${DENOM}`)} \\`);
  lines.push(`  -gas-wanted ${gasWanted} \\`);
  lines.push(`  -chainid ${shellQuote(chainId)} \\`);
  lines.push(`  -remote ${shellQuote(remote)} \\`);
  lines.push(`  -broadcast \\`);
  lines.push(`  ${keyName}`);

  return lines.join('\n');
}

import { REALM_PKG_PATH, RPC_URL } from './constants';
import type {
  ChainNodeStatus,
  OathDetail,
  OathListResponse,
  OathStatusFilter,
  OathSummary,
  ProtocolStats,
  UserProfile,
} from './types';

export type GnoErrorKind =
  | 'realm_not_deployed'
  | 'rpc_unreachable'
  | 'abci_error'
  | 'parse_error';

export class GnoRpcError extends Error {
  readonly kind: GnoErrorKind;
  readonly errorType: string | null;
  readonly log: string | null;

  constructor(
    message: string,
    kind: GnoErrorKind,
    errorType: string | null = null,
    log: string | null = null
  ) {
    super(message);
    this.name = 'GnoRpcError';
    this.kind = kind;
    this.errorType = errorType;
    this.log = log;
  }
}

interface JsonRpcResponse<T> {
  jsonrpc: string;
  id: number | string;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: string;
  };
}

interface AbciQueryResult {
  response?: {
    ResponseBase?: {
      Error?: { '@type'?: string } | string | null;
      Data?: string | null;
      Log?: string | null;
      Info?: string | null;
    };
    Value?: string | null;
    Height?: string;
  };
}

interface StatusResult {
  node_info?: {
    network?: string;
  };
  sync_info?: {
    latest_block_height?: string;
    latest_block_time?: string;
    catching_up?: boolean;
  };
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8');

/** Encodes a UTF-8 string into standard Base64 without Node-only Buffer APIs. */
export function encodeBase64Utf8(input: string): string {
  const bytes = textEncoder.encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/** Decodes a Base64 string into a UTF-8 string without Node-only Buffer APIs. */
export function decodeBase64Utf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return textDecoder.decode(bytes);
}

/** Escapes a string as a Go double-quoted string literal for vm/qeval expressions. */
export function quoteGoString(value: string): string {
  let out = '"';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    switch (ch) {
      case '\\':
        out += '\\\\';
        break;
      case '"':
        out += '\\"';
        break;
      case '\n':
        out += '\\n';
        break;
      case '\r':
        out += '\\r';
        break;
      case '\t':
        out += '\\t';
        break;
      default:
        out += ch;
    }
  }
  return out + '"';
}

/**
 * Unquotes a Go double-quoted string literal (including \xHH, \uHHHH, \UHHHHHHHH,
 * octal \OOO, and standard Go escapes) into a UTF-8 JavaScript string.
 */
export function unquoteGoString(literal: string): string {
  if (literal.length < 2 || literal[0] !== '"' || literal[literal.length - 1] !== '"') {
    throw new GnoRpcError(
      'Invalid Go string literal: missing enclosing quotes',
      'parse_error'
    );
  }

  const bytes: number[] = [];
  const pushUtf8 = (str: string) => {
    const encoded = textEncoder.encode(str);
    for (let k = 0; k < encoded.length; k++) {
      bytes.push(encoded[k]);
    }
  };

  let i = 1;
  const end = literal.length - 1;

  while (i < end) {
    const ch = literal[i];
    if (ch !== '\\') {
      // Handle surrogate pairs properly for non-BMP Unicode characters
      const cp = literal.codePointAt(i)!;
      const charStr = String.fromCodePoint(cp);
      pushUtf8(charStr);
      i += charStr.length;
      continue;
    }

    i++;
    if (i >= end) {
      throw new GnoRpcError('Unterminated escape sequence in Go string', 'parse_error');
    }

    const esc = literal[i];
    switch (esc) {
      case 'a':
        bytes.push(0x07);
        i++;
        break;
      case 'b':
        bytes.push(0x08);
        i++;
        break;
      case 'f':
        bytes.push(0x0c);
        i++;
        break;
      case 'n':
        bytes.push(0x0a);
        i++;
        break;
      case 'r':
        bytes.push(0x0d);
        i++;
        break;
      case 't':
        bytes.push(0x09);
        i++;
        break;
      case 'v':
        bytes.push(0x0b);
        i++;
        break;
      case '\\':
        bytes.push(0x5c);
        i++;
        break;
      case '"':
        bytes.push(0x22);
        i++;
        break;
      case 'x': {
        const hex = literal.slice(i + 1, i + 3);
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
          throw new GnoRpcError(`Invalid \\x escape: \\x${hex}`, 'parse_error');
        }
        bytes.push(parseInt(hex, 16));
        i += 3;
        break;
      }
      case 'u': {
        const hex = literal.slice(i + 1, i + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          throw new GnoRpcError(`Invalid \\u escape: \\u${hex}`, 'parse_error');
        }
        pushUtf8(String.fromCodePoint(parseInt(hex, 16)));
        i += 5;
        break;
      }
      case 'U': {
        const hex = literal.slice(i + 1, i + 9);
        if (!/^[0-9a-fA-F]{8}$/.test(hex)) {
          throw new GnoRpcError(`Invalid \\U escape: \\U${hex}`, 'parse_error');
        }
        pushUtf8(String.fromCodePoint(parseInt(hex, 16)));
        i += 9;
        break;
      }
      default: {
        if (esc >= '0' && esc <= '7') {
          const oct = literal.slice(i, i + 3);
          if (!/^[0-7]{3}$/.test(oct)) {
            throw new GnoRpcError(`Invalid octal escape: \\${oct}`, 'parse_error');
          }
          bytes.push(parseInt(oct, 8) & 0xff);
          i += 3;
        } else {
          throw new GnoRpcError(`Unknown Go escape sequence: \\${esc}`, 'parse_error');
        }
      }
    }
  }

  return textDecoder.decode(new Uint8Array(bytes));
}

/**
 * Extracts and unquotes the string return value from a Gno vm/qeval response.
 * Example raw input: `("{\"total_oaths\":3}" string)\n`
 */
export function parseQevalStringResult(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('("')) {
    throw new GnoRpcError(
      `Unexpected vm/qeval response format: ${trimmed.slice(0, 80)}`,
      'parse_error'
    );
  }

  // Locate the closing quote of the Go string literal by scanning past escapes.
  let i = 2; // right after `("`
  let escaped = false;
  let closeQuoteIdx = -1;

  while (i < trimmed.length) {
    const ch = trimmed[i];
    if (escaped) {
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === '"') {
      closeQuoteIdx = i;
      break;
    }
    i++;
  }

  if (closeQuoteIdx === -1) {
    throw new GnoRpcError('Unterminated string literal in vm/qeval response', 'parse_error');
  }

  const trailing = trimmed.slice(closeQuoteIdx + 1).trim();
  if (!/^string\)$/.test(trailing)) {
    throw new GnoRpcError(
      `Expected trailing "string)" in vm/qeval response, got: ${trailing.slice(0, 40)}`,
      'parse_error'
    );
  }

  const goLiteral = trimmed.slice(1, closeQuoteIdx + 1);
  return unquoteGoString(goLiteral);
}

/** Parses an abci_query JSON-RPC envelope into decoded UTF-8 data or throws GnoRpcError. */
export function extractAbciQueryData(rpcResponse: JsonRpcResponse<AbciQueryResult>): string {
  if (rpcResponse.error) {
    throw new GnoRpcError(
      rpcResponse.error.message || 'JSON-RPC error',
      'abci_error',
      String(rpcResponse.error.code),
      rpcResponse.error.data ?? null
    );
  }

  const resp = rpcResponse.result?.response;
  const base = resp?.ResponseBase;

  if (base?.Error) {
    const errorType =
      typeof base.Error === 'string'
        ? base.Error
        : base.Error['@type'] ?? 'unknown_abci_error';
    const log = base.Log ?? null;
    const isNotDeployed =
      errorType === '/vm.InvalidPkgPathError' ||
      (log !== null && log.includes('package not found'));

    throw new GnoRpcError(
      isNotDeployed
        ? `Realm package not found on-chain (${errorType})`
        : `ABCI query failed (${errorType})`,
      isNotDeployed ? 'realm_not_deployed' : 'abci_error',
      errorType,
      log
    );
  }

  const b64 = base?.Data ?? resp?.Value;
  if (b64 === null || b64 === undefined) {
    return '';
  }

  try {
    return decodeBase64Utf8(b64);
  } catch (err) {
    throw new GnoRpcError(
      `Failed to base64-decode ABCI response: ${err instanceof Error ? err.message : String(err)}`,
      'parse_error'
    );
  }
}

export interface GnoClientOptions {
  rpcUrl?: string;
  pkgPath?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class GnoClient {
  readonly rpcUrl: string;
  readonly pkgPath: string;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private nextId = 1;

  constructor(options: GnoClientOptions = {}) {
    this.rpcUrl = options.rpcUrl ?? RPC_URL;
    this.pkgPath = options.pkgPath ?? REALM_PKG_PATH;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  private async jsonRpc<T>(method: string, params: Record<string, unknown>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(this.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: this.nextId++,
          method,
          params,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new GnoRpcError(
          `RPC HTTP ${response.status} ${response.statusText}`,
          'rpc_unreachable'
        );
      }

      const payload = (await response.json()) as JsonRpcResponse<T>;
      if (payload.error) {
        throw new GnoRpcError(
          payload.error.message || 'JSON-RPC error',
          'abci_error',
          String(payload.error.code),
          payload.error.data ?? null
        );
      }
      if (payload.result === undefined) {
        throw new GnoRpcError('Missing result in JSON-RPC response', 'parse_error');
      }
      return payload.result;
    } catch (err) {
      if (err instanceof GnoRpcError) throw err;
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? `RPC request timed out after ${this.timeoutMs}ms`
          : `Unable to reach ${this.rpcUrl}: ${err instanceof Error ? err.message : String(err)}`;
      throw new GnoRpcError(msg, 'rpc_unreachable');
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchChainStatus(): Promise<ChainNodeStatus> {
    const started = Date.now();
    const result = await this.jsonRpc<StatusResult>('status', {});
    const latencyMs = Math.max(1, Date.now() - started);
    return {
      network: result.node_info?.network ?? 'unknown',
      latestBlockHeight: Number(result.sync_info?.latest_block_height ?? 0),
      latestBlockTime: result.sync_info?.latest_block_time ?? '',
      catchingUp: Boolean(result.sync_info?.catching_up),
      latencyMs,
    };
  }

  async queryEval(expression: string): Promise<string> {
    const fullExpr = `${this.pkgPath}.${expression}`;
    const result = await this.jsonRpc<AbciQueryResult>('abci_query', {
      path: 'vm/qeval',
      data: encodeBase64Utf8(fullExpr),
    });
    const decoded = extractAbciQueryData({ jsonrpc: '2.0', id: 0, result });
    return parseQevalStringResult(decoded);
  }

  async queryRender(path = ''): Promise<string> {
    const normalized = path.replace(/^\/+/, '');
    const queryData = `${this.pkgPath}:${normalized}`;
    const result = await this.jsonRpc<AbciQueryResult>('abci_query', {
      path: 'vm/qrender',
      data: encodeBase64Utf8(queryData),
    });
    return extractAbciQueryData({ jsonrpc: '2.0', id: 0, result });
  }

  private parseJson<T>(raw: string, label: string): T {
    try {
      return JSON.parse(raw) as T;
    } catch (err) {
      throw new GnoRpcError(
        `Failed to parse JSON from ${label}: ${err instanceof Error ? err.message : String(err)}`,
        'parse_error'
      );
    }
  }

  async fetchStats(): Promise<ProtocolStats> {
    const raw = await this.queryEval('GetStatsJSON()');
    return this.parseJson<ProtocolStats>(raw, 'GetStatsJSON');
  }

  async fetchOaths(
    offset = 0,
    limit = 50,
    statusFilter: OathStatusFilter = 'all'
  ): Promise<OathListResponse> {
    const expr = `ListOathsJSON(${Math.max(0, Math.trunc(offset))}, ${Math.max(
      1,
      Math.min(100, Math.trunc(limit))
    )}, ${quoteGoString(statusFilter)})`;
    const raw = await this.queryEval(expr);
    return this.parseJson<OathListResponse>(raw, 'ListOathsJSON');
  }

  async fetchOath(oathID: number): Promise<OathDetail> {
    const raw = await this.queryEval(`GetOathJSON(${Math.max(1, Math.trunc(oathID))})`);
    const parsed = this.parseJson<OathDetail & { error?: string }>(raw, 'GetOathJSON');
    if (parsed.error) {
      throw new GnoRpcError(parsed.error, 'abci_error');
    }
    return parsed;
  }

  async fetchUser(address: string): Promise<UserProfile> {
    const raw = await this.queryEval(`GetUserJSON(${quoteGoString(address.trim())})`);
    const parsed = this.parseJson<Partial<UserProfile>>(raw, 'GetUserJSON');
    return {
      address: parsed.address ?? address.trim(),
      found: Boolean(parsed.found),
      created_count: parsed.created_count ?? 0,
      completed_count: parsed.completed_count ?? 0,
      expired_count: parsed.expired_count ?? 0,
      best_streak: parsed.best_streak ?? 0,
      total_staked_ugnot: parsed.total_staked_ugnot ?? 0,
      total_claimed_ugnot: parsed.total_claimed_ugnot ?? 0,
      total_slashed_ugnot: parsed.total_slashed_ugnot ?? 0,
      total_sponsored_ugnot: parsed.total_sponsored_ugnot ?? 0,
      total_keeper_earned_ugnot: parsed.total_keeper_earned_ugnot ?? 0,
      oath_ids: parsed.oath_ids ?? [],
    };
  }

  /**
   * Builds a live leaderboard matching renderLeaderboard() sort order from
   * gno/r/oathbook/render.gno by querying GetUserJSON for all unique participants.
   */
  async fetchLeaderboardFromOaths(oaths: OathSummary[]): Promise<UserProfile[]> {
    const addrSet = new Set<string>();
    for (const o of oaths) {
      if (o.creator) addrSet.add(o.creator);
      if (o.keeper) addrSet.add(o.keeper);
    }
    const addrs = Array.from(addrSet);
    if (addrs.length === 0) return [];

    const settled = await Promise.allSettled(addrs.map((addr) => this.fetchUser(addr)));
    const profiles: UserProfile[] = [];
    for (const res of settled) {
      if (res.status === 'fulfilled' && res.value.found) {
        profiles.push(res.value);
      }
    }
    return sortLeaderboard(profiles);
  }
}

/** Deterministic comparator matching profileLess() in gno/r/oathbook/render.gno */
export function sortLeaderboard(profiles: UserProfile[]): UserProfile[] {
  return [...profiles].sort((a, b) => {
    if (a.completed_count !== b.completed_count) {
      return b.completed_count - a.completed_count;
    }
    if (a.best_streak !== b.best_streak) {
      return b.best_streak - a.best_streak;
    }
    if (a.total_claimed_ugnot !== b.total_claimed_ugnot) {
      return b.total_claimed_ugnot - a.total_claimed_ugnot;
    }
    return a.address.localeCompare(b.address);
  });
}

export const defaultGnoClient = new GnoClient();

import { describe, expect, it, vi } from 'vitest';
import { REALM_PKG_PATH } from './constants';
import {
  decodeBase64Utf8,
  encodeBase64Utf8,
  extractAbciQueryData,
  GnoClient,
  GnoRpcError,
  parseQevalStringResult,
  unquoteGoString,
} from './gno';

describe('base64 UTF-8 helpers', () => {
  it('round-trips ASCII, CJK, and emoji strings cleanly', () => {
    const samples = [
      'gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook.GetStatsJSON()',
      '加油! 🏅 Verified Finisher',
      '',
    ];
    for (const s of samples) {
      expect(decodeBase64Utf8(encodeBase64Utf8(s))).toBe(s);
    }
  });
});

describe('Go string unquoting & vm/qeval parsing', () => {
  it('unquotes standard escapes, hex UTF-8 bytes, unicode, and octal', () => {
    expect(unquoteGoString('"hello\\nworld\\t\\"quoted\\"\\\\"')).toBe(
      'hello\nworld\t"quoted"\\'
    );
    // UTF-8 bytes for 🏅 (F0 9F 8F 85)
    expect(unquoteGoString('"\\xf0\\x9f\\x8f\\x85 badge"')).toBe('🏅 badge');
    expect(unquoteGoString('"\\u4e2d\\u6587 \\U0001F525"')).toBe('中文 🔥');
    expect(unquoteGoString('"\\101\\102\\103"')).toBe('ABC');
  });

  it('parses vm/qeval JSON string return values with nested quotes and escapes', () => {
    const innerJson =
      '{"id":1,"title":"Ship \\"Oathbook\\" \\\\ v1","note":"line1\\nline2","stake_ugnot":5000000}';
    // Simulate Gno VM wrapping innerJson as a Go string literal inside ("..." string)
    const goEscaped = innerJson.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const qevalRaw = `("${goEscaped}" string)\n`;

    const extracted = parseQevalStringResult(qevalRaw);
    expect(extracted).toBe(innerJson);

    const parsed = JSON.parse(extracted) as { id: number; title: string; note: string };
    expect(parsed.id).toBe(1);
    expect(parsed.title).toBe('Ship "Oathbook" \\ v1');
    expect(parsed.note).toBe('line1\nline2');
  });

  it('throws parse_error on malformed vm/qeval envelope', () => {
    expect(() => parseQevalStringResult('(42 uint64)')).toThrow(GnoRpcError);
    expect(() => parseQevalStringResult('("unterminated string)')).toThrow(GnoRpcError);
  });
});

describe('extractAbciQueryData', () => {
  it('detects /vm.InvalidPkgPathError as realm_not_deployed', () => {
    try {
      extractAbciQueryData({
        jsonrpc: '2.0',
        id: 1,
        result: {
          response: {
            ResponseBase: {
              Error: { '@type': '/vm.InvalidPkgPathError' },
              Data: null,
              Log: 'package not found: gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook',
            },
          },
        },
      });
      expect.unreachable('should have thrown GnoRpcError');
    } catch (err) {
      expect(err).toBeInstanceOf(GnoRpcError);
      expect((err as GnoRpcError).kind).toBe('realm_not_deployed');
      expect((err as GnoRpcError).errorType).toBe('/vm.InvalidPkgPathError');
    }
  });

  it('decodes base64 ResponseBase.Data on success', () => {
    const decoded = extractAbciQueryData({
      jsonrpc: '2.0',
      id: 1,
      result: {
        response: {
          ResponseBase: {
            Error: null,
            Data: encodeBase64Utf8('# Oathbook'),
          },
        },
      },
    });
    expect(decoded).toBe('# Oathbook');
  });
});

describe('GnoClient queries', () => {
  it('encodes exact vm/qeval queries for GetStatsJSON and ListOathsJSON', async () => {
    const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        method: string;
        params: { path: string; data: string };
      };
      const decodedExpr = decodeBase64Utf8(body.params.data);

      let payloadJson = '{}';
      if (decodedExpr === `${REALM_PKG_PATH}.GetStatsJSON()`) {
        payloadJson = JSON.stringify({
          total_oaths: 2,
          active_oaths: 1,
          completed_oaths: 1,
          expired_oaths: 0,
          total_escrowed_ugnot: 5_000_000,
          total_volume_ugnot: 10_000_000,
          total_claimed_ugnot: 5_000_000,
          total_slashed_ugnot: 0,
          total_keeper_rewards_ugnot: 0,
          total_check_ins: 8,
          total_cheers: 3,
          min_stake_ugnot: 100_000,
          min_sponsor_ugnot: 10_000,
          beneficiary_bps: 9000,
          keeper_bps: 1000,
        });
      } else if (decodedExpr === `${REALM_PKG_PATH}.ListOathsJSON(0, 20, "active")`) {
        payloadJson = JSON.stringify({ total: 1, offset: 0, limit: 20, items: [] });
      } else {
        throw new Error(`Unexpected expr: ${decodedExpr}`);
      }

      const qevalText = `(${JSON.stringify(payloadJson)} string)`;
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          result: {
            response: {
              ResponseBase: {
                Error: null,
                Data: encodeBase64Utf8(qevalText),
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const client = new GnoClient({ fetchImpl: mockFetch as unknown as typeof fetch });
    const stats = await client.fetchStats();
    expect(stats.total_oaths).toBe(2);
    expect(stats.total_escrowed_ugnot).toBe(5_000_000);

    const list = await client.fetchOaths(0, 20, 'active');
    expect(list.total).toBe(1);
    expect(list.items).toEqual([]);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});

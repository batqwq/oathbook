import { describe, expect, it } from 'vitest';
import { CHAIN_ID, REALM_PKG_PATH, RPC_URL } from './constants';
import {
  computeDefaultCooldownSecs,
  computeSlashSplit,
  formatGnot,
  parseGnotToUgnot,
  renderStreakProgressBar,
} from './format';
import {
  buildCheckInCall,
  buildCheerCall,
  buildClaimCall,
  buildCreateOathCall,
  buildExpireCall,
  buildGnokeyCommand,
  buildSponsorCall,
  shellQuote,
  validateCreateOath,
} from './gnokey';

const VALID_CREATOR = 'g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug';
const VALID_BENEFICIARY = 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5';

describe('gnokey command builder', () => {
  it('builds CreateOath with exact onyx-1 flags, argument order, and -send coin', () => {
    const spec = buildCreateOathCall({
      title: "Ship Bob's $(test) oath",
      description: 'Daily proof',
      targetCount: 7,
      windowHours: 24,
      beneficiary: VALID_BENEFICIARY,
      stakeUgnot: 2_500_000,
    });

    expect(spec.func).toBe('CreateOath');
    expect(spec.args).toEqual([
      "Ship Bob's $(test) oath",
      'Daily proof',
      '7',
      '24',
      VALID_BENEFICIARY,
    ]);
    expect(spec.send).toBe('2500000ugnot');

    const cmd = buildGnokeyCommand(spec);
    expect(cmd).toContain(`-pkgpath '${REALM_PKG_PATH}'`);
    expect(cmd).toContain(`-func 'CreateOath'`);
    expect(cmd).toContain(`-args 'Ship Bob'\\''s $(test) oath'`);
    expect(cmd).toContain(`-send '2500000ugnot'`);
    expect(cmd).toContain(`-chainid '${CHAIN_ID}'`);
    expect(cmd).toContain(`-remote '${RPC_URL}'`);
  });

  it('builds CheckIn, Sponsor, Cheer, Claim, and Expire matching contract signatures', () => {
    const checkInCmd = buildGnokeyCommand(
      buildCheckInCall({
        oathID: 4,
        proofURL: 'https://github.com/batqwq/oathbook/pull/1',
        note: 'All tests green',
      })
    );
    expect(checkInCmd).toContain(`-func 'CheckIn'`);
    expect(checkInCmd).toContain(`-args '4'`);
    expect(checkInCmd).not.toContain('-send ');

    const sponsorCmd = buildGnokeyCommand(
      buildSponsorCall({ oathID: 4, note: 'Go!', amountUgnot: 500_000 })
    );
    expect(sponsorCmd).toContain(`-func 'Sponsor'`);
    expect(sponsorCmd).toContain(`-send '500000ugnot'`);

    const cheerCmd = buildGnokeyCommand(
      buildCheerCall({ oathID: 4, message: 'Keep going!' })
    );
    expect(cheerCmd).toContain(`-func 'Cheer'`);
    expect(cheerCmd).not.toContain('-send ');

    const claimCmd = buildGnokeyCommand(buildClaimCall(4));
    expect(claimCmd).toContain(`-func 'Claim'`);
    expect(claimCmd).toContain(`-args '4'`);

    const expireCmd = buildGnokeyCommand(buildExpireCall(5));
    expect(expireCmd).toContain(`-func 'Expire'`);
    expect(expireCmd).toContain(`-args '5'`);
  });

  it('safely single-quotes shell metacharacters', () => {
    expect(shellQuote(`a'b "c" $(rm -rf /)`)).toBe(`'a'\\''b "c" $(rm -rf /)'`);
  });
});

describe('contract rule validation & math invariants', () => {
  it('enforces CreateOath minStake, targetCount, windowHours, and non-self beneficiary', () => {
    const selfRes = validateCreateOath(
      {
        title: 'Daily run',
        description: '',
        targetCount: 7,
        windowHours: 24,
        beneficiary: VALID_CREATOR,
        stakeGnot: '1',
      },
      VALID_CREATOR
    );
    expect(selfRes.valid).toBe(false);
    expect(selfRes.errors.beneficiary).toContain('cannot be the creator');

    const lowStake = validateCreateOath(
      {
        title: 'Daily run',
        description: '',
        targetCount: 7,
        windowHours: 24,
        beneficiary: VALID_BENEFICIARY,
        stakeGnot: '0.05',
      },
      VALID_CREATOR
    );
    expect(lowStake.valid).toBe(false);
    expect(lowStake.errors.stakeGnot).toContain('0.1 GNOT');

    const ok = validateCreateOath(
      {
        title: 'Daily run',
        description: 'Strava proof',
        targetCount: 14,
        windowHours: 24,
        beneficiary: VALID_BENEFICIARY,
        stakeGnot: '1.25',
      },
      VALID_CREATOR
    );
    expect(ok.valid).toBe(true);
    expect(ok.stakeUgnot).toBe(1_250_000);
  });

  it('conserves every ugnot in 90/10 slash split and matches GNOT formatting', () => {
    for (const pool of [100_000, 100_001, 333_333, 7_500_000, 999_999_999]) {
      const { keeperRewardUgnot, beneficiaryPayoutUgnot } = computeSlashSplit(pool);
      expect(keeperRewardUgnot + beneficiaryPayoutUgnot).toBe(pool);
    }

    expect(parseGnotToUgnot('0.1')).toBe(100_000);
    expect(parseGnotToUgnot('12.345678')).toBe(12_345_678);
    expect(parseGnotToUgnot('-1')).toBeNull();
    expect(formatGnot(1_250_000)).toBe('1.25 GNOT');
    expect(formatGnot(5_000_000)).toBe('5 GNOT');
    expect(computeDefaultCooldownSecs(24)).toBe(6 * 3600);
    expect(computeDefaultCooldownSecs(168)).toBe(6 * 3600);
    expect(computeDefaultCooldownSecs(4)).toBe(3600);
    expect(renderStreakProgressBar(6, 10, 10)).toBe('[██████░░░░] 6/10 (60%)');
  });
});

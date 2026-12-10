export const CHAIN_ID = 'onyx-1';
export const RPC_URL = 'https://rpc.onyx.testnets.gno.land:443';

export const DEPLOYER_ADDRESS = 'g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug';

export const REALM_PKG_PATH = `gno.land/r/${DEPLOYER_ADDRESS}/oathbook`;
export const REALM_SHORT_PATH = `/r/${DEPLOYER_ADDRESS}/oathbook`;
export const STREAK_PKG_PATH = `gno.land/p/${DEPLOYER_ADDRESS}/streak`;

export const GNOWEB_BASE_URL = `https://onyx.testnets.gno.land/r/${DEPLOYER_ADDRESS}/oathbook`;
export const GNOWEB_STREAK_URL = `https://onyx.testnets.gno.land/p/${DEPLOYER_ADDRESS}/streak`;

export const DENOM = 'ugnot';
export const UGNOT_PER_GNOT = 1_000_000;

// Verbatim contract constants from gno/r/oathbook/types.gno
export const MIN_STAKE_UGNOT = 100_000; // 0.1 GNOT
export const MIN_SPONSOR_UGNOT = 10_000; // 0.01 GNOT

export const MIN_TARGET_COUNT = 1;
export const MAX_TARGET_COUNT = 365;
export const MIN_WINDOW_HOURS = 1;
export const MAX_WINDOW_HOURS = 720; // 30 days

export const MAX_TITLE_LEN = 120;
export const MAX_DESC_LEN = 600;
export const MAX_URL_LEN = 300;
export const MAX_NOTE_LEN = 400;
export const MAX_CHEER_LEN = 280;

export const BENEFICIARY_BPS = 9000; // 90%
export const KEEPER_BPS = 1000; // 10%
export const BPS_DENOMINATOR = 10000;

export const DEFAULT_GAS_FEE = 1_000_000;
export const DEFAULT_GAS_WANTED = 5_000_000;
export const MAX_DEFAULT_COOLDOWN_SECS = 6 * 3600;

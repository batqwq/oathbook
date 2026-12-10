# Oathbook

**Oathbook** is an on-chain social accountability escrow protocol built on [Gno.land](https://gno.land) for the Gnome Tavern Hackathon.

Creators stake **GNOT** behind public goals, submit verifiable proof check-ins on a windowed streak, attract community **sponsors** and **cheers**, claim **100%** of the combined stake + sponsor pool upon completion (earning a Verified Finisher badge), or face permissionless **90% beneficiary / 10% keeper** slashing if they miss their check-in window.

## Live on `onyx-1` Testnet

| Resource | Link |
|---|---|
| **Live Web Ledger** | [https://batqwq.github.io/oathbook/](https://batqwq.github.io/oathbook/) |
| **Escrow Realm (`gnoweb`)** | [https://onyx.testnets.gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook](https://onyx.testnets.gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook) |
| **Pure Package (`p/streak`)** | [https://onyx.testnets.gno.land/p/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/streak](https://onyx.testnets.gno.land/p/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/streak) |
| **Leaderboard (`gnoweb`)** | [https://onyx.testnets.gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook:leaderboard](https://onyx.testnets.gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook:leaderboard) |
| **RPC Endpoint** | `https://rpc.onyx.testnets.gno.land:443` (`chainid: onyx-1`) |

### Verified `onyx-1` Deployment Transactions

| Package | Path | Block | Tx Hash (Hex) | Tx Hash (Base64) |
|---|---|---:|---|---|
| Pure Package | `gno.land/p/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/streak` | `1756410` | `2673D73952EC5DD0E332047840D1994ECD6C5864C1B66F05394D47DAC33C1BA6` | `JnPXOVLsXdDjMgR4QNGZTs1sWGTBtm8FOU1H2sM8G6Y=` |
| Escrow Realm | `gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook` | `1756419` | `6D7E6E2F58B8FC67C3E9C3148E68F6D5644D96913D28273218BA39935F8D6BE0` | `bX5uL1i4/GfD6cMUjmj21WRNlpE9KCcyGLo5k1+Na+A=` |

### Seeded Multi-Wallet Activity on `onyx-1`

- **Oath #1 — *Ship Oathbook v1 on Onyx Testnet*** (Completed & Claimed — 5 GNOT stake + 2 GNOT sponsor = 7 GNOT released 100% + Verified Finisher badge):
  - `CreateOath` (`1756441`): `ABD52FDCEC8A86E8ACC868B9E9B7857C29A807F5B70A5815F1A2D3E38A22711E`
  - `Sponsor` (`1756444`): `30DF170EBF5D3C5B892D57AE0494C0F33FFF856DBCFB1A8733BC7B89E5830609`
  - `Cheer` (`1756447`): `61918EE848CC13226B7E2CFFE8FF8DE660B479A30D6EB25AC8B758E9CCBD7F06`
  - `CheckIn` (`1756451`): `0990FE94F5D8BF03CA91E8790619D60E07EF5F13BC8E4927025FA36D03978DE2`
  - `Claim` (`1756453`): `2D98BA6B3EF0EFB1FB6F014BA2061731EB4080E31043FCA3AE6443FF30A8DA68`
- **Oath #2 — *14-Day Open-Source Shipping Streak*** (Active — 10 GNOT stake + 3 GNOT sponsor = 13 GNOT escrowed, 1/14 check-ins):
  - `CreateOath` (`1756456`): `C5F5FE9187163B8B4E0DFF5FFDFDC1889EC85B641BE882DFFE7D8177B0F597A8`
  - `Sponsor` (`1756459`): `669B9FE292789ACD87CC03364A7E0A536F00D7931E4F46588EA9E1EB53DE5F67`
  - `Cheer` (`1756462`): `17E8028F557A7ECC4B20B080BD86E792684DC0596106EE6676623383EB347E6B`
  - `CheckIn` (`1756465`): `676268706CBCEFC7EE08E23F0478FF184B6118C03CAA00145AD4FE3FEB442866`
- **Oath #3 — *Daily 5km Running Commitment*** (Active, peer-created — 5 GNOT stake + 2.5 GNOT sponsor = 7.5 GNOT escrowed, 1/7 check-ins):
  - `CreateOath` (`1756468`): `568777B52B42B36959D188DBEDEABA2A517245DB3C52923B50DE565F26264715`
  - `Sponsor` (`1756471`): `917A317237FC72B89DC099735D9E8EBBDAD4C1DB16734DDA29BA7664049D6C81`
  - `Cheer` (`1756474`): `FC12958FA9F8A3CEC92288988EEAC29AC966002F95B406533B66E80847584AF4`
  - `CheckIn` (`1756477`): `52FA41F0A505B5BB812EFA9660DC191C486766BFBF117430A2D8CC4052BBFCDD`

## Architecture

| Component | Path | Description |
|---|---|---|
| Pure Package | `gno.land/p/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/streak` | Reusable windowed check-in streak tracker (`Tracker`), anti-spam cooldown & expiry rules, and deterministic Markdown progress bar (`RenderProgressBar`) and contribution heatmap (`RenderStreakGrid`) renderers. |
| Escrow Realm | `gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook` | Stateful GNOT escrow vault with `CreateOath`, `CheckIn`, `Sponsor`, `Cheer`, `Claim`, and permissionless `Expire` crossing functions, structured `vm/qeval` JSON query endpoints, and multi-route `Render()` Markdown views (`/`, `/oath/<id>`, `/user/<addr>`, `/leaderboard`). |
| Web Ledger | `web/` (React + TypeScript + Vite) | Live `onyx-1` RPC client querying `vm/qeval` directly, interactive Adena wallet integration, streak heatmaps, filterable oath ledger, and leaderboard. |

## Economic & Security Invariants

- **Direct EOA Payment Guard**: `CreateOath` and `Sponsor` enforce `cur.Previous().IsUserCall()` and accept strictly `ugnot` via `unsafe.OriginSend()`, preventing phantom-envelope attacks or stranded foreign denominations.
- **No Self-Beneficiary Loophole**: `CreateOath` rejects `beneficiary == creator` so stakes carry real accountability.
- **Anti-Spam Cooldown**: Consecutive check-ins enforce a bounded cooldown (`DefaultCooldownSecs = min(window/4, 6h)`) while permitting the very first check-in immediately.
- **Zero-Dust Conservation**: `Expire` computes `keeperReward = (totalPool * 1000) / 10000` and `beneficiaryPayout = totalPool - keeperReward`, guaranteeing exact vault balance conservation down to the last `ugnot`.
- **Checks-Effects-Interactions**: Settlement state (`Claimed`, `Settled`, TVL counters) updates prior to `banker.SendCoins`, blocking double-claim and post-claim expiration.

## Reusing `p/streak` in Your Own Realm

Any Gno.land realm can import the pure `streak` package for windowed check-in state machines and deterministic `gnoweb` Markdown rendering:

```go
package myrealm

import (
	"time"

	"gno.land/p/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/streak"
)

func NewChallenge(targetDays int) *streak.Tracker {
	windowSecs := int64(24 * 3600)
	cooldownSecs := streak.DefaultCooldownSecs(windowSecs) // min(window/4, 6h)
	t, err := streak.NewTracker(targetDays, windowSecs, cooldownSecs, time.Now().Unix())
	if err != nil {
		panic(err.Error())
	}
	return t
}

func LogProgress(t *streak.Tracker) string {
	now := time.Now().Unix()
	if err := t.RecordCheckIn(now); err != nil {
		panic(err.Error())
	}
	// Deterministic ASCII progress bar + status summary for gnoweb Render()
	return streak.RenderProgressBar(t.Count, t.TargetCount, 12) + "\n\n" + t.RenderSummary(now)
}
```

## Realm Interface

### Crossing Functions (`cur realm`)
- `CreateOath(cur realm, title, desc string, targetCount int, windowHours int, beneficiary address) uint64` *(attach `>= 100000ugnot`)*
- `CheckIn(cur realm, oathID uint64, proofURL, note string)` *(creator only)*
- `Sponsor(cur realm, oathID uint64, note string)` *(attach `>= 10000ugnot`, active oaths only)*
- `Cheer(cur realm, oathID uint64, message string)` *(public)*
- `Claim(cur realm, oathID uint64)` *(creator only, completed oaths — 100% stake + sponsor pool)*
- `Expire(cur realm, oathID uint64)` *(permissionless keeper call after window lapses — 90% beneficiary, 10% keeper)*

### Query & Render Endpoints (`vm/qeval` & `gnoweb`)
- `GetOathJSON(oathID uint64) string`
- `ListOathsJSON(offset int, limit int, statusFilter string) string` *(filters: `all`, `active`, `completed`, `expired`, `claimable`, `expirable`)*
- `GetStatsJSON() string`
- `GetUserJSON(addr string) string`
- `Render(path string) string` *(routes: `/`, `/oath/<id>`, `/user/<addr>`, `/leaderboard`)*

## Quickstart: Tests & `gnokey` CLI

### 1. Run Gno Tests Locally

Requires the Gno toolchain built from `gnolang/gno` (`v1.8.1`, matching `onyx-1`):

```bash
export GNOROOT="$HOME/.gno/src"
cd gno
gno lint ./...
gno test -v ./...
```

### 2. Query Live `onyx-1` State via `vm/qeval`

```bash
RPC="https://rpc.onyx.testnets.gno.land:443"
REALM="gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook"

gnokey query vm/qeval -remote "$RPC" -data "${REALM}.GetStatsJSON()"
gnokey query vm/qeval -remote "$RPC" -data "${REALM}.ListOathsJSON(0, 20, \"all\")"
gnokey query vm/qeval -remote "$RPC" -data "${REALM}.GetOathJSON(1)"
```

### 3. Interact with the Live Realm via `gnokey`

```bash
RPC="https://rpc.onyx.testnets.gno.land:443"
REALM="gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook"
KEY="mykey"

# Swear a new Oath (stake 5 GNOT, 7 daily check-ins, 24h window)
gnokey maketx call -remote "$RPC" -chainid onyx-1 \
  -pkgpath "$REALM" -func CreateOath \
  -args "Ship daily for 7 days" \
  -args "Commit and push tested code every 24 hours." \
  -args "7" -args "24" -args "<beneficiary_g1_address>" \
  -send 5000000ugnot -gas-fee 1000000ugnot -gas-wanted 15000000 \
  -max-deposit 20000000ugnot -broadcast "$KEY"

# Submit a verifiable check-in
gnokey maketx call -remote "$RPC" -chainid onyx-1 \
  -pkgpath "$REALM" -func CheckIn \
  -args "1" -args "https://github.com/..." -args "Day 1 shipped" \
  -gas-fee 1000000ugnot -gas-wanted 15000000 \
  -max-deposit 20000000ugnot -broadcast "$KEY"

# Sponsor an active Oath (+2 GNOT bonus pool)
gnokey maketx call -remote "$RPC" -chainid onyx-1 \
  -pkgpath "$REALM" -func Sponsor \
  -args "1" -args "Backing your streak!" \
  -send 2000000ugnot -gas-fee 1000000ugnot -gas-wanted 15000000 \
  -max-deposit 20000000ugnot -broadcast "$KEY"

# Cheer on-chain
gnokey maketx call -remote "$RPC" -chainid onyx-1 \
  -pkgpath "$REALM" -func Cheer \
  -args "1" -args "Keep going!" \
  -gas-fee 1000000ugnot -gas-wanted 15000000 \
  -max-deposit 20000000ugnot -broadcast "$KEY"

# Claim 100% upon completion
gnokey maketx call -remote "$RPC" -chainid onyx-1 \
  -pkgpath "$REALM" -func Claim -args "1" \
  -gas-fee 1000000ugnot -gas-wanted 15000000 \
  -max-deposit 20000000ugnot -broadcast "$KEY"
```

### 4. Run Web UI Locally

```bash
cd web
npm ci
npm test
npm run dev
```

## License

[MIT](./LICENSE)

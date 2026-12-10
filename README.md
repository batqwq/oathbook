# Oathbook

**Oathbook** is an on-chain social accountability escrow protocol built on [Gno.land](https://gno.land) for the Gnome Tavern Hackathon.

Creators stake **GNOT** behind public goals, submit verifiable proof check-ins on a windowed streak, attract community **sponsors** and **cheers**, claim **100%** of the combined stake + sponsor pool upon completion (earning a Verified Finisher badge), or face permissionless **90% beneficiary / 10% keeper** slashing if they miss their check-in window.

## Architecture

| Package | Gno.land Path | Description |
|---|---|---|
| Pure Package | `gno.land/p/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/streak` | Reusable windowed check-in streak tracker (`Tracker`), anti-spam cooldown & expiry rules, and deterministic Markdown progress bar (`RenderProgressBar`) and contribution heatmap (`RenderStreakGrid`) renderers. |
| Escrow Realm | `gno.land/r/g19rxtv3j4wwufzvmgs86jmspc38w5eyd22lq0ug/oathbook` | Stateful GNOT escrow vault with `CreateOath`, `CheckIn`, `Sponsor`, `Cheer`, `Claim`, and permissionless `Expire` crossing functions, structured `vm/qeval` JSON query endpoints, and multi-route `Render()` Markdown views (`/`, `/oath/<id>`, `/user/<addr>`, `/leaderboard`). |

## Economic & Security Invariants

- **Direct EOA Payment Guard**: `CreateOath` and `Sponsor` enforce `cur.Previous().IsUserCall()` and accept strictly `ugnot` via `unsafe.OriginSend()`, preventing phantom-envelope attacks or stranded foreign denominations.
- **No Self-Beneficiary Loophole**: `CreateOath` rejects `beneficiary == creator` so stakes carry real accountability.
- **Anti-Spam Cooldown**: Consecutive check-ins enforce a bounded cooldown (`DefaultCooldownSecs = min(window/4, 6h)`) while permitting the very first check-in immediately.
- **Zero-Dust Conservation**: `Expire` computes `keeperReward = (totalPool * 1000) / 10000` and `beneficiaryPayout = totalPool - keeperReward`, guaranteeing exact vault balance conservation down to the last `ugnot`.
- **Checks-Effects-Interactions**: Settlement state (`Claimed`, `Settled`, TVL counters) updates prior to `banker.SendCoins`, blocking double-claim and post-claim expiration.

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

## Running Tests Locally

Requires the Gno toolchain built from `gnolang/gno` (`v1.8.1`, matching `onyx-1`):

```bash
export GNOROOT="$HOME/.gno/src"
cd gno
gno lint ./...
gno test -v ./...
```

## License

[MIT](./LICENSE)

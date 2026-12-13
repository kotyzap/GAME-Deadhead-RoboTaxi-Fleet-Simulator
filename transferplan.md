# Deadhead — "Manufacturer Promo" ($99 transfer) + No-Car Clock-On Gate

## 1. Block Clock On with zero cars

- `clockOn()` (deadhead.html:7735): add `if(!S.cars.length){ toast('No cars in service here.'); return; }` right after the existing `onClock||over||ffwd` guard.
- No UI change needed — button already exists; this just prevents the no-op shift.
- Apply to both `deadhead.html` and `deploy/public/index.html` (currently identical).

## 2. "Manufacturer Promo" — flat $99, adjacent-city only, one-shot per city

- Flavor: framed as a one-time manufacturer promo, not a generic logistics feature — flat **$99 per car**, no distance/trim scaling. (Real per-mile math showed the long legs, Dallas→Miami ~$768 and Orlando→SF ~$1,656, would be way underpriced at $99 — that's accepted as intentional, since it's a "promo," not a realistic freight cost.)
- Only sourceable from the **immediately previous city** in the linear unlock chain (`austin→dallas→miami→tampa→orlando→sf`, confirmed via each city's `needs:'shift1@<prevCity>'`), never an arbitrary earlier city. Simplifies eligibility to "is there a saved car in `CITIES[order-1]`'s save slot" — no multi-city picker needed.
- Only offered while the current city's garage is **empty** (`S.cars.length===0`) — i.e. only ever relevant right after unlocking a new city, before the player has acquired/rented anything locally.
- **One-shot gate, not repeatable:** once the player rents/buys their first car in a city (`acquire()` fires), the promo is permanently off for that city — "if player rents first car he is expected to stay." Needs a small per-city flag (e.g. `PROG.promoUsed[cityId]=true` set the moment `acquire()` succeeds in a city, regardless of whether the promo itself was used) so a later repossession-to-zero-cars doesn't reopen the $99 door.
- UI: still lives in the empty-garage state (Fleet Roster empty-state or the `garage` modal's empty view) as a single CTA, e.g. **"Manufacturer promo: bring your `<Model>` from `<PrevCity>` — $99"**. Only one row ever (previous city only), so no list/picker UI is needed — simpler than the original multi-city design.
- On confirm: debit $99 from `PROG.companyCash`/`S.cash` (same idiom as `acquire()`'s rent branch, line 13384), pull the car record out of the previous city's save slot, then run the transit sequence (below).

## 3. Transit — car drives in over a fixed 15s, not a teleport

- On confirm, remove the car from the previous city's saved slot; it's "in transit," not yet in `S.cars`.
- **Fixed 15-second duration for every leg**, regardless of real mileage (Tampa→Orlando's 79mi and Orlando→SF's 2,444mi both take the same 15s) — simplest to implement and to explain, consistent with the flat $99 price not scaling either.
- **Visual: a real car marker moves across the current city's map** from an off-map "from" direction toward the destination — needs a two-point line/route between the previous city's location and the current city's, drawn on the current city's Leaflet map, with the marker animated along it over the 15s.
- **Camera fits both endpoints** (previous city ↔ current city) for the duration — i.e. zoom out from the normal in-city zoom level to a bounds-fit view showing both points, so the player can see "from" and "to" at once, then presumably return to normal zoom once the car arrives.
- **All other activity pauses during the 15s**: no new ride offers, no incident/alert cards (Paolo, blocked-car, etc.) fire while the transfer animation is running — same spirit as the existing `S.ffwd`/modal-open guards (`garage`/`report`/`dodge-incar` hidden checks) that already suppress competing UI. Likely implemented as a new `S.transferring=true` flag checked everywhere those guards are checked (offer generation, `rayAdvise`, incident spawn, etc.).
- On arrival: insert into `S.cars` (mirrors `addCar()`), odometer bumped by the real adjacent-city mileage (Austin↔Dallas 182mi, Dallas↔Miami 1,101mi, Miami↔Tampa 199mi, Tampa↔Orlando 79mi, Orlando↔SF 2,444mi) even though the *price* and *duration* are flat — mileage still has a real depreciation consequence later, the promo just subsidizes cash cost and time.
- Car (and the rest of the game) unavailable/paused until it arrives; normal offers/alerts/zoom resume immediately after.

## 4. Paolo hooks — surface the promo proactively

Two trigger points, both reusing the manual "show a Paolo card" pattern (no generic `paoloSay()` exists — every ad-hoc card repeats the block: `raySpotClear(); S.ray.cur='<tag>'; $('ray-text').innerHTML=...; rayFoot(...); $('ray').hidden=false; raySpot(...)/raySpotEl(...); rayPause();`), guarded by the existing `!$('garage').hidden||!$('report').hidden` stacking check:

1. **On new-city entry, if the player can't afford to rent.** Piggyback on `rayCityUnlocked(id)` (line 7490, fired off `progGates()`'s "gained" signal): if `!canAfford(cheapestCatalogEntry,'rent')` (reuse `floorCost()`'s cheapest-in-catalogue lookup + `canAfford()`/`affordWhy()`, lines 12794-12841) and a car is eligible in the previous city's save slot, append the promo mention to that card instead of firing a second one.
2. **On closing the garage without buying.** No such hook exists today — `openGarage()` (13368) / the close handlers (`gar-close` click at 13675, backdrop click at 13676) just set `$('garage').hidden=true` with no callback. Need to add: on close, if `S.cars.length===0` and promo still eligible for this city, fire a fresh Paolo card *after* the modal closes (not stacked on top of it, per the existing guard pattern).
- Both paths check the same eligibility: city not yet promo-used (`PROG.promoUsed[cityId]` unset), previous city has a saved car, `S.cars.length===0`.

## 5. Save/state considerations

- New persisted field: `PROG.promoUsed = {cityId: true, ...}` — small, additive, doesn't require a `PROG_V` bump if written defensively (`PROG.promoUsed = PROG.promoUsed||{}`), same style as the v4→v5 companyCash migration.
- "In transit" car state can stay in-memory/session only for v1 (a reload mid-transit either completes it instantly or is simply not persisted — acceptable given the trip is a few seconds at 20x).
- Dual-file: apply to both `deadhead.html` and `deploy/public/index.html`.

## Decisions

- **No recall/cancel mid-transit.** Confirming the promo is final — $99 is debited and the car leaves the previous city's slot immediately and irreversibly. Simplifies state: no "pending, cancelable" phase to track, no refund path to build.
- **Previous city's roster drops the car immediately on confirm**, not just on arrival. It's removed from that city's saved slot the instant the promo is confirmed (matches "no recall" — since it's already gone for good, there's no reason to leave a ghost row behind for a player who switches back mid-transit).

## All open questions resolved — ready to implement

1. ~~Transit duration~~ — Decided: fixed 15s for every leg, animated car marker on the current city's map, camera fit to both endpoints, all offers/alerts paused (`S.transferring` guard) for the duration.
2. ~~Can the promo be recalled/canceled mid-transit?~~ — Decided: no, final on confirm.
3. ~~Does the previous city's roster show the car as "gone" immediately on confirm, or only once it arrives?~~ — Decided: immediately.
4. ~~Garage-close Paolo card fire once or every close?~~ — Decided: once per city, via its own `PROG.promoNudged[cityId]` flag separate from `PROG.promoUsed`.

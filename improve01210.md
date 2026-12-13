# Deadhead — Improvement Plan 0.121.0 (improve01210)

Static code review of `deadhead.html` (v0.121.1, ~18.9k lines) and `cloud.js`, focused on mobile/PC optimization and internal consistency. Date: 2026-08-01.

**Headline:** the codebase is in very good shape. Nearly every item from `improvements.md` (v0.69.0 review) is verified fixed in current source, source↔deploy files are byte-identical, `const VERSION` is the only version literal, and no Leaflet/listener/array leaks were found. Container-query vs media-query breakpoints are cleanly separated and `prefers-reduced-motion` coverage is complete. What follows is what's left.

---

## P1 — user-visible defects / real waste

### 1. Main tick renders in hidden tabs
`setInterval(..., CFG.tickMs)` at ~:18521 runs `step()` + `render()` + `drawMap()` with no `document.hidden` guard. Sim continuing while hidden is fine; the DOM/map work is pure waste — and inconsistent, since the wx canvas, recenter, and weather intervals all already check `document.hidden`.
**Fix:** `if(!document.hidden){ render(); drawMap() }` in the tick; force one `render(); drawMap()` in the existing `visibilitychange` handler (:17796) next to `wxWake()`.

### 2. Forced layout inside render() every tick
render() reads `zcEl.offsetParent` (:12950) after the same frame's DOM writes — synchronous reflow ~5×/s on the hottest function in the game. (Same pattern at :12173 `scrollWidth>clientWidth`, but that one is behind the cityTabSig guard, so rare.)
**Fix:** track offers-panel visibility with a flag toggled at collapse/expand, not `offsetParent` per tick.

### 3. Untokenised night-theme literal on console rail divider
`.t-side` inside `@container (min-width:620px)` (:1630): `border-left:1px solid #E6E8EB`. At night this paints a bright light-grey hairline down the dark in-car card. Only literal found that leaks into the themed layer.
**Fix:** `border-left:1px solid var(--card-div)`.

### 4. `.ihelp` tooltips are hover/focus-only
`#tip` shows only on `mouseover`/`focusin` (~:13304–13320); the delegated click handler (:13337) returns early on `.ihelp`. On iOS, tap-to-show is flaky and dismissal is worse. Also: base `.ihelp` is 15×15px (:797); the 30px touch bump (:1873) only applies ≤1499px, so wide touch devices (iPad Pro etc.) never get it.
**Fix:** click/pointerup toggle on `.ihelp` (show/hide same key), gated by `matchMedia('(hover:none)')`; apply the size bump via `(pointer:coarse)` instead of width.

### 5. `#ray` tutorial card uses bare `100vh`
`max-height:calc(100vh - 40px)` (:2328) with no `svh` fallback — unlike `.rep` (:2111–2112) which pairs both. At ≤760px a long beat + picture can exceed the visible iOS viewport with the toolbar shown.
**Fix:** add `max-height:calc(100svh - 40px)` as second declaration. Same lower-stakes spots: `#city-pop` :559, `.t-live` :1406, `.rep` base :2187.

### 6. Hover-lift transforms not gated on hover-capable pointers
`.panel:hover{transform:translateY(-2px)}` (:779) and `.card:hover` (:3479): on iOS the hover state sticks after tap, leaving panels "lifted"; `.panel` carries `backdrop-filter`, so tap-toggled transform forces recomposite of the blurred surface on exactly the fragile device class (the documented --blur/--sat freeze). Also `.intro-video-play:hover{transform:scale(1.07)}` (:3098). 62 `:hover` rules exist, zero `(hover:)` queries — only these transform ones matter.
**Fix:** wrap all three in `@media (hover:hover) and (pointer:fine)`.

---

## P2 — performance & robustness

### 7. drawMap per-car per-frame DOM queries
Every car every ~200ms: `m.getElement()`, `querySelector('.dh-cpbody')`, unconditional `setAttribute('fill')` and `setTooltipContent` (:11968–11996) — same class as the old camera re-select bug; this is the one sub-item of P2-22 not done.
**Fix:** cache `_rot`/`_body` refs on the marker at creation; setAttribute only when `c.state` changes; guard tooltip with a `state+soc-bucket` signature.

### 8. Incident HTML built before its guard
render() constructs the full `inc` HTML string (:12735–12752) every tick, then compares `incSig` to decide whether to use it.
**Fix:** compute signature first, build string only on mismatch — as every other guarded list does.

### 9. wx overlay allocates 3 radial gradients per rAF frame
`wxFrame` (:11876+) calls `createRadialGradient` ×3 at up to 60fps under cloud cover — sustained allocation + gradient rasterization on phones.
**Fix:** render the cloud veil once to a small offscreen canvas per (size, storm) and `drawImage` with translate drift; keep only rain strokes per-frame.

### 10. Touch targets below 40px at the phone tier (≤760px)
`.topbar .ghost` / `.seg button` 30px (:2012–2013), `.sv-danger button` 26px (:2483), `#dh-cp-close` 28×28 (:3384), `.dh-close` ~23px (:3453), `.dodge-back` 34px (:3467), `#dh-recenter`/`#dh-follow` ~26px pills with 10px clearance (:1196/:1227).
**Fix:** min-height 38–40px at ≤760px, or extend hit area with padding/`::after` without visual change.

### 11. Dodge pad lacks touch hardening
`.dodge-pad button` (:3457): rapid taps are the core input, but no `touch-action:manipulation`, `user-select:none`, or `-webkit-tap-highlight-color`. iOS can escalate fast taps into selection/dwell-zoom.
**Fix:** add all three; same for `#dh-recenter`, `#dh-follow`, `.t-app`.

### 12. Landscape-phone seam at 901–1499px
Stack triggers at `max-width:900px` (:1966); iPhone Pro Max landscape (~932px) lands in the two-column tier: 440px wing + ~460px console at 390px height. The `max-height:899px` block (:1915) compresses but doesn't stack.
**Fix:** add `@media (max-height:500px) and (max-width:1000px)` to the stacking rules (or lift stack threshold to ~1000px when height is short).

### 13. Blur budget on mobile
~37 `backdrop-filter` surfaces at `blur(34px) saturate(1.7)`; several stacked blurred layers scroll together in `.ops` ≤760px. Steady-state GPU cost is high on phones.
**Fix (freeze-safe):** redeclare `--blur:16px` once inside the `@media (max-width:760px)` block — breakpoint-scoped, not theme-scoped, so the night toggle touches nothing.

---

## P3 — minor / housekeeping

### 14. Per-tick re-selection misc in render()
`querySelectorAll('.dots i')` (:13208), `cb2.querySelector('.lb')`/`sb.querySelector('.lb')`, and `S.offers.slice().sort()` for the CTA run every tick. Cache node refs at boot; re-sort offers only when `offerSig` changed.

### 15. `noFeedTick(CFG.tickMs/1000)` assumes on-schedule ticks
(:18546) Under background throttling ticks fire ~1/s, so the "10 real seconds" nudge counts slow. If item 1's hidden-guard lands, switch to `performance.now()` deltas.

### 16. Documented dead rule
`.topbar .ghost>span{display:inline}` in the 1199px tier (:1908) can never win against the `:not(.units)` rule from the 1499px tier (file's own comment says so). Delete when the tablet tier is next touched.

### 17. Safe-area insets — absent (deliberately OK, watch for PWA)
No `env()` anywhere; fine because viewport meta lacks `viewport-fit=cover`. If home-screen/standalone mode ever ships, `#ray{bottom:10px}`, `#map-lock`'s chip, and `.t-ctl` will sit under the home indicator — add `padding-bottom:env(safe-area-inset-bottom)` on `.app` and `#ray` then.

---

## Verified clean (no action)

- improvements.md P0-1/2, P1-12/13, P2-21/22/23 (except tooltip sig, item 7), P3-25: all fixed with comments citing P-numbers.
- Source↔deploy parity: `deadhead.html` ≡ `deploy/public/index.html`, `cloud.js` ≡ `deploy/public/cloud.js` (hash-verified); check-parity covers both.
- No Leaflet marker leaks; `S.log` capped at 60, `PROG.thread`/`HISTORY`/`c.queue` all capped.
- localStorage/fetch try/catch-wrapped in both files; cloud.js slot whitelist and endpoints consistent with `deploy/src/index.js`.
- Container queries (619/620/940/1500) vs media queries (760/900/1199/1499/1699/2199/2999) cleanly separated; old 980-vs-620 bug correctly fixed.
- `prefers-reduced-motion` covers all five infinite animations; night-theme tokens otherwise complete.

## Suggested batching

- **Batch A (one CSS pass):** items 3, 5, 6, 10, 11, 13 — pure style-block edits, low risk, biggest mobile feel win.
- **Batch B (render/tick perf):** items 1, 2, 8, 14 — one pass through render() and the tick.
- **Batch C (map/canvas):** items 7, 9.
- **Batch D (later):** 4, 12, 15, 16, 17.

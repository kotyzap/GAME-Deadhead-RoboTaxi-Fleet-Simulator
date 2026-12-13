# Camera plan — dispatch transparency + three-state map camera

> **STATUS, 2026-07-31 (v0.96.0).** Items 1, 2 and 3 of §3's order of work
> are done: satellite default, `pickCar()` extraction, and the car ID in the
> offer row all shipped earlier. **Follow now ships too (v0.96.0)** — but
> for EVERY city, not just San Francisco as this plan assumed. Pavel's
> reasoning: dispatch is automatic, so watching a car is a lens and not a
> lever, and there is nothing to balance. It also auto-engages on any
> ONE-CAR fleet (Austin's opening morning as much as SF), which this plan
> did not anticipate.
>
> Two deviations from §1.3 as written, both deliberate:
> - **Single click follows.** The click-to-focus / double-click-to-follow
>   split was dropped — picking a car IS asking to watch it, and requiring a
>   second, different click on the car you just clicked was ceremony.
>   (Double-click is kept as a harmless alias.)
> - **Car-follow yields to a drag only, not to a zoom.** Zooming while
>   riding along is something you want to do; breaking follow on it made the
>   camera feel like it was fighting the player. Area-follow still yields to
>   both, unchanged.
>
> **Still outstanding here:** §3 item 4 (null selection — something is always
> selected today), item 6 (the incident override + `S.selPrev` restore), and
> §5's move of the vehicle card into the Fleet roster.

Written 2026-07-31 against `deadhead.html` @ `VERSION='0.80.0'` (line 11688).
Design settled with Pavel in conversation; this file is the record of what was
agreed and, more importantly, what the audit of the existing code says it will
actually cost.

---

## 1. What was agreed

1. **The Accept button names the car it will go to.** Dispatch already picks a
   target before you click; the player just can't see it.
2. **Satellite becomes the default map style.**
3. **Three camera states** replacing today's two:
   - nothing selected → fit-zones (what Recenter does today)
   - single click on a car pin, or a Fleet row → **focus** (card pinned to that
     car, camera unchanged)
   - double-click, or a **Follow** toggle in the Selected Vehicle card →
     **follow** (zoom in, car offset below centre, camera tracks it)
4. **Manual pan breaks follow** back to focus. **Recenter** clears selection
   entirely and returns to fit-zones.
5. **Only the player's clicks change selection** — except an incident, which
   seizes it and then restores the previous selection when it clears.

### Explicitly rejected

- **Heading-up / rotating follow cam.** Leaflet cannot rotate tiles, and CSS-
  transforming the pane breaks hit-testing and marker placement. The agreed
  substitute is north-up with the car offset below centre so the road *ahead*
  of it is on screen. At satellite zoom with the baked OSRM route drawn (see
  `roadFix()`, memory: `deadhead_roads_2026_07`) this reads as a chase cam
  without any of the rotation cost.
- **Double-click as the only way into follow.** Touch tiers have no
  double-click, so the `Follow` toggle in the vehicle card is the real control
  and double-click is a desktop shortcut for it. The toggle doubles as the
  state indicator, which is why no extra chrome is needed.

---

## 2. What the audit found

### 2.1 Satellite is nearly free — and the night-invert fear was unfounded

`S.mapStyle` already exists (line 5741, default `'standard'`), is toggled by
`setMapStyle()` (9707), persisted in the save (11700) and restored with a
back-compat default (12002). `setMapStyle(S.mapStyle)` runs at map creation
(9758), so it is already order-safe.

**The night-mode concern is already solved.** Line 1079:

```css
#map.night.map-sat .leaflet-tile-pane{filter:brightness(.55) saturate(.85)}
```

Satellite already dims instead of inverting. No new CSS needed.

So the whole change is `mapStyle:'standard'` → `'satellite'` at line 5741, plus
the `#mapstyle` button's initial `aria-label` (3679) which hardcodes
"Map style: standard".

**Watch:** existing saves carry `mapStyle:'standard'` explicitly and will keep
it. That's correct behaviour (don't overwrite a player's choice) but it means
Pavel's own long-running save won't show the change — the exact "stale deploy"
class of confusion that cost three rounds before (memory:
`deadhead_objective_paolo_advisor_2026_07`). Test on a fresh run.

### 2.2 "No selection" does not currently exist

This is the biggest finding. `selCar()` (6371–6377):

```js
return S.cars.filter(function(c){ return c.id===S.sel })[0]||S.cars[0]||null;
```

The comment above it says the panel "has always fallen back to the first car
when `S.sel` is unset". Several places also *force* a selection:

| Line | What it does |
|---|---|
| 5857 | fresh run: `S.sel = first car` |
| 10493 | `if(S.cars.length===1) S.sel=S.cars[0].id` — every render |
| 6441, 6468 | on remove/return, reselect first car |
| 12140 | on load, invalid `S.sel` → first car |
| 10877 | another `||S.cars[0]` fallback |

So step one of the camera work is a **real null-selection state**, and it is a
behaviour change, not an addition: with one car in the fleet, line 10493
re-selects it on every single render tick, so "click to deselect" would be
undone before the next frame. That line has to go, and `selCar()`'s
`||S.cars[0]` fallback with it.

With `S.sel===null` the Selected Vehicle card needs something to show. Agreed
fill: fleet-level summary, which pairs with the fit-zones camera — zoomed out
you see the operation, clicked in you see one car.

### 2.3 Three copies of the dispatch selection rule

Naming the target car on Accept needs a read-only "who would get this?".
There are already **three** implementations of that selection:

- `assign(ride)` (6161) — the real one: idle pass, then busy-car
  `queue.length*1000 + dh` scoring off `queueEndPoint()`
- `previewDeadhead(lat,lng)` (6237) — an explicit mirror of it for the zone
  chips, whose own comment admits it "must be kept in lockstep with assign()"
- `deadheadKm(o)` (6064) — used for the offer row's "1.2 km deadhead", and it
  is **already out of sync**: it checks only `state==='idle'`, ignoring the
  `chQueue` and `reserveSoc` guards `assign()` enforces. It can therefore
  report a deadhead from a car `assign()` would refuse.

**Do not add a fourth.** Extract the selection into a pure
`pickCar(ride) → car|null` that mutates nothing, then:

- `assign()` calls it and applies the result
- `deadheadKm()` becomes `pickCar(o)` + one `dist()` — fixing the bug above
- `previewDeadhead()` calls it with a synthetic ride (`PREVIEW_TRIP_KM`, 6222)

One rule, one place, and the label can never disagree with what the click does.

### 2.4 Put the car ID in the offer row, not on the button

Two reasons the button is the wrong home:

- **Truncation.** The CSS comments at 1291 and 1323 record a real past bug
  where `Accept University of Tampa` clipped to `Accept Univ…` on narrow
  tiers. `Accept → CB-01` reopens exactly that.
- **The signature trap.** `#offer-list` is only rebuilt when `offerSig`
  changes (10767–10771), and `deadheadKm(o)` is *deliberately excluded* from
  that signature — the comment explains why: rebuilding on car movement would
  cost Accept clicks, which is the v0.68 "30 clicks to Connect" bug
  (memory: `deadhead_click_reliability_2026_07`). A car ID on the button would
  inherit that staleness while looking authoritative.

The offer row already carries `· 1.2 km deadhead`, already accepts up-to-1s
lag by design, and already has the horizontal room:

```
1.2 km deadhead → CB-01 · $18.15 fare less 25%
```

and when `pickCar()` returns null it degrades into the existing `no car free`
string with no special casing. When the winner is a busy car, say so —
`→ CB-02 (queue 2)` — because that is precisely the smart-dispatch decision
(memory: `deadhead_smart_dispatch_2026_07`) the player currently can't see.

If Pavel still wants it on the button afterwards, it can be added there *too*
once `pickCar()` exists — but the sig would then need the predicted ID folded
in, and that reintroduces the rebuild-on-movement cost. Row first.

### 2.5 The dodge game replaces the map, so there is no camera to fight

`openDodge()` (13587) switches the in-car display to **Camera**
(`app-camera` pressed, `app-map` unpressed, 13604–13606) and reveals
`#dodge-incar` — the Leaflet map isn't on screen at all. It also calls
`unlockMap()` and `bringIntoView()` (memory:
`deadhead_dodge_hidden_zindex_2026_07`, `deadhead_narrow_layout_scroll_2026_07`).

So "an incident seizes the camera" is **only about `S.sel`**, not about map
movement. Scope it accordingly:

- when a car goes `blocked`, stash `S.selPrev = S.sel` and set `S.sel` to the
  blocked car so the vehicle card describes what you're being asked to rescue
- when it clears, restore `S.selPrev` if the player hasn't clicked something
  else in the meantime (a click clears `S.selPrev`)

Restoring matters more than it sounds: at 20× a rescue would otherwise
silently keep your attention on the rescued car for the rest of the shift and
you would never notice it happened.

### 2.6 Follow has to share `dh-recenter` with the existing zone-follow

There is already a follow mechanic and it is *not* about cars. `followFleet`
(9579) is on by default, `recenterMap()` re-fits `fleetBounds()` every 30s
(4677), and `fleetBounds()` frames **zones only** — Pavel's own call on
2026-07-30 (memory: `deadhead_recenter_zones_2026_07`). Its comment is
emphatic: *"a safety net for someone who panned to Houston, not a camera that
chases cars around."*

Car-follow is the thing that comment rules out, so the two must be mutually
exclusive: entering car-follow calls `setFollow(false)`, and `dh-recenter`
turns car-follow off as part of clearing the selection.

`followSuppress` (9628–9637) is the pattern to copy for the pan-breaks-follow
rule, and its comment is a warning worth heeding: **the camera's own moves
must be synchronous (`animate:false`)**, or the `zoomstart`/`movestart` they
fire arrives after the suppress flag has been cleared and the map switches its
own follow off. A car-follow that eases each tick therefore cannot use
Leaflet's animated `panTo` with a naive flag — either keep the flag up across
the animation via `moveend`, or step it unanimated each tick.

### 2.7 `doubleClickZoom:false` at construction is not enough

`mapGestures(on)` (9791) enables/disables handlers by name for the phone
"cooperative gestures" shield, and its list **includes `doubleClickZoom`**:

```js
['dragging','touchZoom','doubleClickZoom','scrollWheelZoom','boxZoom','keyboard']
  .forEach(function(h){ if(map[h]) on?map[h].enable():map[h].disable() });
```

So constructing the map with `doubleClickZoom:false` (9757) would be silently
undone the first time `unlockMap()` runs on a phone — and `openDodge()` calls
`unlockMap()` too (13609). The handler must be dropped from that array as
well, or double-click-to-follow would also zoom, on phones only, after the
first map tap. Exactly the class of "works on desktop, broken on iPhone" bug
that `deadhead_theme_toggle_freeze_2026_07` and
`deadhead_night_mobile_2026_07` both record.

### 2.8 Heading is already tracked

`carHeading()` (9516, doc comment from 9503) keeps an **unwrapped** running bearing on `c.hdg`
(persisted-ish; defaulted at 12101) precisely to avoid the "turns 270 instead
of 90" seam bug (9984–9995). The follow camera's lead-offset can reuse it
directly — offset the map centre from the car along `c.hdg` — and must reuse
the unwrapped value, not recompute a wrapped bearing.

---

## 3. Order of work

Each step is independently shippable and independently testable.

1. **Satellite default** — 2 lines. Verify on a fresh run, not an existing save.
2. **`pickCar()` extraction** — pure refactor, no visible change. Tests should
   assert `assign()`'s chosen car === `pickCar()`'s, and that `deadheadKm()`
   now respects `chQueue`/`reserveSoc`.
3. **Car ID in the offer row** — depends on 2. Cheap, and it is the feature
   Pavel asked for first.
4. **Null selection** — remove 10493 and `selCar()`'s `||S.cars[0]`. With
   Option A there is no empty-state card to design: the detail block just
   isn't rendered. Behaviour change; touches the tutorial's assumptions, so
   run the day-1 walkthrough end to end.
4b. **Move `.t-side` into `#pb-fleet`** (§5) — reparent, don't clone; restyle
   to panel language; raise the tablet `.p-body` cap; re-check the dodge
   canvas against the now-wider map.
5. **Focus / follow states** — `Follow` toggle in the card, double-click
   shortcut (`doubleClickZoom:false` at 9757 **and** removed from
   `mapGestures()`, 9791), pan-breaks-follow via
   the `followSuppress` pattern, mutual exclusion with `followFleet`.
6. **Incident override + restore** — `S.selPrev`, set on `blocked`, restored on
   clear, dropped on any player click.

## 4. Traps, collected

- Line 10493 re-selects the only car every render — null selection is
  impossible until it goes.
- `deadheadKm()` is already inconsistent with `assign()`; don't preserve that
  by mirroring it a fourth time.
- `#offer-list` rebuilds are signature-gated on purpose; anything volatile put
  on the Accept button costs clicks.
- `dh-recenter` already owns a *zone* follow that Pavel deliberately narrowed;
  car-follow is a second, mutually exclusive mode, not an extension of it.
- Camera moves must not trip their own `movestart`/`zoomstart` handler.
- `doubleClickZoom:false` removes dbl-click-to-zoom on empty map too. Accepted
  trade — the `+`/`−` buttons remain. It must ALSO come out of
  `mapGestures()`'s handler array (9791) or phones re-enable it on first tap.
- Existing saves keep `mapStyle:'standard'`; a fresh run is the only honest
  test of the new default.
- `const VERSION` is the only version authority (memory:
  `deadhead_achv_leaderboard_2026_07`) — bump it, and nothing else.

## 5. DECIDED: the vehicle card moves into Fleet roster (Option A)

Pavel's call, 2026-07-31, after seeing both mocked up. `.t-side` is retired
from the in-car frame; the map takes the full width of `#dh-inner`, and the
selected-vehicle detail becomes a block in the Fleet roster panel, pinned
directly under the roster table.

This resolves §2.2's empty-state question by deleting it: with nothing
selected the detail block is simply absent, and the roster's own
earning/idle/down metrics are already the fleet summary. No new empty state to
design.

### 5.1 The vertical-space problem is already solved

`#pb-fleet` (1676) is **already** a flex column with exactly one scroll
region:

```css
#pb-fleet{display:flex;flex-direction:column;overflow:hidden}
#pb-fleet .metrics{flex:0 0 auto}
#pb-fleet .dh-fleet-scroll{flex:1;min-height:0;overflow-y:auto}
```

That structure exists because of the bug at 869 — a 4th car used to push
"Add a vehicle" out of view when the whole body scrolled as one unit. The
detail block is a third `flex:0 0 auto` child in the same column, so it pins
the same way the metrics and the button already do: the *table* absorbs the
squeeze, nothing else moves. No new layout mechanism.

Order inside the column: metrics → `.dh-fleet-scroll` (table) → detail block
→ "Add a vehicle". Detail sits adjacent to the table it belongs to, and the
add button stays last where players expect it.

### 5.2 The tablet tier is where this actually bites

At ≤1499px the wing collapses and `.p-open .p-body` is capped at **260px**
with its own scroll (1677–1678). That cap was sized for metrics + table. Add
a three-row detail block and 260px is no longer enough for either to be
useful.

Options, in order of preference:

1. Raise the cap for `#panel-fleet` only, to ~360px. The comment explains the
   cap exists because `wing:first-of-type`'s grid row is `auto` and an
   uncapped body drags `.console` taller — so any raise must be checked
   against that, not just eyeballed.
2. Collapse the detail block to a single line on that tier (`CB-01 · 80% ·
   $179.78`) with the full block only on desktop.

Do not let the detail block live inside `.dh-fleet-scroll` as a fix — that
recreates the 869 bug for the detail instead of the button.

### 5.3 Consequences of retiring `.t-side`

- CSS at 1063, 1486, 1499, 1505 (the `flex:0 0 340px` / `400px` /
  `min(340px,38cqi)` tiers) goes away; the map sibling takes the full width.
- The markup at 3455–3480+ moves wholesale into `#pb-fleet`. Ids
  (`sel-name`, `sel-sell`, the charge ring) must be **moved, not duplicated** —
  `render()` writes to them by id and would silently update whichever copy
  the DOM found first. This is the same constraint `showInConsole()` already
  works around by reparenting rather than cloning (3443–3447).
- The `t-` prefixed styling is in-car design language. Moved into a `.panel`,
  it needs restyling to panel language, or the roster will read as two
  different products stacked. This is the real cost of Option A and should be
  budgeted as design work, not a move.
- `#dodge-incar` and `#dh-console-panel` both overlay `#map` inside the same
  frame. A wider map means both get wider — check the dodge canvas, which
  sizes itself off `getBoundingClientRect()` at open (13617–13620) and so will
  silently change aspect ratio.

### 5.4 Still worth knowing

`showInConsole()` can already reparent panels into the in-car frame. If the
restyling in 5.3 proves ugly, the fallback is the inverse of Option A — put
the *roster* in the car's screen beside the card, keeping in-car language for
both. Not the chosen route; recorded so it isn't rediscovered from scratch.

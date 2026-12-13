# Deadhead — Improvement Plan 0.123.6 (improve01236)

Play-through UX review of the **live game** (game.deadhead.cc, v0.123.6) as a brand-new player, 2026-09-02.
Method: fresh browser profile (empty IndexedDB/localStorage), desktop 1315–1846px, then 375px mobile emulation and night theme. Every finding below was seen in the running game; where it mattered, the cause was then confirmed in `deadhead.html` / `cloud.js` / `deploy/src/index.js` and line refs are given. Previous reviews: `improvements.md` (v0.69), `improve01210.md` (v0.121).

**Headline:** the first ten minutes look and read superbly — the phone prologue, the garage, the in-car console and the hand-off to Dallas are all far above indie-web-game standard. But there is one **P0 data-loss bug** (a reload resets company cash to $800) and the guided Day-1 tutorial has a **sequencing bug** that makes Paolo's first three lessons arrive stale. Fix those two and the rest is polish.

---

## P0 — fix before anything else

### 1. Reload + Resume resets company cash to $800 (reproduced)
Repro: set cash to $1,234, autosave + progSave (both `auto:dallas.s.cash` and `progress.companyCash` verified = 1234 on disk), reload, Resume dialog correctly shows **$1,234**, click Resume → `S.cash === 800`. Same thing happened organically: $714 after the first shift → $800 after a reload. A player with $5,000 loses $4,200; a player at $300 is gifted $500.
**Cause:** the main tick (`setInterval`, ~:18990) calls `render()` whenever `!S.running`, i.e. the whole time the `#resume` modal is up. `render()` → `progTrack()` (:12934 → :18030) does `PROG.companyCash=S.cash` unconditionally, and `S.cash` is still the fresh-state literal (`CFG.startCash`, :6560) because `restore()` hasn't run yet. `progLoad()` had already put the real value into `PROG`; the next frame overwrites it. `restore(sv,{sharedCash:true})` (:14753) then trusts `PROG.companyCash`. The same `progTrack()` rebuild also rewrites `PROG.results[S.city]` from default state during the modal (`parkedAt`, floors, `bestCash` — bestCash survives only because it's a max).
**Fix:** a `BOOTED` flag set at the end of `bootResume()`'s restore/newFleet path; `progTrack()` (and `progGates()`) return early until it is true. Belt-and-braces: in `restore()`, if `sv.ts` is newer than the progress record's own `ts`, let `s.cash` win. Add a jsdom test: seed `progress.companyCash=X`, call `render()` ×3 before `restore()`, assert `S.cash===X`.

### 2. Guided Day-1 beats 2 and 3 arrive after the player has already done what they teach
Observed: after "Got it" on beat 1 and registering the car, **nothing** from Paolo until I had found Platforms on my own, connected both apps and clocked on. Only then did beat 2 ("$93 a day is the floor… do the arithmetic *before you sign*") and beat 3 ("The car can't earn until somebody's sending it rides. Two apps will…") appear — spotlighting a Platforms panel already showing "2 connected".
**Cause:** `rayCheck()` is only called from `stepOnce()` (:7783, which needs `S.running`), `rayDismiss()` and `stopFastForward()`. Beat 1 is dismissed while the garage is still open, so `rayCheck()` bails on `!$('garage').hidden` (:8512). Closing the garage (`#gar-close` handler :17818) never calls `rayCheck()`, and the clock is off, so `step()` never runs. The chain only restarts once the player clocks on — which requires the very platform beat 3 was going to explain. `rayReady(3)` even has the `$('garage').hidden` predicate ready for exactly this moment (:8129); nothing re-evaluates it.
**Fix:** call `rayCheck()` at the end of the `#gar-close` handler and in the backdrop-click close (:17822). One line each. Also call it from the `plat-rows` click handler (:13936) so a player who connects a platform before Paolo speaks doesn't get lectured about it afterwards — or make `rayReady(3)` return false once `livePlatforms().length>0` and let `guideCheck()`'s "defensive: never get stuck" branch skip it.

---

## P1 — a new player notices these in the first session

### 3. Paolo promises "an instant money transfer from me after shift" — nothing arrives
Prologue beat 9 (:18389): *"Get one robotaxi shift finished and see an instant money transfer from me after shift."* First shift report: net **−$85.50**, cash $807 → $714, and Paolo's post-shift line is "First one's done. You'll remember it longer than the next four hundred." No transfer exists anywhere in the code (grep `transfer|bonus|stipend` — only the SF supervised-tier fare bonus). The one concrete promise the story makes to a new player is broken on day one, and the shift that was supposed to feel like a win is a loss.
**Fix (pick one):** (a) implement it — on `S.shiftNo===1` in the first city, credit a fixed "Paolo — first shift, on me" amount (the day's fixed cost, $93, is the natural number: it turns the −$85 into a +$8) with a log line and a Books row; or (b) rewrite the beat to promise what the game delivers ("see the money hit your account the moment the ride ends"). (a) is better: it also gives beat 12 something real to point at.

### 4. Paolo says "forty-five seconds to decide" while the offer card counts down from 10
Beat 4 (:7982) hard-codes forty-five seconds. `CFG.defaultSpeed` is 4 (a shift starts at 4×), so `offerDecideBySpeed[4]` = **10 s** (:5003). The very first offer a player ever sees — six numbers, deliberately forced by `guideForceOffer()` — gives them 10 real seconds, right after being told they have 45. In my run the second offer expired unread.
**Fix:** either `rayFill` the number from `offerDecideSecFor(S.speed)` ("You've got {DECIDE} seconds…"), or have `guideForceOffer()` push the tutorial offer with `left:CFG.offerDecideSec` (45) regardless of speed. Consider also starting Day 1 at 1× and letting beat 9 (the speed beat) introduce 4×.

### 5. Beat 6 quotes example numbers that contradict the Books panel it spotlights
Beat 6 (:7990): *"$10.80 on the meter, $8.10 in your pocket."* It fires the instant `d.done>0`, pointing at Books which read **$11.52 gross / $8.11 net**. A player who just learned "watch the three numbers" now sees Paolo's numbers disagree with the panel by a dollar.
**Fix:** `rayFill` the real first ride: `{GROSS}` = `S.d.gross`, `{NET}` = `S.d.net` (or `money2(S.d.gross*(1-cut))`). The beat already fires only when exactly one ride is done, so the numbers are unambiguous.

### 6. Public leaderboard is three rows of `testuser`
"Paolo: best in Austin — 1. testuser $2,398 · 2. testuser $1,522 · 3. testuser $1,507" is the first thing in the log after shift 1, and `/api/leaderboard` returns the same (verified live). Two problems: test accounts are on the public board, and the same account can hold every slot — `ROW_NUMBER() OVER (PARTITION BY s.city …)` (`index.js` :650) partitions by city only, not by user.
**Fix:** delete/flag the test rows (or add `WHERE u.username NOT IN (…)` / an `is_test` column); partition by `(city, user_id)` first and take the max, so the board is "best players", not "best shifts". Optional: hide the board until it has ≥3 distinct players.

### 7. Selected-vehicle card shows a car from the previous city
After switching Austin → Dallas with 0 cars, the console rail still read **"Saloon · SL-01 / FARE $8.64 / idle 0m"** with "No vehicle selected." underneath it, and "Sell vehicle" enabled-looking. A reload clears it.
**Cause:** render()'s console-rail block is `if(sel){…}` with no else (:13376). `sel-name`, `sel-state`, `m-fare`, `m-drop`, `chg-arr` are never reset when `S.cars` is empty.
**Fix:** add the else branch: `sel-name` = '—', `sel-state` = 'Idle' (`p-idle`), `m-fare`/`m-drop` = '—', `chg-arr` = ''.

### 8. Downtown zone fill turns the whole map red at street zoom
At 19:00 the Downtown core zone renders at `fillOpacity` up to **0.50** (:12384 `clamp(base*curve/12, .13, .50)`). When the map is zoomed to the car (Follow, first ride) the zone covers the entire viewport and the satellite imagery is a pink wash — see first-ride screenshots; it read as an error state. Follow does dim it (×0.34) but only once Follow is on.
**Fix:** cap at ~0.28, and scale the fill by zoom (`map.getZoom()>14 ? ×0.5 : 1`) — the surge signal only needs to be legible at city zoom, where the circles are small.

### 9. First-shift clock-off requires three manual steps, or a loss
The clock-off warning ("Sign off the apps first… Disconnect them in Platforms, let the queue clear, then clock off") is good teaching but its only actions are *Got it* (do it by hand) or *Clock off anyway* (forfeit $17). New players will pick the second.
**Fix:** a third button, **"Sign off & finish the queue"** — disconnect all platforms, keep the clock running until `S.cars.every(c=>!c.ride && !queue)`, then `clockOff()`. It is the behaviour the card describes, in one tap.

### 10. Dallas is unlocked by a 6-minute, one-ride, −$85 shift
`cityUnlocked()` (:16155) latches on `shift1@austin` — any clock-off. My first shift lasted 0.1 h. The log then read "System: Dallas unlocked", the city menu lit up, and a player following the shiny thing arrives in Dallas with $714, no car, while Austin's $93/day keeps billing ("its bills keep coming due while you're away"). Guided Day 1 is also abandoned mid-script (`dayIdx` 5 of 10; beats 7, 10, 11, 12, 14 never fire in Dallas because `rayReady` refuses `n<=14` outside the first city, :8119).
**Tradeoff to decide, not a bug:** keep "any clock-off" (fast, forgiving) but then the tutorial should finish first — gate the unlock on `S.ray.day1Done || raySkippedEver()` **or** on `workedSec >= 2h`. Alternatively let the Day-1 beats fire in any city.

---

## P2 — friction, consistency, copy

### 11. Splash video poster/captions still say "Phoenix and Las Vegas are dashed out"
`Deadhead-intro-video-v2.vtt:16` and the burnt-in callout on the poster frame. Phoenix became New York in 0.123.6. The very first frame of the game contradicts the city menu.
**Fix:** re-render the poster callout (or crop it), update the .vtt line.

### 12. Mode toggle and its action button carry the same label
Picking **"Play on this device only"** (tab, `cloud.js:654`) reveals a name field and a button that also says **"Play on this device only"** (`#intro-skip`, :4675). Two identical labels 40px apart; the second should be the action: "Take the job" / "Start".

### 13. Prologue buttons read Accept / Decline on all nine beats
`#pro-next` is relabelled "Accept" every beat (:18514, :18540). The player accepts the job on beat 1 and then "Accepts" eight more messages; "Decline" stays available after the photo of the poster, after the car photo… Relabel to "Continue"/"Reply" from beat 2 on (the city-arrival card already does this: `btn.textContent='Continue'`, `decline.textContent='Got it'`).

### 14. City-arrival card opens with "Dallas." three times in a row
Photo caption "Dallas. Same badge, same car, different skyline." + `cityArrivalHtml()` "**Dallas.** 2 of 9 on the application now." + the first CITIES line "Dallas. No safety monitor here…" (:9297 + city text). Drop the city name from two of the three.

### 15. Every panel re-locks in every new city
In Dallas, Books/Incidents/Messages/Rapid Network all show "Locked · Complete a ride" etc., including Messages (which holds 10 messages) — because STAGES/`unlocked()` live on `S`, not `PROG`. A second-city player is treated as a first-day player.
**Fix:** once a stage has been unlocked in any city, record it in `PROG.stagesSeen` and have `paintLocks()` (:14777) treat it as open. Keep the per-city `S` copy for the Austin tutorial only.

### 16. Resume dialog doesn't say which city
"Day 1 · 19:15 · $714 · 0 cars" (rs-body, ~:19040) — with per-city autosaves and Austin parked at Day 2, the city is the one fact that disambiguates. Add a row.

### 17. Settings rows mix "current state" and "next action" semantics
Sound → **On** (state), Paolo → **On** (state), but Theme → **Night** while the theme is Day (`#theme` is a "switch to" button, `title="Switch to night theme"`). Distance/Map style read as state. Make Theme show the current value like its neighbours (icon can stay the "other" one).

### 18. Messages panel uses wall-clock timestamps beside a game clock
Paolo's thread shows 02:05, 02:09… (my Prague time) while the top bar says 19:15 Austin. The prologue phone does the same (status bar 02:03, weather 97°F Austin). Pick one — game time reads better in the thread; if wall-clock is intentional, label it.

### 19. Mobile: "Exit the game" is a 44px icon directly beside Settings
`#exit-btn` (:3954) sits in the top bar at every breakpoint; on a phone it is one thumb-slip from the gear. It only needs to exist in Settings or Saves.

### 20. Mobile: button text is selectable — a tap that lingers highlights "Resume"
Observed under touch emulation on `#rs-go`. `user-select:none` is applied to `.p-head` and the dodge pad (:376, :1862) but not to buttons generally. One rule: `button,.ghost,.seg{ -webkit-user-select:none; user-select:none }`.

### 21. Mobile: Leaflet attribution wraps to two lines over the Recenter pill
At 375px "Leaflet | Tiles © Esri — Esri, Maxar, Earthstar Geographics" wraps and the "TAP TO USE THE MAP" chip sits on top of both. Shorten the attribution string at ≤760px (`Tiles © Esri`) or move Recenter/Follow up 24px.

### 22. Report radar has a six-swatch legend for a single polygon
Shift report legend: Util · Net · Miles · Rides · Safety · Margin as coloured dots (one per axis) while the chart is one shape; the axis labels already say the same words. Drop the legend or turn it into the "vs your best shift" second polygon it was borrowed from admin/Cars for.

---

## P3 — small

23. **Garage on day one is seven cards × ten stats.** With $800 only *Register it* and *Rent* are live; buy/finance rows are greyed but still dominate. Collapse the catalogue behind "See other cars" until the own car is registered (or show Cab/Saloon/Crossover only, as the 1st/2nd-vehicle tabs already hint).
24. **"Fixed cost $93/day" on the own-car card next to "Yours — $0"** needs a hint that it is insurance/software/depreciation, not rent — the tooltip exists on the Books row, not here.
25. **Unlabeled buttons**: the nine dock icons (`ref` 117–133 in the a11y tree), the four console rail buttons and the fare ± have no `aria-label` in the interactive tree — screen readers get "button" ×15.
26. **Clock on with no car** toasts "No cars in service here." but the CTA stays hot red; render it as a ghost/disabled state when `!S.cars.length`.
27. **Paolo's Day-1 card overlaps the garage's first card** at ~1300px (screenshot 1) — the card the beat is pointing at. Anchor bottom-left as the comment on `#ray` says it should be, or shift right of the spotlight.
28. **Books cost breakdown shows "Payroll accrued today — 0 operators · $43.00/h each"** in Act 1 where operators don't exist yet. Hide the row until Act 2.
29. **Splash defaults to the sign-in form** ("Play across devices" preselected). For a first-ever visitor the local option is the lower-friction path; consider defaulting to local when `getKnownUsers()` is empty and no cookie exists.

---

## Verified fixed since improve01210
Hidden-tab render guard (#1), `--card-div` on `.t-side`, `svh` fallbacks on `#ray`, `(hover:hover)` gating on the lift transforms, mobile gesture lock — all present in v0.123.6 source and behaving live. Source ↔ deploy `index.html` still byte-identical (1,310,098 B each).

## Not reviewed
Acts 2–3 (operators, SF interview/finale), the dodge mini-game, cloud sign-in/sync, admin. The P0 above should be verified against a signed-in cloud profile too — `RemoteStore` takes the same `progress` slot, so the same race applies.

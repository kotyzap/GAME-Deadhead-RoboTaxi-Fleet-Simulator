# Deadhead — Review and improvement plan, v0.124.7 (improve01247)

2026-12-13 · reviewed build: local `deadhead.html` = `deploy/public/index.html` (byte-identical, v0.124.7).
Previous reviews: `improve01236.md` (applied), `mobile-test-0.124.6.md` (partly applied).

Scope was set by five pieces of player feedback:

1. Mobile UI — some blocks are hidden
2. The opening SMS flow is too long
3. Idea: move the whole game onto the car display
4. Idea: Paolo's opening as big message bubbles before play starts
5. "4× on mobile is kinda slow"

## How it was reviewed

| Step | Method |
|---|---|
| Onboarding length | A bot played a fresh profile from page load to the first offer at 393×659 (iPhone 14 Pro with browser bars). Taps and words counted, every screen captured. |
| Mobile layout | Same viewport. Stitched full-page captures in three states, every dock app opened, plus a detector for elements clipped by a non-scrolling parent or pushed off-screen. |
| Speed | CPU profile at 1× and 6× CPU throttle for 25 s each; frame-by-frame sampling of the follow camera; a 5-sim-hour auto-accept run for pacing. |
| Car display | Read the console/dock/wing structure and how panels already reparent into the console. |

Evidence screenshots: `review-0.124.7/`.

**Not covered:** real iOS Safari (everything is headless Chromium with an iPhone profile), map tiles (blocked in the sandbox, so the map is dark in the shots), tablets, Night theme, Acts 2–3, cloud sign-in. I could not confirm which version is live on game.deadhead.cc.

---

## Summary

| Feedback | What I found | Verdict |
|---|---|---|
| Blocks hidden on mobile | Real. Four separate causes, listed in §1. The largest: dock apps open inside a 250 px window with ~140 px of usable content. | Fix |
| SMS flow too long | 18 taps and ~400 words before the first decision. The prologue is 8 of those taps. | Cut to ~8 taps |
| 4× is slow on mobile | Not a frame-rate problem. Two real causes: the follow camera stutters (stands still 42% of frames), and one ride takes 2.4 real minutes with nothing to do. | One-line fix + pacing choice |
| Game on the car display | On a phone this is the right fix for feedback 1, and most of the plumbing exists. On desktop it would cost you the wide cockpit. | Do it for phones first |
| Paolo as big bubbles | Fits well with cutting the flow to three cards. | Do it |

---

## 1. Mobile UI: what is actually hidden

First screen at 393×659, measured:

| Block | Height | Share of screen |
|---|---|---|
| Top bar (title, city, readouts, Clock on, speeds, 3 icons) | 153 px | 23% |
| Console status strip + dock | ~120 px | 18% |
| Map | 250 px | 38% |
| Everything else | below the fold | page is 2,008 px ≈ 3 screens |

### M1 · Dock apps open in a 250 px window (main cause)
`sheetD.jpg`, `sheetE.jpg`

Tapping Fleet / Energy / Books / Comms / Application / Trophies swaps the map for the panel, inside the map's 250 px slot. Measured on Energy: content is 406 px tall in a 250 px box (`.dh-cpbody`, `overflow:auto`), and that box sits inside the page's own scroll.

- Two headers stack up: the blue console bar ("ENERGY") and the panel's own header ("RAPID NETWORK"). Together they take ~110 px, leaving ~140 px of content.
- Energy shows 2 of its chargers. Books cuts off at the second cost row. Trophies shows 2 of 21. Comms shows half of one message.
- It is a scroll area inside a scroll area, which is awkward with a thumb.

### M2 · The dock has 9 icons and room for 8
The row scrolls sideways (`.t-apps`: content 422 px, visible 363 px) with the scrollbar hidden and no fade. **Trophies is entirely off-screen** (x = 388–433 on a 393 px screen) and "Application" is cut to "APPLICATIO". Nothing tells the player the row scrolls.

### M3 · Every panel exists twice
Below the console the same panels appear again as eight accordions (Fleet, Platforms, Rapid, Books, Incidents, Messages, Application, Offers). Six of them are also dock apps. That is where the three screens of height come from. Offers and Incidents are the only two with no dock app.

### M4 · Skipping the tutorial leaves Platforms collapsed
If the player taps Skip on Paolo's first card, the Platforms accordion stays closed, 1,167 px down the page. Without a platform there are no offers, and the only hint is the "no feeds" nudge after 10 s. With the tutorial, beat 3 opens it.

### M5 · Still open from `mobile-test-0.124.6.md`
- "Send to charge" still renders as "Send to charg" while a ride is active.
- Tap targets under 40 px: Sell (138×28), fare ± (33×23), dispatch-policy icons (21×21), panel (i) (30×30), zone chips (119×23), speed buttons (33×38), top-bar icons (30–32×38).
- Not re-tested: dodge canvas size, garage sticky header.

### What works
- The offer bar from 0.124.7 does its job: the first offer appeared with Accept on screen and a 10 s countdown.
- No horizontal page overflow. No JavaScript errors in any run.
- Prologue buttons sit at 575–615 of 659, clear of the browser bar.

---

## 2. Opening flow

Measured path for a new player on a phone:

| Step | Taps | Words read |
|---|---|---|
| Intro: choose "this device", type name, "Take the job" | 2 | — |
| Prologue: 9 messages, 3 photos | 8 | 240 |
| Paolo beat 1 (covers 86% of the screen) | 1 | 63 |
| Garage: Register, Leave Garage | 2 | — |
| Beats 2 and 3 | 2 | 50 |
| Connect a platform, Clock on | 2 | — |
| Beat 4 (on the first offer) | 1 | 52 |
| **Total before the first decision** | **18** | **~400** |

Then the first ride takes about 2.4 real minutes at 4× (see §3) before the first dollar lands.

Observations:

- The prologue is the biggest single block: 8 identical "Continue" taps. The words are fine (240 is about a minute of reading). The tapping is what feels long.
- Beat 1 repeats what the prologue just said ("the car you already own") and hides the garage it points at.
- With $800 the garage offers one sensible action (Register the free car) and one unlikely one (rent a Cab at $75/day). It is three taps for what is close to a non-choice.
- After all that reading, the first ride is 2.4 minutes of watching. The story is front-loaded and the waiting is empty.

### Proposal: three cards, then play

**O1 · Prologue as three full-screen cards** (your idea 4). Each card is one large Paolo bubble over the splash art, with one photo.

| Card | Content | Photo |
|---|---|---|
| 1 · Who | Greeting, Paolo, your father Fox gave him the number, the layoff | — |
| 2 · Why | The SF job, the poster, "you already meet one requirement: you own the car" | Poster |
| 3 · Tonight | Austin, one shift, a transfer from him afterwards | The Saloon |

About 110 words and 3 taps instead of 240 and 8.

**O2 · Move the cut lines into the first ride.** "Forty-one years I drove a cab", "I am already on that crew", the office photo: deliver them into the Messages thread during the first pickup and trip, when the player has nothing else to do. Nothing is deleted, and the dead time gets content.

**O3 · Skip the garage on day one.** Register the Saloon automatically ("Fox signed it over, plates and all" is already in the script). Introduce the garage on day 2 or when cash allows a second car. Saves beat 1, Register and Leave Garage.

**O4 · Merge beats 2 and 3 into one coach mark on Connect.** Make beat 4 a non-blocking tip attached to the first offer, so the 10 s countdown is not hidden behind a card.

Result: about 8 taps to the first offer (2 intro, 3 cards, Connect, Clock on, first Accept).

**Tradeoffs**
- O1 gives up the phone-handset staging you tuned over 0.104–0.115. It can live on as the Messages thread look, which already uses it.
- O3 delays the "which car, and how do you hold it" lesson. The 1-or-2-car opening (0.45.0) would move to day 2.
- A cheaper alternative to O1: keep the handset, merge to 4 beats, 3 taps. Less change, but it does not answer "too long" as clearly.

---

## 3. "4× is slow on mobile"

### S1 · It is not frame rate
| Run | FPS | Sim seconds per real second | Long tasks |
|---|---|---|---|
| Normal CPU | 60.2 | 4.02 | 0 |
| 6× CPU throttle (slow-phone stand-in) | 53.2 | 4.02 | 3 (max 66 ms) |

`render()` + `drawMap()` cost about 6% of a throttled core. The sim keeps exact time.

Caveat: this is Chromium. The page has 32 `backdrop-filter` surfaces, which iOS Safari handles worse (you hit this in the theme-toggle freeze). If players mean literal lag, it needs a look on a real iPhone.

### S2 · The follow camera stutters (bug, one line)
The follow camera is on by default with one car, so on a phone the map is the main moving thing.

- `drawMap()` runs every 200 ms (`acc>=200`, line 19512).
- The camera pan lasts `CFG.tickMs/1000` = 100 ms (line 12144). The comment above it says "the same 200ms": `tickMs` was 200 when that was written.
- Measured frame by frame: the map glides for ~7 frames, then stands still for ~5, five times a second. **42% of frames show no movement.**
- With `duration:0.2` in a sandbox copy: 0% still frames, same average speed, a continuous glide.

This reads as "slow and choppy" and is my best single explanation for the feedback.

### S3 · Pacing: one ride is 2.4 real minutes
From a 5-sim-hour run, one car, accepting everything:

| | Sim time | Real time at 4× |
|---|---|---|
| Average drive to pickup | 245 s | 61 s |
| Average trip | 334 s | 84 s |
| One ride | 579 s | **145 s** |
| Day-1 shift (19:35 → midnight) | 4.4 h | **66 min** |

On desktop the wings give you something to read while waiting. On a phone there is one screen and a car driving. The next speed up is 20×, where the offer window is 4 s, which is tight for a thumb. So phone players stay on 4× and wait.

**Clarified by Pavel (2026-12-13):** the complaint is the wait between offers, not the ride length. Measured offer gap in Austin with both apps connected:

| Sim hour | Offers per sim hour | Gap at 4× | Gap at 10× |
|---|---|---|---|
| 06:00 | 26 | 35 s | 14 s |
| 08:00 | 47 | 19 s | 8 s |
| 10:00 | 26 | 35 s | 14 s |
| 17:00 (peak) | 58 | 16 s | 6 s |
| 19:00 | 41 | 22 s | 9 s |
| 23:00 | 18 | 50 s | 20 s |

With one app the gaps are about 40% longer (19:00: 31 s at 4×).

Pavel's proposal: **10× as the default.** What it touches: `CFG.speeds`, `CFG.defaultSpeed`, a new `offerDecideBySpeed[10]` entry (without one, 10× falls back to the 45 s window), the four hardcoded top-bar speed buttons, and any test that asserts a default of 4. Open point: at the 17:00 peak a new offer arrives every 6 s, so the decision window at 10× should not be longer than about 7 s or offers pile up.

Options (pick one):

| | Change | For | Against |
|---|---|---|---|
| a | Add 8× (offer window ~7 s) | Small, fills the 4→20 gap | One more button in a crowded bar |
| b | Smart speed: run fast while nothing is pending, drop to 4× when an offer or incident arrives | Removes the dead time, keeps decisions readable | Weakens "most of this job is sitting" (Paolo's beat 9) |
| c | Leave speed, fill the wait (O2: story messages in the first rides) | No mechanic change | Only helps the first shift |

My suggestion: S2 now, then (a) and (c). Consider (b) later as a phone-only setting.

---

## 4. The game on the car display

### What exists already
- The console is the car display: status strip, a dock of 9 apps, the map, the selected-vehicle rail, the NOW / Accept row, fare, dispatch policy and a sim-speed slider.
- Dock apps already move their panel into the console (`#console-panel`, v0.36.0).
- The phone offer bar and the incident pill already float over the map.

### What lives outside it today
| Outside the console | Where it could go |
|---|---|
| Day / clock / cash / shift | Console status strip (it already shows a clock) |
| Clock on / off | Status strip, or the NOW row when off shift |
| Speed buttons | Already duplicated by the console's SIM SPEED slider |
| City picker, Garage, Saves, Tutorial, Settings | A "More" tab |
| Offers list | NOW row + offer bar, with the list as a sheet |
| Incidents | Incident pill + Ops app |
| Zone chips | Map layer toggle or the Offers sheet |

### Proposed phone layout (≤760 px)
One fixed screen, no page scroll:

| Zone | Height | Content |
|---|---|---|
| Status strip | ~44 px | Clock · Cash · Shift · Clock on/off |
| Map | fills the rest | Follow / Recenter, incident pill |
| Bottom sheet (peek) | ~96 px | Selected car: status, fare, NOW or the live offer with Accept |
| Tab bar | ~56 px | Map · Fleet · Books · Ops · More |

Apps open as a sheet over the map at full height, with one header. The accordions below the console go away on phones. This fixes M1, M2 and M3 together and gives the map about 460 px instead of 250.

### Options
| | Scope | Effort | Risk |
|---|---|---|---|
| A | Quick fixes only: one header, panel fills the height, dock fits 9 icons, compact top bar | Small, CSS | Low. Still 3 screens tall. |
| **B** | **Car display on phones only (layout above)** | Medium: CSS tier + moving a few controls | Medium. Layout tests need updating (`tablet-sidebar-collapse`, `click-reliability`). Desktop untouched. |
| C | Car display at every size | Large | High. The 32:9 cockpit with wings is your signature look and your marketing shots. |

I recommend B. Decide on C after watching people play B.

**Tradeoffs for B**
- Fewer numbers visible at once. Books and Platforms become one tap away instead of always on screen.
- Tutorial spotlights that point at wing panels (beats 3, 6, 10, 11, 13) need phone targets.
- Landscape phones (852 px wide) are above the 760 px tier and keep today's layout unless the tier is widened.

---

## 5. Housekeeping found on the way

- **Git is 4.5 months behind.** Last commit is 2026-07-30 (around v0.73). Since then: 41 modified files, 172 untracked, +13,697 lines, all only on the external SSD. Commit before any larger change.
- **`deadhead.html` and `deploy/public/index.html` are now byte-identical**, so the old "never `cp` over deploy" warning no longer applies. The parity check should stay.
- `improve01236.md` items checked in source: cash-reset guard, garage-close `rayCheck()`, first-shift transfer ($100), `{DECIDE}` / `{GROSS}` / `{NET}` tokens, leaderboard dedupe are all present.
- Intro still defaults to the sign-in form ("Play across devices"). A first-time visitor has to find "Play on this device only" (improve01236 #29, still open).

---

## 6. Suggested order

| Phase | Items | Success check |
|---|---|---|
| 0 · Safety | Commit to git. Confirm the live version. | `git status` clean; live shows 0.124.7 |
| 1 · Quick wins | S2 camera stutter · M2 dock fits · M4 Platforms opens after Skip · M5 "Send to charge" | Camera sampling shows 0% still frames; Trophies visible at 393 px |
| 2 · Opening | O1 three cards · O2 story in the first ride · O3 auto-register · O4 merged beats | Bot reaches the first offer in ≤ 8 taps |
| 3 · Pacing | 8× speed (or your choice from S3) | A ride at 8× ≈ 72 s; offer window ≥ 7 s |
| 4 · Phone car display | Option B | First screen has no page scroll; every dock app shows full height; all tests pass |
| 5 · Real device | iPhone Safari pass, Night theme, landscape | Your own play-through |

## 7. Decisions needed from you

1. Opening: three big cards (O1) or keep the handset and merge to 4 beats?
2. Day one: auto-register the Saloon and skip the garage (O3)?
3. Pacing: add 8×, smart speed, or leave it?
4. Car display: option A, B or C?

## 8. Decisions taken (Pavel, 2026-12-13)

1. **Opening:** keep the message thread, merged to 4 messages. Staging changes from a phone handset to the car's own display: the player is being driven home after the layoff and Paolo's messages arrive on the in-car screen, which then becomes the game UI. Mockups: "Deadhead in-car messages from Paolo" (Design canvas).
2. **Garage stays** on day one, opening with the player's own car already selected.
3. **Speed:** 8× (replace-or-add and the decision window still to confirm; ~7 s suggested).
4. **Car display on phones only.** Reported by a player: the blinking incident window was below the fold on mobile. The `#inc-alert` map pill (0.124.5) addresses this and worked in the October test; re-check once the phone layout changes.

# Deadhead v0.124.6 — iPhone 14 Pro playability test

2026-10-17 · headless Chromium, touch + iPhone UA, DPR 2 · local build of `deploy/public/index.html`

| Viewport | Meaning |
|---|---|
| **393×659** | iPhone 14 Pro portrait **with** Safari/Chrome toolbars showing (worst case, main run) |
| 393×852 | full screen (toolbars collapsed) |
| 852×393 | landscape |

A bot played a fresh local profile end to end: intro → Paolo's phone chat → garage → tutorial → connect Hitchr → clock on → 8 offers accepted → incident / Take control → sign off app → clock off → shift report. Every screen got an automated check for horizontal overflow, tap targets under 32px, fixed elements past the visible bottom, and text under 11px.

**Not covered:** real iOS WebKit (toolbar resize, double-tap); map tiles (CDN blocked → grey map); Night theme; tutorial beats 7–14 (they didn't fire in one 23-minute shift); cloud sign-in (no API); city switching.

---

## Verdict

**The first 10 minutes work. On a phone, the core loop doesn't, because of offer acceptance.**

Every offer arrives with its Accept button off-screen, and the countdown is 10 seconds at 4×. A player watching the map has no on-screen sign that an offer is waiting. Fix #1 and the game is playable on a phone. The rest is polish.

---

## Findings

### P1-1 · No offer is visible from the map view (main blocker)
`01-offer-below-fold.jpg`, `03-full-852-and-garage.jpg`

- At 393×659 with the page at the top, **8 of 8 offers had no Accept on screen.**
- The console CTA "NOW · Accept Downtown core $9.74 ✕" starts at **y=772**, 113px below the visible bottom.
- The Offers panel Accept is at **y≈1978–2238**.
- Above the fold, nothing shows an offer exists: "Fleet 0 active", status IDLE, nothing on the map.
- At full 852 height the CTA only peeks in at the bottom edge (y=822).
- The countdown is 10 s at 4×, so a player has to scroll, find, read and tap within that time.

The cause is the stack above the CTA: map (~250px) + Selected-vehicle header + status row + charge row.

Options (pick one):
- **a.** A fixed offer bar at the bottom of the viewport on phones (≤760px), using the same `--vis-h`/innerHeight trick as the prologue so it clears the browser toolbar. One line: pickup → drop, net $, the countdown, Accept / ✕. The cleanest option.
- **b.** Move the console's "NOW / Accept" row above the Selected-vehicle block on phones (DOM order unchanged, `order:` in the mobile tier).
- **c.** A pill on the map, like `#inc-alert` does for incidents (already built and working). The smallest change, reusing an existing pattern.

### P1-2 · The "Take control" mini-game is tiny on a phone
`02-offer-dodge-map.jpg` (2nd and 3rd frames)

- The road canvas is about **130×125 CSS px**, and after a hit it collapses to about **130×65 px** under the result text.
- The ←/→ buttons are fine (159×38), but the playfield is too small to read oncoming cars.
- Close × is **23×23 px**.
- My bot lost every attempt with blind taps, which says nothing about difficulty, but the size is visible in the shot.

Suggestion: let the canvas take the full width of the camera card on phones (~360px), ideally square or taller.

### P1-3 · My own regression in 0.124.6, already fixed in the files (not deployed)
`06-garage-regression-fixed.jpg` shows the bug.

- The scroll-to-target fix also scrolled **inside modals**.
- Tutorial beat 1 opened the garage **already scrolled down 167px**: the intro copy was gone and the header text overlapped the "1st vehicle / 2nd vehicle" chips.
- Fix: `bringIntoView()` now skips targets inside an open `.modal`, which is the pre-0.124.6 behaviour there. Retested: garage `scrollTop` is 0.
- Tests pass and parity holds. **If you already deployed 0.124.6, this needs a redeploy.**

### P2-4 · The garage's sticky header is see-through
Visible in `06-garage-regression-fixed.jpg`. When the garage card is scrolled (the player will scroll it to see the specs), the body text shows through the translucent white header and collides with "Choose a vehicle / Cash / Leave Garage". The header needs a more opaque background.

### P2-5 · Beat 1 covers most of the garage it points at
The card is 565px tall (text + Paolo's portrait) and covers **77%** of `gar-cards`. The player reads Paolo, taps Got it, and only then sees the car. That's acceptable as a deliberate intro beat. If you want both visible, drop the portrait on ≤420px or limit the card to about 50% height.

### P2-6 · Small tap targets (<44px; under 32 listed)

| Element | Size |
|---|---|
| Account tabs "Sign in" / "Create account" | 61×25, 107×25 |
| Password "Show" | 51×26 |
| Dodge close × | 23×23 |
| Panel (i) | 30×30 |
| Settings / Replay tutorial | 30×38 |
| Selected-vehicle "Sell for $…" | 138×28 |
| Landscape top bar: Clock off, speeds, Garage, Saves | 42×30 |

### P2-7 · "Send to charge" is clipped
In the Selected-vehicle charge row while the camera view is open, it renders as "Send to charg" with the button cut at the right edge. It's fine in the map view.

### P2-8 · Small text
About 30 visible text nodes per screen are under 11px: top-bar labels (DAY, CLOCK, CASH, SHIFT), panel tags, the console status bar. They're readable but tiring, especially with reading glasses.

### P2-9 · Intro screen
The video poster is a desktop screenshot, unreadable at 340px wide. There's about 50px of dead space between the video and the mode buttons. Cosmetic.

---

## What works

| Check | Result |
|---|---|
| Paolo's phone chat (prologue) | Buttons visible: 575–615 of 659 · 768–808 of 852 · 320–360 of 393 landscape. Phone 16–377px, no clipping (`04-prologue-fixed.jpg`) |
| Tutorial beats 2, 3, 4, 6 | Target on screen, card covers 0–7% of it (`05-tutorial-beats-2-4.jpg`). Beat 3 scrolled Platforms from y=1212 into view |
| Horizontal overflow | None on any screen or orientation |
| Fixed elements past the visible bottom | None found |
| Clock on → Connect → Accept → rides | 8 offers, 8 accepted; 4 completed before clock-off |
| "Sign off the apps first" guard | Works; card points at Platforms |
| Shift report | Fits; Close at 544–588 of 659, body scrolls (`07-beat6-report-after.jpg`) |
| Incident pill + Take control | Opens the camera, the clock pauses and resumes |
| Landscape 852×393 | Usable: the top bar wraps to 2 rows and the prologue/garage fit (`08-landscape.jpg`) |

---

## Suggested order
1. **P1-3**: redeploy (already fixed in the files).
2. **P1-1**: offer visibility (option a or c).
3. **P1-2**: larger dodge canvas.
4. P2-4 garage header, P2-7 clipped button, P2-6 tap targets as one batch.

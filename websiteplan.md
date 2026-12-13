# Website plan — story-first rewrite of `docs/index.html`

Status: **SHIPPED 2026-08-01.** `docs/index.html` rewritten. Deviations from the
plan below, all agreed during the build:

- Hero copy is **option A**, as recommended.
- A new **§1.5 "The name"** section was added that the plan did not have — a
  straight-faced dictionary entry for *deadhead* carrying both senses (the
  empty leg, and the automated-out worker). Pavel's call, and it is now the
  best paragraph on the page.
- Hero art is **not** the prologue phone. That was tried and rejected on sight:
  a 513×868 render of a phone UI shown at ~230px is a picture of text nobody
  can read. It is now the game's own day/night office pair
  (`northstar-hired-wide.jpg` / `northstar-ad-wide.jpg`), swapped by the theme
  toggle — the same two files `prologueOfficeArt()` picks between.
- Two images were cut rather than relocated: `x-deadhead-miles.jpg` (Pavel:
  "ugly"), and the console shot in §6, which sat ~400px above a video whose
  poster frame is the identical file.
- Everything else — section order, the collapsed fold, absorbing `#story` into
  the acts — landed as written.

### Added after the first pass

- **The lede was factually wrong and is fixed.** It said the player was "let go"
  and would "supervise the cars that replaced you", "never touch a wheel". The
  prologue says otherwise: a *new AI model* took the player's whole department,
  and the one requirement they already meet is **"You own a self-driving car."**
  Act I's "one borrowed car" was wrong for the same reason — the Austin opener is
  a car the player owns. Hero lede, `<meta name="description">`, both OG/Twitter
  descriptions and Act I all rewritten off the actual `prologueBeats()`.
- **`pay.` no longer orphans.** Between ~1000 and 1300px the copy column is
  ~630px and the second headline line needs ~660px. `text-wrap:balance` did not
  help — it bails on a block split by `<br>`. Fixed with `make&nbsp;it&nbsp;pay.`,
  verified orphan-free at 16 widths from 360 to 1600px.
- **Paolo's portrait now rotates, six cities, each with a real fact about that
  city's taxi trade.** New York, Dallas, Miami, Tampa, Orlando, San Francisco —
  the four city portraits came from the game's own `CITY_PAOLO_PHOTO`, and Pavel
  supplied the SF one. Every fact is sourced (medallion collapse, Dallas
  deregulating the ride but not the cab, Miami-Dade's $4M of fines, Hillsborough's
  $50 minimum, Orlando's $3/mile floor); sources are listed in the script comment.
  Two facts were deliberately left out because sources contradict each other: the
  Hillsborough PTC's founding year and Miami-Dade's medallion-system start year.

  Austin closed the last gap on 2026-08-01 — the rotator is now **seven slides**:
  New York, then all six cities of the arc. Austin's fact is the best of the set:
  it is the one city that voted the app companies out (**Prop 1 rejected 56–44,
  7 May 2016**), lost them the next morning, and did not get them back for a
  year — until **HB 100** (29 May 2017) moved all TNC authority to the state and
  voided Austin's ordinance along with thirty-odd other Texas cities'.

### Second pass — the hero and the Paolo card

- **The dictionary entry IS the hero now.** Pavel: *"this should be the main HERO
  header."* `dead·head` is the `<h1>` at `clamp(40px,4.4vw,62px)`, with the
  part-of-speech line and both senses under it as a real glossary entry. The
  premise dropped to a supporting lede that closes on the approved line. The
  separate `#name` section was **deleted, not kept** — defining the word twice,
  three screens apart, reads as an editing accident. The one thing it carried
  that the hero doesn't (deadhead miles are a live column on the books, not a
  metaphor) moved into Act II, where the books are the subject.
- **The Paolo card is now city tabs, not dots.** Seven named tabs in the game's
  own per-city accents, read out of the `CITIES` table in `deadhead.html`
  rather than invented. City name and fact sit **above** Paolo's fixed
  introduction, because the city is the thing that changes. Arrow keys move
  across the strip; a click stops the 7s cycle for good.

### Still open

- **The Austin and SF portraits cannot be used by the game as-is.** The arrival
  screen is gated `S.city!=='austin' && S.city!=='sf'` (deadhead.html ~17197) —
  Austin has its own scripted opener and SF is the finale — so adding `austin`
  or `sf` entries to `CITY_PAOLO_PHOTO` would be unreachable code. Three real
  options, none taken yet: leave the game alone and keep these website-only;
  stage the files in `deploy/public/` for later; or actually wire them into the
  Austin opener and the SF finale, which is a gameplay change and needs a
  decision.
- `og.jpg` is still the splash key art with the wordmark. The OG *text* now sells
  the layoff premise while the image sells a fleet sim.

## The problem

The page currently sells a *simulator*. The premise — the thing that makes anyone
care — is never actually stated on it.

- The hero headline ("You never drive. That's the job.") is a systems boast. It
  reads as a mechanic, not a situation.
- The hero *image* is a 12-marker annotated UI diagram: the most technical asset
  in the repo, placed at the highest-attention point on the page.
- Order of sections is instrumentation → instrumentation → instrumentation →
  Paolo (#7) → story (#8). A visitor who bounces at 40% scroll never learns
  there is a story at all.
- Nowhere on the page does it say **you were laid off**. That's the hook, and
  it's missing.

## The pivot

The page becomes a short story with a playable ending. The technical depth stops
being the pitch and becomes the *proof* — moved down and folded away.

Tone: **ambivalent and honest.** Not "AI took your job? Let the cars work for
you" (that reads as passive-income marketing and the game is better than that).
The game's real position is Paolo's: *he thinks it's a step down and he drives
out to watch you sign anyway.* That ambivalence goes in the hero.

One correctness note: **do not lead with San Francisco.** SF is the ending — you
in the seat, one car, locked at 1×, the signed contract. Austin is the opening.
Leading with SF spoils the arc.

## New section order

| # | Section | Content | Asset |
|---|---------|---------|-------|
| 1 | **Hero** | The premise, plainly. One CTA. | `hero-splash.jpg` or `prologue-accept-decline-2026-08-01.png` — **not** `console.jpg` |
| 2 | **Act I — The call** | You're out of work. Your father gave your number to a man he knows. Austin, one car, day one. | `paolo-messages-2026-08-01.jpg` |
| 3 | **Act II — The arc** | Five cities. One bank across all of them. The car you left parked in Miami still bills you at midnight. Nine requirements accumulating underneath. | `x-city-chain.jpg`, `application-rejection-2026-08-01.jpg` |
| 4 | **Act III — San Francisco** | The role you applied for. One car, you in the seat, 1× and no fast-forward. Then the contract. | `x-sf-soloseat.jpg`, `finale-contract-2026-08-01.jpg` |
| 5 | **Paolo** | Promoted from #7. Advisor, not tooltip. Keep the `Now` line demo. | `paolo-robotaxi.jpg` |
| 6 | **"So what do you actually do?"** | One honest paragraph: you never drive, you decide. Which offers, which cars, when to charge. This is where `console.jpg` belongs. | `console.jpg` (un-annotated) |
| 7 | **Two minutes of a shift** | Keep as-is. Video is the best conversion asset on the page. | `deadhead-demo.mp4` |
| 8 | **"How real is it?" — collapsed** | `<details>` accordion. Inside: the 12-marker tour, six trims, real tariffs, real chargers, real geofence, cost-per-mile. Open-by-default on desktop is an option; collapsed is the recommendation. | existing markup, moved wholesale |
| 9 | **Free, no install, no account** | Keep. | — |
| 10 | **CTA band** | Keep. | — |

Net effect: story owns roughly the top 70% of scroll depth. Nothing is deleted —
sections 8's content is preserved verbatim, just relocated and folded.

## Hero copy candidates

All four are in the ambivalent register. Sub-line and eyebrow shown for A only;
the others take whichever sub reads best.

**A — recommended**

> eyebrow: Free · Browser · No install
> # They automated the driving.
> ## *Somebody still has to make it pay.*
> You were let go. Six cities are hiring people to supervise the cars that
> replaced you. It is not a step up, and it is harder than driving was.

**B — closest to the premise as stated**

> # The cars don't need you to drive.
> ## *They need you to decide.*

**C — Paolo's voice, most literary**

> # "It's a step down."
> ## *He drove out to watch you sign anyway.*

Risk: opens on a quote from a character nobody has met yet.

**D — bleakest, best for press / HN**

> # First they took the driving.
> ## *Then they offered you the job of watching.*

Recommendation: **A** for the page, **C** held in reserve for the story section's
H2 (it's already close to what's there and it earns the quote by that point).

## Copy that needs writing fresh

- Hero lede (above).
- Three act blurbs, ~40 words each. These do not exist yet — the current story
  section has three *feature* cards, not narrative beats.
- Section 6's honest paragraph ("so what do you actually do?"). This is the one
  place the page must be plain and slightly deflating, or the story framing
  starts to feel like a bait-and-switch when someone opens the game and sees a
  fleet roster.
- Accordion summary line for section 8, e.g. *"Real tariffs, real chargers, real
  service areas — open this if you want the receipts."*

## Things to preserve

- The `IntersectionObserver` topbar-darkening sentinel (`#art-end`) — it keys off
  the hero band, so if the hero art changes height the sentinel stays valid, but
  it must move with the hero.
- Hotspot coordinates on `console.jpg` are percentage-based and tied to that
  exact 1568×729 crop. Moving the image into the accordion is safe; re-cropping
  it is not.
- The `<details>` accordion must not break the `#guide` anchor links — the
  Paolo section and hero both link into it. Anchors inside a closed `<details>`
  won't scroll on all browsers; needs a small `hashchange` handler to open the
  parent before scrolling.
- `og.jpg` and the meta description currently describe a simulator. Both need
  rewriting to match, or shares will contradict the page.

## Open questions

1. Hero art: `hero-splash.jpg` (atmospheric, already the docs hero) or the
   prologue phone (`prologue-accept-decline-2026-08-01.png` — more literal, puts
   the choice in front of the visitor immediately)?
2. Should the accordion be open on desktop and collapsed on mobile, or collapsed
   everywhere?
3. Does the `#story` section survive as its own thing, or is it fully absorbed
   into acts I–III? (Recommendation: absorbed — otherwise the page tells the
   story twice.)

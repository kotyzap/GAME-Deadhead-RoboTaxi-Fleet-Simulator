# North Star plan — the job you are not qualified for

Status: proposed. Written 2026-07-31 against v0.81.0.

---

## 1. The problem, stated precisely

The loop works. Cities unlock. The economy is tuned. What's missing is an
answer to *why keep going* that survives past the novelty of a new map.

Right now the answer the game gives is **"because there is a next tab."**
That is a progress bar, not a motive. A progress bar motivates completionists
and nobody else, and it goes slack the moment a player stops caring whether
the strip is full.

There is a second, quieter problem that the first one hides: **San Francisco
currently reads as a bug.** `soloSeat` gives SF `fleetCap=1`, a 1x speed lock
and a $250/worked-day stipend. A player who has spent five cities growing a
fleet arrives at the final scenario and has everything taken away, with no
frame that explains it as anything other than an arbitrary difficulty spike.

Both problems have the same fix, and that is the whole argument for this plan:
**SF's one-car ending only makes sense if the player has been applying for a
one-car job since minute one.** The ending already exists. What's missing is
the opening frame that makes it land.

---

## 2. The shape

The frame, in Pavel's words (2026-07-31):

> You are laid off from your AI company and you have your electric car. You
> see the ad for Supervising Driver. So you apply — and every time a new city
> opens, the big Apply Form comes back and helps you reach the goals to make
> it to SF.

### 2.1 The ad arrives after Austin, not at minute one

This revises the original draft, which showed the job ad in the first thirty
seconds of a new run. Rejected, for a reason that only became obvious once
`OPENING_CAP`/Day-1 tutorial and the `deadhead_two_car_opening` mechanic were
considered together: **a new player already has a full hour of motivation —
first car, first fare, first shift, the guided tutorial itself.** The north
star isn't missing at minute one. It goes missing the moment Austin ends and
the game says "here's Dallas" with no reason attached. That is the exact
moment the ad should land — the problem shows up, then the poster does.

This also happens to need zero new sequencing risk. `shift1@austin` is
already a gate; `progGates()` already emits a `gained` signal off it;
`rayCityUnlocked()` already fires from that signal; `day1Done` is already
guaranteed true by the time any city unlocks (the whole guided script owns
day 1 and nothing else). The ad's opening beat rides the same rail as the
existing city-unlock announcement instead of inventing a new one, which is
what keeps it clear of the beat 12/14 timing trap (`shiftReport()` must fire
it, not a click after).

**Paolo delivers it, not the game.** Pavel's idea, and it's the better one —
a full-screen system card reads as the UI talking to the player; a message
from the one character who has been coaching them all week reads as someone
who noticed. The beat:

> Paolo: "Saw this on a pole on South Congress."
> [photo: the poster on a pole, Austin street sign in frame]
> [photo: the same poster, close enough to actually read]
> Paolo: "You just ran a whole city for a week. Apply."
>
> **[ I'll apply ]**   **[ I'll think about it ]**

Both answers keep playing the same game — this is not a fork. "I'll apply"
opens the application immediately; "I'll think about it" only defers, and
leaves a badge on the Application panel (§3.2) that Paolo raises once more
after Dallas. No dead branch, no second save shape, no doubled test surface.
The photo art is `northstar-ad-poster.jpg` (see
`docs-plans/northstar-ad-prompts.md` and `deadhead_northstar_art_2026_07`) —
diegetic, found on a pole, not a control-room glass tower. Its baked "9
requirements. You currently meet 0." is honest exactly once, at exactly the
moment it's shown, and must never be asked to update — a live counter belongs
on the application panel, not on this photo.

The reversal this sets up for free: Paolo is the one who pushes the player
toward the job, and forty-odd shifts later he's the one who thinks taking it
is a step down (§5). That only lands because he sent it in the first place.

### 2.2 Austin opens with your own car

A second reframe, independent of the ad timing above but pulling the same
thread: **the game's whole precarity theme should be visible in Austin's
very first decision, not just SF's last one.**

Today, Austin's opening two cars (`OPENING_CAP=2`) are inventory — bought or
rented from the catalog exactly like car #7 in Dallas, no different in kind.
Pavel's reframe: **car #1 is the player's own EV**, the asset they already
owned before the layoff, now pressed into commercial service because it's
what they have. Not bought. Registered.

This is deliberately small in scope — one garage-card behaviour, not a new
system — and it produces a real thematic bookend: Austin opens with
something that's *yours*; every subsequent acquisition across five cities is
debt (rent, finance, buy); the SF job's whole pitch is the return to owning
nothing, but this time by choice, with security attached instead of
precarity. Ownership inverts exactly once in each direction, and the game
never has to say so out loud.

**The model is the base Saloon** (`id:'saloon'`, "the entry trim," per
CATALOG) — decided 2026-07-31. Not the Cab: the Cab is described in its own
catalogue text as purpose-built, no wheel, no pedals — nobody personally
owns one before a robotaxi company existed, so it fails the "this was your
car" premise on its own terms. The Saloon is the ordinary five-seat sedan a
laid-off knowledge worker plausibly already drove.

**Implementation: a zero-cost garage action, not pre-placed state.** The
trap, found before it was built: Day-1 beat 1 fires on the literal condition
`if(!raySeen(1)&&!S.ray.skipped&&!S.cars.length) rayShow(1)` (deadhead.html
~14127). If "your car" already sat in `S.cars` before the garage ever opened,
that condition is false at boot and the entire guided tutorial silently
never starts — for every new player, forever, until someone notices players
aren't getting beat 1. So: no pre-population. The garage's first-visit view
shows "Your car" as a distinct, zero-price card alongside the normal paid
options; one click calls `addCar('saloon','own')` through the same path
`acquire('buy')` already uses, debit skipped. `S.cars.length` goes from 0 to
1 at the moment the player clicks, exactly where beat 1 expects it to.
Everything downstream — `effCap()`, the "Keys" achievement, autosave — treats
it as any other acquired car, because mechanically it is one; only the price
and the card copy differ.

This sharpens rather than replaces the existing two-car-opening decision: the
player's first real choice becomes *stay solo on the car you have, or bring
in a second one right away* — a clearer version of the same trade-off
`deadhead_two_car_opening_2026_07` was built to offer, not a rewrite of it.
Economic footprint is small on purpose: it waives only the acquisition cost
of car #1, not its running costs (energy, depreciation, insurance, maintenance
all accrue from the moment it's in service, same as any other car).

Minute one of a new run is otherwise unchanged: splash, intro, garage, the
guided tutorial. No ad, no poster, no résumé talk. Just the player, the
garage, and the car that's already theirs.

Every city thereafter is not a level. It is a line on the résumé. Finishing
Dallas doesn't unlock Miami so much as it *ticks a requirement* — and the
tab unlocking is the side effect.

The final application succeeds. SF is the job.

---

## 3. Four design calls, with reasoning

These are the decisions that make or break it. Each one had an obvious wrong
version.

### 3.1 The reward is not money

The obvious framing is a salary — "$30,000/month." Reject it.

By late game a five-city operator clears well past that. A salary headline
makes the dream job a **pay cut**, and the player does the arithmetic
instantly. The fantasy dies on the spot.

The whole game is about precarity: repossession grace periods, company cash
that can't cover a parked fleet, a bank that eats you if a shift goes bad.
The correct reward is the **end of precarity**, not a bigger number.

What the ad promises:

- A salary. Stated, modest, *fixed*. Something like $9,400/month.
- **No fleet burn. No lease. No repossession.** The car is not yours.
- Health cover. Paid time off. A badge with your name on it.

The line that has to be in the ad, because it is the actual prize:

> You will not own the vehicle. You will not be billed for it.

A player who has watched `companyCash` bleed overnight for five cities will
feel that more than any figure.

### 3.2 The résumé is the feature; the ad is just the poster

A goal you can't measure isn't a north star. If the ad appears once at boot
and never again, it is forgotten by Miami.

Ship a **permanent, openable Application panel** — a seventh console section
alongside Fleet / Energy / Books / Ops / Comms / Trophies. It reparents into
`#console-panel` like the others (see `deadhead_console_panel_2026_07`), and
"already open" still marks-seen, same rule.

It shows the requirement list, live, with ✓ / ❌ per line and a count in the
nav badge when a new one is met. That count is the north star made visible.

### 3.3 Some requirements must be missable

If every requirement ticks automatically on city completion, the panel is a
level counter with extra steps and the whole exercise is decoration.

Split the list in two:

- **Experience** — earned by finishing a city. Cannot be failed. These give
  the player a floor of visible progress and are what makes the list feel
  like it's filling.
- **Competencies** — performance bars that must be *cleared*, and can be
  missed on a given run. These are what makes the list feel like a hiring
  bar rather than a progress bar, and they are the replay hook.

A competency the player missed shows as ❌ with the number they actually hit
next to the number they needed. Seeing `71% / 85% required` is worth more
motivation than ten ✓s. (This example updated 2026-07-31 — see §4's
`comp-accept`, which replaced an earlier draft's invented 5-star rating with
the game's real, already-tuned `acceptRate` figure.)

### 3.4 SF must give back depth for the breadth it takes

This is the biggest risk in the plan and it is not a writing problem.

Narratively, ending on one car is lovely. Mechanically, the player just lost
every toy they earned. If SF feels like *less game*, the ending sours the
entire run no matter how good the story is — and the current `soloSeat`
implementation is, honestly, closer to "less game" than to "different game."

The rule: **SF trades breadth for depth.** One car, but every decision on
that car carries weight the fleet game never asked for. See §7 — this plan
does not consider itself shippable without that section done.

---

## 4. The requirement list

Nine requirements. Five experience, four competency.

**Tuning pass, 2026-07-31.** The original four competencies were written
before checking whether the game tracks the stat each one asks for. One
didn't. That's fixed below; the other three are re-derived from numbers the
game *already* treats as meaningful, rather than picked freeform — a bar the
designer never agreed to anywhere else is the "arbitrary difficulty spike"
mistake §1 already diagnosed once, for SF. `comp-deadhead` is the one
genuine exception, flagged below.

### Experience (unmissable, one per city)

| id | Reads as | Met when |
|---|---|---|
| `exp-austin` | Commercial dispatch experience — Austin | `shift1@austin` |
| `exp-dallas` | High-volume corridor operations — Dallas | `shift1@dallas` |
| `exp-miami` | Mixed-density coastal operations — Miami | `shift1@miami` |
| `exp-tampa` | Adverse-weather dispatch — Tampa | `shift1@tampa` |
| `exp-orlando` | Event-cycle demand management — Orlando | `shift1@orlando` |

These read straight off `gateMet('shift1@<city>')`. No new state.

### Competency (missable, must be cleared)

| id | Reads as | Met when |
|---|---|---|
| `comp-accept` | Platform reliability of 85% or better, sustained across a city | rolling `acceptRate(p)` ≥ 0.85 on the city's active platform(s) at every check, from that city's first shift to its last |
| `comp-safety` | Safety held at or above 80 across a completed city | `S.safety` never dips below 80 from the city's first shift to its last |
| `comp-profit` | Profitable operation — three consecutive shifts in the black, in one city | last 3 `HISTORY` rows for `S.city`, all `net>0` |
| `comp-deadhead` | Deadhead mileage held under target | a completed city's `deadheadPct()` ≤ threshold — **number still open, see below** |

**`comp-rating` renamed `comp-accept` and re-based — the original didn't
correspond to anything the game tracks.** There is no five-star passenger
rating anywhere in the code; grepped for it before writing the threshold and
found nothing. What the game already has is `acceptRate(p) =
p.accepted/p.offered` (deadhead.html:4201), and it already has an opinion
about what counts as good: `volumeMult(p)` (4202) pays bonus ride volume at
`acceptRate>=0.85` and calls anything below `0.60` a problem. **0.85 is that
number, reused, not invented** — it's the line the game itself already
draws between "fine" and "excellent," so a player who clears it has met a
bar the designer set once, for a different reason, rather than one set
freeform for this requirement.

*Optional follow-up, not required to ship:* if the recognisable "4.9★" flavor
from the earliest draft is worth keeping, it can sit as a purely
presentational readout — `stars = 1 + acceptRate*4` or similar — over this
same real number, with no new simulation state. Decide separately; the
requirement itself does not need it.

**`comp-safety`'s bar is exactly the city's own starting value.** Every city
resets `S.safety=80` at `newFleet()`. "Never below 80 across a completed
city" is therefore not an arbitrary number bolted on top — it reads as "you
never let a city start you already owe safety back," which is the honest
shape of the stat: +3 for a clean shift, -2.5 per cancellation, -`CFG.
strandSafety` (2.5) per stranded car. A single bad incident early costs more
than one clean shift recovers, so this is a real bar, not a formality —
without being a number nobody else in the game has ever had to hit.

**`comp-profit` needed a scope fix.** As drafted it read the last 3 rows of
`HISTORY` globally, which spans every city a save has visited — a player
could clear it by chaining a good shift in Miami onto two good shifts left
over from Dallas, which says nothing about Miami. Corrected: filter `HISTORY`
to `row.city===S.city` first, then take the last 3 of *that* filtered list.
Everything else about it (three in a row, `net>0`, no target amount) was
already reasonable against the existing `net-500`/`net-1500` achievement
tiers and needed no other change.

**`comp-deadhead` is the one honest exception — its number is a placeholder,
not a tuned figure, and here is why.** The other three competencies could be
grounded in something the game already asserts (a starting value, an
existing volume-bonus tier, an existing achievement scale). Deadhead has no
such anchor: it shipped in v0.82.0 (`S.d.empty`/`c.d.empty`/`row.empty`,
`deadheadPct()` as the single definition — see `releases/COMMIT_0.82.0.txt`)
and has not yet been watched across a real shift. Any percentage written
here today would be exactly the "arbitrary spike" mistake this pass exists
to avoid.

For a starting point rather than a guess: published real-world robotaxi
deadhead figures (Waymo/Cruise operating data, various public reporting)
commonly land in the **30–40% empty-miles range**. A provisional bar of
**≤35%** is defensible as "operate at or better than a real fleet" — but
this game's own definition of empty miles deliberately *includes* charger
runs (§3.4's `toCharge` decision, v0.82.0), which most published industry
figures do not, so the honest in-game number likely needs to sit higher than
the industry one once real `HISTORY` data exists. **Do not lock this number
before watching it in actual play** — the plan's own §10 already flagged
this and this pass does not resolve it, only narrows the range and explains
why it can't be narrowed further from the code alone.

This requirement is still worth fighting for regardless of the exact
number: the game is *called* Deadhead and nothing before v0.82.0 ever asked
the player to care about the metric, and it gives smart dispatch (v0.66.0,
`queueEndPoint()`) a scoreboard it has never had.

### 4a. The reward for a met competency: a per-city promo car

Pavel's idea (2026-07-31): meeting a city's competency should unlock a
manufacturer deal on that city's signature car — e.g. clear Dallas's
profitability bar and a Truck becomes available there for the price of the
cheapest car in the catalogue.

This is **not a new system** — it's a second eligibility path into the
manufacturer-promo mechanic that already shipped (`transferplan.md` §2:
`renderFleetPromo()`, `promoRowHtml()`, `PROG.promoUsed[city]`,
`promo-transfer.test.js`). Today the promo opens when a car exists in the
previous city's save slot; this adds a second opener — a `REQS` competency
met — pointing at a specific catalogue entry instead of a transferred car.
Same renderer, same one-shot-per-city rule, same Paolo surface hook.

It also directly answers a standing problem: six trims exist and most
players only ever meet two (`deadhead_car_photos_2026_07`,
`deadhead_catalog_trim_2026_07`). Tying an unusual trim to a city's
competency gives every city a mechanical reason to differ, not just a visual
one — which §3 asked for and didn't answer on its own.

Design calls, provisional pending a tuning pass:

- **Steep discount, not free.** Framed exactly as Pavel put it — "a Truck in
  Dallas for the price of the cheapest car." Free delivery would remove the
  buy decision entirely and risks trivialising a city's economy; a discount
  keeps the affordability tension the whole game runs on while still reading
  as a real prize.
- **Expires with the city**, matching `PROG.promoUsed`'s existing one-shot
  rule exactly — no new state, and it creates a real "claim it now or lose
  it" decision rather than a shopping list that piles up by Orlando.
- One promo car per competency, so up to four across the run (`comp-accept`,
  `comp-safety`, `comp-profit`, `comp-deadhead`) — which city's trim maps to
  which competency is still open and wants picking to fit each city's
  character (a Truck for Dallas's volume corridors reads right; the others
  need the same thought).

This is why the earlier Yes/No framing of "the ad" was wrong to attach the
reward to: gating a whole second mode behind a menu choice made "No"
strictly dominated (§10 discussion, 2026-07-31) — nobody would pick the
worse game on purpose, and the ones who did wouldn't know until much later.
Attaching the reward to a *competency*, which is inherently missable
(§3.3), fixes that with no fork: skip the system entirely and you play
exactly the game as it exists today; engage with it and it pays out in a
car you can see and drive, which is also the more direct answer to "increase
car usage" than a trophy is.

### The tenth line

Below the nine, permanently, un-tickable until the rest are green:

> **Final requirement:** relocate to San Francisco.

That is the SF tab. The player reads the whole list as the road to a city
they can see on the map and can't yet touch.

---

## 5. The application, applied for

The player can hit **Apply** at any time. This is the part that turns a
passive poster into a door they touched and found locked.

**Rejection letter.** Generated from the live list. Names the count and the
two most-advanced misses by name, with the player's actual figures.

> Thank you for your interest in the Supervising Driver position.
>
> Your application has been reviewed against our operational requirements.
> At this time you meet 3 of 9. We were unable to verify:
>
> — Platform reliability of 85% or better (your best: 71%)
> — Profitable operation over three consecutive shifts (your best run: 1)
>
> Applications may be resubmitted at any time.
>
> *This message was generated automatically.*

That last line is the game's whole theme in six words and costs nothing.

**Cadence — the shift report IS the application form.**

This supersedes an earlier, weaker draft of this section, which had the
application as a small card *beside* the shift report. Pavel's call
(2026-07-31), and it is the better idea:

> Every time a new city opens, the big Apply Form comes back — currently the
> shift report — and helps you reach the goals to make it to SF.

The insight is that **the shift report is already the application form and
nobody had noticed.** It is a full-screen sheet, it appears at the exact
moment the player's performance has been assessed, and it is a list of
figures about how well they did the job. That is a form being filed. It
does not need a sibling; it needs a letterhead.

So: **do not build a second full-screen sheet.** Re-dress the existing one.

- **Every shift-off** — the report as it is today, with the application
  header on it: "Shift 4 · filed to your application · 3 of 9." The figures
  the player already reads become evidence, not trivia. Deadhead % is
  already up there beside the chart (0.82.0), which is why that release
  came first.
- **Every city's first shift-off** — the *big* version. Same sheet, opened
  wider: the full requirement list, what this city just proved, what is
  still outstanding. This is the beat Pavel means by "comes back."
- **The ninth requirement** — the same sheet one last time, and it is the
  interview invitation.

Two hard constraints on this, both already paid for once:

1. Whatever fires must fire **from `shiftReport()` itself**, not one click
   after the report closes. That is the beat 12/14 lesson from
   `deadhead_zilker_and_report_paolo_timing_2026_07`.
2. The report must not gain a second card beside it. Fast-forward can pop a
   Paolo card mid-jump and leave it stranded there —
   `deadhead_report_paolo_advice_label_2026_07` is the record of exactly
   that bug. One sheet. This is the strongest practical argument for the
   re-dress over a sibling panel.

The Application console panel from §3.2 still exists — it is the *quiet*
reader, openable any time between shifts. The report is the loud one.

**Paolo.** He should have exactly one opinion about the job and repeat it
rarely. He thinks it's a step down. He's wrong, and he's the only character
who'd say it, and the player deciding he's wrong is the emotional beat.
Any number he quotes goes through `rayFill()` — the hardcoded-money rule
from `deadhead_paolo_numbers_2026_07` applies without exception.

---

## 6. Implementation

### 6.1 State

New sub-object on `PROG`, sibling to `achv`:

```js
PROG.app = { met:{}, seen:{}, applied:0, hired:false }
```

- `met[id]` → timestamp the requirement was first satisfied. Latched, like
  achievements — a rating that later slips does not un-tick a met bar.
- `seen[id]` → drives the nav badge, same pattern as `achvSeen`.
- `applied` → count of rejections, so the letter can say "your fourth
  application."
- `hired` → set once, at the SF hand-off.

`transferplan.md` §5 says additive fields don't need a `PROG_V` bump, so this
rides at **PROG_V 5**. Confirm that before writing the migration; if `app`
needs a default for old saves that's still additive, but check.

Server side: the `progress` slot whitelist in `deploy/src/index.js` and
`cloud.js` must know about it. `deadhead_cloud_save_slots_2026_07` is the
record of what happens when a slot isn't whitelisted — silent 404/400, save
looks fine locally, dies in the cloud.

### 6.2 The table

Model it on `ACHV` exactly, including the doc comment discipline:

```js
const REQS=[
  {id:'exp-austin', kind:'exp',  name:'...', met:function(){ ... }},
  {id:'comp-accept',kind:'comp', name:'...', met:function(){ ... },
   miss:function(){ return 'your best: '+Math.round(bestAcceptRate()*100)+'%' }},
  ...
];
```

- `met()` — cheap, runs on the sim tick beside `checkUnlocks()`.
- `shift(r)` — runs once against the finished history row, may be expensive.
- `miss()` — the player's actual figure, for the rejection letter. This is
  the field `ACHV` doesn't have and the one that does the motivational work.

**ORDER IS DISPLAY ORDER**, same as `ACHV`. Experience first, competency
below, relocation last.

Adding one means touching the same three places `ACHV` does — the table, the
server whitelist, and `admin.html`'s label map. Write that note into the
table comment; it's the one that rots.

### 6.3 Where it hooks

| Hook | Change |
|---|---|
| boot / new run | **unchanged** — splash, intro, garage, Day-1 tutorial. No ad. Garage's first-visit view gains one zero-price "Your car" (Saloon) card; no pre-population of `S.cars` (§2.2 — the beat-1 gate trap) |
| `rayCityUnlocked('austin')` gate (i.e. `shift1@austin`) | **new** — Paolo's ad beat (two photos, Apply / Think about it), §2.1. First and only time the application surfaces before a résumé exists |
| `progGates()` | evaluate `met()` requirements; it already runs at the right cadence and already has a `gained` signal |
| `appendHistoryRow()` / shift-off | evaluate `shift(r)` requirements |
| `shiftReport()` | **re-dress, don't duplicate** — application header on every report, the wide requirement-list version on a city's first shift-off. No sibling card. See §5 |
| `#console-panel` | new Application section, reparented not cloned |
| `rayCityUnlocked()` (Dallas onward) | leave alone. It already handles the unlock announcement; the application card is a separate, later beat |
| `renderFleetPromo()` / `promoRowHtml()` | **new eligibility path** — a met competency opens a discounted catalogue entry for the current city, alongside the existing previous-city-transfer path. See §4a |

### 6.4 Version

`const VERSION` at deadhead.html:11760 is the only version authority
(`deadhead_achv_leaderboard_2026_07`). This is a minor: **0.82.0**.

Watch the source↔deploy fork (`deadhead_review_2026_07` P0) — a stale deploy
copy cost three rounds on the Paolo advisor work. Verify which file is being
served before debugging anything that "didn't change."

---

## 7. San Francisco, reconsidered

**This section is not optional.** Shipping §1–6 without it produces a game
with a great opening and a disappointing final hour.

Today SF is: `fleetCap=1`, $250/worked-day stipend, and (as of 2026-07-31)
no speed lock — the 1x clamp `soloSeat` used to also apply was removed the
same day this section was reconsidered; a permanent 1x lock made SF a
chore rather than a scenario, and the fleet cap + stipend were the parts
worth keeping. That leaves SF as *the fleet game with the fleet removed*.
The frame fixes the "why," but not the "is this fun."

What SF should take away, and what it must give back:

**Taken away** — the fleet, the garage, the buy/sell loop, cash anxiety,
fast-forward. Correct, all of it. You are staff now. None of this is yours.

**Given back:**

- **You are accountable — to a record, not a person.** SETTLED 2026-07-31,
  after Pavel asked to discuss this section directly: keep SF focused on
  ONE person, meaning the player themselves, not a new supervisor character
  grafted onto the cast. Paolo stays the only recurring voice in the game —
  he already gave his one opinion (beat 15, v0.87.0) and does not get a
  rival or a replacement; in SF he recedes rather than being replaced,
  which is its own beat (the one person who talked to you through five
  cities has less and less to say about a job he already told you he
  doesn't respect). The accountability itself becomes an impersonal,
  accumulating record — read in the same flat automated-corporate mailbox
  voice `rejectionLetterHtml()`/`interviewLetterHtml()` already established
  — not a character with opinions about your shift. Colder than a mentor,
  and more honest to "you are staff now, none of this is yours." This
  replaces the original "a supervisor with an opinion" framing below,
  which this pass judged as accidentally reintroducing a new relationship
  into a section whose whole point is solitude.
- **The stakes move from money to judgment.** There is no bankruptcy in SF.
  There is the record above, accumulating. The fail state is being told you
  weren't ready — which, after the whole game spent making the player prove
  they were, is a sharper knife than an empty bank account.
- **Depth on the single car.** One vehicle means every decision the fleet
  game averaged away is now visible and yours. The camera work
  (`cameraplan.md`) belongs here more than anywhere else in the game — SF is
  the scenario where actually *looking* at the car earns its screen time.

The emotional arc, which is genuinely good and worth protecting:

> Lost the job to automation → built a business out of the wreckage → learned
> the machine from the inside → got hired to supervise it.

The player ends up doing a version of the job they lost, for a company like
the one that took it, and it is a promotion. That's the ending. It works
because it's ambivalent, and the writing should not resolve the ambivalence.

---

## 8. Ship order

0. ~~Deadhead measurement — unblocks `comp-deadhead`.~~ **Done, v0.82.0.**
1. ~~`REQS` table + `PROG.app` + server whitelist. No UI. Tests first.~~
   **Done, v0.83.0.** Server whitelist turned out to need no change — the
   `progress` slot is already unconditionally whitelisted (task finding,
   §6.1). `progLoad()` refactored into `progApply(r)` along the way so the
   migration path is directly testable.
2. ~~Application console panel. The list, live, with ✓/❌.~~ **Done, v0.83.0.**
   7th console section, "Apply now" affordance included for anyone who
   deferred.
3. ~~"Your car" — the zero-price Saloon garage card, §2.2.~~ **Done, v0.85.0.**
   A zero-cost garage action, not pre-placed state — S.cars stays empty until
   the click, so Day-1 beat 1's `!S.cars.length` gate is untouched. Shown only
   when `S.city==='austin'&&S.shiftNo===0&&!S.cars.length` (the same "no shift
   run yet" fact `openingCapped()` already uses). Caught and fixed a real
   pre-existing-test collision along the way: `opening-fleet.test.js`'s "no
   row claims to be the only way in" (rich-cash case) assumed every card in
   `#gar-cards` obeyed the sole-affordable-caption rule; the own-car card is a
   deliberate permanent exception (always free, always "Available now"), so
   the test was rescoped to exclude `.owncar` rather than the design changed.
   **v0.86.0 fix, same day**, caught by Pavel from a screenshot: three pieces
   of copy predating the own-car card — Paolo's beat-1 message, the garage
   subtitle, and `nextTask()`'s advice line — all still said "you have no
   car... you'll rent or put money down" directly beside the free Saloon
   card. All three now branch on `showOwnCard()`.
4. ~~Paolo's ad beat off `shift1@austin` — two photos, Apply / Think about
   it, the rejection letter. §2.1/§5.~~ **Done, v0.83.0.** Both photos
   generated and wired in; the poster's baked "you currently meet 0" had to
   be cropped out of the close-up specifically, since by the time the ad
   can ever fire, `exp-austin` is already true and a stale baked number
   would sit directly above the correct live caption.
5. ~~Re-dress `shiftReport()` as the Apply Form — header on every report, wide
   requirement-list version on each later city's first shift-off.~~ **Done,
   v0.84.0.** Both pieces gate on `PROG.app.offered` alone, which turns out
   to be sufficient: `rayCityUnlocked()` (and the ad chained onto it)
   already refuses to fire while `#report` is open, so Austin's own first
   shift-off is always closed before the ad can appear — no extra flag
   needed to keep Austin's opening report untouched. `S.shiftNo===1` (no new
   state — same fact `gateMet('shift1@<city>')` already relies on) gates the
   wide block to a city's first shift-off only; the header shows on every
   report once the ad has fired. The wide block reuses the console panel's
   own `appRowsHtml()` (extracted from `renderApplication()`, no behaviour
   change) — one definition of the row list, not two that could drift.
6. ~~Paolo's one opinion about the job.~~ **Done, v0.87.0.** RAY beat 15,
   ready the moment `PROG.app.applied>0` (applying earns it, not just seeing
   the ad), fires through the ordinary opportunistic `rayCheck()` sweep like
   beats 2-14 — no new firing mechanism. A real, INTENDED interaction the
   test suite caught: dismissing the rejection letter now surfaces this beat
   immediately afterward on a fresh fleet (nothing else is ready at that
   exact moment) — apply, read the rejection, hear his doubt in the same
   breath. Judged correct, not suppressed; the existing ad-flow test was
   updated to expect it.
7. ~~The per-city promo car tied to a met competency. §4a.~~ **Done, v0.90.0.**
   Second opener into the existing manufacturer-promo mechanic, own flag
   (`PROG.compPromoUsed`, not `promoUsed`) so the two doors stay
   independent. Required a real refactor first: REQS[]'s four competency
   predicates extracted to standalone functions so the promo's per-city
   check and the requirement's own career-wide badge share one definition,
   not two. Mapping (dallas/truck explicit in the plan; tampa/miami/orlando
   picked by flavour-fit) is a provisional creative call, flagged as such.
7a. ~~Fix: Paolo's Day-1 beat 1 was re-firing in every new city's empty
   garage (S.ray.seen resets per city; openGarage() never checked
   S.ray.guided) — Pavel caught it live in Dallas. Replaced with a real
   per-city "garage welcome" (Dallas/Miami/Tampa/Orlando) that promotes the
   city, mentions both doors into a first car, and names the exp-<city>
   requirement + this city's competency deal (§4a).~~ **Done, v0.91.0.**
8. §7 — the SF rework. **Half done.**
   - ~~The ending itself.~~ **Done, v0.95.0.** And it turned out to be a
     bigger hole than §7 described: the game had NO success state at all.
     `S.over` meant bankruptcy and only bankruptcy, and every city's
     `goalMet` was written and read by nothing. Clearing SF's goal now
     fires Paolo's closing message with the signed contract (empty line in
     the photo, name as live DOM — no baked facts, per the job-ad poster's
     lesson) plus a career readback assembled entirely from numbers that
     already existed. It does NOT end the run: Pavel's call — the ending is
     given, not confiscated.
   - ~~Who delivers it.~~ **Settled, v0.93.0/v0.95.0.** Paolo, unrenamed and
     still not your employer. See the SETTLED note in §7.
   - **Camera depth (`cameraplan.md`) — still not built.** This is what makes
     the run UP TO the finale feel different, and it is the remaining half
     of "SF trades breadth for depth."
   - Also still open, surfaced by this work: every OTHER city's `goalMet` is
     still unread, so Austin through Orlando remain silent when cleared.
9. ~~The interview invitation and the hand-off into SF.~~ **Done, v0.92.0.**
   cityUnlocked('sf') now checks PROG.app.hired, not the old
   shift1@orlando/PROG.unlocked path (that gate still runs — it's what lets
   the padlocked tab exist at all — but progGates() now suppresses the
   generic "unlocked" announcement for sf specifically, since the real
   reveal is the interview, not the ladder crossing). checkApp() fires a
   one-shot "interview" ray card the instant appAllMet() (9/9) goes true;
   "Accept the job" is the only place hired ever becomes true. Declining is
   safe (joins the same dismiss whitelist as garagewelcome/etc. — never
   raySkip()) and a still-locked SF tab click, once eligible, re-opens the
   same card rather than a stale "clock a shift in Orlando" message. The
   tenth line in the console panel/report is a real checkmark now, not
   static text.

1–4 are shippable alone and already fix the north-star problem. 6 is the one
that decides whether the ending is worth having arrived at, and it should not
be allowed to slip indefinitely behind the easier work.

---

## 9. Tests

`northstar.test.js`, modelled on `company-bank.test.js`:

- Every `REQS` id is in the server whitelist and `admin.html`'s label map —
  the funnel bug from `deadhead_achv_leaderboard_2026_07` was exactly this
  class and hardcoded lists rot silently.
- `met` latches: satisfy `comp-accept`, then let `acceptRate` fall back below
  0.85, assert it stays ✓.
- `comp-profit`'s city scope: a save with 2 good shifts in Dallas then 1 good
  shift in Miami must NOT satisfy `comp-profit` off the cross-city streak —
  this is the bug the tuning pass found and fixed in §4; a test should exist
  so it can't come back.
- A save written at PROG_V 5 without `app` loads and defaults cleanly.
- The rejection letter with 0 met, with 8 met, and with 9 met (must not
  render a rejection at 9).
- `miss()` returns a string for every competency at zero progress — an
  undefined here reads as `undefined` in the letter and nothing else catches
  it.
- Round-trip `PROG.app` through save/load, local and cloud slot.

---

## 10. Open questions

- ~~**The nine numbers.** Every threshold in §4 is a guess.~~ **Narrowed,
  2026-07-31.** `comp-safety` (80) and `comp-accept` (85%, and the whole
  requirement's re-basing off a nonexistent star rating) are now grounded in
  values the game already treats as meaningful — a city's own starting
  safety, and `volumeMult()`'s existing "excellent" tier — not freeform
  picks. `comp-profit`'s city-scoping bug is fixed. **`comp-deadhead` is
  still a genuine guess** (30–40% industry range, provisional ≤35%, likely
  needs to sit higher once real `HISTORY` data exists because charger runs
  count here and don't in most industry figures) — this is the one number
  that still wants a pass against real play, because it's the one with no
  in-game precedent to anchor to. See §4.
- ~~**Deadhead ratio.** Does the history row carry enough?~~ **Resolved.**
  It did not; `drive()` turned out to be the single choke point for every
  mile in the sim, so it was one predicate. Shipped v0.82.0.
- **Existing saves.** A player mid-run at Orlando should open the panel and
  see their real history already ticked — the experience requirements read
  off `PROG.results`, so this should fall out for free. The competencies
  can't be reconstructed (`PROG.results` keeps `bestCash` and nothing
  per-shift, per the comment at deadhead.html:12708). Proposal: grant
  competencies to existing saves rather than making a returning player
  re-earn them. Confirm.
- **Does the ad appear for a returning player?** Leaning yes, once, framed
  as "you never finished your application."

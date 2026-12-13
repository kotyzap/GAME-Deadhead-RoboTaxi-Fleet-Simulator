# storyplan.md — the whole story

Written 2026-07-31 against v0.99.0. Substantially rewritten the same day
(v0.100.0) after Pavel took the design "up like a helicopter" and replaced
the middle of it. It sits above `northstarplan.md` (which built the ad and
the application) and `citiesplan.md` (which built the sequence), and states
what the game is *about*, so future copy and gating decisions have one place
to be checked against.

Status: **§4 shipped (v0.100.0). Everything else is plan only.**

> **What changed in the rewrite, and why it matters.** The first draft put
> the whole hired/independent contrast in San Francisco: two economies, two
> balance targets, double the SF test surface. Pavel moved the fork to the
> FIRST MINUTE instead, where the five cities of actual playtime are, and
> made SF a single shared city. That deleted the expensive half of this plan
> and produced a better game. The old §5 "two SFs" table is gone; §6 is what
> replaced it.

---

## 1. The thesis

Deadhead is about converting freedom into a wage, and finding out what that
cost.

The player starts with nothing but freedom: no job, and one electric car
that drives itself. Every mechanic is a tax on that freedom — deadhead
miles, per-day burn, charge time, incidents, repossession grace. Somebody
offers to carry those taxes for you. The whole game is the price of saying
yes, and it is charged in the first minute, not the last.

**The structural statement, and the best thing in the design:**

> The choice you make at the start decides whether you get a choice at the
> end.

Accept Paolo's sponsorship and you have chosen employment in act one. You
honour it; reaching San Francisco *is* being hired. There is no final card,
because you already answered.

Refuse it and you keep your options for five hard cities — and San
Francisco asks you the question you deferred. Sign, or keep the meter.

Nobody has to explain that to a player. The ones who took the help will
wonder.

---

## 2. Paolo Cortez — who he actually is

Settled 2026-07-31. Existing characterisation in `Paolo_Dialogue_Export.md`
and RAY beat 1 stays valid; this adds motive and, crucially, a job.

- Forty-one years in a cab. Got out while getting out was still his idea.
- **He co-owns the Garage car dealership**, and he **writes the job ad** —
  he is the man putting posters on poles.
- He is **already hired in San Francisco**, on the crew the player is being
  pointed at.
- He is looking for **young, smart people who lost their jobs to AI**.
- He knows the player because **the player's father gave him the number**,
  and the father is a good reference. Not a mentor who materialised — a
  favour, one generation sideways.
- His motive is **not a referral bounty** (Pavel rejected that explicitly).
  He wants a loyal, well-paid crew of Supervising Drivers, so everyone in it
  is happy. He is picking colleagues.

### 2.1 What the dealership fixes

Paolo co-owning the dealership is not colour, it is the load-bearing detail
of the whole design:

1. **It explains the manufacturer promo diegetically.** The discounted
   competency car stops being a system handing out coupons and becomes a man
   with inventory doing you a favour. `promoUsed` / `compPromoUsed` need no
   new code — they need a reason, and now they have one.
2. **It makes a day-one offer possible.** An earlier draft of this plan
   argued nobody can offer you anything on minute one, because the job's own
   requirements include per-city experience. True of the *supervisor job* —
   and irrelevant, because Paolo is not offering that. He is offering
   **sponsorship**, out of his own dealership, which he can do immediately.
3. **It gives the independent path something to lose.** No promo, no
   transfers, and a financed car, all from the same source: the man you
   turned down.

### 2.2 Copy rules that follow

1. **He is always factually correct.** His interest shows in what he
   *emphasises* — go, apply, don't waste the day — never in what he claims.
   He is the entire tutorial delivery system; the moment his advice is
   wrong-because-it-suits-him, players stop reading his cards.
2. **He screens for persistence, not talent.** Which is what `REQS`
   measures — hours, shifts, a record across cities.
3. **He never names a cash figure that isn't pulled live** via `rayFill()`
   (`{CASH}`, `{FLOOR}`). The nearest he gets to a number of his own is
   "the money's small today". See `deadhead_paolo_numbers_2026_07`.
4. **He advises on BOTH paths.** Refusing the sponsorship does not cost the
   player his help. He'd rather you eventually said yes, so he keeps
   talking. This is what makes §5's "ask me again" land.
5. **He recedes in SF rather than being replaced.** SF's stakes stay
   impersonal (record, contract). But he should be *present* there, and
   exactly as small as the player is — one seat, one shift, a stipend. He
   got you in; he did not get you up. No new supervisor character, no
   villain, no betrayal. The warmth was real and so is the ceiling.

---

## 3. Act 0 — the prologue and the fork

Fires **once per run**, after splash / intro video / account card, **before**
`openGarage()` and before RAY beat 1. Run-scoped — it must never re-fire in
Dallas (§4 is the machinery that guarantees that).

### 3.1 What Paolo says

In this order:

1. The player lost the job — to AI, like the others he's looking for.
   Stated **once**, past tense, never referred to again. The rest of the
   story faces forward.
2. The player's father gave him the number, and the father is a good
   reference.
3. The player already owns an electric car that drives itself. This is the
   in-fiction justification for the zero-price Saloon garage card — not a
   gift, the last asset of the old life.
4. **The poster** — `northstar-ad-poster.jpg`. He wrote it. He's been
   putting them on poles.
5. He co-owns the Garage dealership and he is already on the crew in San
   Francisco. He wants good people on it.
6. The offer: come in under him, or don't.

**Only ONE image before the first click** — the poster. The requirement
detail (`northstar-ad-closeup.jpg`) waits for the first completed ride.
Splash → intro video → account card → poster → ad detail is five passive
screens in a row before the player has done anything; earn the second image.

**Name.** Ask for a first name if playing locally. One field, skippable,
defaults to `Driver`. It must write the **same variable** the cloud
account's display name feeds — one source of truth, not two (`PROFILE.name`
/ `playerName()` already exist). Beat 1's `{NAME}` stays the only beat that
uses it; a name in every beat reads as mail-merge.

### 3.2 The fork — the only refusal in the game

The player answers Paolo here, on minute one, and the answer runs for the
rest of the run.

| | **Sponsored** — "I'll take the offer" | **Independent** — "I'll work for myself" |
|---|---|---|
| Manufacturer promo | yes (`promoUsed` / `compPromoUsed` doors as built) | **never** |
| Car transfer between cities | any car | **own car only** |
| The own car | sorted — outright, zero price, as built | **financed: a note to pay off** |
| Take rate | standard | **better** — see below |
| The application | 9 rows, ticking | none — his record is trophies (§5.2) |
| Reaching SF | hired on arrival, no card | **offered the job**, and may decline (§6) |

**Why this is a better fork than a difficulty menu:** "take help, or go it
alone" is legible to a brand-new player in a way "career track or
independent?" never was. The earlier draft of this plan argued against a
day-zero choice on the grounds that a new player picks by vibe and then
wonders for five cities. That objection mostly dissolves here — the choice
is about a *relationship*, and its consequences are visible on day one (a
note on the car, no promo card in the garage).

### 3.3 The independent path needs an upside — this is the real risk

As first described, refusing lost the promo, lost transfers, gained a debt,
and gained **nothing**. That is not a choice, it is hard mode with no
compensating pleasure, and the players who pick the more interesting option
would feel punished for it.

**The upside is the take rate.** Paolo's program routes you through his
dealership and his contacts; independents keep more of the meter.

Chosen over the alternatives because it is *one constant*, it is **the
number the game is already about** — beat 6 is literally "ten eighty on the
meter, eight ten in your pocket. That's the deal. It doesn't improve" — and
it is felt on every single ride rather than once per city. It also means the
sponsored player is always faintly aware they are paying for the help.

Rejected alternatives: fewer fleet obligations (real but abstract), no
requirements to satisfy (that is an absence, not a reward).

> **Consequence for beat 6.** Its closing line, "it doesn't improve", is
> true on the sponsored path and becomes a lie on the independent one. Either
> the beat needs a branch or the line needs softening. Do not ship the fork
> without deciding which.

### 3.4 Three tiers

The fork is a difficulty system wearing a story hat — the honest and good
kind. A third tier drops the fast-forward.

| | Fiction | Mechanically |
|---|---|---|
| Normal | Accept Paolo's sponsorship | promo, any transfers, standard take rate, car sorted |
| Hard | Go it alone | no promo, own car only, **better take rate**, financed car |
| Very hard | Alone, and no fast-forward | as Hard, plus **speed capped at 4x** |

**Very hard caps the CEILING, not the floor — do not lock 1x.** The
arithmetic, and it is decisive: the demand window is `CFG.dayStart` 06:00 →
`dayEnd` 24:00, i.e. **18 sim hours per in-game day**. So 20x ≈ 54 minutes
per day, 4x ≈ 4.5 hours, and **1x ≈ 18 real hours**.

This has already been tried and reversed. From `paintSoloSeat()`, dated the
same day as this plan: *"SF's 1x speed lock (soloSeat) was removed
2026-07-31 — 4x/20x now work in every city, SF included."*

Keep the *meaning* without the multiplier. Beat 9 already promises it in
Paolo's own voice — **"And 1x is there if you ever want to feel what I
felt."** That line works precisely because 1x is somewhere you dip into for
a minute and then flee. Locking a player there for eighteen hours does not
deepen it; it closes the tab before the point arrives.

**Naming.** The words "Normal / Hard / Very hard" belong nowhere in the
fiction — Paolo offers help, you take it or you don't. But the *choice
screen itself* must say plainly what each option costs, one line each, no
euphemism. A difficulty chosen by vibe is the thing the day-zero objection
was actually about.

### 3.5 Can a refuser join later?

**Yes, and Paolo should say so once:** *"Ask me again."* It suits a man
building a crew, it means the choice is not a trap, and it is the line that
pays off in §6.

**One-way, though.** Once sponsored, there is no going back to independent —
otherwise a player farms the promo and then reclaims the better take rate.

---

## 4. The beat-scope split — SHIPPED v0.100.0

Pavel: *"I really do not need to see message about Book, Incidents in
advanced cities."*

A bug, not a preference. `S.ray.seen` is rebuilt to `[]` by `newFleet()` on
every city switch (deliberately) and `S.ray.guided` is false after day one,
so `rayCheck()` re-fired every beat whose predicate still held.

**All fifteen RAY beats are run-scoped** — the audit's answer was unanimous.
Every one teaches a mechanic that does not vary by city. Now banked on
`PROG.raySeen` / `PROG.raySkipped` (additive, no `PROG_V` bump, defensive
read-back). `S.ray.seen` is untouched and keeps its within-city job;
`raySeen()` consults both.

Also fixed on the way: `rayShow()` checked skipped and muted but **never
seen** — that rule lived in three separate call sites. One line in
`rayShow()` now makes beat 15's long-standing comment true.

### 4.1 Paolo on/off — SHIPPED v0.100.0

A Gear row, on by default, hidden until a second city is unlocked (counted
off `PROG.unlocked`'s size, not `S.city!=='austin'` — the question is "has
this player been anywhere else"). Labelled **"Paolo"**, because it silences a
person, not a help system.

Gates the fifteen teaching beats and `rayAdvise()`. Deliberately does **not**
gate the story-critical cards — the interview, the rejection letter, the
city-unlock announcement, the finale. Turning the tutor off is not opting out
of the plot.

See `deadhead_beat_scope_2026_07` and `releases/COMMIT_0.100.0.txt`.

---

## 5. Acts 1–3 — the two paths, side by side

### 5.1 Austin, and the first check

Both paths play the same city. The difference is the note on the car, the
absent promo card, and the take rate.

The **application panel is visible from minute one** for the sponsored
player, greyed, 0/9, every requirement readable. This changes today's
`PROG.app.offered` gating, which reveals the panel already populated.

> **Work item.** The empty 0/9 state has never been designed — it was only
> ever seen populated. An empty nine-row list is a much colder first
> impression than one that just ticked a row. Design it deliberately: it
> should read as an opportunity, not as nine failures.

**Rewrite of the first Austin welcome.** Today's per-city welcome names
`exp-<city>` and the competency deal — both correct, both abstract on minute
one. Point at one concrete reachable thing instead:

> Austin, then. Don't worry about the list yet.
> Do one shift. Just to the end of the day, that's all.
> When the sun's down you'll get a report — and on it you'll see the first
> line of the application fill in. That's the moment it stops being an idea.
> The money's small today. It's the line that matters.

Dallas onward keeps the existing welcome (`garageWelcomed` per city).

> **Verify before shipping:** in Austin's *very first* shift report, the row
> Paolo points at must actually tick. If it does not, Paolo lies on turn one.

### 5.2 Two kinds of record

The paths keep different evidence of the same thing.

- **Sponsored → the application.** Nine explicit rows, handed to him.
- **Independent → trophies.** He never fills in a form. What he did *is* the
  record, and `ACHV` already holds 21 of them.

### 5.2.1 Tune the COUNT, not the thresholds — SETTLED 2026-07-31

Pavel raised the four competency rows as the natural filter to tune per path:

> ✗ Platform reliability of **85%** or better, sustained across a city
> ✗ Safety held at or above **80**, from a city's first shift to its last
> ✗ **Three** consecutive profitable shifts, in one city
> ✗ Deadhead mileage under **35%**, across a completed city

**Do not fork those numbers.** The thresholds live *inside the requirement
names*, and `REQS[].name` is read by the console panel, the rejection
letter, the shift-report application block, the garage welcome, and Paolo's
spoken competency lines. Forking the numbers per path forks every one of
those strings — and the rejection letter would then quote a different bar
than the one the player was told about, which is precisely the
"requirements are a lie" failure §5.3 exists to prevent.

**Fork the count and nothing forks:**

| | Requirement |
|---|---|
| **Sponsored** | the five `exp-<city>` rows + **any 2 of the 4** competencies |
| **Independent** | the five + **all 4** |

Same words, same numbers, same predicates — one integer differs. He has
help, so he does not have to be excellent at everything; the independent
had none, held every bar, and that is the CV earning the better SF offer
(§6.2). `appAllMet()` already reads `REQS.length` rather than a hardcoded 9,
so this is a small change.

The panel should render the sponsored player's two unmet competencies as
**optional-for-you**, not as failures.

### 5.2.2 A display bug found on the way — FIXED v0.101.0

The four rows above came from Pavel's own panel, and one was lying:
`✗ Safety held at or above 80 / your best: 80`.

`bestAppStat()` ignored `r.shiftDone` while three of the four predicates
require it, and safety starts every city at exactly 80 — so an unfinished
city printed its starting score as an achievement. Separately, the miss
displays rounded to *nearest* while the predicates compare raw values (79.6
printed as 80).

Fixed at the source, plus a stated rule: **round away from passing, always.**
See `releases/COMMIT_0.101.0.txt` and `app-miss-honesty.test.js`, whose
invariant is that no printed figure may satisfy its own row's bar.

Recorded here because it is the same lesson §5.3 is built on: **the list has
to be believed.** Tuning it is pointless if the player has already learned
not to trust it.

### 5.2.3 If trophies are used as a filter too

Two cautions to build in from the start:

1. **Read from `ACHV` programmatically, never a hardcoded id list.** That
   exact mistake produced the achievements funnel bug, and `REQS` was
   refactored to share one predicate definition for the same reason
   (`deadhead_comp_promo_2026_07`).
2. **It changes what trophies ARE.** The panel's job today is to be a true
   record of what happened. The moment a subset becomes a gate, that subset
   becomes a checklist players farm. So gate only on trophies that are
   consequences of playing *well* — `black`, `net-1500`, `grand-tour`,
   `safety-95` — and **never** on ones that are consequences of playing
   badly: `repossessed`, `under-review`, `comeback`. Gating those
   incentivises self-sabotage.

### 5.3 Rejection — SETTLED, and already built

**There is no second rejection at 9/9.**

`rejectionLetterHtml()` already fires on any submission under 9/9 and names
the specific requirements it "was unable to verify", read live off
`REQS`/`PROG.app`. `PROG.app.applied` counts attempts so the letter can say
"your Nth application". At 9/9, `appAllMet()` fires the interview card and
there is no rejection at all.

So rejection has a cause and it is the right one: **applying before you are
ready.** Not incompetence — earliness.

> **Correction.** An earlier draft claimed you cannot submit without a
> record because `exp-<city>` gates it. False: you can apply at 0/9 on day
> one and get a letter listing all nine.

**Why no 9/9 rejection**, worst reason first:

1. **It would make the requirements a lie.** The panel is a nine-row
   contract with the player, on screen from minute one. If nine is not
   sufficient, the list becomes a suggestion and every hour on
   `exp-orlando` bought a promise the game did not keep.
2. **Acceptance rate is already IN the list** as `comp-accept`. Measuring
   the cherry-picking flaw once visibly and again secretly is worse than
   either alone.
3. **Wrong note for Paolo.** A hidden bar he never mentioned makes him a
   liar or makes him powerless.

**What carries the weight instead:** the early rejection. Paolo's *"You need
to make some money anyway"* attaches there — to a player who jumped the gun.
Not consolation: rent is still due. Plus, always, *"Not no. Not yet. Ask me
again."* Beat 15 (his one opinion) already fires off `applied > 0`, so an
eager player who applies at 2/9 gets it immediately, which is a better
moment for it than after a success. Rejection is **never terminal**.

---

## 6. Act 4 — San Francisco, one city, two arrivals

**One SF. One economy. One balance target.** This is what replaced the
two-SF plan, and it is the single biggest saving in the rewrite.

`soloSeat` keeps what it still does — `fleetCap:1` and `CFG.soloStipend`.
The 1x lock is already gone (§3.4).

### 6.1 Reaching SF alone IS the CV

The sponsored player proves it with nine rows. The independent proves it by
having done the whole thing without a promo, without transfers, carrying a
note on his own car. Paolo does not need a form from that man — he watched
him arrive.

**`cityUnlocked('sf')` needs a second gate.** It currently hardcodes
`!!(PROG.app && PROG.app.hired)`, so SF only opens if you took the job.
Independent arrival must open the same door — otherwise refusing Paolo
strands the player in Orlando forever, which is the worst possible outcome
for the braver choice.

> **The gate needs a real bar.** "Normal playing" today means
> `shift1@orlando` — one clocked shift, which is thin for the final city.
> Candidate: Orlando's cash goal cleared, plus the independent trophy filter
> from §5.2.

### 6.2 Who gets asked, and who doesn't

**Asymmetric on purpose. This is §1's thesis made mechanical.**

- **Sponsored: no card. Arrival is the hiring.** It was the plan from minute
  one and the player honoured it. Pavel, explicitly: *"player made it to SF,
  player is hired."* Do not offer this player a decline — he already
  answered, in act one.
- **Independent: Paolo offers him the job, in SF.** He may accept or decline.
  This is where "ask me again" pays off, five cities later, on his terms.

**The independent's offer should be visibly better**, or "reward" just means
"you finally get what the easy path got in act one". He owes Paolo nothing —
no dealership favours, no sponsored cars — so he has leverage. Cheapest
expression: a higher stipend, and Paolo says why in one line:

> "You did it without me. That's worth more than the ones I helped."

### 6.3 The stipend trade is legible for free

The independent has spent five cities on fares at the better take rate. When
a flat stipend is offered, he knows **precisely** what he is giving up.

This deletes a workaround from the first draft: a greyed "fares this shift —
$312 (not payable)" line in the report, invented to explain a trade the
player had never experienced. On this design the player lived it. Cut it.

### 6.4 The two endings

- **Signed** — smaller, warmer, safer. Somebody else eats the deadhead.
  `finale-contract.jpg` and the live-DOM signature already exist
  (`deadhead_thread_and_finale_2026_07`).
- **Kept the meter** — colder, freer, unchanged. You never signed anything,
  you own your car, you owe nobody, and tomorrow is exactly like today,
  forever. **Sober, not sad. Not a fail screen.** Needs its own art and its
  own final card.

For the independent who signs, the contract is a *surrender* — of a better
take rate he earned. For the sponsored player it is a continuation. Same
card, opposite weight, no extra code. §1's road-not-taken requirement is
satisfied by the structure rather than by a UI hint.

---

## 7. Cost, honestly

- §3.1 prologue + name field, §5.1 Austin welcome rewrite — copy and small
  gating. Cheap.
- §3.2 the fork itself — mostly wiring switches that already exist (promo
  gate, transfer rule). The **financed own car** and the **take-rate split**
  are the two genuinely new numbers.
- §3.4 very-hard tier — a speed ceiling. Cheap.
- §5.2 trophy filters — cheap, but see both cautions.
- §5.1 empty 0/9 panel — design work, not just code.
- §6.1 `cityUnlocked('sf')` second gate — small but load-bearing; a bug here
  strands the independent player permanently. Needs a test.
- §6.4 independent ending — new art, new final card.
- **Deleted from the first draft:** two SF economies, two balance targets,
  the greyed fare line. This is where the savings are.

## 8. Suggested order

1. ~~§4 beat-scope split + §4.1 toggle.~~ **SHIPPED v0.100.0.**
2. §3.1 prologue + name field. Ships without the fork — Paolo can hand over
   the poster before the choice screen exists.
3. §3.2 the fork + §3.3 take rate + financed car. The heart of it.
4. §5.1 Austin welcome rewrite + empty 0/9 panel + verify the day-one row
   ticks.
5. §6.1/§6.2 SF's second gate and the asymmetric offer. **With a test** —
   stranding the independent player is the worst bug in this plan.
6. §6.4 the independent ending, §5.2 trophy filters, §3.4 very-hard tier.

## 9. Undecided

- **The take-rate numbers** (§3.3). The one pair of values the whole fork
  rests on: too small and the independent path is pure punishment, too large
  and nobody takes the sponsorship.
- **Beat 6's "it doesn't improve"** (§3.3) — branch it, or soften it?
- **The financed car's terms** (§3.2) — how big a note, over how long.
- **The independent's SF bar** (§6.1) — Orlando's cash goal? Which trophies?
- **Which trophies gate what** (§5.2.3), within the play-well-only rule —
  and whether trophies are needed as a filter at all now that §5.2.1 tunes
  the competency count instead.
- **The independent stipend premium** (§6.2) — how much better, and is it a
  number Paolo is allowed to say out loud (see §2.2 rule 3).
- **Independent ending art direction** (§6.4).
- **Leaderboard tiers.** If difficulty tiers exist, the board must record
  which tier a score came from, or players are outranked for choosing the
  harder game. Existing scores would need labelling as sponsored/Normal.
- **The player who never qualifies and never refuses** — takes the
  sponsorship, never reaches SF, drives Orlando forever. No ending at all.
  Not a regression (true today), but with two endings defined it starts to
  look like a hole.

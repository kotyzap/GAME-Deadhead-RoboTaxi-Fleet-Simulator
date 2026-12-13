# Deadhead — Positioning & Messaging

*v3 · 2026-08-01 · for game.deadhead.workers.dev · live build 0.120.0. Everything in this
version was checked against the current `deadhead.html`/`cloud.js`, not carried over from
v2 — the game shipped an entire narrative layer (prologue, application/hiring loop,
finale) since this doc was last touched, and none of it was in here at all.*

---

## 1. The one-sentence position

> **Deadhead is a management sim about the arithmetic of a robotaxi fleet — real
> cars, real service areas, real electricity tariffs — played entirely inside a car's
> centre console, free in the browser.**

Everything below is a restatement of that sentence at a different length or for a
different room. If a piece of copy can't be traced back to it, cut the copy.

### Positioning statement (internal, not for publication)

For **management-sim players who want systems that bite** — the people who liked
*Motor Town*, *Cities: Skylines*' budget screen and *Papers, Please*'s pressure more
than they liked the building — **Deadhead** is a **browser-based fleet simulator**
that **makes you feel the cost side of an asset business in about ninety seconds.**
Unlike **idle/clicker fleet games**, which abstract cost into an upgrade tree,
**Deadhead uses real published numbers** — MSRPs, EPA range figures, utility
time-of-use tariffs, actual charging-site stall counts — **so every decision has a
correct answer you have to work out rather than unlock.**

---

## 2. Why "sim/management players" is the right lead

The four audiences in play, ranked by how well the product actually serves them:

| audience | what they'd love | why they're not the lead |
|---|---|---|
| **Sim / management players** | deadhead miles, TOU tariffs, cost-per-mile breakdown, the buy/finance/rent trilemma | — **this is the lead** |
| EV enthusiasts | a real spec ladder, real service areas, real charger networks | Reachable, but they'll argue about the manufacturer, not about your game. Great *second* wave, terrible first impression. |
| HN / builder crowd | one 1.25 MB HTML file, no build step, Cloudflare free tier, offline | Excellent Show HN, but the thread becomes about architecture and the players don't stick. Use as a **separate** launch beat. |
| Gig-economy / labour | "you are the person the driver got replaced by" | Highest share potential, highest flame risk. Keep it in the *text* of the game (Paolo's story, §4b) — don't lead marketing with it. |

**The rule:** lead with the *system*, let people discover the *theme*. A sim player who
arrives for tariff optimisation and leaves thinking about Paolo's last message is converted.
A player who arrives for a labour argument and finds a spreadsheet feels bait-and-switched.

---

## 3. The hook ladder

Use the shortest one that fits the space.

**6 words (title/tagline):**
> A robotaxi fleet that bills you nightly.

**12 words (subtitle, OG description):**
> Free browser sim. Six cars, six real cities, one very honest spreadsheet.

**25 words (Reddit title / itch.io blurb):**
> I built a robotaxi fleet sim with real running costs, real charger locations and
> real utility tariffs. You start with $800 — enough to rent two cars, back to back.

**60 words (store description, press email opener):**
> Deadhead is a free browser management sim about running a small robotaxi fleet.
> You start with $800. The cheapest car is $30,000, so you rent — and you can afford
> two, back to back. A third you earn. Six real driverless-ride-hailing cities, each with its
> actual geofence and its real utility's tariff. Cars only earn while you're clocked on
> and bill you at midnight regardless. That gap is the whole game.

---

## 4. The three pillars

Every asset should carry at least one. The hero assets carry all three.

### Pillar 1 — "The numbers are real, and that's the difficulty setting"
Not "realistic". *Real.* Sourced, published, checkable.

- Six trims on a real spec ladder — real pack sizes, real range, real cost per mile
- Six real driverless-ride-hailing cities, drawn from published service areas
- Real charging sites with actual coordinates, stall counts and peak kW
  — a 72 kW site charges slowly because it genuinely does
- Real time-of-use pricing from six real utilities: Austin Energy, Oncor, FPL, TECO, OUC, PG&E
- Live weather and the real local clock for whichever city you're in

**The proof line:** *Austin's power swings 3.1x between off-peak and peak. Orlando's
swings 1.8x. San Francisco's off-peak price ties Dallas's peak and beats every other
city's. "Charge at 4am" is a strategy in most cities, barely worth the wait in Orlando,
and not even the cheap answer in SF — and the utilities decided all of that, not me.*

### Pillar 2 — "The trap is the tutorial"
The game teaches through arithmetic, not tooltips.

- **$800 and no car**, once, at the very first company you ever create. The cheapest car
  is $30,000 outright, or $4,500 down to finance — $5,000 once the lender's reserve is
  counted. Both are visibly out of reach on the same screen. Renting is the only door.
- **And you can afford two, back to back.** A Cab needs $389 — $75 at signing plus
  two days' runway. A Saloon needs $462. A second Cab needs $703, because the
  first car's own $157 daily burn now counts against the runway check — $800 clears
  both. A third needs $1,017. Day one is still a real choice: not *which of three ways
  to hold an asset*, but *how far two cars get you before the third has to be earned*.
- Cars earn only while you watch them, and owe their fixed cost at midnight anyway
- Every offer shows three numbers; only the third — deadhead miles — decides if you made money
- **Financing later is cheaper for exactly as long as you keep working.** A rented car
  can be handed back. A financed one cannot. That's Act 2's version of the same trap.

**The proof line:** *A six-hour shift owns a car that sits idle for eighteen hours and
gets billed for all twenty-four. Two rented Cabs — the cheapest car in the game —
burn $314 a day before either turns a wheel: $164 fixed plus $150 of rent, between them.
On day one that's two-fifths of everything you have, every day, forever.*

### Pillar 2b — "Six cities, and you have to earn each one"

Cities aren't a menu. Each one is gated on `shift1@<previous>` — **clock off a full shift
in Austin and Dallas unlocks; clock off in Dallas and Miami unlocks**, then Tampa, then
Orlando, then San Francisco. You can see the locked tabs from the first boot, and Paolo
has a line about each one, so the ladder is visible without being available.

Two more tabs sit at the end of the strip, dashed and permanently locked: **Phoenix** and
**Las Vegas**. They're not scenarios — no zones, no economy, just a Paolo line each. As
marketing they're worth more than that: a visible roadmap costs you nothing and tells a
player the thing isn't finished with them.

| # | city | permit | fleet cap | goal | the thing about it |
|---|---|---|---|---|---|
| 1 | **Austin** | Supervised | 17 | up to $40,000 | the tutorial, and Austin Energy's real five-hour evening peak |
| 2 | **Dallas** | Unsupervised | 24 | up to $60,000, safety ≥ 70 | no monitor at all; S Riverfront is 34 stalls at 325 kW |
| 3 | **Miami** | Unsupervised | 16 | up to $50,000, safety ≥ 75 | tiny box, no airport, FPL's peak runs nine straight hours |
| 4 | **Tampa** | Unsupervised | 14 | up to $45,000 | Miami mirrored — evening rush, and 7.5c overnight power |
| 5 | **Orlando** | Unsupervised | 14 | up to $42,000 | the thinnest demand, a corridor that runs past MCO without touching it |
| 6 | **San Francisco** | Supervised | **1** | **$100,000**, safety ≥ 75 | see below |

Cities 1-5's goals are optional ceilings, not requirements — the actual bar to move on is
one clean shift. San Francisco's is the one goal that's machine-checked, gating the ending.

**And it's one company, not six save files.** There is a single shared bank across every
city — `companyCash`. The $800 is where the company starts, once, ever. What's *per-city*
is the fleet, and that's the sting: a rented car you left parked in Miami keeps owing its
daily fixed cost at real-world midnight while you're working Tampa, and the bill is
settled in one lump the moment you go back. Three days unpaid and the lender takes it.

You don't move on from a city. You add one.

### Pillar 3 — "No install, no account, no download, no catch"
The friction story is a feature, not a disclaimer.

- One click, runs in the tab you already have
- One HTML file, no build step — download it and it runs offline
- Save locally or sign in for cloud saves across devices; passwords never transmitted
- Free forever, no ads, no paywall, no premium edition. Ko-fi tip jar, optional.
- Light and dark, phone through ultrawide, the layout genuinely reworks itself

**The proof line:** *The whole game — six cities, a full story, an application system and
an ending — is one 1.25 MB HTML file.* (Grown from 826 KB since v2 of this doc; worth
saying so explicitly if anyone asks how a single-file game got a whole narrative layer.)

---

## 4b. The story — Paolo, the application, and the ending

**This entire section is new as of this pass.** The game shipped a full narrative layer
(prologue, a nine-requirement application/hiring loop, a finale) across dozens of releases
since v2 of this doc, and none of it made it into positioning at all. It changes how the
game should be pitched: this is not just a spreadsheet with flavor text, it's a spreadsheet
with an actual character who has an opinion about the job and shows up at the end anyway.

**The opening (the prologue, before you ever see the garage).** Paolo Cortez — a man who
drove a cab for 41 years and "got out while getting out was still my idea" — texts you cold.
Your father, Fox, gave him the number. He tells you about the layoff (an AI model, cheaper
by the following Monday), sends a photo of a job poster stapled to a pole ("NOW HIRING —
Supervising Driver, Robotaxi Operations Center, San Francisco"), then forwards a photo Fox
sent HIM — your own car, the one already sitting in your garage, "barely driven since the
layoff." The pitch lands because it's true on screen a few taps later: that exact car is
the free $0 starter vehicle waiting in Austin. Paolo never says a made-up dollar figure —
every number in his messages is read live off the save (starting cash, the daily floor),
so the pitch can't drift out of sync with what the player is actually looking at.

**The middle (Paolo teaches, then recedes).** Fifteen scripted lines carry you through day
one — platforms, offers, deadhead miles, incidents, safety scores, the second-car thesis —
then he goes quiet except when something changes (a new city, a low-charge car, an actual
mistake). His one and only opinion about the job (the last of the fifteen): *"For what it's
worth — I think that's a step down. Someone else's roster, someone else's ladder. I got
clear of that once already. You'll probably decide I'm wrong. I usually am, about this
one."* The game never resolves that disagreement in the player's favor or his — it's the
one piece of editorializing the whole product allows itself, and it's said once.

**The application.** A real nine-requirement job application sits underneath the whole
six-city arc: one finished shift in each of the first five cities, plus four earned
competency bars (85% ride-acceptance rate, safety sustained above 80, three consecutive
profitable shifts, deadhead-mile discipline). Apply early and you get an automated
rejection letter — "you meet N of 9" — that's honest about the gap and invites reapplying
any time. Meet all nine and the same mailbox sends an interview letter instead. Accept the
job and San Francisco — supervised, one car, the real six-figure ask — opens.

**The ending.** Clearing San Francisco's own goal (see §5) doesn't end the game — the run
keeps playing, SF stays open — but it does trigger the only genuine win state Deadhead has:
a signed employment contract, live DOM over a real empty signature line, plus a full
career readback (every city, every number the save already tracked). Paolo drives out to
watch. His line, unchanged from his one dissent: *"I still think it's a step down. I'm not
going to pretend otherwise today of all days. But I drove out here to watch you sign it,
and I'd do it again."* He doesn't come around. He just shows up anyway.

**Why this belongs in marketing, carefully:** the story is the thing that turns "a
spreadsheet with real numbers" into something a player finishes and remembers a line from.
It should never be the LEAD (see the hook ladder in §3, the audience table in §2) — it's
what a sim player discovers after the numbers have already sold them. Use it in devlogs,
in the closer of a launch thread, in press follow-ups. Don't put "you'll meet a character
named Paolo" in a tagline; do put his last line in a screenshot caption once someone's
already read the tariff pitch.

---

## 5. San Francisco — the closing hook

**Use this at the end, never at the start.** It is the best single sentence the game
owns, and it only lands on someone who has already understood that this is a *fleet*
sim. Lead with SF and you spoil the payoff and misdescribe the first five cities.

The move: after five cities of growing a fleet, city six takes the fleet away.

- **`fleetCap: 1`.** Not "SF's fleet is small". SF has no fleet. It has one car, because
  it has one of you.
- **Axiom pays you $250 for every day you actually clock on** — a wage for the seat, not
  a subsidy for the car. Silent on a day you never worked.
- **PG&E, and there is no cheap hour.** 62c/kWh at peak, 31c off-peak. SF's *off-peak*
  price ties Dallas's peak and beats every other city's peak outright. "Charge at 4am",
  the answer that worked in five straight cities, stops being an answer.
- **Three real charging sites and no clean pair.** The only 250 kW site is out in the
  Richmond District; the close one on Van Ness is 12 stalls at 72 kW. Every prior city
  gave you "fast and far or slow and close". SF gives you neither.
- **SFO is servable, and it's current** — it joined the real map on 21 July 2026, six
  days before the scenario shipped. Miami and Orlando have no airport zone at all because
  the real geofences don't reach one; SF's does, and it's the freshest fact in the game.

**The line:**
> Five cities teach you to run a fleet. The sixth gives you one car and puts you in it.

**Why it's true rather than a gimmick:** the real Bay Area service does run with a
safety driver aboard under a Transportation Charter Party permit — the same class a
limousine company holds. The CPUC has said on the record that this is not an autonomous
vehicle service. The game didn't invent a hostile regulator; it reported one.

**Careful with:** don't frame the stipend as generous. $250 a day against a $100,000 goal,
in the most expensive city in the game, with one car, is an offset — not a way around
anything. The joke lands because it's small.

---

## 6. Naming the thing that makes it different

Most fleet games model **revenue**. Deadhead models **cost**.

That's the entire competitive position and it should appear, in some form, in every
long-form piece:

> Everyone's built the game where you accept the fare. Nobody's built the game where
> you find out what it cost to be in a position to accept it.

The word *deadhead* does this work for free — it's a real trade term, it's the thing
that quietly kills a fleet's margin, and explaining it takes one sentence. **Always
explain it.** Lead every long post with the definition; it's the most shareable
sentence you own.

---

## 7. Voice

The README already has the voice. It is:

- **Flat and declarative.** "Neither is wrong." "Priced as the mistake it is."
- **Numbers as punchlines.** The joke is the figure, not a comment about the figure.
- **Never oversells.** "Whether 'eventually' is soon enough is your problem."
- **Never apologises for being a spreadsheet.** The spreadsheet is the pitch.

**Do:** short sentences. Concrete figures. One dry aside per paragraph, maximum.
**Don't:** exclamation marks, "epic", "immersive", "deep dive", emoji in body copy,
"we" (it's one person — say "I").

**Banned words:** immersive, gripping, addictive, deep dive, journey, experience (noun),
game-changing, revolutionise, unleash.

---

## 8. Where the theme lives

The labour angle is the best thing in the game and the worst thing to lead with. Rules:

- **Never** in a headline, tagline, or OG card
- **Never** as a political claim ("robotaxis are bad for workers")
- **Always** as an observed consequence of the system ("cars only earn while you watch")
- Paolo carries it inside the game — across his fifteen scripted lines, the application
  he sent you, and the one thing he says at the end (§4b) — that's where it lands hardest
- If a comment thread goes there, engage honestly and specifically. Don't retreat to
  "it's just a game", and don't escalate.

**The safe framing, if asked directly:**
> I didn't set out to make a point. I set out to model the cost side honestly, and the
> point fell out of the arithmetic. That's why I left it in.

---

## 9. Objection handling

| you'll hear | say |
|---|---|
| "Is this official / manufacturer-affiliated?" | No, and it names no manufacturer. Every car, company and commercial term in the game is invented — Axiom, Hitchr, Zipp, Meridian, Halo. What is real is the arithmetic: service areas, tariffs, permit regimes, observed fares. This is in the footer of every page. |
| "Isn't this just a spreadsheet?" | Yes. That's the pitch. It takes about ninety seconds to find out whether that's your kind of thing, and it costs nothing to find out. |
| "AI slop / vibe-coded?" | Be straight about how it was built if asked. Point at the sourcing: real geofences, real tariffs, real stall counts. The verifiability is the answer. |
| "Where's the 3D driving?" | There's one optional bit — when a car gets wedged you can take the camera feed and drive it out. It's a minigame, not the point. |
| "Will it get paywalled?" | No. Free forever, no ads, no premium version. Ko-fi if you want, and it's fine if you don't. |
| "You'll get a C&D" | Nothing here uses any manufacturer's name, badge, model names, typeface or photographs — that was deliberately removed in 0.42.0 — and the project is non-commercial. Say that once, plainly, and move on. Don't litigate in comments. |
| "$800 is fake-hard, just give me money" | It's the number that clears two cars back-to-back without clearing three. At $3,000 you could rent five or six and the lesson never arrives; at $800 you rent two and the fleet-burn math starts biting on the third. That's where day one's decision actually lives. |
| "Why can I only have one car in San Francisco?" | Because you're the safety driver. The real Bay Area service runs with a human in the seat, and the human is you, not an employee. You can't be in two seats at once. |
| "The speed control is broken in SF" | It's locked at 1× on purpose, for the same reason. You can't fast-forward through a job you're physically sitting in. Hover the permit badge and it says so. |

---

## 10. What success looks like

Goal is **maximum players, tip jar only.** So the metrics that matter, in order:

1. **Sessions that rent a first car** — if $800 reads as broken rather than as the
   lesson, nothing downstream matters. This is the single riskiest moment in the product.
2. **Sessions that clock off a full shift in Austin** — that's the gate to city two, so
   it's also the gate to the whole game existing for that player
3. **Sessions that reach Dallas** — proof the loop holds
4. **Sessions that reach San Francisco** — the payoff you're building the marketing toward
5. Unique players
6. Ko-fi (a lagging vanity metric — don't optimise for it, don't ignore it)

Explicitly *not* goals: mailing list size, followers, press hits for their own sake.

---

## 11. Bugs and blockers, in priority order

**This whole section was rewritten 2026-08-01.** Every numbered item from v2 (city-switch
hang, Paolo's stale $7,500 line, the "Ray" UI label, the stale README) turned out to be
fixed in the current build, some of them a long time ago — v2 was never revisited to check.
That is itself the lesson for next time: **re-verify this list against the live build
before every marketing pass**, don't assume last time's blockers are still blockers.

**0. RESOLVED — city-switch no longer hangs.** `switchCity()` now opens a confirm card
(`rayConfirm()`) rather than the old synchronous flow the hang was traced to; stable
across the current test suite. No longer a blocker for the six-city or SF messaging.

**0b. RESOLVED — Paolo's opening line.** No longer hardcodes a dollar figure at all; the
prologue's send-off line (§4b) and every RAY beat that mentions cash reads it live off the
save via `{CASH}`/`{FLOOR}` tokens, so it can't drift from the bank balance on screen again.

**1. RESOLVED — the "Ray" UI label.** The advisor renders as "Paolo" everywhere a player
can see; the internal `RAY`/`rayCheck()` naming never leaks into the UI. (Confirmed by
reading the current render code, not just re-testing the old repro.)

**2. RESOLVED — `README.md` was two generations out of date.** Now matches the current
build: $800 starting cash, SF's real fleetCap/soloStipend framing, the current six-city
goal table (§4).

**3. STILL OPEN — the six utilities are never named in-game.** Austin Energy, Oncor, FPL,
TECO, OUC and PG&E still appear only in source comments — a player sees a price and a
generic "Rapid Network" label, not the utility that set the price. This is still the
single best piece of proof this game owns and it's still invisible to the person playing.
Worth a small dev ask before leaning harder on Pillar 1 in press/HN copy.

**4. STILL OPEN — most screenshots in this kit predate the current UI by ~80 versions.**
Every screenshot under `marketing/screens/` was captured against v0.39.5-era console
layout. Since then: the console panel, the city-arrival phone, the tablet sidebar, the
prologue itself, and the account/profile-picker card have all been rebuilt. **Do not use
any existing screenshot in a launch post without recapturing it first** — see ASSETS.md.

### What's new since v2 of this doc (2026-08-01 session)

- **A device profile picker**: up to 4 circles above the account card, one per username
  remembered on this browser (deterministic colour + initial), empty slots a glassy "+".
  Not yet in any marketing asset — worth a "your saves, your way" beat once screenshotted.
- **Per-city cash goals reframed.** Austin/Dallas/Miami/Tampa/Orlando's goals read as
  optional ceilings ("a ceiling to chase, not the bar to move on") rather than
  requirements — the real bar to advance is one finished shift. San Francisco's goal (the
  one that's actually machine-checked, gating the finale) raised **$38,000 → $100,000**,
  since the SF-arrival bank balance is the whole game's shared cash, not a fresh economy —
  see §5's "careful with" line, already updated to the new number.
- **The prologue's Accept/Decline buttons**, and Decline is a real choice now, not a
  silent skip — see §4b.
- **A new job-poster photograph** (northstar-ad-poster.jpg) with an updated requirements
  count on the pole photo itself.

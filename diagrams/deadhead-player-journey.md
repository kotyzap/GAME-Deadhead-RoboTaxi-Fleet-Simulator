# Deadhead — the game from the player's point of view

![Deadhead player journey](./deadhead-player-journey.png)

## What it shows
The full player journey, from opening the game to signing the Axiom contract in San Francisco:
onboarding in Austin → the shift loop (offers, charging, incidents) → between-shift billing and
the shift report, which doubles as the job application → city unlocks → endgame.

## Why an activity diagram (PlantUML)
The player's experience is a nested loop (offers inside a shift, shifts inside a city, cities
inside a campaign) with a few decision points and one fail exit. An activity diagram shows
loops, branches and the terminal states in one picture. A state diagram would hide what the
player actually *does*, and a flowchart in Mermaid handles nested loops less cleanly.

## Design decisions
- Vertical layout, ~740 px wide. No swimlanes, because the player is the only actor.
- Partitions mark the phases: Day 1, the shift, between shifts, grow, endgame.
- Colour: green = money in / success, pink = cost or risk, dark red = game over.

## Sources and assumptions
- Taken from the shipped `deadhead.html` (`REQS`, `finaleReady()`, the interview and job-ad
  beats), `README.md` and `docs-plans/northstarplan.md`. `GameMechanics.md` was not used
  because it is marked superseded.
- Day 1 matches the code, not the README: a fresh Austin run gets a free "your own Saloon"
  card (`showOwnCard()`), and up to 2 cars before the first shift (`OPENING_CAP`).
- Operators and hiring are not shown because they are not live: `staffed()` returns 0 and
  the operators panel is marked Act 2.
- Game over happens on the live tick (`if(S.cash<0) bankrupt()`). The 3-day repossession grace
  only applies to cities you have left parked (`reconcileParkedBilling()`).
- San Francisco is a one-car scenario (`soloSeat`, `fleetCap:1`) with a $250 stipend.

## Companion diagrams
- [Getting, holding and losing a car](./deadhead-car-ownership.md)
- [What a car does on your shift](./deadhead-car-on-shift.md)

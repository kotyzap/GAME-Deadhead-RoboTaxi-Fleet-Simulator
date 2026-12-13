# Finale art — the Employee Contract

Image-generation prompts for the SF finale moment (northstarplan.md §7/§8
item 8). Written for Gemini; the same prompts work in most models.

Companion to `northstar-ad-prompts.md`, which produced the job-ad poster
pair (`northstar-ad-poster.jpg` / `northstar-ad-closeup.jpg`) at the START
of the application arc. This is the other bookend: the player saw a flyer
stapled to a pole in Austin, and ends holding a contract in San Francisco.

---

## THE ONE RULE: no readable facts in the picture

The job-ad poster shipped with "you currently meet 0 of 9" baked into the
art. It was true for exactly the one moment it was generated and stale
forever after — the close-up had to be cropped specifically to hide it
(see `northstar-ad-prompts.md` and `releases/COMMIT_0.83.0.txt`).

So, for every prompt below:

- **No legible salary figure.** The number is live (it reads off the
  player's real SF stipend/earnings).
- **No legible name, date, or signature.** The player's display name is
  live, and the date is whenever they actually got there.
- **No legible city names, counts, or statistics.** The whole career
  readback is live HTML.
- Body text in the document must be **realistic but unreadable** — the
  greeked/blurred texture of real paragraphs at a distance, not lorem
  ipsum spelled out crisply. Only the HEADING may be legible.

The image is the object and the light. The game supplies every fact.

---

## Naming and canon

- The company is **Axiom** (`const MAKE='Axiom'`). Never Tesla — the
  rebrand was deliberate (`releases/COMMIT_0.42.0.txt`).
- The role is **Supervising Driver**, the same title used on the poster,
  the rejection letter and the interview letter. Keep it identical.
- Location is **San Francisco**.
- Axiom's visual register elsewhere in the game is restrained and
  corporate — clean sans-serif, no chrome, no swagger. The contract should
  feel like a real HR document from a company that thinks of itself as
  inevitable, not a prize certificate.

---

## Prompt 1 — the hero image (primary, do this one first)

Filename when saved: `finale-contract.jpg`

> A photorealistic overhead shot of a single-page employment contract lying
> on a pale desk surface, shot in soft natural daylight from a window out
> of frame. The document is crisp white with generous margins and a small,
> restrained corporate wordmark at the top reading "AXIOM" in a clean
> modern sans-serif. Below the wordmark, one legible line of heading type
> reads "SUPERVISING DRIVER — SAN FRANCISCO". All remaining body text on
> the page is realistic dense paragraph texture but softly out of focus and
> completely unreadable. A signature line sits near the bottom, blank and
> unsigned. A simple black pen rests on the paper at a natural angle, and a
> plain white coffee cup is partly visible at the edge of the frame. Muted,
> calm, slightly cool colour palette. Documentary photography, shallow
> depth of field, no people, no hands, 3:2 landscape.

Notes:
- **Unsigned and no hands is deliberate.** The player signs it — the
  choice, and the moment, belong to them. A pre-signed contract with
  someone else's hand in the shot takes the ending away from them.
- The coffee cup is the one warm human detail in an otherwise institutional
  frame. Drop it if it clutters the composition at small size.

---

## Prompt 2 — the alternate, if #1 reads too cold

Some runs of the above come out feeling like a bank form. If so, try the
same object with more of San Francisco in it:

> A photorealistic still of a single-page employment contract on a desk
> beside a window, with a soft, out-of-focus San Francisco daylight view
> behind it — pale sky, hints of rooftops and hills, no recognisable
> landmark. The page is crisp white with a small restrained "AXIOM"
> wordmark and one legible heading line reading "SUPERVISING DRIVER — SAN
> FRANCISCO"; all other text is realistic but softly blurred and
> unreadable. A black pen lies across the lower half of the page. The
> signature line is blank. Cool morning light, muted palette, quiet and
> understated rather than triumphant. Documentary photography, shallow
> depth of field, no people, 3:2 landscape.

Notes:
- **No recognisable landmark on purpose.** No Golden Gate, no Painted
  Ladies. The city's tone elsewhere in the game is fog-green and
  unshowy (`CITIES.sf.tone` is Golden Gate *Park*, not the bridge), and a
  postcard shot would break that.

---

## Prompt 3 — optional second card, the signed close-up

Filename when saved: `finale-contract-signed.jpg`

Only needed if the finale ends up as a two-card sequence (the way the job
ad was two cards: see it, then read it). Shows the same document after.

> An extreme close-up, photorealistic, of the lower portion of a printed
> employment contract, focused on a signature line where a fresh
> handwritten signature has just been made in black ink. The signature is
> deliberately loose and illegible — an unreadable personal scrawl, not any
> recognisable name or letters. The printed text around it is soft and out
> of focus. A pen rests just beside it. Warm, quiet light. Shallow depth of
> field, no people, no hands, 3:2 landscape.

Notes:
- **"Illegible scrawl" is load-bearing.** The player has a display name
  and it is not whatever the model would write. An unreadable signature
  reads as *theirs*.

---

## Technical

- **Format:** JPEG, same as the existing ad art.
- **Aspect:** 3:2 landscape. It renders inside `#ray-pic` in Paolo's
  message card, which is not large — check the result at thumbnail size
  before accepting it. If the heading is unreadable when small, the
  composition is too busy.
- **Where they go:** alongside `northstar-ad-poster.jpg` and
  `northstar-ad-closeup.jpg` (repo root, copied into `deploy/public/`).
  Both copies are required — the parity check covers the HTML pair, not
  images, so a missing deploy copy fails silently as a 404 (this is
  exactly why `car-photos.test.js` exists; a finale asset deserves the
  same treatment).
- **Caption:** rendered live by the game under the image, not baked —
  same mechanism as the ad's `9 requirements. You currently meet N.`

---

## What the game draws over/around it

For reference, so the art doesn't try to do any of this itself:

- The player's real display name, on the contract's live HTML rendering.
- The actual figure they're being paid.
- The career readback: five cities, what each paid, the nine requirements
  and when each was cleared, total empty miles. All read from `PROG` and
  `HISTORY`, which already hold every one of these — the finale invents no
  new tracking (Pavel's call, 2026-07-31: the lean version).
- Paolo's own message, which comes AFTER the contract and is the last word
  the game says.

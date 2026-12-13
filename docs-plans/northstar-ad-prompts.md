# Gemini prompts — the Supervising Driver job ad

For northstarplan.md §2/§5. Copy a prompt, paste into Gemini, save the result
to the repo root beside the splash art.

---

## STATUS — art generated and accepted, 2026-07-31

All four prompts were run and the results are in the repo, optimised:

| File | From | Size |
|---|---|---|
| `northstar-ad-wide.jpg` | Prompt A — blue hour, the locked door | 1600x900, 125 KB |
| `northstar-hired-wide.jpg` | Prompt C — golden hour, the payoff | 1600x900, 156 KB |
| `northstar-letter-tex.jpg` | Prompt B — blank paper texture | 1000x750, 55 KB |
| `marketing/img/northstar-poster.jpg` | Prompt D — baked poster | 1122x1402, 90 KB |

The A/C pair works exactly as designed: same room, same composition, the
temperature inverted. That is the single best thing in this set and it should
survive any later revision.

**THE LEGIBILITY TEST FAILED WITHOUT A SCRIM — this is the finding.**

Both frames were mocked up with real copy at real size
(`docs-plans/northstar-ad-mock.jpg`, `northstar-hired-mock.jpg`). Raw, neither
holds text:

- **A (blue hour)** — mean luminance over the text column is fine (white on it
  measures ~6.4:1), but the sunset band runs horizontally straight through
  where the headline sits, and the teal "NOW HIRING" all but vanishes against
  the orange.
- **C (golden hour)** — much worse. The skyline's mid-tone detail sits exactly
  where the body copy goes, and dark text over a busy warm city is unreadable
  regardless of the maths.

The fix is a **horizontal gradient scrim** — transparent at ~30% width, ramping
to peak across the text column and holding to the right edge. Values that
tested clean:

- A: `rgb(6,10,18)` at **0.62** peak, white text
- C: `rgb(255,250,242)` at **0.72** peak, near-black text

This is the `#dimscrim` lesson again (`deadhead_scrim_2026_07`): the answer to
"text over art" is a scrim, not brightness compensation on the art. Here it
also means the art stays untouched on disk and the scrim is a CSS gradient — so
it can be tuned later without regenerating anything.

**Still to generate:** the 9:16 portrait variants of A and C for phones. The
16:9 frames will letterbox badly on a phone; note that the composition line in
the prompts below already describes the portrait reframe.

---

## THE POSTER-ON-A-POLE — this changes the opening

`northstar-ad-poster.jpg` (1280x1024, 170 KB). Not from any prompt above;
Pavel generated it unprompted and it is better than what was asked for.

A printed sheet stapled to a utility pole under an **AUSTIN ST** sign, warm
morning light, a skyline behind it. The Prompt D poster, in the world.

Why it beats the control room *for the opening beat*:

- **It is diegetic.** The control-room frame is a picture of a place the
  player has never been and cannot reach. A flyer on a pole is a thing you
  find. Nobody sent it to you. It was going to be there whether you looked
  up or not, and that indifference is the whole tone of the game.
- **It is in AUSTIN.** The street sign says so, and the skyline behind it is
  somebody else's. The ad and the distance to it are in one frame.
- **It is paper.** A job that pays $9,400/month and ends your precarity,
  advertised on a stapled sheet next to a coffee A-board. That is funnier and
  sadder than a glass tower, and it undercuts the aspiration exactly enough
  to keep it honest.

**The baked text is fine here, and only here.** The sheet reads "9
requirements. You currently meet 0." — which is unarguably true at the one
moment it is shown: minute one of a new run, before the garage. It is honest
exactly once, and that is exactly when it appears. The rule from the top of
this file still stands everywhere else.

So the sequence becomes:

1. **Poster on the pole** — full-bleed, the moment you find the ad. Baked
   text, no interaction, no counter. You just read it.
2. **The application card** — live DOM, the Apply button, the rejection
   letter. This is where the counter and the player's real figures live.
3. **Control room, blue hour** (A) — the requirement list between cities. The
   place you are trying to reach, cold and closed.
4. **Control room, golden hour** (C) — the interview invitation.

Four frames, escalating from "a flyer on a pole" to "the chair, lit". The
control-room frames earn more by not being first.

**Do not re-render the poster to keep the counter live.** If someone later
wants "you currently meet 4" on the sheet, that is the moment to stop using
the photo and go back to DOM — not the moment to start compositing text onto
a JPEG.

---

## Read this first: do NOT let Gemini write the ad text

Tempting to ask for the finished poster, words and all. Two reasons not to:

1. **Image models still mangle small text.** The ad's whole job is to be read
   — a garbled requirement line or a wonky "❌ You are not qualified" kills it.
2. **The ad is not static.** It has to say "3 of 9", name the player's actual
   misses, and re-render every time a requirement ticks. That has to be live
   DOM, not baked pixels — the same reason Paolo's numbers go through
   `rayFill()` instead of being typed into the dialogue.

So: **Gemini generates the artwork. The game renders the words on top.**
Every prompt below is written to leave room for that — generous empty space,
no lettering, correct aspect ratio.

The one exception is Prompt D, a full poster for marketing (README, social
card), where the text can be baked because nothing is dynamic and you can
redo it until the letters are right.

---

## Prompt A — the hero art behind the ad *(the one you actually need)*

16:9, sits behind the ad card at boot. The right two-thirds stays clean for
the job posting to sit on.

> A wide cinematic photograph of a modern robotaxi operations control room in
> San Francisco, seen from behind and slightly above a single empty ergonomic
> operator chair. The chair faces a gently curved bank of large monitors
> showing city maps, camera feeds and telemetry, all glowing softly and out of
> focus. Floor-to-ceiling windows fill the right side of the frame, looking out
> over the San Francisco skyline at blue hour — fog rolling between the
> towers, the last warm light low on the horizon, cool blue shadows inside.
> The room is calm, clean, expensive and almost empty: pale concrete floor,
> matte dark grey desks, a few small green status lights. One chair. Nobody in
> it.
>
> Composition: the chair and monitors occupy the LEFT third of the frame. The
> right two thirds is deliberately open — window, sky, fog, soft gradient —
> uncluttered negative space with no objects or detail, dark enough that light
> text would sit legibly over it.
>
> Style: photorealistic architectural photography, shot on a full-frame camera
> at 35mm, shallow depth of field, restrained cool colour grade with muted
> teal and warm amber accents. Cinematic, quiet, aspirational. No people. No
> text, no lettering, no watermarks, no logos, no user interface overlays.
>
> Aspect ratio 16:9.

**Why an empty chair.** It is the whole plan in one image: the job exists,
it is real, and it is not yours yet. It also pays off at the end, when the
player finally sits in it. Do not let anyone talk you into putting a person
in this frame.

Save as `northstar-ad-wide.jpg`. Also ask for a **9:16 portrait** version for
phones — same prompt, swap the last line to `Aspect ratio 9:16`, and change
the composition line to *"the chair and monitors occupy the BOTTOM third; the
top two thirds is open sky, fog and window."*

---

## Prompt B — the rejection letterhead texture *(optional, subtle)*

A quiet paper/screen backdrop for the rejection letter, so it reads as a
document rather than a game popup.

> An extreme close-up photograph of a blank sheet of premium off-white paper
> resting on a dark matte grey desk surface, lit by soft diffused window light
> from the upper left. Very shallow depth of field. Fine paper grain and a
> faint cool shadow along one edge. Minimal, corporate, cold. Completely
> blank — no text, no letterhead, no logo, no writing of any kind.
>
> Aspect ratio 4:3.

Keep it near-featureless; it is a texture, not a picture. If it competes with
the letter text at all, drop it and use a flat surface token instead.

---

## Prompt C — the interview invitation *(the payoff frame)*

Same room as Prompt A, but the light has changed. Use this when the ninth
requirement lands.

> The same modern robotaxi operations control room in San Francisco, now at
> early morning. Warm low sunlight comes through the floor-to-ceiling windows
> from the right, cutting across a pale concrete floor and catching the edge
> of a single empty ergonomic operator chair that has been turned slightly
> toward the viewer, as if someone just stood up from it — or is about to sit
> down. The monitors ahead are on but idle, glowing a soft neutral white. Fog
> is clearing over the skyline outside. The room feels warm, open and
> expectant rather than cold.
>
> Composition: the chair sits LEFT of centre, the right two thirds open and
> bright with window light and sky — clean negative space suitable for dark
> text.
>
> Style: photorealistic architectural photography, 35mm, shallow depth of
> field, warm golden-hour grade with soft haze. No people, no text, no
> lettering, no logos, no interface overlays.
>
> Aspect ratio 16:9.

**Note the inversion:** Prompt A is cold, blue, dark, with light text over it.
Prompt C is warm, bright, with dark text over it. The player reads the same
composition twice, forty-odd shifts apart, and it has changed temperature.
That does more work than any line of copy.

---

## Prompt D — a full baked poster *(marketing only, not in-game)*

For the README, the docs site and social. Text baked in, so expect to
regenerate a few times until the lettering is clean — and proofread every
character before shipping it.

Pavel's standing preference is a **light theme for marketing assets**, so this
one goes bright where the in-game frames go dark.

> A clean, minimal recruitment poster in the style of a premium tech company's
> hiring advertisement. Light theme: warm off-white background, generous white
> space, crisp modern grotesque sans-serif typography in near-black, one
> restrained teal accent.
>
> Layout, top to bottom, centred:
> small caps label reading "NOW HIRING";
> a large bold headline reading "SUPERVISING DRIVER";
> a smaller subheading reading "Robotaxi Operations Center — San Francisco";
> a thin horizontal rule;
> and below it, in smaller regular weight, three short lines reading
> "You will not own the vehicle.",
> "You will not be billed for it.",
> "You will not drive alone."
>
> At the bottom, a single small line in muted grey reading
> "9 requirements. You currently meet 0."
>
> Style: flat, editorial, high contrast, print-quality. Swiss poster design.
> No photograph, no illustration, no gradients, no drop shadows, no borders.
> Text must be perfectly spelled and cleanly kerned.
>
> Aspect ratio 4:5.

---

## After you generate

Optimise before committing — the splash art lesson from 0.56.0/0.58.0 applies,
and the repo already carries several megabytes of imagery:

```
# from the repo root
cjpeg -quality 82 -progressive northstar-ad-wide.jpg > tmp.jpg && mv tmp.jpg northstar-ad-wide.jpg
```

Then hand them back to me and I will wire them in — including a CSS-gradient
fallback so a missing file degrades visibly rather than silently, which is the
`car-photos.test.js` rule.

Two things to check before we commit to any of them:

- **Legibility test, not a beauty test.** Drop white text over the right side
  of A and C at real size and see if it reads. Pretty art that fights the copy
  is the wrong art.
- **No tile server in the sandbox** (per the docs-site work), so if a frame
  ends up wanting a real map on those monitors, it has to come from Gemini or
  from a screenshot you take locally — I cannot render one here.

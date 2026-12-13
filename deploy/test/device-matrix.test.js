/* The layout must be usable on the devices people actually play on.
 *
 * WHAT THIS PROTECTS
 *
 * Pavel's known player devices (2026-07-31): a 49" Samsung G9 (the older
 * 1080p one, 3840x1080 — NOT the 5120x1440 model), a 38" ultrawide,
 * iPhone 14, iPhone 14 Pro, a MacBook M1, and an iPad Mini 4.
 *
 * The G9 is the interesting one and it is interesting for its HEIGHT, not
 * its width: 3840x1080 is the same width as the 38" but 520px shorter, and
 * on a 32:9 panel height is the scarce dimension. Minus browser chrome it
 * lands within ~80px of the @media (max-height:899px) tier, which shrinks
 * the nav ring, the control strip (104px -> 82px) and the map floor. So
 * this file checks BOTH axes: a console can be plenty wide and still have
 * nowhere to put the map.
 *
 * No browser can be installed in this sandbox — Chromium's download is
 * blocked by the network allowlist and there is no distro package — so real
 * screenshots are not available here. That turned out not to matter for the
 * bug this file exists for, because it is ARITHMETIC:
 *
 *   `--wing` is a FIXED 440px at every width below 1699px, and the
 *   single-column stack only began at 760px. iPad Mini portrait is 768px:
 *
 *       768 - 440 (wing) - 8 (gap) - 14 (.app padding) = 306px of console
 *
 *   A 440px sidebar beside a 306px game. Nothing overflowed and nothing
 *   errored, so nothing complained — the device was simply unplayable, and
 *   had been since the wing became a fixed width.
 *
 * This computes the console width the CSS actually yields at each device's
 * viewport, straight from the declared --wing values and breakpoints, and
 * fails if any real device is left with a console too narrow to play in.
 * It is a model, not a render — but it is the same arithmetic the browser
 * does for a fixed-width track, and it would have caught this on day one.
 *
 * Run: node test/device-matrix.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'deadhead.html'), 'utf8');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
  failures++;
}

/* --wing, read from the stylesheet rather than hardcoded here, so retuning
   it in the CSS re-runs this arithmetic instead of silently diverging. */
function wingAt(vw) {
  const base = (SRC.match(/--wing:(\d+)px/) || [])[1];
  const tiers = [];
  const re = /@media \(max-width:(\d+)px\)\{\s*:root\{--wing:(\d+)px\}/g;
  let m;
  while ((m = re.exec(SRC))) tiers.push({ max: +m[1], px: +m[2] });
  tiers.sort((a, b) => a.max - b.max);
  for (const t of tiers) if (vw <= t.max) return t.px;
  return +base;
}

/* Media blocks, brace-matched. A naive regex like
   /@media \(max-width:(\d+)px\)\{[\s\S]*?\.ops\{[^}]*1fr/ walks straight
   ACROSS block boundaries and reports whichever block it happens to land in
   — which is how the first version of this file decided the stack began at
   1499px. Blocks nest, so they have to be parsed, not matched. */
function mediaBlocks() {
  const out = [];
  const re = /@media \(max-width:(\d+)px\)\{/g;
  let m;
  while ((m = re.exec(SRC))) {
    let i = m.index + m[0].length, depth = 1;
    while (i < SRC.length && depth > 0) {
      if (SRC[i] === '{') depth++;
      else if (SRC[i] === '}') depth--;
      i++;
    }
    out.push({ max: +m[1], body: SRC.slice(m.index + m[0].length, i - 1) });
  }
  return out;
}
const BLOCKS = mediaBlocks();
function stacksIn(b) { return /\.ops\{[^}]*grid-template-columns:1fr/.test(b.body) }
function stackBreakpoint() {
  return BLOCKS.filter(stacksIn).reduce((a, b) => Math.max(a, b.max), 0);
}

const STACK = stackBreakpoint();
console.log(`device matrix (stack breakpoint read from CSS: <=${STACK}px)`);

/* CSS pixel viewports. Desktop entries subtract nothing for browser chrome —
   width is what matters here and chrome costs height, not width. */
const DEVICES = [
  /* vh is the VIEWPORT height, i.e. the panel minus browser chrome. ~100px
     is a fair allowance for a maximised desktop browser with one toolbar. */
  { name: '49" G9 1080p',         vw: 3840, vh: 980,  panel: '3840x1080' },
  { name: '38" ultrawide',        vw: 3840, vh: 1500, panel: '3840x1600' },
  { name: 'MacBook M1 13"',       vw: 1440, vh: 790,  panel: '1440x900' },
  { name: 'iPad Mini 4 landscape',vw: 1024, vh: 694,  panel: '1024x768' },
  { name: 'iPad Mini 4 portrait', vw: 768,  vh: 950,  panel: '768x1024' },
  { name: 'iPhone 14 Pro',        vw: 393,  vh: 760,  panel: '393x852' },
  { name: 'iPhone 14',            vw: 390,  vh: 752,  panel: '390x844' },
];

/* Fixed vertical costs inside the console, read off the CSS. The console is
   a column: status strip, nav ring row, the card, then the control strip.
   Only the card flexes, and the map lives inside it — so the map's room is
   whatever survives all of these. */
function consoleChrome(vh) {
  const short = vh <= 899;                    /* @media (max-height:899px) */
  return {
    short,
    topbar: 64,                               /* measured on a real capture */
    appPad: 20, gap: 10, consolePad: 14,
    status: 30,
    apps: short ? 58 : 74,
    cardMargin: 16, cardBar: 34,
    ctl: short ? 82 : 104,
  };
}
/* Leaflet needs a real box. .map-wrap's own floor is 120px (90px on short
   viewports); anything at or under that means the map is a sliver. */
const MIN_MAP = 130;

/* Below this a console is not a game any more, it is a strip. The card's own
   container query switches to the stacked (map-over-readouts) form at 620px,
   so anything under that is already the compact form — but under ~420px even
   that has nowhere to put a map. */
const MIN_CONSOLE = 420;

DEVICES.forEach((d) => {
  const wing = wingAt(d.vw);
  let tier, consoleW;
  if (d.vw <= STACK) {
    tier = 'stacked';
    consoleW = d.vw - 14;                 /* .app padding both sides */
  } else if (d.vw <= 1499) {
    tier = '2-col';
    consoleW = d.vw - wing - 8 - 14;      /* wing + gap + .app padding */
  } else {
    tier = '3-col';
    consoleW = d.vw - 2 * wing - 20 - 20;
  }
  /* The floor only means something where a WING is taking width. A stacked
     console IS the viewport, so a 390px phone is correct at 376px and
     asserting otherwise would just be asserting that phones are small. */
  const ok = tier === 'stacked' ? consoleW > 0 : consoleW >= MIN_CONSOLE;
  check(`${d.name} ${d.panel} -> ${tier}, console ${Math.round(consoleW)}px wide`,
    ok,
    `only ${Math.round(consoleW)}px of console beside a ${wing}px wing — ` +
    'the sidebar is wider than the game; this viewport needs to stack');

  /* ---- and the vertical half, which the width check cannot see ---- */
  const c = consoleChrome(d.vh);
  let mapH;
  if (tier === 'stacked') {
    /* The console is height:auto here and the map takes a hard 38svh, so it
       is bounded by construction; .ops scrolls for the rest. */
    mapH = Math.round(d.vh * 0.38);
  } else {
    mapH = d.vh - c.topbar - c.appPad - c.gap - c.consolePad
             - c.status - c.apps - c.cardMargin - c.cardBar - c.ctl;
  }
  check(`${d.name} ${d.panel} -> map gets ${Math.round(mapH)}px of height` +
        (c.short ? ' (short-viewport tier active)' : ''),
    mapH >= MIN_MAP,
    `only ${Math.round(mapH)}px left for the map after the console's fixed ` +
    'rows — status, nav ring, card bar and control strip');
});

/* The specific regression, pinned: iPad Mini portrait must stack, not sit in
   the two-column tier. 768 is only 8px above the old 760 breakpoint, so this
   is exactly the kind of boundary that gets re-broken by a "tidy up the
   breakpoints" change. */
/* The short-viewport tier has to exist, because the G9 sits near its edge
   and it is what buys back 22px of control strip and 16px of nav ring. */
check('a max-height tier exists for short/ultrawide panels',
  /@media \(max-height:\d+px\)/.test(SRC));

check('iPad Mini portrait (768px) stacks rather than splitting',
  768 <= STACK, `stack breakpoint is ${STACK}px — 768px falls into the two-column tier`);

/* And the stacked tiers must be able to scroll, or their content is not
   merely below the fold but unreachable (html,body are overflow:hidden). */
const stackBlocks = BLOCKS.filter(stacksIn);
check(`every stacking tier makes .ops scrollable (${stackBlocks.length} found)`,
  stackBlocks.length > 0 && stackBlocks.every((b) => /\.ops\{[^}]*overflow-y:auto/.test(b.body)),
  'html,body are overflow:hidden — a stacked column that cannot scroll is clipped, not scrollable');

/* A stacked console is height:auto, so the activity list has no definite
   parent height and must be capped or it grows without bound. */
check('every stacking tier caps .t-live',
  stackBlocks.length > 0 && stackBlocks.every((b) => /\.t-live\{[^}]*max-height/.test(b.body)),
  '.console is height:auto when stacked, so .t-live flex:1 resolves against nothing');

console.log(failures ? `\n${failures} failure(s)` : '\nall good');
process.exit(failures ? 1 : 0);

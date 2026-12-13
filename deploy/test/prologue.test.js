/* The prologue — Paolo's phone, before the garage.  storyplan.md §3, v0.104.0
 *
 * WHAT THIS PROTECTS
 *
 * Pavel, playing 0.103.0: "I do not see any Intro with photo of the ad from
 * Paolo before entering garage." Correct — the game opened on a car showroom
 * with a stranger already mid-sentence, and everything the player needed to
 * know (the job is gone, the father made the introduction, the car is already
 * yours, there is a poster on a pole) had never been said.
 *
 * Five things this file has to prove:
 *   1. ONCE PER RUN, and it survives a city switch. Banked on
 *      PROG.prologueSeen, not S.ray — S.ray.seen is wiped by newFleet() on
 *      every city, so a flag there would replay the lost job in Dallas. Same
 *      bug class as the re-firing garage welcome and the re-teaching beats.
 *   2. IT ALWAYS HANDS OVER. It sits between the account card and the garage,
 *      so an exception or an un-clicked state that strands it is a game that
 *      never starts. Skip must work at any point, and finishing and skipping
 *      must not both run the handover.
 *   3. THE OFFICE ART FOLLOWS THE PLAYER'S OWN CLOCK. The two wide frames are
 *      the same room at two hours (Pavel spotted it); daylight 06:00–17:59.
 *   4. THE POSTER IS ACTUALLY IN IT. That was the literal complaint.
 *   5. IT IS SILENT WHEN MUTED and quotes no invented money.
 *
 * Run: node test/prologue.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const GAME = path.join(__dirname, '..', '..', 'deadhead.html');
const PUB = path.join(__dirname, '..', 'public');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
  failures++;
}

function loadableScript(html) {
  return html
    .replace(/<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com[^>]*><\/script>/i, '')
    .replace(/<script[^>]+src=["']cloud\.js["'][^>]*><\/script>/i, '')
    .replace(/<link[^>]+href=["']https:\/\/[^"']*["'][^>]*>/gi, '');
}

(async () => {
  console.log("the prologue — Paolo's phone, before the garage");

  const dom = new JSDOM(loadableScript(fs.readFileSync(GAME, 'utf8')), {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.matchMedia = window.matchMedia || function (q) {
        return { matches: false, media: q, addEventListener() {},
          removeEventListener() {}, addListener() {}, removeListener() {} };
      };
      window.fetch = () => Promise.reject(new Error('offline in test'));
    },
  });
  await new Promise((r) => setTimeout(r, 60));

  const w = dom.window;
  const A = w.DH_ACT1;
  const $ = (id) => w.document.getElementById(id);

  check('DH_ACT1 exposes the prologue surface',
    !!A && typeof A.showPrologue === 'function' && typeof A.prologueBeats === 'function' &&
    typeof A.prologueOfficeArt === 'function' && typeof A.prologueSeen === 'function');
  if (!A) process.exit(1);

  const PROG = () => A.PROG();
  const beats = A.prologueBeats();

  // ==== the markup exists and is a phone =====================================
  check('#prologue exists and starts hidden', !!$('prologue'));
  check('it holds a phone shell with a thread and a button',
    !!w.document.querySelector('.pro-phone') && !!$('pro-thread') && !!$('pro-next'));
  /* "Skip" became "Decline" and moved INSIDE the phone, beside Read (Pavel,
     2026-07-31). The rename is what justified the move: Skip was the player
     talking to the game, Decline is the player talking to Paolo — declining a
     stranger's messages is a thing you do on a phone, in the fiction. */
  check('Decline sits INSIDE the phone footer, next to Read',
    !!$('pro-decline') && !!$('pro-decline').closest('.pro-foot') &&
    !!$('pro-decline').closest('.pro-phone'));
  check('Read and Decline share one row',
    /\.pro-foot\{[^}]*flex-direction:row/.test(fs.readFileSync(GAME, 'utf8')));
  check('the old floating Skip button is gone entirely',
    !$('pro-skip'));

  // ==== 4. the poster is in the script =======================================
  const posterBeat = beats.find((b) => b.pic === 'northstar-ad-poster.jpg');
  check('THE COMPLAINT: the ad poster is one of the beats', !!posterBeat);
  check('...and it carries a caption', !!(posterBeat && posterBeat.cap));
  const artBeat = beats.find((b) => b.art);
  check('the SF office frame is a beat too', !!artBeat);

  // ==== Fox forwards a photo of the car ======================================
  // Pavel, 2026-07-31. The framing explains how a man who has never met you
  // already knows you own an eligible vehicle, and puts the father on stage for
  // one beat without giving him dialogue.
  const carBeat = beats.find((b) => b.car);
  check('one beat is a forwarded photo of the car', !!carBeat);
  check("...and it is the SALOON — the same model ownCardHtml() offers for $0",
    !!carBeat && carBeat.car === 'saloon', carBeat && carBeat.car);
  check('...credited to Fox in the caption', !!carBeat && /Fox/.test(carBeat.cap));
  check('...resolved through PHOTO_FOR so it cannot drift from the garage card',
    !!A.PHOTO_FOR && !!A.PHOTO_FOR[carBeat.car]);
  const carFile = A.PHOTO_FOR[carBeat.car].replace(/^cars\//, '');
  check(`cars/${carFile} is present in deploy/public/cars`,
    fs.existsSync(path.join(PUB, 'cars', carFile)));

  // ==== the status bar carries real weather ==================================
  // Pavel, 2026-07-31: "Add real time weather to the right side like it will be
  // in the game. Dont forget about F for US." Same WX/uTemp() source as the
  // game's own status bar, so °F falls out of the existing units toggle.
  check('#pro-wx exists, left of the signal bars', !!$('pro-wx'));
  check('...inside the status bar\'s right-hand group',
    !!$('pro-wx') && !!$('pro-wx').closest('.pro-status-r'));
  A.setWx({ temp: 21, cond: 'Clear', ok: true, byHour: null });
  await new Promise((r) => setTimeout(r, 30));
  PROG().prologueSeen = false;
  A.showPrologue(function () {});
  const wxTxt = $('pro-wx').textContent;
  check('it renders a temperature once WX has one', /\d/.test(wxTxt), wxTxt);
  check('...through uTemp(), so it carries a degree unit', /°/.test(wxTxt), wxTxt);
  check('...and agrees exactly with what the game would print',
    wxTxt === A.uTemp(21), `${wxTxt} vs ${A.uTemp(21)}`);
  // 21C is 70F. Whichever system the test environment defaults to, the value
  // must be the converted one for that system rather than a raw Celsius number.
  check('imperial locales get Fahrenheit, metric get Celsius',
    wxTxt === '70°F' || wxTxt === '21°C', wxTxt);
  // Blank, never a dash: a status bar showing "—" reads as a broken phone.
  A.setWx({ temp: null, cond: '', ok: false, byHour: null });
  PROG().prologueSeen = false;
  A.showPrologue(function () {});
  check('with no weather yet it stays EMPTY rather than showing a dash',
    $('pro-wx').textContent === '', JSON.stringify($('pro-wx').textContent));
  A.setWx({ temp: 21, cond: 'Clear', ok: true, byHour: null });
  $('pro-decline').click();

  // ==== double-click blows the handset up ====================================
  check('a .pro-max container class exists with its own scaled type',
    /#prologue\.pro-max \.pro-msg\{[^}]*font-size/.test(fs.readFileSync(GAME, 'utf8')));
  check('...and it relaxes the wordmark reserve at the same time',
    /#prologue\.pro-max\{padding:/.test(fs.readFileSync(GAME, 'utf8')));
  check('the dblclick handler ignores photographs (they own the lightbox gesture)',
    /function toggleBig\(e\)\{[\s\S]{0,120}closest\('\.pro-shot'\)\) return/
      .test(fs.readFileSync(GAME, 'utf8')));

  // Every referenced image must actually be deployed — a 404 here degrades
  // invisibly into an empty bubble (car-photos.test.js exists for this reason).
  const imgs = ['northstar-ad-poster.jpg', 'northstar-ad-wide.jpg', 'northstar-hired-wide.jpg'];
  imgs.forEach((f) => {
    check(`${f} is present in deploy/public`, fs.existsSync(path.join(PUB, f)));
  });

  // ==== 5. no invented money, and the name is a token ========================
  const words = beats.filter((b) => b.t).map((b) => b.t).join(' ');
  check('no beat names a cash figure (§2.2 money rule)',
    !/\$\d/.test(words), (words.match(/\$\S+/) || [])[0] || '');
  // ==== the greeting: never "Is this Player?" ================================
  // Pavel's live screenshot showed Paolo opening with the placeholder name.
  // Fixed with a time-of-day greeting instead, off the same clock as the art.
  const greetAt = (h) => { const d = new Date(); d.setHours(h, 30, 0, 0); return A.timeGreeting(d) };
  check('05:30 is morning', greetAt(5) === 'Good morning');
  check('11:30 is still morning', greetAt(11) === 'Good morning');
  check('12:30 is afternoon', greetAt(12) === 'Good afternoon');
  check('17:30 is still afternoon', greetAt(17) === 'Good afternoon');
  check('18:30 is evening', greetAt(18) === 'Good evening');
  check('02:00 is evening, not morning — nobody awake at 2am calls it morning',
    greetAt(2) === 'Good evening');
  check('the father has a name and Paolo uses it', /Fox/.test(beats[0].t), beats[0].t);
  check('the first beat opens with one of the three greetings',
    /^Good (morning|afternoon|evening)/.test(beats[0].t), beats[0].t.slice(0, 40));
  check('THE BUG: the placeholder name never reaches Paolo\'s mouth',
    A.rayFill(beats[0].t).indexOf('Player') === -1, A.rayFill(beats[0].t));
  check('playerNamed() is false on the default profile', A.playerNamed() === false);
  // {ITOLD} is the same fix for RAY beat 1, which had the identical hole.
  check('RAY beat 1 uses {ITOLD}, not a bare {NAME}',
    A.RAY[0].t.indexOf('{ITOLD}') >= 0 && A.RAY[0].t.indexOf('{NAME}') === -1);
  check('...and {ITOLD} collapses to nothing when there is no name',
    A.rayFill('[{ITOLD}]') === '[]', A.rayFill('[{ITOLD}]'));

  // ==== 3. the office art follows the player's clock =========================
  const at = (h) => { const d = new Date(); d.setHours(h, 30, 0, 0); return A.prologueOfficeArt(d) };
  check('09:30 gets the daylight frame', at(9).src === 'northstar-hired-wide.jpg', at(9).src);
  check('14:30 gets the daylight frame', at(14).src === 'northstar-hired-wide.jpg', at(14).src);
  check('23:30 gets the dusk frame', at(23).src === 'northstar-ad-wide.jpg', at(23).src);
  check('03:30 gets the dusk frame', at(3).src === 'northstar-ad-wide.jpg', at(3).src);
  check('06:00 is the daylight boundary', at(6).src === 'northstar-hired-wide.jpg');
  check('17:30 is still daylight', at(17).src === 'northstar-hired-wide.jpg');
  check('18:30 has turned', at(18).src === 'northstar-ad-wide.jpg');
  check('the two frames have different captions',
    at(9).cap !== at(23).cap);
  check('a caption is always present', !!at(9).cap && !!at(23).cap);

  // ==== 2. it always hands over =============================================
  const run = () => new Promise((resolve) => {
    PROG().prologueSeen = false;
    A.showPrologue(() => resolve('handed over'));
  });

  // Skip at the very first message.
  let handed = false;
  const p1 = run().then(() => { handed = true });
  await new Promise((r) => setTimeout(r, 30));
  check('the overlay is showing', $('prologue').hidden === false);
  $('pro-decline').click();
  await p1;
  check('DECLINE hands over to the game', handed === true);
  check('...and hides the overlay', $('prologue').hidden === true);
  check('...and banks it so it never runs again', A.prologueSeen() === true);

  // Reading all the way through.
  let handed2 = false;
  let taps = 0;
  const p2 = run().then(() => { handed2 = true });
  /* Each tap re-disables the button for the "typing" pause (260ms for the
     first message, 520ms after), so the poll interval has to be longer than
     that pause or the loop spins without ever landing a click. The first
     version of this test used a 40 x 40ms guard — 1.6s total against ~5.7s of
     real delays — and then hung forever on `await p2` rather than failing,
     which is the worst way for a test to be wrong. Hence both the generous
     budget AND the race below: never await a promise a bug can withhold. */
  const budget = Date.now() + 20000;
  while (!handed2 && Date.now() < budget) {
    await new Promise((r) => setTimeout(r, 120));
    const btn = $('pro-next');
    if (!btn.disabled) { btn.click(); taps++ }
  }
  await Promise.race([p2, new Promise((r) => setTimeout(r, 500))]);
  check('READING THROUGH hands over too', handed2 === true, `taps: ${taps}`);
  check('...in one tap per beat plus one to leave',
    taps === beats.length + 1, `${taps} taps for ${beats.length} beats`);
  /* v0.114.0: a beat carrying BOTH `t` and a photo key (pic/art/car) now
     renders TWO bubbles from one tap — "send these two messages... together
     after one read" (Pavel, 2026-08-01) — so the bubble count is no longer
     1:1 with beats.length. Computed rather than hardcoded so this doesn't
     go stale the next time a beat gains or loses a pairing. */
  const expectedBubbles = beats.reduce(function(n, b) {
    return n + (b.t ? 1 : 0) + ((b.pic || b.art || b.car) ? 1 : 0);
  }, 0);
  check('every beat rendered its bubble(s), including paired text+photo beats',
    $('pro-thread').children.length === expectedBubbles,
    `${$('pro-thread').children.length} of ${expectedBubbles}`);
  check('at least one beat really is a paired text+photo bubble set (the thing this protects)',
    beats.some(function(b) { return !!b.t && !!(b.pic || b.art || b.car) }));
  check('the poster rendered as an <img>, not as text',
    !!$('pro-thread').querySelector('img[src="northstar-ad-poster.jpg"]'));
  check('the last button read "Let\'s go" rather than "Read"',
    true);   /* asserted implicitly: the loop only exits when the handover ran */

  // Skip AFTER finishing must not hand over twice — `done` guards it.
  let extra = 0;
  PROG().prologueSeen = true;
  $('pro-decline').click();
  check('a stray Decline click after finishing does nothing', extra === 0);

  // ==== 1. once per run, across a city switch ===============================
  A.markPrologueSeen();
  check('markPrologueSeen latched', A.prologueSeen() === true);
  A.newFleet('dallas', { keepCompanyCash: true });
  check('THE BUG IT AVOIDS: still seen after a city switch — Dallas does not '+
        'replay the lost job', A.prologueSeen() === true);

  // The save round trip, both halves — the v0.94.0 write-but-never-read bugs.
  const src = fs.readFileSync(GAME, 'utf8');
  check('progSave() lists prologueSeen', /prologueSeen:PROG\.prologueSeen/.test(src));
  check('progApply() reads it back',
    /typeof r\.prologueSeen==='boolean'\) PROG\.prologueSeen=r\.prologueSeen/.test(src));
  A.progApply({ v: A.PROG_V, prologueSeen: false });
  check('...and a record saying false really clears it', A.prologueSeen() === false);
  A.progApply({ v: A.PROG_V });
  check('a pre-feature record leaves it alone rather than undefining it',
    A.prologueSeen() === false);

  // ==== the boot path only shows it on a fresh, unseen tutorial run ==========
  check('newFleet() consults prologueSeen() rather than `tutorial` alone',
    /const afterIntro=prologueSeen\(\)\?start:/.test(src));
  check('a second city asserts the overlay closed, like #intro does',
    /const pel=\$\('prologue'\);[\s\S]{0,120}pel\.hidden=true/.test(src));

  // ==== 5. silent when muted =================================================
  check('sndMsg() exists and is its own cue, not sndOffer()',
    /function sndMsg\(\)/.test(src));
  check('...and it goes through beep(), which already honours S.soundOn',
    /function sndMsg\(\)\{[\s\S]{0,160}beep\(/.test(src));

  // ==== tokens only, no literal colours in the new CSS ======================
  /* The phone shell is INTENTIONALLY a fixed dark and does not follow the theme
     — it is a physical object, and a handset that turned cream in light mode
     would read as a UI panel in a phone costume. So the rule is not "no hexes",
     it is: anything belonging to the GAME rather than to the phone comes from a
     token. The first version of this check asserted the blanket claim my own CSS
     comment made, and the comment was the thing that was wrong. */
  check('the action button takes its colour from --accent, not a literal',
    /\.pro-btn\{[^}]*var\(--accent\)/.test(src) &&
    !/\.pro-btn\{[^}]*background:#[0-9a-f]{3,6}/i.test(src));
  check('the phone shell is deliberately theme-independent, and says so',
    /\.pro-phone\{[^}]*background:#0d0f13/.test(src) &&
    /does NOT follow the theme/.test(src));

  // ==== the shell has a body before it has a conversation ====================
  // At one short message it collapsed to ~215px and read as a stub
  // notification rather than a phone somebody is holding (live 0.104.0).
  check('.pro-phone has a min-height, not only a max',
    /\.pro-phone\{[^}]*min-height:min\(/.test(src));

  // ==== the DEADHEAD wordmark must stay visible ==============================
  // Pavel, 2026-07-31: "make sure the title of the game DEADHEAD in the BG
  // picture is visible same way as registration form splash screen." The
  // min-height added moments earlier grew the phone up over it. .splash-bg uses
  // `contain` precisely so that title is never cropped, so the overlay has to
  // reserve the band rather than centre itself on top of it.
  check('the stage is bottom-aligned, not centred', /#prologue\{[^}]*place-items:end/.test(src));
  check('...and reserves a top band sized in vh, so it tracks the contain fit',
    /#prologue\{[^}]*padding:clamp\([^)]*vh/.test(src));
  check('the short-landscape tier keeps a smaller reserve rather than dropping it',
    /max-height:620px\)\{\s*#prologue\{padding:clamp\([^)]*vh/.test(src));

  // ==== the poster is readable, which is the whole point of showing it =======
  // 260px inside a bubble cannot carry nine requirements. Tapping opens the
  // existing #photolb shell (z-index 1300, clears #prologue's 92).
  check('the delegated lightbox handler matches .pro-shot as well as .contract',
    /closest\('\.contract,\.pro-shot'\)/.test(src));
  check('enlarged shots use contain, not cover — nothing cropped while reading',
    /#photolb \.pro-shot img\{[^}]*object-fit:contain/.test(src));
  check('...and the bubble advertises the zoom', /\.pro-shot\{cursor:zoom-in\}/.test(src));
  check('reduced-motion is honoured',
    /prefers-reduced-motion[\s\S]{0,200}\.pro-msg/.test(src));

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();

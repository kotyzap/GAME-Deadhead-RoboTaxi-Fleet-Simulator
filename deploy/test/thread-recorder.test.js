/* Paolo's thread — the message history, and the two persistence bugs found
 * while building it.
 *
 * WHAT THIS PROTECTS
 *
 * Before v0.94.0 Paolo's card was write-once-then-gone: #ray-text was
 * overwritten by the next card and the old message existed nowhere. The
 * Messages panel LOOKED like a history but was reconstructed from
 * S.ray.seen, so it only ever held the 15 scripted beats — the job ad, the
 * rejection letter, the interview, city unlocks, the garage welcome and
 * every piece of advice all vanished the instant they were dismissed.
 *
 * Three classes of failure are guarded here:
 *
 *   1. A card that forgets to record. rayRecord() is called explicitly by
 *      each card function (it can't live inside rayPause(), which
 *      early-returns when a card is already open — chained cards like
 *      appoffer1 -> appoffer2 would go unrecorded). Explicit call sites rot:
 *      a new card added later would simply be missing from the history, and
 *      nothing would look broken. Hence the source-count assertion below.
 *
 *   2. The thread not surviving a city switch. It lives on PROG, not S,
 *      precisely because newFleet() rebuilds S.ray.seen to [] on every city
 *      (by design — see deadhead_garage_welcome_2026_07, where that reset
 *      caused a real bug). A conversation that forgets itself when you open
 *      Dallas is not a conversation.
 *
 *   3. PROG fields written but never actually saved. Found while wiring this
 *      up, and BOTH were real, shipped bugs from earlier the same day:
 *      progSave()'s payload literal listed neither compPromoUsed (v0.90.0)
 *      nor garageWelcomed (v0.91.0), and progApply() read neither back. Their
 *      mark* functions dutifully called progSave() and the values died one
 *      layer down. Consequences: the garage welcome re-fired on every reload,
 *      and the one-shot competency-promo door REOPENED — a discounted car,
 *      buyable again and again by reloading. Same shape as the cloud
 *      slot-whitelist bug (deadhead_cloud_save_slots_2026_07).
 *
 * Run: node test/thread-recorder.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const GAME = path.join(__dirname, '..', '..', 'deadhead.html');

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
  console.log("Paolo's thread (the Messages history)");

  const src = fs.readFileSync(GAME, 'utf8');

  // ==== 1. the rot-guard: every card function records ========================
  // Count the functions that open a card (each sets S.ray.cur and then calls
  // rayPause() as its last act) against the number of rayRecord() call sites.
  // rayPause() is also called by openDodge(), which adopts an existing pause
  // rather than opening a card, so the counts are compared as ">=" from the
  // record side after excluding that one.
  const pauseCalls = (src.match(/^\s*rayPause\(\);/gm) || []).length;
  const recordCalls = (src.match(/^\s*rayRecord\(\);/gm) || []).length;
  check('every card that pauses the clock also records itself',
    recordCalls >= pauseCalls,
    `${recordCalls} rayRecord() vs ${pauseCalls} rayPause() call sites — a new card was probably added without recording`);
  check('rayRecord() is NOT called from inside rayPause() (chained cards would be lost)',
    !/function rayPause\(\)\{[^}]*rayRecord/.test(src));
  check('the three close paths end the current message',
    (src.match(/^\s*rayRecordEnd\(\);/gm) || []).length >= 3);

  // ==== 2. progSave() actually carries the fields ============================
  const save = (src.match(/function progSave\(\)\{[\s\S]*?\n\}/) || [''])[0];
  check('progSave() found', save.length > 0);
  ['thread', 'compPromoUsed', 'garageWelcomed', 'app', 'promoUsed'].forEach((f) => {
    check(`progSave() writes PROG.${f}`, save.indexOf(f + ':PROG.' + f) >= 0);
  });
  const apply = (src.match(/function progApply\(r\)\{[\s\S]*?\n\}/) || [''])[0];
  ['thread', 'compPromoUsed', 'garageWelcomed'].forEach((f) => {
    check(`progApply() reads r.${f} back`, apply.indexOf('r.' + f) >= 0);
  });

  // ==== boot =================================================================
  const dom = new JSDOM(loadableScript(src), {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.matchMedia = window.matchMedia || function (q) {
        return { matches: false, media: q, addEventListener() {},
          removeEventListener() {}, addListener() {}, removeListener() {} };
      };
      window.fetch = () => Promise.reject(new Error('offline in test'));
      window.confirm = () => true;
    },
  });
  await new Promise((r) => setTimeout(r, 60));

  const w = dom.window, A = w.DH_ACT1, S = w.DH;
  const $ = (id) => w.document.getElementById(id);
  check('DH_ACT1 exposes the thread surface',
    !!A && typeof A.rayRecord === 'function' && typeof A.renderThread === 'function');
  if (!A) process.exit(1);

  A.newFleet('austin');
  S.ray.skipped = false; S.ray.guided = false; S.ray.day1Done = true;
  A.PROG().thread = [];

  // ==== 3. a card records what the player actually saw =======================
  // rayShow(2) fills {FLOOR} live; the recorded copy must hold the FILLED
  // text, not the raw template — the Messages panel shipped that exact bug
  // once (raw {NAME}/{CASH} on screen, Pavel's screenshot 2026-07-30).
  A.rayShow(2);
  const th = A.PROG().thread;
  check('showing a beat appends exactly one message', th.length === 1, String(th.length));
  check('the recorded text is the FILLED text, not the raw template',
    th[0].html.indexOf('{FLOOR}') === -1 && th[0].html.length > 10, th[0].html.slice(0, 60));
  check('it matches what is on the card verbatim',
    th[0].html === $('ray-text').innerHTML);
  check('the beat is tagged by number', th[0].cur === 'beat2', th[0].cur);
  check('it carries a real wall-clock timestamp',
    typeof th[0].t === 'number' && th[0].t > 1e12);

  // ==== 4. re-recording the SAME card updates, does not duplicate ============
  // rayCityUnlocked() appends a promo sentence to a card already on screen and
  // records again; that must read as one message, edited — not two.
  $('ray-text').innerHTML += ' EXTRA';
  A.rayRecord();
  check('re-recording the same open card does not add a second message',
    A.PROG().thread.length === 1, String(A.PROG().thread.length));
  check('...it updates the stored text instead',
    A.PROG().thread[0].html.indexOf('EXTRA') >= 0);

  // ==== 5. a NEW card is a new message ======================================
  A.rayDismiss();
  A.rayShow(3);
  check('a different card appends a second message', A.PROG().thread.length === 2);
  check('the two messages have different ids',
    A.PROG().thread[0].id !== A.PROG().thread[1].id);
  A.rayDismiss();

  // ==== 6. pictures are recorded, and reachable afterwards ==================
  A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false, invited: false };
  A.rayAppOffer1 ? A.rayAppOffer1() : null;
  if (typeof A.rayAppOffer1 === 'function') {
    const withPic = A.PROG().thread[A.PROG().thread.length - 1];
    check('a card with a photo records the image src',
      !!withPic.img && /northstar-ad-poster/.test(withPic.img), withPic.img);
    check('...and its caption', typeof withPic.cap === 'string');
    A.rayDismiss();
  }

  // ==== 7. the thread SURVIVES a city switch (the whole reason it's on PROG) =
  // Asserted as "the earlier messages are still there", NOT as an unchanged
  // count: arriving in a new city can legitimately make Paolo say something
  // (that is the point of the garage welcome), so the thread is allowed to
  // GROW here. What must never happen is it being cleared or rebuilt.
  const before = A.PROG().thread.slice();
  A.newFleet('dallas', { keepCompanyCash: true });
  check('S.ray.seen is wiped by the new city (unchanged, by design)',
    S.ray.seen.length === 0);
  const after = A.PROG().thread;
  check('...but the thread is NOT — the conversation continues',
    after.length >= before.length, `${after.length} vs ${before.length}`);
  check('...and every message from the previous city is still there, in order',
    before.every((m, i) => after[i] && after[i].id === m.id && after[i].html === m.html));

  // ==== 8. the cap holds ====================================================
  const max = A.THREAD_MAX;
  check('THREAD_MAX is a sane, bounded number',
    typeof max === 'number' && max > 0 && max <= 200, String(max));
  for (let i = 0; i < max + 12; i++) {
    S.ray.cur = 'advice';
    $('ray-text').innerHTML = 'msg ' + i;
    A.rayRecordEnd();
    A.rayRecord();
  }
  check('the thread never grows past THREAD_MAX (it rides in a cloud slot)',
    A.PROG().thread.length === max, String(A.PROG().thread.length));
  check('...and it is the OLDEST that fall off, newest kept',
    A.PROG().thread[A.PROG().thread.length - 1].html === 'msg ' + (max + 11));

  // ==== 9. the panel renders a real thread ==================================
  A.renderThread();
  const list = $('msg-list');
  check('the Messages panel renders one row per message',
    list.querySelectorAll('.th-row').length === A.PROG().thread.length);
  check('every row carries Paolo\'s avatar (one voice, whole thread)',
    list.querySelectorAll('.th-row .avatar').length === A.PROG().thread.length);
  check('bubbles use the shared Paolo bubble class',
    list.querySelectorAll('.bubble').length >= A.PROG().thread.length);
  check('each message shows a time', list.querySelectorAll('.th-time').length > 0);
  check('a day separator is rendered', list.querySelectorAll('.th-day').length > 0);
  check('the panel tag counts the thread, not just the scripted beats',
    ($('msg-tag').textContent || '') !== '0');
  check('the old numbered "Ray · N of 15" label is gone',
    list.innerHTML.indexOf('Ray &middot;') === -1 && list.innerHTML.indexOf('Ray ·') === -1);

  // empty state
  A.PROG().thread = [];
  A.renderThread();
  check('an empty thread says so rather than rendering nothing',
    /No messages yet/.test(list.innerHTML));

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();

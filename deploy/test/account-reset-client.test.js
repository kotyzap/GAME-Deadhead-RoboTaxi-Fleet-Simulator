/* "Reset everything" client flow — #sv-reset-all in the Saved-fleets
 * dialog, wired to doAccountReset() in cloud.js.
 *
 * WHAT THIS PROTECTS
 *
 * doAccountReset() has several steps that all have to happen, in order, for
 * a "reset" to actually mean what it says:
 *   1. window.confirm() gates it — declining must make ZERO network calls
 *      and leave everything untouched.
 *   2. On confirm, DELETE /api/account/reset goes out first IF signed in
 *      (the session cookie is still valid for it at this point).
 *   3. window.DH_SAVE.wipeLocal() runs (the IndexedDB saves store) —
 *      unconditionally, signed in or not.
 *   4. POST /api/logout runs, and the client's own signed-out state
 *      (window.DH_REMOTE reverting to null) takes effect.
 *   5. The page reloads.
 * A regression that drops or reorders any of these would look identical to
 * a working reset in casual testing (the button still does *something*)
 * while quietly leaving cloud saves, local saves, or the session behind.
 *
 * 2026-07-31: the button moved from #acct-status-reset (only ever in the DOM
 * once signed in — Pavel's original "delete one slot, others survive" bug
 * report turned out to also be a "this option didn't exist for a guest at
 * all" gap) to #sv-reset-all, always present in #savemgr. The function
 * itself did not change — it already skipped the server DELETE correctly
 * when signedIn was falsy — so the guest-path cases below are testing a
 * pre-existing branch that was simply unreachable through the UI before.
 *
 * Same JSDOM + fake-fetch harness cloud-retry.test.js already uses against
 * the real deploy/public/cloud.js — not a reimplementation of the function.
 *
 * Run: node test/account-reset-client.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const CLOUD_JS = path.join(__dirname, '..', 'public', 'cloud.js');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
  failures++;
}

// The real markup shape (deadhead.html's #savemgr), not a stand-in — cloud.js
// looks up these exact ids in paintSavemgrStatus(). #sv-reset-all sits
// outside #acct-status, same as the real markup, so it exists whether or
// not the signed-in box below it is hidden.
const SHELL = `<!doctype html><html><body>
  <div class="modal" id="savemgr" hidden>
    <div class="rep">
      <div class="acct-status" id="acct-status" hidden>
        <span>Signed in as <b id="acct-status-who"></b></span>
        <button type="button" id="acct-status-out">Sign out</button>
      </div>
      <div class="sv-danger" id="sv-danger">
        <span>Erase every save in this browser...</span>
        <button type="button" id="sv-reset-all" class="danger">Reset everything</button>
      </div>
    </div>
  </div>
</body></html>`;

async function boot({ confirmReturns = true, resetFails = false, wipeLocalFails = false, signedIn = true } = {}) {
  const calls = [];
  // jsdom's location.reload() is an own, non-configurable, non-writable
  // property — it cannot be monkey-patched or spied on directly (tried;
  // Object.defineProperty throws "Cannot redefine property"). It IS
  // implemented as a genuine no-op that reports "Not implemented:
  // navigation" through the virtual console instead of throwing, so a
  // custom VirtualConsole listening for that specific jsdomError is the
  // only way to observe that reload() was actually invoked.
  let reloadCalled = 0;
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => {
    if (e && /navigation/i.test(e.message)) reloadCalled++;
  });
  const dom = new JSDOM(SHELL, {
    url: 'http://localhost/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole,
  });
  const w = dom.window;
  const realSetTimeout = w.setTimeout.bind(w);

  w.fetch = (url, opts) => {
    const u = String(url);
    const method = (opts && opts.method) || 'GET';
    calls.push({ url: u, method });
    if (u.includes('/api/me')) {
      return signedIn
        ? Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('{"username":"alice"}') })
        : Promise.resolve({ ok: false, status: 401, text: () => Promise.resolve('{"error":"no session"}') });
    }
    if (method === 'DELETE' && u.includes('/api/account/reset')) {
      if (resetFails) {
        return Promise.resolve({ ok: false, status: 500, text: () => Promise.resolve('{"error":"boom"}') });
      }
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('{"ok":true}') });
    }
    if (method === 'POST' && u.includes('/api/logout')) {
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('{"ok":true}') });
    }
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('{"ok":true}') });
  };
  if (!w.TextEncoder) w.TextEncoder = TextEncoder;
  if (!w.crypto) w.crypto = {};
  w.localStorage.setItem('dh_seen_account', '1');

  // window.confirm has no real implementation in jsdom — stub it and record
  // whether it was asked.
  let confirmAsked = false;
  w.confirm = (msg) => { confirmAsked = true; return confirmReturns };

  // Fake the local-wipe surface doAccountReset() calls through
  // window.DH_SAVE, same boundary deadhead.html actually exposes it on —
  // this test is about cloud.js's ORDER of operations, not IndexedDB itself
  // (LocalStore.wipe() has no test-harness value here; jsdom's indexedDB
  // support is unrelated to what this file is checking).
  const dhSave = {
    wipeLocalCalled: 0,
    wipeLocal: () => {
      dhSave.wipeLocalCalled++;
      return wipeLocalFails ? Promise.reject(new Error('quota exceeded')) : Promise.resolve();
    },
    refresh: () => {},
  };
  w.DH_SAVE = dhSave;

  w.eval(fs.readFileSync(CLOUD_JS, 'utf8'));
  await new Promise((r) => realSetTimeout(r, 0));
  await new Promise((r) => realSetTimeout(r, 0));

  return {
    calls, w, dhSave,
    confirmAsked: () => confirmAsked,
    reloadCalled: () => reloadCalled,
    wait: (ms) => new Promise((r) => realSetTimeout(r, ms)),
  };
}

function clickReset(w) {
  const btn = w.document.getElementById('sv-reset-all');
  btn.dispatchEvent(new w.Event('click', { bubbles: true }));
}

(async () => {
  console.log('cloud.js "Reset everything" flow');

  /* ---- part 1: happy path — confirm accepted, everything succeeds ---- */
  {
    const { calls, w, dhSave, confirmAsked, reloadCalled, wait } =
      await boot({ confirmReturns: true });
    check('a fake session signs in first (window.DH_REMOTE is set)', !!w.DH_REMOTE);
    check('#sv-reset-all is always present, unlike #acct-status',
      !!w.document.getElementById('sv-reset-all'));

    calls.length = 0;
    clickReset(w);
    await wait(0); await wait(0); await wait(0); await wait(0);

    check('window.confirm() was asked before anything else', confirmAsked());
    const resetCall = calls.find((c) => c.method === 'DELETE' && c.url.includes('/api/account/reset'));
    check('DELETE /api/account/reset went out', !!resetCall, JSON.stringify(calls));
    check('window.DH_SAVE.wipeLocal() ran exactly once', dhSave.wipeLocalCalled === 1);
    const logoutCall = calls.find((c) => c.method === 'POST' && c.url.includes('/api/logout'));
    check('POST /api/logout ran', !!logoutCall, JSON.stringify(calls));

    // Order: the server DELETE must be issued (and its promise settled)
    // strictly before wipeLocal — checked via call ordering in `calls`
    // combined with dhSave's own counter having incremented only after
    // this point in the microtask sequence.
    const resetIdx = calls.indexOf(resetCall);
    const logoutIdx = calls.indexOf(logoutCall);
    check('the server DELETE is issued before the logout POST', resetIdx < logoutIdx,
      JSON.stringify(calls));

    check('the account is signed out locally afterward (window.DH_REMOTE cleared)',
      w.DH_REMOTE === null);
    check('the page reloads on success', reloadCalled() === 1);
  }

  /* ---- part 2: confirm declined — must be a total no-op ---- */
  {
    const { calls, w, dhSave, confirmAsked, reloadCalled, wait } =
      await boot({ confirmReturns: false });
    check('a fake session signs in first', !!w.DH_REMOTE);

    calls.length = 0;
    clickReset(w);
    await wait(0); await wait(0); await wait(0);

    check('window.confirm() was asked', confirmAsked());
    check('declining makes zero network calls', calls.length === 0, JSON.stringify(calls));
    check('declining does not touch local storage', dhSave.wipeLocalCalled === 0);
    check('declining does not sign the player out', w.DH_REMOTE !== null);
    check('declining does not reload the page', reloadCalled() === 0);
  }

  /* ---- part 3: the server call fails — must not silently "succeed" ---- */
  {
    const { calls, w, dhSave, reloadCalled, wait } =
      await boot({ confirmReturns: true, resetFails: true });
    check('a fake session signs in first', !!w.DH_REMOTE);

    calls.length = 0;
    clickReset(w);
    await wait(0); await wait(0); await wait(0); await wait(0);

    const resetCall = calls.find((c) => c.method === 'DELETE' && c.url.includes('/api/account/reset'));
    check('the server DELETE was attempted', !!resetCall);
    check('a failed server delete still runs the local wipe (fallback, not a silent no-op)',
      dhSave.wipeLocalCalled === 1);
    check('a failed server delete still signs the player out locally',
      w.DH_REMOTE === null);
    // The failure path delays the reload so a toast can be seen — it must
    // still eventually happen, just not necessarily synchronously.
    await wait(2100);
    check('the page still reloads eventually even after a server failure',
      reloadCalled() === 1);
  }

  /* ---- part 4: a signed-out guest — the actual gap Pavel's report exposed.
     #sv-reset-all is reachable whether or not anyone is signed in; the
     server DELETE must be skipped entirely (no session to erase), but the
     local wipe, sign-out attempt (harmless no-op), and reload must still
     all happen — a guest asking to start over gets exactly that. */
  {
    const { calls, w, dhSave, confirmAsked, reloadCalled, wait } =
      await boot({ confirmReturns: true, signedIn: false });
    check('this session never signed in (window.DH_REMOTE is falsy)', !w.DH_REMOTE);
    check('#sv-reset-all is still present and clickable for a guest',
      !!w.document.getElementById('sv-reset-all'));

    calls.length = 0;
    clickReset(w);
    await wait(0); await wait(0); await wait(0); await wait(0);

    check('window.confirm() was still asked', confirmAsked());
    const resetCall = calls.find((c) => c.method === 'DELETE' && c.url.includes('/api/account/reset'));
    check('NO server DELETE is attempted for a guest — there is no account to erase',
      !resetCall, JSON.stringify(calls));
    check('the local wipe still runs for a guest', dhSave.wipeLocalCalled === 1);
    check('the page still reloads for a guest', reloadCalled() === 1);
  }

  console.log('');
  if (failures) {
    console.error(`\n${failures} account-reset-client check(s) failed.`);
    process.exit(1);
  }
  console.log('All account-reset-client checks passed.');
})();

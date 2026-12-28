/* MJSR staff sign-in, shared by all portal pages.
   Use: await Staff.ready('portal-id')  then  Staff.pass()  before each request. */
(function () {
  var URL_ = window.STAFF_LOGIN_URL || 'https://script.google.com/macros/s/AKfycbxBmQsEI4P6DQBEgtA5_Bb9uiImNhJzHHkIiFu8sHky-UGYF5EJBJ6nPzCvsJ5LTANEpQ/exec', K = 'mjsr_staff_key', NAME = 'mjsr_staff_name', portal = '', cur = null, busy = null;
  function ls(s, k, v) { try { if (v === undefined) return s.getItem(k) || ''; if (v === null) s.removeItem(k); else s.setItem(k, v); } catch (e) { return ''; } }
  function key() { return ls(sessionStorage, K) || ls(localStorage, K); }
  function save(k, shared, name) { ls(sessionStorage, K, null); ls(localStorage, K, null); ls(shared ? sessionStorage : localStorage, K, k); if (!shared) ls(localStorage, NAME, name); else ls(localStorage, NAME, null); }
  async function call(b) {
    var safe = /^(pass|home|people)$/.test(b.action);     // these may be sent again without harm
    for (var i = 0; ; i++) {
      var c = new AbortController(), t = setTimeout(function (x) { x.abort(); }, safe ? 20000 : 45000, c);   // never wait for ever
      try { var r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b), signal: c.signal }); return JSON.parse(await r.text()); }
      catch (e) {
        if (i === 2 || !safe) return { ok: false, offline: true, error: b.action === 'usecode' ? 'No connection. Please try again. If the code does not work any more, your PIN is already saved: press "Back to sign-in".' : 'No connection. Please check your internet and try again.' };
        await new Promise(function (d) { setTimeout(d, 1000 * (i + 1)); });
      } finally { clearTimeout(t); }
    }
  }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  var box = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:#12263f;font-family:system-ui,sans-serif;overflow:auto';
  var inp = 'width:100%;box-sizing:border-box;padding:12px;margin:4px 0 12px;font-size:18px;border:1px solid #94a3b8;border-radius:8px;color:#0f172a;background:#fff';
  var btn = 'width:100%;padding:13px;border:0;border-radius:8px;background:#0f766e;color:#fff;font-size:16px;font-weight:600;cursor:pointer';
  var link = 'width:100%;padding:12px;border:0;background:none;color:#0f766e;font-size:15px;cursor:pointer';
  function lab(id, t, extra) { return '<label for="' + id + '" style="font-size:14px;color:#334155">' + t + '</label><input id="' + id + '" style="' + inp + '" ' + extra + '>'; }
  function ask(message, mode) {
    return new Promise(function (done) {
      var code = mode === 'code' || mode === 'setup', num = 'type="password" inputmode="numeric" maxlength="6" autocomplete="off"';
      var d = el('<div id="staffBox" role="dialog" aria-modal="true" aria-label="Staff sign-in" style="' + box + '"><form style="background:#fff;border-radius:14px;padding:24px;width:100%;max-width:340px;box-sizing:border-box">' +
        '<div style="font-size:20px;font-weight:700;color:#0f172a">' + (code ? 'Choose your PIN' : 'Staff sign-in') + '</div><div id="sfMsg" style="font-size:14px;color:#475569;margin:6px 0 16px"></div>' +
        lab('sfName', 'Your name', 'autocomplete="off" autocapitalize="words" maxlength="60"') +
        (code ? lab('sfCode', mode === 'setup' ? 'Setup code' : 'One-time code (8 numbers)', 'autocomplete="off" maxlength="40"') + lab('sfPin', 'New PIN (6 numbers)', num) + lab('sfPin2', 'New PIN again', num) : lab('sfPin', 'Your PIN (6 numbers)', num)) +
        '<label style="display:flex;gap:8px;align-items:center;font-size:15px;color:#334155;margin-bottom:12px"><input id="sfShared" type="checkbox" style="width:20px;height:20px">This is a shared computer</label>' +
        '<div id="sfErr" role="alert" style="color:#b91c1c;font-size:14px;min-height:20px;margin-bottom:8px"></div><button id="sfGo" style="' + btn + '">' + (code ? 'Save and open' : 'Sign in') + '</button>' +
        (mode === 'setup' ? '' : '<button type="button" id="sfSwap" style="' + link + '">' + (code ? 'Back to sign-in' : 'I have a one-time code') + '</button>') +
        '<div style="font-size:13px;color:#475569;text-align:center">Forgot your PIN or lost your phone? Ask HR for a new code. Nobody will ever ask for your PIN.</div></form></div>');
      document.body.appendChild(d);
      var $ = function (i) { return d.querySelector('#' + i); };
      $('sfMsg').textContent = message || (code ? 'Type the code you were given, then a new PIN of your own.' : 'Your own PIN opens all your portals.');
      $('sfName').value = ls(localStorage, NAME);
      ($('sfName').value ? $(code ? 'sfCode' : 'sfPin') : $('sfName')).focus();
      if ($('sfSwap')) $('sfSwap').onclick = function () { d.remove(); ask('', code ? '' : 'code').then(done); };
      d.querySelector('form').onsubmit = async function (ev) {
        ev.preventDefault(); if ($('sfGo').disabled) return;
        var pin = $('sfPin').value.trim(), name = $('sfName').value.trim(), shared = $('sfShared').checked;
        if (!name || !pin) { $('sfErr').textContent = 'Please fill in every box.'; return; }
        if (code && pin !== $('sfPin2').value.trim()) { $('sfErr').textContent = 'The two PINs are not the same.'; return; }
        var t = $('sfGo').textContent; $('sfGo').disabled = true; $('sfGo').textContent = 'Please wait...'; $('sfErr').textContent = '';
        var r = await call({ action: mode === 'setup' ? 'setup' : code ? 'usecode' : 'signin', name: name, pin: pin, code: code ? $('sfCode').value.trim() : undefined, shared: shared });
        if (r.ok) { save(r.key, shared, r.name); cur = null; d.remove(); return done(true); }
        $('sfGo').disabled = false; $('sfGo').textContent = t; $('sfPin').value = ''; if (code) $('sfPin2').value = ''; $('sfErr').textContent = r.error;
      };
    });
  }
  async function pass(force) {
    if (!force && cur && cur.to - Date.now() > 120000) return cur.pass;
    if (busy) return busy;
    return busy = (async function () {
      try {
        while (true) {
          var r = key() ? await slow(call({ action: 'pass', portal: portal, key: key() })) : { signin: true };
          if (r.ok) { cur = r; return r.pass; }
          if (r.signin) { await ask(r.error === 'Please sign in.' ? '' : r.error); continue; }
          if (r.deny) await new Promise(function (d) { stop(r.error, 'Sign in as someone else', function () { signOut(true); d(); }); });
          else await new Promise(function (d) { stop(r.error, 'Try again', d); });
        }
      } finally { busy = null; }
    })();
  }
  // Before the page is open: after 6 seconds say that the internet is slow, so nobody looks at an empty page.
  async function slow(work) {
    if (cur) return work;
    var d, t = setTimeout(function () { d = el('<div id="staffSlow" role="status" style="' + box + '"><div style="background:#fff;border-radius:14px;padding:24px;max-width:340px;text-align:center;font-size:16px;color:#0f172a">The internet is slow. Please wait...</div></div>'); document.body.appendChild(d); }, 6000);
    try { return await work; } finally { clearTimeout(t); if (d) d.remove(); }
  }
  function stop(text, label, go) {
    var d = el('<div id="staffStop" style="' + box + '"><div style="background:#fff;border-radius:14px;padding:24px;max-width:340px;text-align:center"><p id="stMsg" style="font-size:16px;color:#0f172a"></p><button id="stGo" style="' + btn + '"></button></div></div>');
    document.body.appendChild(d); d.querySelector('#stMsg').textContent = text; var b = d.querySelector('#stGo'); b.textContent = label; b.onclick = function () { d.remove(); go(); };
  }
  function signOut(stay) { ls(sessionStorage, K, null); ls(localStorage, K, null); cur = null; if (!stay) location.reload(); }
  function bar() {
    if (document.getElementById('staffBar')) return;
    // A line at the top of the page. It never floats over the page, so it can not cover a button.
    var d = el('<div id="staffBar" style="position:relative;z-index:1;display:flex;flex-wrap:wrap;gap:4px 18px;align-items:center;justify-content:flex-end;box-sizing:border-box;width:100%;background:#12263f;color:#fff;padding:0 14px;font:13px system-ui,sans-serif"><style>@media print{#staffBar{display:none!important}}</style><span style="margin-right:auto;padding:8px 0"></span><a href="/mjsr-staff-login/" style="color:#fff;padding:8px 0">My portals</a><button style="border:0;background:none;color:#fff;text-decoration:underline;font:inherit;padding:8px 0;cursor:pointer">Sign out</button></div>');
    d.querySelector('span').textContent = cur.name; d.querySelector('button').onclick = function () { signOut(); }; document.body.insertBefore(d, document.body.firstChild);
  }
  window.Staff = {
    ready: async function (p) { portal = p; await pass(); bar(); return cur; }, pass: pass, call: call, key: key, ask: ask, signOut: signOut,
    // Sends a request to a portal script with the pass. Gets a new pass once if the script asks for it.
    post: async function (url, body) {
      for (var i = 0; ; i++) {
        var p = await pass(i > 0), r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({}, body, { pass: p })) });
        var j = JSON.parse(await r.text()); if (!j.signin || i) return j;
      }
    }
  };
})();

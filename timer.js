/* นาฬิกาจับเวลาแบบ pomodoro มุมซ้ายบน
   - สลับรอบ "ทำโจทย์" กับ "พัก" ตั้งนาทีเองได้ ครบทุก N รอบได้พักยาว
   - เก็บเวลาจบไว้ใน localStorage รีเฟรชหรือเปิดหลายแท็บก็นับต่อจากเดิม
   - หมดเวลาแล้วมีเสียงเตือนสั้น ๆ และชื่อแท็บกระพริบ แล้วรอให้กดเริ่มรอบต่อไปเอง */
(function () {
  'use strict';
  var KEY = 'dsa-timer';
  var btn = document.getElementById('tmBtn');
  if (!btn) return;

  var DEF = { focus: 25, short: 5, long: 15, every: 4 };
  var NAME = { focus: 'ทำโจทย์', short: 'พักสั้น', long: 'พักยาว' };

  function load() {
    var s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    s = s || {};
    s.set = Object.assign({}, DEF, s.set || {});
    if (!NAME[s.mode]) s.mode = 'focus';
    if (typeof s.left !== 'number') s.left = s.set[s.mode] * 60000;
    s.done = s.done || 0;            // จำนวนรอบทำโจทย์ที่ครบแล้ว
    s.end = s.end || 0;              // เวลาจบ (ms) ถ้ากำลังนับอยู่, 0 = หยุด
    return s;
  }
  var st = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function left() { return st.end ? Math.max(0, st.end - Date.now()) : st.left; }
  function fmt(ms) { var t = Math.ceil(ms / 1000), m = Math.floor(t / 60), s = t % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }

  /* ---------- แผงตั้งค่า ---------- */
  var pop = document.createElement('div');
  pop.id = 'tmPop'; pop.className = 'tm-pop'; pop.hidden = true;
  pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'นาฬิกาจับเวลา');
  pop.innerHTML =
    '<div class="tm-modes" role="tablist">' +
      '<button type="button" data-mode="focus">ทำโจทย์</button><button type="button" data-mode="short">พักสั้น</button><button type="button" data-mode="long">พักยาว</button></div>' +
    '<div class="tm-big" id="tmBig" aria-live="off">25:00</div>' +
    '<div class="tm-round" id="tmRound"></div>' +
    '<div class="tm-act"><button type="button" id="tmGo">เริ่ม</button><button type="button" class="ghost" id="tmReset">เริ่มรอบนี้ใหม่</button><button type="button" class="ghost" id="tmSkip">ข้ามไปรอบถัดไป</button></div>' +
    '<details class="tm-set"><summary>ตั้งเวลา</summary><div class="tm-grid">' +
      '<label>ทำโจทย์ (นาที)<input type="number" min="1" max="180" data-k="focus"></label>' +
      '<label>พักสั้น (นาที)<input type="number" min="1" max="60" data-k="short"></label>' +
      '<label>พักยาว (นาที)<input type="number" min="1" max="120" data-k="long"></label>' +
      '<label>พักยาวทุกกี่รอบ<input type="number" min="1" max="12" data-k="every"></label>' +
    '</div><p class="tm-note">เปลี่ยนแล้วมีผลกับรอบที่ยังไม่ได้เริ่ม</p></details>';
  document.body.appendChild(pop);
  var big = pop.querySelector('#tmBig'), go = pop.querySelector('#tmGo'), round = pop.querySelector('#tmRound');

  pop.querySelectorAll('input[data-k]').forEach(function (inp) {
    inp.value = st.set[inp.getAttribute('data-k')];
    inp.addEventListener('change', function () {
      var k = inp.getAttribute('data-k'), v = Math.round(+inp.value);
      v = Math.max(+inp.min, Math.min(+inp.max, v || DEF[k]));
      inp.value = v; st.set[k] = v;
      if (!st.end && k === st.mode) st.left = v * 60000;   // รอบปัจจุบันยังไม่เริ่ม ใช้ค่าใหม่เลย
      save(); paint();
    });
  });

  function setMode(m) { st.mode = m; st.end = 0; st.left = st.set[m] * 60000; save(); paint(); }
  function next() {
    if (st.mode === 'focus') { st.done++; setMode(st.done % st.set.every === 0 ? 'long' : 'short'); }
    else setMode('focus');
  }
  function start() { st.end = Date.now() + left(); save(); unlockAudio(); paint(); }
  function pause() { st.left = left(); st.end = 0; save(); paint(); }

  pop.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) { if (b.dataset.mode !== st.mode) setMode(b.dataset.mode); return; }
    if (b.id === 'tmGo') { st.end ? pause() : start(); }
    if (b.id === 'tmReset') { st.end = 0; st.left = st.set[st.mode] * 60000; save(); paint(); }
    if (b.id === 'tmSkip') next();
  });

  function toggle(open) {
    pop.hidden = open === undefined ? !pop.hidden : !open;
    btn.setAttribute('aria-expanded', String(!pop.hidden));
    if (!pop.hidden) {
      var r = btn.getBoundingClientRect();
      pop.style.top = (r.bottom + 6) + 'px';
      pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
      go.focus();
    }
  }
  btn.addEventListener('click', function () { toggle(); });
  document.addEventListener('click', function (e) {
    var p = e.composedPath ? e.composedPath() : [e.target];
    if (!pop.hidden && p.indexOf(pop) < 0 && p.indexOf(btn) < 0) toggle(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { toggle(false); btn.focus(); } });

  /* ---------- เสียงเตือน ---------- */
  var ac = null;
  function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
  function ding() {
    if (!ac) return;
    try {
      [0, 0.35, 0.7].forEach(function (d) {
        var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + d;
        o.frequency.value = st.mode === 'focus' ? 880 : 660;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.32);
      });
    } catch (e) {}
  }
  var baseTitle = document.title, flash = null;
  function alertDone(msg) {
    ding();
    clearInterval(flash); var on = false, n = 0;
    flash = setInterval(function () { document.title = (on = !on) ? '⏰ ' + msg : baseTitle; if (++n > 20 || (!document.hidden && n > 6)) { clearInterval(flash); document.title = baseTitle; } }, 800);
  }

  /* ---------- วาดหน้าจอ ---------- */
  function paint() {
    var ms = left(), run = !!st.end, t = fmt(ms);
    btn.classList.toggle('run', run);
    btn.classList.toggle('brk', st.mode !== 'focus');
    btn.textContent = run || st.mode !== 'focus' || ms !== st.set[st.mode] * 60000 ? (st.mode === 'focus' ? '' : 'พัก ') + t : 'จับเวลา';
    btn.setAttribute('aria-label', 'นาฬิกาจับเวลา: ' + NAME[st.mode] + ' เหลือ ' + t + (run ? ' กำลังนับ' : ' หยุดอยู่'));
    if (pop.hidden) return;
    big.textContent = t;
    go.textContent = run ? 'หยุดชั่วคราว' : (ms < st.set[st.mode] * 60000 ? 'นับต่อ' : 'เริ่ม');
    pop.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.mode === st.mode)); });
    var k = st.done % st.set.every;
    round.textContent = 'ทำโจทย์ครบแล้ว ' + st.done + ' รอบ · อีก ' + (st.set.every - k) + ' รอบได้พักยาว';
  }
  function loop() {
    if (st.end && Date.now() >= st.end) st = load();   // อาจมีแท็บอื่นเปลี่ยนรอบไปแล้ว
    if (st.end && Date.now() >= st.end) {
      var was = st.mode;
      next();
      alertDone(was === 'focus' ? 'หมดเวลาทำโจทย์ ได้เวลาพัก' : 'หมดเวลาพัก กลับมาทำโจทย์');
    }
    paint();
  }
  // อีกแท็บกดเริ่ม/หยุด แท็บนี้อัปเดตตาม
  window.addEventListener('storage', function (e) { if (e.key === KEY) { st = load(); paint(); } });
  paint();
  setInterval(loop, 500);
})();

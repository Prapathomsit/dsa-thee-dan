/* แชตกับเพื่อนที่เปิดเว็บ (ห้องเดียว ทุกคนเห็น)
   ไม่มีเซิร์ฟเวอร์ของเรา: ใช้ MQTT broker ฟรีตัวเดียวกับตัวนับคนออนไลน์
   - แต่ละเครื่องเก็บข้อความล่าสุดของตัวเอง 15 ข้อความเป็น retained ที่ chat/m/<device>
     คนที่เพิ่งเข้าเว็บจึงเห็นข้อความย้อนหลังได้ (แสดงเฉพาะ 24 ชั่วโมงล่าสุด)
   - ลบข้อความ: เจ้าของข้อความลบของตัวเองได้ เจ้าของเว็บลบได้ทุกข้อความ (ส่ง tombstone ไปที่ chat/del/<id>)
   - ข้อความเป็นข้อความธรรมดา ไม่เข้ารหัส ใครก็อ่านได้ และใครที่รู้วิธีก็ส่งปลอมได้ */
(function () {
  'use strict';
  var btn = document.getElementById('chBtn');
  if (!btn) return;
  var MAXLEN = 300, KEEP = 15, DAY = 86400000;
  var mine = []; try { mine = JSON.parse(localStorage.getItem('dsa-chat-mine') || '[]') || []; } catch (e) { mine = []; }
  var seenAt = +localStorage.getItem('dsa-chat-seen') || 0;
  var all = {}, dead = {}, mq = null, P = '', lastSend = 0;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hm(t) { var d = new Date(t), now = new Date(); var s = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === now.toDateString() ? s : 'เมื่อวาน ' + s; }

  var box = document.createElement('section');
  box.id = 'chBox'; box.className = 'mu-box ch-box'; box.hidden = true;
  box.setAttribute('aria-label', 'แชตกับเพื่อน');
  box.innerHTML =
    '<div class="mu-bar" id="chDrag" title="ลากตรงนี้เพื่อย้าย"><b>แชต</b><span class="mu-now" id="chState"></span>' +
      '<button type="button" class="mu-i" id="chClose" aria-label="ปิดแชต">×</button></div>' +
    '<div class="ch-log" id="chLog" role="log" aria-live="polite"></div>' +
    '<form class="mu-form ch-form" id="chForm"><input id="chIn" type="text" maxlength="' + MAXLEN + '" placeholder="พิมพ์ข้อความ" aria-label="ข้อความ" autocomplete="off" enterkeyhint="send"><button type="submit">ส่ง</button></form>' +
    '<p class="ch-note">ทุกคนที่เปิดเว็บเห็นข้อความนี้ เก็บไว้ 24 ชั่วโมง อย่าส่งข้อมูลส่วนตัว</p>';
  document.body.appendChild(box);
  var $ = function (s) { return box.querySelector(s); };
  var log = $('#chLog');

  /* ---------- ตำแหน่ง ---------- */
  var pos; try { pos = JSON.parse(localStorage.getItem('dsa-chat-pos') || 'null'); } catch (e) {}
  if (!pos) pos = { x: 99999, y: 99999 };
  function place() {
    var W = window.innerWidth, H = window.innerHeight, w = box.offsetWidth || 340, h = box.offsetHeight || 44;
    pos.x = Math.max(4, Math.min(pos.x, W - w - 4)); pos.y = Math.max(4, Math.min(pos.y, H - Math.min(h, H - 8) - 4));
    box.style.left = pos.x + 'px'; box.style.top = pos.y + 'px';
  }
  var drag = $('#chDrag');
  drag.addEventListener('pointerdown', function (e) {
    if (e.button > 0 || e.target.closest('button')) return;
    e.preventDefault(); drag.setPointerCapture(e.pointerId);
    var sx = e.clientX, sy = e.clientY, s = { x: pos.x, y: pos.y };
    function mv(ev) { pos.x = s.x + ev.clientX - sx; pos.y = s.y + ev.clientY - sy; place(); }
    function up() { drag.removeEventListener('pointermove', mv); drag.removeEventListener('pointerup', up); drag.removeEventListener('pointercancel', up); try { localStorage.setItem('dsa-chat-pos', JSON.stringify(pos)); } catch (e) {} }
    drag.addEventListener('pointermove', mv); drag.addEventListener('pointerup', up); drag.addEventListener('pointercancel', up);
  });
  window.addEventListener('resize', function () { if (!box.hidden) place(); });

  /* ---------- แสดงข้อความ ---------- */
  function list() {
    var now = Date.now();
    return Object.keys(all).map(function (k) { return all[k]; })
      .filter(function (m) { return !dead[m.id] && now - m.t < DAY; })
      .sort(function (a, b) { return a.t - b.t; }).slice(-80);
  }
  function paint() {
    var ms = list(), owner = mq && mq.owner();
    var nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    log.innerHTML = ms.length ? ms.map(function (m) {
      var me = m.d === mq.device, canDel = me || owner;
      return '<div class="ch-m' + (me ? ' me' : '') + '"><div class="ch-h"><b>' + esc(m.n || 'ไม่ระบุชื่อ') + '</b><time>' + hm(m.t) + '</time>' +
        (canDel ? '<button type="button" class="ch-del" data-id="' + esc(m.id) + '" aria-label="ลบข้อความนี้">ลบ</button>' : '') + '</div>' +
        '<p>' + esc(m.m) + '</p></div>';
    }).join('') : '<p class="ch-empty">ยังไม่มีข้อความ ทักเพื่อนก่อนเลย</p>';
    if (nearBottom || !log.dataset.init) { log.scrollTop = log.scrollHeight; log.dataset.init = '1'; }
    badge();
  }
  function badge() {
    if (!box.hidden) { var l = list(); if (l.length) { seenAt = Math.max(seenAt, l[l.length - 1].t); try { localStorage.setItem('dsa-chat-seen', String(seenAt)); } catch (e) {} } }
    var n = list().filter(function (m) { return m.t > seenAt && (!mq || m.d !== mq.device); }).length;
    btn.textContent = n ? 'แชต ' + (n > 9 ? '9+' : n) : 'แชต';
    btn.classList.toggle('run', n > 0);
    btn.setAttribute('aria-label', n ? 'แชต มีข้อความใหม่ ' + n + ' ข้อความ' : 'แชต');
  }
  function state() { $('#chState').textContent = mq && mq.connected() ? '' : 'กำลังเชื่อมต่อ…'; }

  /* ---------- รับ ---------- */
  function onMsg(t, s) {
    var rest = t.slice(P.length);
    if (rest.indexOf('del/') === 0) { if (s) { dead[rest.slice(4)] = 1; paint(); } return; }
    if (rest.indexOf('m/') !== 0) return;
    var dev = rest.slice(2).slice(0, 24);
    // ลบข้อความเก่าของเครื่องนี้ออกก่อน แล้วใส่ชุดใหม่ (ชุดใหม่คือ 15 ข้อความล่าสุดของเครื่องนั้น)
    Object.keys(all).forEach(function (k) { if (all[k].d === dev) delete all[k]; });
    if (s) {
      var o; try { o = JSON.parse(s); } catch (e) { return; }
      var now = Date.now();
      (Array.isArray(o && o.msgs) ? o.msgs : []).slice(-KEEP).forEach(function (m) {
        if (!m || typeof m.id !== 'string' || typeof m.m !== 'string' || typeof m.t !== 'number') return;
        if (m.t > now + 60000 || now - m.t > DAY || m.id.length > 60) return;
        all[m.id] = { id: m.id, d: dev, t: m.t, n: typeof m.n === 'string' ? m.n.slice(0, 20) : '', m: m.m.slice(0, MAXLEN) };
      });
    }
    paint();
  }

  /* ---------- ส่ง ---------- */
  function publishMine() {
    var now = Date.now();
    mine = mine.filter(function (m) { return now - m.t < DAY && !dead[m.id]; }).slice(-KEEP);
    try { localStorage.setItem('dsa-chat-mine', JSON.stringify(mine)); } catch (e) {}
    return mq.pub(P + 'm/' + mq.device, mine.length ? JSON.stringify({ msgs: mine }) : '', true);
  }
  $('#chForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var inp = $('#chIn'), v = inp.value.replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
    if (!v || !mq) return;
    if (Date.now() - lastSend < 1500) { $('#chState').textContent = 'ส่งเร็วไป รอสักครู่'; return; }
    if (!mq.connected()) { $('#chState').textContent = 'ยังไม่ได้เชื่อมต่อ ลองอีกครั้ง'; return; }
    lastSend = Date.now();
    mine.push({ id: mq.device + '-' + lastSend.toString(36), t: lastSend, n: mq.nick() || 'ไม่ระบุชื่อ', m: v });
    if (publishMine()) { inp.value = ''; state(); }
  });
  log.addEventListener('click', function (e) {
    var b = e.target.closest('.ch-del'); if (!b) return;
    var id = b.getAttribute('data-id');
    dead[id] = 1;
    mq.pub(P + 'del/' + id, '1', true);
    if (mine.some(function (m) { return m.id === id; })) publishMine();
    paint();
  });

  /* ---------- เปิด/ปิด ---------- */
  function open(v) {
    box.hidden = !v; btn.setAttribute('aria-expanded', String(v));
    if (v) { place(); state(); paint(); log.scrollTop = log.scrollHeight; $('#chIn').focus(); }
  }
  btn.addEventListener('click', function () { open(box.hidden); });
  $('#chClose').addEventListener('click', function () { open(false); btn.focus(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden && box.contains(document.activeElement)) { open(false); btn.focus(); } });

  // รอให้ presence.js สร้างการเชื่อมต่อ (หลังใส่ชื่อเล่น)
  (function wait() {
    if (!window.DSA_MQ) return setTimeout(wait, 300);
    mq = window.DSA_MQ; P = mq.base + 'chat/';
    mq.sub(P, onMsg);
    setInterval(function () { if (!box.hidden) state(); badge(); }, 5000);
  })();
})();

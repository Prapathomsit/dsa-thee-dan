/* แชตกับเพื่อนที่เปิดเว็บ (ห้องเดียว ทุกคนเห็น)
   ไม่มีเซิร์ฟเวอร์ของเรา: ใช้ MQTT broker ฟรีตัวเดียวกับตัวนับคนออนไลน์
   - แต่ละเครื่องเก็บข้อความล่าสุดของตัวเอง 15 ข้อความเป็น retained ที่ chat/m/<device>
     คนที่เพิ่งเข้าเว็บจึงเห็นข้อความย้อนหลังได้ (แสดงเฉพาะ 24 ชั่วโมงล่าสุด)
   - ลบข้อความ: เจ้าของข้อความลบของตัวเองได้ เจ้าของเว็บลบได้ทุกข้อความ (ส่ง tombstone ไปที่ chat/del/<id>)
   - รูป (เลือกไฟล์, วางจากคลิปบอร์ด, หรือวาดเอง) ย่อให้ไม่เกิน ~200 KB แล้วเก็บแยกที่ chat/i/<id> (retained)
     ข้อความที่มีรูปอ้างถึง id นั้น พอข้อความหลุดจาก 15 ข้อความล่าสุดหรือถูกลบ เครื่องที่ส่งจะล้างรูปทิ้ง
   - ข้อความเป็นข้อความธรรมดา ไม่เข้ารหัส ใครก็อ่านได้ และใครที่รู้วิธีก็ส่งปลอมได้ */
(function () {
  'use strict';
  var btn = document.getElementById('chBtn');
  if (!btn) return;
  var MAXLEN = 300, KEEP = 15, DAY = 86400000;
  var mine = []; try { mine = JSON.parse(localStorage.getItem('dsa-chat-mine') || '[]') || []; } catch (e) { mine = []; }
  var seenAt = +localStorage.getItem('dsa-chat-seen') || 0;
  var all = {}, dead = {}, imgs = {}, mq = null, P = '', lastSend = 0;
  var IMGMAX = 200000, IMGRE = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+\/=]+$/;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hm(t) { var d = new Date(t), now = new Date(); var s = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === now.toDateString() ? s : 'เมื่อวาน ' + s; }

  var box = document.createElement('section');
  box.id = 'chBox'; box.className = 'mu-box ch-box'; box.hidden = true;
  box.setAttribute('aria-label', 'แชตกับเพื่อน');
  box.innerHTML =
    '<div class="mu-bar" id="chDrag" title="ลากตรงนี้เพื่อย้าย"><b>แชต</b><span class="mu-now" id="chState"></span>' +
      '<button type="button" class="mu-i" id="chClose" aria-label="ปิดแชต">×</button></div>' +
    '<div class="ch-log" id="chLog" role="log" aria-live="polite"></div>' +
    '<div class="ch-draw" id="chDraw" hidden>' +
      '<div class="ch-dt" role="toolbar" aria-label="เครื่องมือวาด">' +
        ['#111827', '#dc2626', '#2563eb', '#16a34a', '#d97706'].map(function (c, i) { return '<button type="button" class="sp-c" data-c="' + c + '" style="--c:' + c + '" aria-label="สี ' + (i + 1) + '" aria-pressed="' + (i ? 'false' : 'true') + '"></button>'; }).join('') +
        '<button type="button" class="sp-t" id="chThick" aria-pressed="false">หนา</button>' +
        '<button type="button" class="sp-t" id="chErase" aria-pressed="false">ยางลบ</button>' +
        '<button type="button" class="sp-t" id="chUndo">ย้อน</button>' +
        '<button type="button" class="sp-t" id="chWipe">ล้าง</button>' +
        '<button type="button" class="sp-t" id="chFromSp" title="เอารูปจากกระดาษทดมาวาดต่อ">เอากระดาษทดมา</button>' +
      '</div>' +
      '<div class="ch-cw" id="chCw"><canvas id="chCv" aria-label="พื้นที่วาดรูป"></canvas></div>' +
      '<div class="ch-da"><button type="button" class="sp-t" id="chDrawX">ยกเลิก</button><button type="button" id="chDrawSend">ส่งรูปนี้</button></div>' +
    '</div>' +
    '<form class="mu-form ch-form" id="chForm">' +
      '<button type="button" class="mu-i ch-tool" id="chPic" title="ส่งรูปจากเครื่อง (หรือวางรูปในช่องพิมพ์ก็ได้)">รูป</button>' +
      '<button type="button" class="mu-i ch-tool" id="chPen" title="วาดรูปแล้วส่ง">วาด</button>' +
      '<input type="file" id="chFile" accept="image/*" hidden>' +
      '<input id="chIn" type="text" maxlength="' + MAXLEN + '" placeholder="พิมพ์ข้อความ" aria-label="ข้อความ" autocomplete="off" enterkeyhint="send"><button type="submit">ส่ง</button></form>' +
    '<div class="ch-lb" id="chLb" hidden><img alt=""></div>' +
    '<p class="ch-note">ทุกคนที่เปิดเว็บเห็นข้อความและรูป เก็บไว้ 24 ชั่วโมง อย่าส่งข้อมูลส่วนตัว</p>';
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
        (m.i ? (imgs[m.i] ? '<img class="ch-img" src="' + imgs[m.i] + '" alt="รูปจาก ' + esc(m.n || 'เพื่อน') + '">' : '<span class="ch-wait">กำลังโหลดรูป…</span>') : '') +
        (m.m ? '<p>' + esc(m.m) + '</p>' : '') + '</div>';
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
    if (rest.indexOf('i/') === 0) {
      var iid = rest.slice(2, 80);
      if (s && s.length <= IMGMAX * 1.5 && IMGRE.test(s)) imgs[iid] = s; else delete imgs[iid];
      paint(); return;
    }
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
        all[m.id] = { id: m.id, d: dev, t: m.t, n: typeof m.n === 'string' ? m.n.slice(0, 20) : '', m: m.m.slice(0, MAXLEN), i: typeof m.i === 'string' && /^[\w-]{1,60}$/.test(m.i) ? m.i : '' };
      });
    }
    paint();
  }

  /* ---------- ส่ง ---------- */
  function publishMine() {
    var now = Date.now();
    var before = mine.map(function (m) { return m.i; }).filter(Boolean);
    mine = mine.filter(function (m) { return now - m.t < DAY && !dead[m.id]; }).slice(-KEEP);
    // รูปของข้อความที่หลุดออกไปแล้ว ล้างทิ้งจาก broker
    var keep = {}; mine.forEach(function (m) { if (m.i) keep[m.i] = 1; });
    before.forEach(function (i) { if (!keep[i]) mq.pub(P + 'i/' + i, '', true); });
    try { localStorage.setItem('dsa-chat-mine', JSON.stringify(mine)); } catch (e) {}
    return mq.pub(P + 'm/' + mq.device, mine.length ? JSON.stringify({ msgs: mine }) : '', true);
  }
  $('#chForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var inp = $('#chIn'), v = inp.value.replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
    if (!v) return;
    if (send(v, '')) inp.value = '';
  });
  function send(text, img) {
    if (!mq) return false;
    if (Date.now() - lastSend < (img ? 4000 : 1500)) { $('#chState').textContent = 'ส่งเร็วไป รอสักครู่'; return false; }
    if (!mq.connected()) { $('#chState').textContent = 'ยังไม่ได้เชื่อมต่อ ลองอีกครั้ง'; return false; }
    lastSend = Date.now();
    var id = mq.device + '-' + lastSend.toString(36), m = { id: id, t: lastSend, n: mq.nick() || 'ไม่ระบุชื่อ', m: text };
    if (img) { m.i = id; imgs[id] = img; mq.pub(P + 'i/' + id, img, true); }   // ส่งรูปก่อน ข้อความจะได้ไม่โชว์ "กำลังโหลด" นาน
    mine.push(m);
    if (!publishMine()) return false;
    state(); paint(); log.scrollTop = log.scrollHeight; return true;
  }

  /* ---------- รูป: ย่อให้เล็กพอส่งผ่าน broker ฟรี ---------- */
  function shrink(src, cb) {
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, side = 1024, q = 0.82, out = '';
    var c = document.createElement('canvas'), x = c.getContext('2d');
    for (var n = 0; n < 7; n++) {
      var k = Math.min(1, side / Math.max(w, h));
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
      out = c.toDataURL('image/webp', q);
      if (out.indexOf('data:image/webp') !== 0) out = c.toDataURL('image/jpeg', q);   // Safari เก่าทำ webp ไม่ได้
      if (out.length <= IMGMAX) return cb(out);
      if (q > 0.55) q -= 0.12; else side = Math.round(side * 0.75);
    }
    cb(out.length <= IMGMAX ? out : '');
  }
  function sendImageFile(file) {
    if (!file || !/^image\//.test(file.type)) return;
    $('#chState').textContent = 'กำลังย่อรูป…';
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      shrink(im, function (d) {
        URL.revokeObjectURL(url);
        if (!d) { $('#chState').textContent = 'รูปใหญ่เกินไป ลองรูปอื่น'; return; }
        var inp = $('#chIn'), v = inp.value.replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
        if (send(v, d)) inp.value = '';
      });
    };
    im.onerror = function () { URL.revokeObjectURL(url); $('#chState').textContent = 'เปิดรูปนี้ไม่ได้'; };
    im.src = url;
  }
  $('#chPic').addEventListener('click', function () { $('#chFile').click(); });
  $('#chFile').addEventListener('change', function () { sendImageFile(this.files && this.files[0]); this.value = ''; });
  $('#chIn').addEventListener('paste', function (e) {
    var it = e.clipboardData && e.clipboardData.items; if (!it) return;
    for (var i = 0; i < it.length; i++) if (it[i].kind === 'file' && /^image\//.test(it[i].type)) { e.preventDefault(); sendImageFile(it[i].getAsFile()); return; }
  });
  // ดูรูปขนาดเต็ม
  var lb = $('#chLb');
  log.addEventListener('click', function (e) { var im = e.target.closest('.ch-img'); if (im) { lb.querySelector('img').src = im.src; lb.hidden = false; } });
  lb.addEventListener('click', function () { lb.hidden = true; });

  /* ---------- วาดรูป ---------- */
  var cv = $('#chCv'), cx = cv.getContext('2d'), dpr = 1, color = '#111827', thick = false, erase = false, undo = [];
  function drawOpen(v) {
    $('#chDraw').hidden = !v; log.hidden = v; $('#chForm').hidden = v;
    if (!v) return;
    var r = $('#chCw').getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    wipe(); undo = [];
  }
  function wipe() { cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); }
  function snap() { undo.push(cx.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 20) undo.shift(); }
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); cv.setPointerCapture(e.pointerId); snap();
    var r = cv.getBoundingClientRect(), k = cv.width / r.width;
    var lx = (e.clientX - r.left) * k, ly = (e.clientY - r.top) * k;
    cx.lineCap = cx.lineJoin = 'round';
    cx.strokeStyle = erase ? '#fff' : color;
    cx.lineWidth = (erase ? 22 : thick ? 7 : 3) * dpr;
    cx.beginPath(); cx.moveTo(lx, ly); cx.lineTo(lx + 0.01, ly); cx.stroke();
    function mv(ev) {
      var x = (ev.clientX - r.left) * k, y = (ev.clientY - r.top) * k;
      cx.beginPath(); cx.moveTo(lx, ly); cx.lineTo(x, y); cx.stroke(); lx = x; ly = y;
    }
    function up() { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); }
    cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  });
  $('#chDraw').addEventListener('click', function (e) {
    var c = e.target.closest('[data-c]');
    if (c) {
      color = c.getAttribute('data-c'); erase = false; $('#chErase').setAttribute('aria-pressed', 'false');
      [].forEach.call(box.querySelectorAll('#chDraw [data-c]'), function (b) { b.setAttribute('aria-pressed', String(b === c)); });
    }
  });
  $('#chThick').addEventListener('click', function () { thick = !thick; this.setAttribute('aria-pressed', String(thick)); });
  $('#chErase').addEventListener('click', function () { erase = !erase; this.setAttribute('aria-pressed', String(erase)); });
  $('#chUndo').addEventListener('click', function () { var d = undo.pop(); if (d) cx.putImageData(d, 0, 0); });
  $('#chWipe').addEventListener('click', function () { snap(); wipe(); });
  $('#chFromSp').addEventListener('click', function () {
    var d = null; try { d = localStorage.getItem('dsa-scratch'); } catch (e) {}
    if (!d) { $('#chState').textContent = 'กระดาษทดยังว่างอยู่'; return; }
    var im = new Image();
    im.onload = function () {
      snap(); wipe();
      var k = Math.min(cv.width / im.width, cv.height / im.height, 1);
      cx.drawImage(im, 0, 0, im.width * k, im.height * k);
    };
    im.src = d;
  });
  $('#chPen').addEventListener('click', function () { drawOpen(true); });
  $('#chDrawX').addEventListener('click', function () { drawOpen(false); $('#chIn').focus(); });
  $('#chDrawSend').addEventListener('click', function () {
    shrink(cv, function (d) {
      if (!d) { $('#chState').textContent = 'รูปใหญ่เกินไป'; return; }
      if (send('', d)) drawOpen(false);
    });
  });
  log.addEventListener('click', function (e) {
    var b = e.target.closest('.ch-del'); if (!b) return;
    var id = b.getAttribute('data-id');
    dead[id] = 1;
    mq.pub(P + 'del/' + id, '1', true);
    if (all[id] && all[id].i) mq.pub(P + 'i/' + all[id].i, '', true);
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
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || box.hidden) return;
    if (!lb.hidden) { lb.hidden = true; return; }
    if (!$('#chDraw').hidden) { drawOpen(false); return; }
    if (box.contains(document.activeElement)) { open(false); btn.focus(); }
  });

  // รอให้ presence.js สร้างการเชื่อมต่อ (หลังใส่ชื่อเล่น)
  (function wait() {
    if (!window.DSA_MQ) return setTimeout(wait, 300);
    mq = window.DSA_MQ; P = mq.base + 'chat/';
    mq.sub(P, onMsg);
    setInterval(function () { if (!box.hidden) state(); badge(); }, 5000);
  })();
})();

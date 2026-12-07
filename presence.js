/* ตัวนับคนที่กำลังเปิดเว็บ + รายชื่อที่เจ้าของเว็บเห็นคนเดียว (ไม่มีเซิร์ฟเวอร์ของเรา ไม่เสียเงิน)
   - ใช้ public MQTT broker ฟรี แต่ละแท็บ publish สถานะ (retained) ไว้ที่ topic ของตัวเอง พร้อม Last Will ที่ลบสถานะทิ้ง
   - ทุกคนเห็น "กำลังใช้งาน N คน" (นับเป็นเครื่อง) และกดดูรายชื่อเพื่อนที่ออนไลน์ได้: ชื่อเล่น จำนวนข้อที่ทำ ด่านที่อ่านอยู่
     (ส่งแบบไม่เข้ารหัส ปิดการแสดงชื่อได้) ส่วนจังหวัดและประวัติเห็นเฉพาะเจ้าของเว็บ
   - เข้าเว็บครั้งแรกต้องใส่ชื่อเล่น ชื่อเล่นกับจังหวัดโดยประมาณ (จาก IP ผ่าน get.geojs.io) ถูกเข้ารหัสด้วย
     public key ของเจ้าของเว็บ (RSA-OAEP) ก่อนส่ง คนอื่นที่ดักฟัง broker อ่านไม่ได้
   - เครื่องของเจ้าของเว็บเก็บ private key ไว้ใน localStorage (ตั้งครั้งเดียวด้วยลิงก์ #admin=...) จึงถอดรหัสและเห็นรายชื่อได้
   - ถ้าเชื่อมต่อไม่ได้ ตัวนับจะซ่อน หน้าเว็บส่วนอื่นใช้ได้ตามปกติ */
(function () {
  'use strict';
  var LIB = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js';
  // ธ.ค. 2026: EMQX เลิกเก็บข้อความ retained ใหม่ (แชตย้อนหลัง/รูป/ประวัติหาย) จึงใช้ HiveMQ เป็นหลัก
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  // เปิดจากเครื่องตัวเอง (localhost) ใช้ห้องทดสอบแยก จะได้ไม่ปนกับคนใช้จริง
  var LIVE = /(^|\.)github\.io$/.test(location.hostname);
  var BASE = 'prapathomsit/dsa-thee-dan/' + (LIVE ? 'v1' : 'test') + '/';
  var ROOT = BASE + 'online/';
  var HIST = BASE + 'hist/';   // บันทึกสะสมของแต่ละเครื่อง (retained, 1 ข้อความต่อเครื่อง)
  var GEO = 'https://get.geojs.io/v1/ip/geo.json';
  var BEAT = 20000;          // ส่งสถานะซ้ำทุก 20 วินาที
  var STALE = 150000;        // ไม่ได้ยินเกิน 2.5 นาทีถือว่าออกไปแล้ว
  var OWNER_PUB = {"kty":"RSA","n":"6-WNkXJpAOqVWNOn2MUZW9APodIkqFqHaVs1JefOCJXPLhufAb7J7MhMb6wlZbHN8Dv1_bIeMKcvvmp4Ir3VX1u6LoTfooPfhTNvmb82mF6x6GC7vbtu_qdPaRKeSNZEuaii6981OCDGC_PiP50hQMeSEJKCrVOTU8ZFAH65zgwcCEnhm6dXgQ1a6GsoD0ZvzNhFqZVVD70Ux0YbYVyil3DmADuCf-wrpuu-aMCzsS0xcnLyIXJV4oenTy94bCE57HJvzOFw86FpHZVVsORW99HpMjxot5AGD0RNBezupM6EHKv7hp6StaR0l4RRMsVH6gHYlKF0zYsRA7ZiJamQFw","e":"AQAB"};
  var ALG = { name: 'RSA-OAEP', hash: 'SHA-256' };

  var el = document.getElementById('online');
  if (!el || !('WebSocket' in window)) return;
  var subtle = window.crypto && window.crypto.subtle;

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }

  var device = ls('dsa-device'); if (!device) { device = rid(); ls('dsa-device', device); }
  var tab = rid();
  // เวลาที่เริ่มเปิดเว็บในแท็บนี้ เก็บใน sessionStorage จึงไม่หายตอนกดรีเฟรช และส่งไปกับสถานะ
  // เครื่องที่รีเฟรช (รวมเครื่องเจ้าของเว็บ) จะได้รู้ว่าแต่ละคนอยู่มากี่นาทีแล้ว
  var since = 0; try { since = +sessionStorage.getItem('dsa-since') || 0; } catch (e) {}
  if (!since || Date.now() - since > 86400000) { since = Date.now(); try { sessionStorage.setItem('dsa-since', String(since)); } catch (e) {} }
  var topic = ROOT + tab;

  /* ---------- บันทึกสะสมของเครื่องนี้ ----------
     f = เข้าครั้งแรก, l = เห็นล่าสุด, ms = เวลาที่เปิดหน้าเว็บอยู่รวม, v = จำนวนครั้งที่เข้า (นับแท็บที่เปิดใหม่)
     t = เวลานับครั้งล่าสุด ใช้ร่วมกันทุกแท็บในเครื่อง เปิดหลายแท็บพร้อมกันเวลาจึงไม่ถูกนับซ้ำ */
  function hget() { var h = null; try { h = JSON.parse(ls('dsa-hist') || 'null'); } catch (e) {} return h && typeof h.f === 'number' ? h : { f: Date.now(), l: Date.now(), ms: 0, v: 0, t: 0 }; }
  function hset(h) { ls('dsa-hist', JSON.stringify(h)); }
  (function () {
    var h = hget(), fresh = false;
    try { fresh = !sessionStorage.getItem('dsa-counted'); sessionStorage.setItem('dsa-counted', '1'); } catch (e) {}
    if (fresh) h.v = (h.v || 0) + 1;
    h.l = Date.now(); hset(h);
  })();
  function tick() {
    var h = hget(), now = Date.now();
    if (!document.hidden) { var d = now - (h.t || 0); if (d > 0 && d < 45000) h.ms += d; h.l = now; }
    h.t = now; hset(h); return h;
  }
  // จำเวลาที่เห็นแต่ละเครื่องครั้งแรกไว้ในเครื่องนี้ด้วย เผื่อเครื่องนั้นยังเปิดเว็บเวอร์ชันเก่าที่ไม่ส่งเวลาเริ่มมา
  // รีเฟรชแล้วจะได้ไม่กลับเป็น "เพิ่งเข้า" (ลบทิ้งถ้าไม่เห็นเครื่องนั้นเกิน 3 นาที)
  var firstSeen = {}; try { firstSeen = JSON.parse(ls('dsa-first-seen') || '{}') || {}; } catch (e) { firstSeen = {}; }
  function seenSince(d, sent) {
    var now = Date.now(), f = firstSeen[d];
    if (!f || now - f.at > 180000) f = { s: now };
    if (typeof sent === 'number' && sent <= now + 60000 && now - sent < 86400000) f.s = sent;
    f.at = now; firstSeen[d] = f;
    return f.s;
  }
  setInterval(function () {
    var now = Date.now(); Object.keys(firstSeen).forEach(function (k) { if (now - firstSeen[k].at > 180000) delete firstSeen[k]; });
    ls('dsa-first-seen', JSON.stringify(firstSeen));
  }, 15000);
  var seen = {};             // tabTopic -> {d, at, x (ciphertext), info}
  var client = null, brokerIdx = 0, timer = null, secret = '';
  var hist = {};             // เฉพาะเจ้าของเว็บ: device -> {f,l,m,v,x,info} สำรองไว้ใน localStorage dsa-hist-cache
  try { hist = JSON.parse(ls('dsa-hist-cache') || '{}') || {}; } catch (e) { hist = {}; }
  function saveHist() { ls('dsa-hist-cache', JSON.stringify(hist)); }

  /* ---------- เจ้าของเว็บ: รับ private key จากลิงก์ #admin=... ครั้งเดียว ---------- */
  var ownerKey = null;

  /* ---------- ให้สคริปต์อื่น (แชต) ใช้การเชื่อมต่อเดียวกัน ---------- */
  var ext = [];
  window.DSA_MQ = {
    base: BASE, device: device,
    owner: function () { return !!ownerKey; },
    nick: function () { return showName() ? (ls('dsa-nick') || '') : ''; },
    sub: function (prefix, cb) { ext.push({ p: prefix, cb: cb }); if (client && client.connected) client.subscribe(prefix + '#', { qos: 0 }); },
    pub: function (t, payload, retain) { if (!client || !client.connected) return false; client.publish(t, payload, { retain: !!retain, qos: 0 }); return true; },
    connected: function () { return !!(client && client.connected); }
  };
  (function adminFromHash() {
    var m = location.hash.match(/^#admin=([A-Za-z0-9_\-]+)$/);
    if (!m) return;
    try {
      var json = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      JSON.parse(json);
      ls('dsa-admin', json);
    } catch (e) {}
    history.replaceState(null, '', location.pathname + location.search);
  })();
  var ownerReady = (function () {
    var j = ls('dsa-admin');
    if (!j || !subtle) return Promise.resolve(null);
    return subtle.importKey('jwk', JSON.parse(j), ALG, false, ['decrypt']).then(function (k) { ownerKey = k; return k; }).catch(function () { return null; });
  })();

  /* ---------- ชื่อเล่น (ต้องใส่ครั้งแรก) ---------- */
  function askNick() {
    return new Promise(function (done) {
      var nick = ls('dsa-nick');
      if (nick) return done(nick);
      var wrap = document.createElement('div');
      wrap.className = 'nick-gate';
      wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'nickTitle');
      wrap.innerHTML = '<form class="nick-card" id="nickForm"><h2 id="nickTitle">ก่อนเริ่ม ขอชื่อเล่นหน่อย</h2>' +
        '<label for="nickIn">ชื่อเล่น</label><input id="nickIn" maxlength="20" autocomplete="nickname" required placeholder="เช่น ไอซ์">' +
        '<button type="submit">เริ่มเรียน</button>' +
        '<p class="nick-note">ตอนที่คุณเปิดเว็บอยู่ <b>เพื่อนที่ออนไลน์จะเห็นชื่อเล่น จำนวนข้อที่ทำ และด่านที่อ่านอยู่</b> (ซ่อนชื่อได้ในรายชื่อที่มุมขวาบน) ส่วนจังหวัดโดยประมาณ (คำนวณจาก IP) และเวลาที่เข้าใช้ <b>เห็นเฉพาะเจ้าของเว็บ</b> และถูกเข้ารหัสก่อนส่ง</p></form>';
      document.body.appendChild(wrap);
      document.documentElement.classList.add('nick-lock');
      var inp = wrap.querySelector('#nickIn');
      setTimeout(function () { inp.focus(); }, 50);
      wrap.querySelector('#nickForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 20);
        if (!v) { inp.focus(); return; }
        ls('dsa-nick', v); ls('dsa-pub-notice', '1');
        wrap.remove();
        document.documentElement.classList.remove('nick-lock');
        done(v);
      });
    });
  }

  /* ---------- ข้อมูลที่เพื่อนเห็น ---------- */
  function showName() { return ls('dsa-public') !== '0'; }
  function progress() {
    var a = 0, k = 0;
    try { var S = JSON.parse(localStorage.getItem('dsa2') || '{}'); Object.keys((S && S.ans) || {}).forEach(function (id) { a++; if (S.ans[id] && S.ans[id].ok) k++; }); } catch (e) {}
    return { a: a, k: k };
  }
  function chapter() {
    var m = location.hash.match(/^#([a-z0-9]+)$/), a = m && document.getElementById('nv-' + m[1]);
    if (!a) return '';
    var t = ''; a.childNodes.forEach(function (n) { if (n.nodeType === 3) t += n.textContent; });
    return t.trim().slice(0, 30);
  }
  function myPub() { var p = progress(); return { n: showName() ? (ls('dsa-nick') || '') : '', a: p.a, k: p.k, c: chapter() }; }
  function cleanPub(o) {
    function num(v) { v = Math.round(+v); return v >= 0 && v < 100000 ? v : 0; }
    return { n: typeof o.n === 'string' ? o.n.replace(/\s+/g, ' ').trim().slice(0, 20) : '', a: num(o.a), k: num(o.k), c: typeof o.c === 'string' ? o.c.slice(0, 30) : '' };
  }
  // ผู้ใช้เดิมที่ใส่ชื่อไว้ก่อนมีรายชื่อสาธารณะ: แจ้งครั้งเดียวว่าเพื่อนจะเห็นชื่อ
  function pubNotice() {
    if (ls('dsa-pub-notice') || !ls('dsa-nick')) return;
    var t = document.createElement('div');
    t.className = 'pub-toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<p><b>ใหม่:</b> ตอนนี้เพื่อนที่เปิดเว็บอยู่จะเห็นชื่อเล่น <b>' + esc(ls('dsa-nick')) + '</b> และจำนวนข้อที่คุณทำ กด "กำลังใช้งาน" มุมขวาบนเพื่อดูว่าใครเรียนอยู่ด้วย</p>' +
      '<div><button type="button" data-a="ok">โอเค</button><button type="button" class="ghost" data-a="hide">ซ่อนชื่อฉัน</button></div>';
    document.body.appendChild(t);
    t.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'hide') { ls('dsa-public', '0'); beat(); render(); }
      ls('dsa-pub-notice', '1'); t.remove();
    });
  }

  /* ---------- ตำแหน่งโดยประมาณจาก IP (ครั้งเดียวต่อแท็บ) ---------- */
  function geo() {
    var c = null; try { c = JSON.parse(sessionStorage.getItem('dsa-geo') || 'null'); } catch (e) {}
    if (c) return Promise.resolve(c);
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 5000);
    return fetch(GEO, ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.json(); }).then(function (j) {
      clearTimeout(to);
      var g = { r: String(j.region || '').slice(0, 40), c: String(j.city || '').slice(0, 40), cc: String(j.country_code || '').slice(0, 2) };
      try { sessionStorage.setItem('dsa-geo', JSON.stringify(g)); } catch (e) {}
      return g;
    }).catch(function () { clearTimeout(to); return { r: '', c: '', cc: '' }; });
  }
  function sealInfo(nick, g) {
    if (!subtle) return Promise.resolve('');
    var plain = JSON.stringify({ n: nick, r: g.r, c: g.c, cc: g.cc });
    var bytes = new TextEncoder().encode(plain);
    if (bytes.length > 190) bytes = new TextEncoder().encode(JSON.stringify({ n: nick, r: g.r, cc: g.cc }));
    return subtle.importKey('jwk', OWNER_PUB, ALG, false, ['encrypt'])
      .then(function (k) { return subtle.encrypt(ALG, k, bytes); })
      .then(b64).catch(function () { return ''; });
  }
  function openInfo(entry) {
    if (!ownerKey || !entry.x || entry.info || entry.opening) return;
    entry.opening = true;
    subtle.decrypt(ALG, ownerKey, unb64(entry.x)).then(function (buf) {
      entry.info = JSON.parse(new TextDecoder().decode(buf));
      renderList();
    }).catch(function () { entry.info = { n: '(ถอดรหัสไม่ได้)' }; renderList(); });
  }

  function gotHist(dev, s) {
    if (!ownerKey || !s) return;
    try {
      var o = JSON.parse(s), now = Date.now();
      if (o && o.del) { if (hist[dev]) { delete hist[dev]; saveHist(); renderList(); } return; }   // เจ้าของเว็บสั่งลบรายการนี้
      if (!o || typeof o.l !== 'number' || o.l > now + 3600000 || typeof o.x !== 'string' || o.x.length > 1000) return;
      var old = hist[dev];
      if (old && old.l > o.l) return;                       // ของที่เก็บไว้ใหม่กว่า
      var e = { f: +o.f || o.l, l: o.l, m: Math.max(0, Math.min(1e6, +o.m || 0)), v: Math.max(0, Math.min(1e5, +o.v || 0)), x: o.x, info: old && old.x === o.x ? old.info : null };
      hist[dev] = e;
      if (e.info) { saveHist(); renderList(); return; }
      subtle.decrypt(ALG, ownerKey, unb64(e.x)).then(function (buf) {
        e.info = JSON.parse(new TextDecoder().decode(buf)); saveHist(); renderList();
      }).catch(function () { delete hist[dev]; });
    } catch (err) {}
  }

  /* ---------- ตัวนับ ---------- */
  function devices() {
    var now = Date.now(), devs = {};
    Object.keys(seen).forEach(function (k) {
      var s = seen[k];
      if (now - s.at >= STALE) { delete seen[k]; return; }
      var d = devs[s.d] || (devs[s.d] = { tabs: 0, since: s.since, x: null, info: null });
      d.tabs++; d.since = Math.min(d.since, s.since); if (s.x) d.x = true;
      if (s.info) d.info = s.info;
      if (s.pub && (!d.pubAt || s.at >= d.pubAt)) { d.pub = s.pub; d.pubAt = s.at; }
    });
    if (!devs[device]) devs[device] = { tabs: 1, since: since, info: { n: ls('dsa-nick') || '' }, self: true };
    else { devs[device].self = true; if (!devs[device].info) devs[device].info = { n: ls('dsa-nick') || '' }; }
    devs[device].pub = myPub();
    return devs;
  }
  function render() {
    var n = Object.keys(devices()).length;
    var html = '<i aria-hidden="true"></i><span class="ol-l">กำลังใช้งาน </span><b>' + n + '</b> คน' + ' <span class="own-caret" aria-hidden="true">▾</span>';
    // เขียนทับเฉพาะตอนตัวเลขเปลี่ยน ไม่ให้แถบด้านบนวาดใหม่ทุก 20 วินาที
    if (el.hidden) el.hidden = false;
    if (el.innerHTML !== html) el.innerHTML = html;
    el.title = 'กดเพื่อดูว่าใครกำลังเรียนอยู่ด้วย';
    renderList();
  }

  /* ---------- รายชื่อ (ทุกคนเห็นชื่อเล่นกับจำนวนข้อ เจ้าของเว็บเห็นจังหวัดและประวัติเพิ่ม) ---------- */
  var list = null, view = 'now';
  function setupOwner() {
    el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-expanded', 'false');
    el.classList.add('own');
    list = document.createElement('div');
    list.className = 'own-list'; list.id = 'ownList'; list.hidden = true;
    document.body.appendChild(list);
    list.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-view]');
      if (b) { view = b.getAttribute('data-view'); renderList(); }
    });
    list.addEventListener('change', function (e) {
      if (e.target.id === 'pubName') { ls('dsa-public', e.target.checked ? '1' : '0'); beat(); renderList(); }
    });
    function toggle() {
      list.hidden = !list.hidden; el.setAttribute('aria-expanded', String(!list.hidden));
      if (!list.hidden) { var r = el.getBoundingClientRect(); list.style.top = (r.bottom + 6) + 'px'; list.style.right = Math.max(8, window.innerWidth - r.right) + 'px'; renderList(); }
    }
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    document.addEventListener('click', function (e) { var path = e.composedPath ? e.composedPath() : [e.target]; if (!list.hidden && path.indexOf(list) < 0 && path.indexOf(el) < 0) toggle(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !list.hidden) { toggle(); el.focus(); } });
  }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'เพิ่งเข้า' : m < 60 ? m + ' นาที' : Math.floor(m / 60) + ' ชม. ' + (m % 60) + ' นาที'; }
  function placeOf(i) { return [i.c, i.r].filter(function (x, j, a) { return x && a.indexOf(x) === j; }).join(', ') + (i.cc && i.cc !== 'TH' ? ' (' + i.cc + ')' : ''); }
  function mins(m) { return m < 60 ? m + ' นาที' : Math.floor(m / 60) + ' ชม. ' + (m % 60) + ' นาที'; }
  function when(t) {
    var d = new Date(t), now = new Date(), m = Math.round((Date.now() - t) / 60000);
    if (m < 2) return 'เมื่อกี้';
    if (m < 60) return m + ' นาทีที่แล้ว';
    var hm = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return 'วันนี้ ' + hm;
    var y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'เมื่อวาน ' + hm;
    return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + ' ' + hm;
  }
  function tabsBar(nNow, nHist) {
    if (!ownerKey) return '<div class="own-h">กำลังเรียนอยู่ด้วยกัน ' + nNow + ' คน</div>';
    return '<div class="own-tabs" role="tablist"><button type="button" role="tab" data-view="now" aria-selected="' + (view === 'now') + '">ตอนนี้ ' + nNow + '</button>' +
      '<button type="button" role="tab" data-view="hist" aria-selected="' + (view === 'hist') + '">ประวัติ ' + nHist + '</button><span>เห็นเฉพาะคุณ</span></div>';
  }
  function renderHist(nNow) {
    var online = {}; var ds = devices(); Object.keys(ds).forEach(function (k) { online[k] = 1; });
    var keys = Object.keys(hist).filter(function (k) { return k !== device && hist[k].info; });
    keys.sort(function (a, b) { return hist[b].l - hist[a].l; });
    list.innerHTML = tabsBar(nNow, keys.length) + (keys.length ? '<ul>' + keys.map(function (k) {
      var e = hist[k], i = e.info || {}, on = online[k];
      return '<li><b>' + esc(i.n || 'ไม่ระบุชื่อ') + (on ? ' <em class="own-on">● ออนไลน์</em>' : '') + '</b>' +
        '<span>' + esc(placeOf(i) || 'ไม่ทราบตำแหน่ง') + '</span>' +
        '<small>' + (on ? 'กำลังใช้งาน' : 'เข้าล่าสุด ' + when(e.l)) + ' · รวม ' + mins(e.m) + ' · เข้า ' + e.v + ' ครั้ง</small>' +
        '<small>ครั้งแรก ' + when(e.f) + '</small></li>';
    }).join('') + '</ul>' : '<p class="own-note">ยังไม่มีประวัติ คนที่เปิดเว็บเวอร์ชันใหม่จะเริ่มถูกบันทึก</p>') +
      '<p class="own-note">เวลารวมนับเฉพาะตอนที่หน้าเว็บเปิดอยู่บนจอ · บันทึกเก็บบน server ฟรีและสำรองในเครื่องนี้ ถ้า server ล้างข้อมูล คนที่ไม่กลับมาอีกอาจหายจากรายการ</p>';
  }
  function renderList() {
    if (!list || list.hidden) return;
    var ds = devices(), keys = Object.keys(ds);
    if (view === 'hist') { renderHist(keys.length); return; }
    keys.sort(function (a, b) { return ds[a].self ? -1 : ds[b].self ? 1 : ds[a].since - ds[b].since; });
    var nh = Object.keys(hist).filter(function (k) { return k !== device && hist[k].info; }).length;
    list.innerHTML = tabsBar(keys.length, nh) + '<ul>' + keys.map(function (k) {
      var d = ds[k], i = d.info || {}, p = d.pub, name;
      if (ownerKey) name = i.n || (p && p.n) || (!d.info && d.x ? 'กำลังถอดรหัส…' : 'ไม่ระบุชื่อ (ยังเปิดเว็บเวอร์ชันเก่า)');
      else name = d.self ? (ls('dsa-nick') || 'คุณ') : (p && p.n) || 'ไม่ระบุชื่อ';
      var hidden = ownerKey && p && !p.n && !d.self ? ' <em>(ซ่อนชื่อจากเพื่อน)</em>' : '';
      var prog = p ? 'ทำไปแล้ว ' + p.a + ' ข้อ · ถูก ' + p.k + ' ข้อ' : 'ยังเปิดเว็บเวอร์ชันเก่า (รีเฟรชแล้วจะเห็นจำนวนข้อ)';
      return '<li><b>' + esc(name) + (d.self ? ' <em>(คุณ)</em>' : '') + hidden + '</b>' +
        '<span class="own-prog">' + prog + '</span>' +
        (p && p.c ? '<small>กำลังอ่าน: ' + esc(p.c) + '</small>' : '') +
        (ownerKey ? '<small>' + esc(placeOf(i) || (d.self ? '' : 'ไม่ทราบตำแหน่ง')) + '</small>' : '') +
        '<small>อยู่มา ' + ago(d.since) + (d.tabs > 1 ? ' · ' + d.tabs + ' แท็บ' : '') + '</small>' +
        (d.self ? '<label class="own-pub"><input type="checkbox" id="pubName"' + (showName() ? ' checked' : '') + '> ให้เพื่อนเห็นชื่อเล่นของฉัน</label>' : '') + '</li>';
    }).join('') + '</ul>' + (ownerKey ? '<p class="own-note">จังหวัดและแท็บประวัติเห็นเฉพาะคุณ · ตำแหน่งคำนวณจาก IP จึงคลาดได้ · ข้อมูลนี้ใครก็ส่งปลอมเข้ามาได้ ใช้ดูคร่าว ๆ เท่านั้น</p>'
      : '<p class="own-note">จำนวนข้อนับจากที่แต่ละคนตอบในเครื่องตัวเอง อัปเดตทุก 20 วินาที</p>');
  }

  /* ---------- MQTT ---------- */
  function payload() { var o = { d: device, t: Date.now(), s: since, p: myPub() }; if (secret) o.x = secret; return JSON.stringify(o); }
  function beat() {
    var h = tick();
    if (!client || !client.connected) return;
    client.publish(topic, payload(), { retain: true, qos: 0 });
    if (secret) client.publish(HIST + device, JSON.stringify({ f: h.f, l: h.l, m: Math.round(h.ms / 60000), v: h.v, x: secret }), { retain: true, qos: 0 });
  }
  function connect() {
    var url = BROKERS[brokerIdx];
    client = window.mqtt.connect(url, {
      clientId: 'dsa_' + tab, clean: true, keepalive: 30, reconnectPeriod: 5000, connectTimeout: 8000,
      will: { topic: topic, payload: '', retain: true, qos: 0 }
    });
    var failed = setTimeout(function () {
      if (client && !client.connected && brokerIdx + 1 < BROKERS.length) { client.end(true); brokerIdx++; connect(); }
    }, 9000);
    client.on('connect', function () {
      clearTimeout(failed);
      client.subscribe(ROOT + '+', { qos: 0 });
      ext.forEach(function (x) { client.subscribe(x.p + '#', { qos: 0 }); });
      if (ownerKey) client.subscribe(HIST + '+', { qos: 0 });
      beat();
      clearInterval(timer); timer = setInterval(function () { beat(); render(); }, BEAT);
      render();
    });
    client.on('message', function (t, msg) {
      var s = msg && msg.toString();
      for (var xi = 0; xi < ext.length; xi++) if (t.indexOf(ext[xi].p) === 0) { try { ext[xi].cb(t, s); } catch (err) {} return; }
      if (t.indexOf(HIST) === 0) { gotHist(t.slice(HIST.length).slice(0, 24), s); return; }
      if (!s) { delete seen[t]; render(); return; }           // แท็บนั้นปิดแล้ว (Last Will)
      try {
        var o = JSON.parse(s);
        // เครื่องที่ออนไลน์ส่งสถานะทุก 20 วินาที สถานะที่เก่ากว่า 2 นาทีคือของที่ค้าง ไม่นับ (เผื่อนาฬิกาเครื่องต่างกันได้บ้าง)
        if (!o || !o.d || (typeof o.t === 'number' && Date.now() - o.t > 120000)) return;
        var prev = seen[t];
        var x = typeof o.x === 'string' && o.x.length < 1000 ? o.x : null;
        var e = { d: String(o.d).slice(0, 24), at: Date.now(), since: seenSince(String(o.d).slice(0, 24), o.s), x: x, info: prev && prev.x === x ? prev.info : null, pub: o.p && typeof o.p === 'object' ? cleanPub(o.p) : null };
        seen[t] = e;
        openInfo(e);
      } catch (err) { return; }
      render();
    });
    client.on('offline', function () { el.hidden = true; });
    client.on('error', function () { /* reconnect handles it */ });
  }

  // ปิดแท็บ: ส่งสถานะว่างทันที แต่ไม่เรียก end()
  // ถ้าเรียก end() ระบบจะส่ง DISCONNECT แบบปกติ broker จึงไม่ส่ง Last Will และถ้าข้อความว่างยังส่งไม่ทัน สถานะเก่าจะค้าง
  window.addEventListener('pagehide', function () {
    try { if (client && client.connected) client.publish(topic, '', { retain: true, qos: 0 }); } catch (e) {}
    clearInterval(timer);
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { beat(); render(); } });
  window.addEventListener('pageshow', function (e) { if (e.persisted && window.mqtt) { seen = {}; connect(); } });

  function loadLib() {
    var s = document.createElement('script');
    s.src = LIB; s.async = true; s.crossOrigin = 'anonymous';
    s.onload = function () { if (window.mqtt) connect(); };
    s.onerror = function () { el.hidden = true; };
    document.head.appendChild(s);
  }
  var lastPub = '';
  setInterval(function () { var p = JSON.stringify(myPub()); if (p !== lastPub) { lastPub = p; if (client && client.connected) { beat(); renderList(); } } }, 3000);

  function start() {
    askNick().then(function (nick) {
      return Promise.all([geo().then(function (g) { return sealInfo(nick, g); }), ownerReady]);
    }).then(function (r) { secret = r[0] || ''; setupOwner(); loadLib(); pubNotice(); });
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
})();

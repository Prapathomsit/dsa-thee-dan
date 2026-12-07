/* ตัวนับคนที่กำลังเปิดเว็บ + รายชื่อที่เจ้าของเว็บเห็นคนเดียว (ไม่มีเซิร์ฟเวอร์ของเรา ไม่เสียเงิน)
   - ใช้ public MQTT broker ฟรี แต่ละแท็บ publish สถานะ (retained) ไว้ที่ topic ของตัวเอง พร้อม Last Will ที่ลบสถานะทิ้ง
   - ทุกคนเห็นแค่ "กำลังใช้งาน N คน" (นับเป็นเครื่อง หลายแท็บในเครื่องเดียวนับเป็น 1)
   - เข้าเว็บครั้งแรกต้องใส่ชื่อเล่น ชื่อเล่นกับจังหวัดโดยประมาณ (จาก IP ผ่าน get.geojs.io) ถูกเข้ารหัสด้วย
     public key ของเจ้าของเว็บ (RSA-OAEP) ก่อนส่ง คนอื่นที่ดักฟัง broker อ่านไม่ได้
   - เครื่องของเจ้าของเว็บเก็บ private key ไว้ใน localStorage (ตั้งครั้งเดียวด้วยลิงก์ #admin=...) จึงถอดรหัสและเห็นรายชื่อได้
   - ถ้าเชื่อมต่อไม่ได้ ตัวนับจะซ่อน หน้าเว็บส่วนอื่นใช้ได้ตามปกติ */
(function () {
  'use strict';
  var LIB = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js';
  var BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var ROOT = 'prapathomsit/dsa-thee-dan/v1/online/';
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
  var seen = {};             // tabTopic -> {d, at, x (ciphertext), info}
  var client = null, brokerIdx = 0, timer = null, secret = '';

  /* ---------- เจ้าของเว็บ: รับ private key จากลิงก์ #admin=... ครั้งเดียว ---------- */
  var ownerKey = null;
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
        '<p class="nick-note">ชื่อเล่นและจังหวัดโดยประมาณ (คำนวณจาก IP) จะแสดงให้<b>เจ้าของเว็บคนเดียว</b>เห็นตอนที่คุณเปิดเว็บอยู่ ข้อมูลถูกเข้ารหัสก่อนส่ง ผู้ใช้คนอื่นเห็นแค่จำนวนคน ไม่เก็บประวัติ</p></form>';
      document.body.appendChild(wrap);
      document.documentElement.classList.add('nick-lock');
      var inp = wrap.querySelector('#nickIn');
      setTimeout(function () { inp.focus(); }, 50);
      wrap.querySelector('#nickForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 20);
        if (!v) { inp.focus(); return; }
        ls('dsa-nick', v);
        wrap.remove();
        document.documentElement.classList.remove('nick-lock');
        done(v);
      });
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

  /* ---------- ตัวนับ ---------- */
  function devices() {
    var now = Date.now(), devs = {};
    Object.keys(seen).forEach(function (k) {
      var s = seen[k];
      if (now - s.at >= STALE) { delete seen[k]; return; }
      var d = devs[s.d] || (devs[s.d] = { tabs: 0, since: s.since, x: null, info: null });
      d.tabs++; d.since = Math.min(d.since, s.since); if (s.x) d.x = true;
      if (s.info) d.info = s.info;
    });
    if (!devs[device]) devs[device] = { tabs: 1, since: since, info: { n: ls('dsa-nick') || '' }, self: true };
    else { devs[device].self = true; if (!devs[device].info) devs[device].info = { n: ls('dsa-nick') || '' }; }
    return devs;
  }
  function render() {
    var n = Object.keys(devices()).length;
    var html = '<i aria-hidden="true"></i>กำลังใช้งาน <b>' + n + '</b> คน' + (ownerKey ? ' <span class="own-caret" aria-hidden="true">▾</span>' : '');
    // เขียนทับเฉพาะตอนตัวเลขเปลี่ยน ไม่ให้แถบด้านบนวาดใหม่ทุก 20 วินาที
    if (el.hidden) el.hidden = false;
    if (el.innerHTML !== html) el.innerHTML = html;
    el.title = ownerKey ? 'กดเพื่อดูว่าใครกำลังใช้งาน (เห็นเฉพาะเจ้าของเว็บ)' : 'จำนวนเครื่องที่เปิดเว็บนี้อยู่ตอนนี้ (หลายแท็บในเครื่องเดียวนับเป็น 1)';
    renderList();
  }

  /* ---------- รายชื่อ (เฉพาะเจ้าของเว็บ) ---------- */
  var list = null;
  function setupOwner() {
    if (!ownerKey) return;
    el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-expanded', 'false');
    el.classList.add('own');
    list = document.createElement('div');
    list.className = 'own-list'; list.id = 'ownList'; list.hidden = true;
    document.body.appendChild(list);
    function toggle() {
      list.hidden = !list.hidden; el.setAttribute('aria-expanded', String(!list.hidden));
      if (!list.hidden) { var r = el.getBoundingClientRect(); list.style.top = (r.bottom + 6) + 'px'; list.style.right = Math.max(8, window.innerWidth - r.right) + 'px'; renderList(); }
    }
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    document.addEventListener('click', function (e) { if (!list.hidden && !list.contains(e.target) && !el.contains(e.target)) toggle(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !list.hidden) { toggle(); el.focus(); } });
  }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'เพิ่งเข้า' : m < 60 ? m + ' นาที' : Math.floor(m / 60) + ' ชม. ' + (m % 60) + ' นาที'; }
  function renderList() {
    if (!list || list.hidden) return;
    var ds = devices(), keys = Object.keys(ds);
    keys.sort(function (a, b) { return ds[a].self ? -1 : ds[b].self ? 1 : ds[a].since - ds[b].since; });
    list.innerHTML = '<div class="own-h">กำลังใช้งาน ' + keys.length + ' คน <span>เห็นเฉพาะคุณ</span></div><ul>' + keys.map(function (k) {
      var d = ds[k], i = d.info || {};
      var place = [i.c, i.r].filter(function (x, j, a) { return x && a.indexOf(x) === j; }).join(', ') + (i.cc && i.cc !== 'TH' ? ' (' + i.cc + ')' : '');
      return '<li><b>' + esc(i.n || (!d.info && d.x ? 'กำลังถอดรหัส…' : 'ไม่ระบุชื่อ (ยังเปิดเว็บเวอร์ชันเก่า)')) + (d.self ? ' <em>(คุณ)</em>' : '') + '</b>' +
        '<span>' + esc(place || (d.self ? '' : 'ไม่ทราบตำแหน่ง')) + '</span>' +
        '<small>อยู่มา ' + ago(d.since) + (d.tabs > 1 ? ' · ' + d.tabs + ' แท็บ' : '') + '</small></li>';
    }).join('') + '</ul><p class="own-note">ตำแหน่งคำนวณจาก IP จึงคลาดได้ เช่น เน็ตมือถือมักขึ้นเป็นกรุงเทพฯ · ข้อมูลนี้ใครก็ส่งปลอมเข้ามาได้ ใช้ดูคร่าว ๆ เท่านั้น</p>';
  }

  /* ---------- MQTT ---------- */
  function payload() { var o = { d: device, t: Date.now(), s: since }; if (secret) o.x = secret; return JSON.stringify(o); }
  function beat() { if (client && client.connected) client.publish(topic, payload(), { retain: true, qos: 0 }); }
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
      beat();
      clearInterval(timer); timer = setInterval(function () { beat(); render(); }, BEAT);
      render();
    });
    client.on('message', function (t, msg) {
      var s = msg && msg.toString();
      if (!s) { delete seen[t]; render(); return; }           // แท็บนั้นปิดแล้ว (Last Will)
      try {
        var o = JSON.parse(s);
        // เครื่องที่ออนไลน์ส่งสถานะทุก 20 วินาที สถานะที่เก่ากว่า 2 นาทีคือของที่ค้าง ไม่นับ (เผื่อนาฬิกาเครื่องต่างกันได้บ้าง)
        if (!o || !o.d || (typeof o.t === 'number' && Date.now() - o.t > 120000)) return;
        var prev = seen[t];
        var x = typeof o.x === 'string' && o.x.length < 1000 ? o.x : null;
        var e = { d: String(o.d).slice(0, 24), at: Date.now(), since: (typeof o.s === 'number' && o.s <= Date.now() + 60000 && Date.now() - o.s < 86400000) ? o.s : (prev ? prev.since : Date.now()), x: x, info: prev && prev.x === x ? prev.info : null };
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
  function start() {
    askNick().then(function (nick) {
      return Promise.all([geo().then(function (g) { return sealInfo(nick, g); }), ownerReady]);
    }).then(function (r) { secret = r[0] || ''; setupOwner(); loadLib(); });
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
})();

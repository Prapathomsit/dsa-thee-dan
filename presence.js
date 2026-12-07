/* ตัวนับคนที่กำลังเปิดเว็บ (ไม่มีเซิร์ฟเวอร์ของเราเอง ไม่เสียเงิน)
   - ใช้ public MQTT broker ฟรีที่ไม่ต้องสมัคร
   - แต่ละแท็บ publish สถานะ (retained) ไว้ที่ topic ของตัวเอง พร้อม Last Will ที่ลบสถานะทิ้ง
     เมื่อแท็บปิดหรือเน็ตหลุด broker จะส่ง Last Will ให้เอง
   - นับ "เครื่อง" จาก id สุ่มที่เก็บใน localStorage (หลายแท็บในเครื่องเดียวนับเป็น 1)
   - ไม่เก็บและไม่ส่ง IP หรือข้อมูลส่วนตัว มีแค่ id สุ่มกับเวลา
   - ถ้าเชื่อมต่อไม่ได้ ตัวนับจะซ่อน หน้าเว็บส่วนอื่นใช้ได้ตามปกติ */
(function () {
  'use strict';
  var LIB = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js';
  var BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var ROOT = 'prapathomsit/dsa-thee-dan/v1/online/';
  var BEAT = 20000;          // ส่งสถานะซ้ำทุก 20 วินาที
  var STALE = 150000;        // ไม่ได้ยินเกิน 2.5 นาทีถือว่าออกไปแล้ว

  var el = document.getElementById('online');
  if (!el || !('WebSocket' in window)) return;

  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  var device;
  try { device = localStorage.getItem('dsa-device'); if (!device) { device = rid(); localStorage.setItem('dsa-device', device); } }
  catch (e) { device = rid(); }
  var tab = rid();
  var topic = ROOT + tab;

  var seen = {};             // tabTopic -> {d: deviceId, at: เวลาที่ได้ยินล่าสุด (นาฬิกาเครื่องเรา)}
  var client = null, brokerIdx = 0, timer = null;

  function render() {
    var now = Date.now(), devs = {};
    Object.keys(seen).forEach(function (k) { if (now - seen[k].at < STALE) devs[seen[k].d] = 1; else delete seen[k]; });
    devs[device] = 1;        // ตัวเองออนไลน์อยู่แน่นอน
    var n = Object.keys(devs).length;
    el.hidden = false;
    el.innerHTML = '<i aria-hidden="true"></i>กำลังใช้งาน <b>' + n + '</b> คน';
    el.title = 'จำนวนเครื่องที่เปิดเว็บนี้อยู่ตอนนี้ (หลายแท็บในเครื่องเดียวนับเป็น 1)';
  }
  function payload() { return JSON.stringify({ d: device, t: Date.now() }); }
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
        if (o && o.d && !(typeof o.t === 'number' && Date.now() - o.t > 120000)) seen[t] = { d: String(o.d).slice(0, 24), at: Date.now() };
      } catch (e) { return; }
      render();
    });
    client.on('offline', function () { el.hidden = true; });
    client.on('error', function () { /* reconnect handles it */ });
  }

  // ปิดแท็บ: ส่งสถานะว่างทันที แต่ไม่เรียก end()
  // ถ้าเรียก end() ระบบจะส่ง DISCONNECT แบบปกติ broker จึงไม่ส่ง Last Will และถ้าข้อความว่างยังส่งไม่ทัน สถานะเก่าจะค้าง
  // ปล่อยให้ socket ขาดไปพร้อมหน้าเว็บ broker จะส่ง Last Will (สถานะว่าง) ให้เองอีกชั้น
  window.addEventListener('pagehide', function () {
    try { if (client && client.connected) client.publish(topic, '', { retain: true, qos: 0 }); } catch (e) {}
    clearInterval(timer);
  });
  // ซ่อนแท็บนานบนมือถือ browser อาจหยุด JS: ส่งสถานะใหม่ทันทีเมื่อกลับมา
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { beat(); render(); } });
  // Safari เก็บหน้าไว้ใน back/forward cache กลับมาแล้วต้องต่อใหม่
  window.addEventListener('pageshow', function (e) { if (e.persisted && window.mqtt) { seen = {}; connect(); } });

  function start() {
    var s = document.createElement('script');
    s.src = LIB; s.async = true; s.crossOrigin = 'anonymous';
    s.onload = function () { if (window.mqtt) connect(); };
    s.onerror = function () { el.hidden = true; };
    document.head.appendChild(s);
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
})();

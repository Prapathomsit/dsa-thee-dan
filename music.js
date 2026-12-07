/* ฟังเพลงจาก YouTube ระหว่างอ่าน
   วางลิงก์ YouTube (คลิป, playlist, youtu.be, shorts, music.youtube.com) แล้วเล่นในกล่องเล็กที่ลากย้ายได้
   ย่อเหลือแค่แถบควบคุมได้โดยเพลงยังเล่นต่อ จำลิงก์ล่าสุดไว้ 5 อัน (เก็บในเครื่อง)
   ใช้ youtube-nocookie.com เพื่อไม่ให้ YouTube ฝังคุกกี้ติดตามก่อนกดเล่น */
(function () {
  'use strict';
  var btn = document.getElementById('muBtn');
  if (!btn) return;
  var RECENT = 'dsa-music-recent', POS = 'dsa-music-pos';
  // สถานีเพลงสดที่เปิดยาวทั้งวัน (เช็กแล้วว่ายังออนอากาศ ธ.ค. 2026 ถ้าวันไหนเล่นไม่ได้ ให้วางลิงก์เองแทน)
  var PRESETS = [
    ['lofi อ่านหนังสือ', 'https://www.youtube.com/watch?v=rFZHOHl-L8A'],
    ['jazzy lofi', 'https://www.youtube.com/watch?v=5yx6BWlEVcY'],
    ['synthwave', 'https://www.youtube.com/watch?v=4xDzrJKXOOY'],
    ['lofi คริสต์มาส', 'https://www.youtube.com/watch?v=4t4AQ15yj1M']
  ];

  function parse(url) {
    url = String(url || '').trim();
    if (!url) return null;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    var u; try { u = new URL(url); } catch (e) { return null; }
    var host = u.hostname.replace(/^(www|m|music)\./, '');
    var id = '', list = u.searchParams.get('list') || '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      var m = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/);
      id = m ? m[1] : (u.searchParams.get('v') || '');
    } else return null;
    if (id && !/^[\w-]{11}$/.test(id)) id = '';
    if (list && !/^[\w-]{10,64}$/.test(list)) list = '';
    // list=RD... คือ Mix ที่ YouTube สุ่มให้แต่ละคน ฝังในเว็บอื่นไม่ได้ ถ้ามีคลิปอยู่แล้วให้เล่นคลิปนั้นอย่างเดียว
    if (id && /^RD/.test(list)) list = '';
    if (!id && !list) return null;
    var t = parseInt(u.searchParams.get('t') || u.searchParams.get('start') || '0', 10) || 0;
    return { id: id, list: list, t: t };
  }
  function embed(p) {
    var q = 'autoplay=1&rel=0&playsinline=1&modestbranding=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin) + (p.list ? '&list=' + encodeURIComponent(p.list) : '') + (p.t ? '&start=' + p.t : '');
    if (!p.list && p.id) q += '&loop=1&playlist=' + p.id;     // คลิปเดียว: วนซ้ำ
    return 'https://www.youtube-nocookie.com/embed/' + (p.id || 'videoseries') + '?' + q;
  }
  function recent() { try { return JSON.parse(localStorage.getItem(RECENT) || '[]') || []; } catch (e) { return []; } }
  function remember(url) {
    var r = recent().filter(function (x) { return x !== url; }); r.unshift(url);
    try { localStorage.setItem(RECENT, JSON.stringify(r.slice(0, 5))); } catch (e) {}
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var box = document.createElement('section');
  box.id = 'muBox'; box.className = 'mu-box'; box.hidden = true;
  box.setAttribute('aria-label', 'ฟังเพลงจาก YouTube');
  box.innerHTML =
    '<div class="mu-bar" id="muDrag" title="ลากตรงนี้เพื่อย้าย"><b>เพลง</b><span class="mu-now" id="muNow"></span>' +
      '<button type="button" class="mu-i" id="muMin" aria-expanded="true" title="ย่อ (เพลงยังเล่นต่อ)">ย่อ</button>' +
      '<button type="button" class="mu-i" id="muClose" aria-label="ปิดและหยุดเพลง" title="ปิดและหยุดเพลง">×</button></div>' +
    '<div class="mu-ctl" id="muCtl" hidden>' +
      '<button type="button" class="mu-i" id="muPlay" aria-label="หยุดชั่วคราว">หยุดชั่วคราว</button>' +
      '<button type="button" class="mu-i" id="muMute" aria-pressed="false">ปิดเสียง</button>' +
      '<input type="range" id="muVol" min="0" max="100" step="5" aria-label="ระดับเสียง">' +
      '<span class="mu-volv" id="muVolV" aria-hidden="true"></span>' +
      '<button type="button" class="mu-i" id="muStop" title="หยุดเพลงแล้วเลือกเพลงใหม่ได้">ปิดเพลง</button>' +
    '</div>' +
    '<div class="mu-body" id="muBody">' +
      '<p class="mu-err mu-hint" id="muHint" role="status" hidden></p>' +
      '<div class="mu-video" id="muVideo"><p class="mu-empty">วางลิงก์ YouTube ด้านล่าง เป็นคลิปเดียวหรือ playlist ก็ได้</p></div>' +
      '<div class="mu-pre" id="muPre">' + PRESETS.map(function (p) { return '<button type="button" data-u="' + p[1] + '">' + p[0] + '</button>'; }).join('') + '</div>' +
      '<form class="mu-form" id="muForm"><input id="muUrl" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="วางลิงก์ YouTube" aria-label="ลิงก์ YouTube" autocomplete="off"><button type="submit">เล่น</button></form>' +
      '<p class="mu-err" id="muErr" role="alert" hidden></p>' +
      '<div class="mu-recent" id="muRecent"></div>' +
      '<a class="mu-more" href="https://www.youtube.com/results?search_query=lofi+study+beats" target="_blank" rel="noopener">หาเพลงอื่นบน YouTube แล้วคัดลอกลิงก์มาวาง ↗</a>' +
    '</div>';
  document.body.appendChild(box);
  var $ = function (s) { return box.querySelector(s); };

  /* ---------- ตำแหน่ง ---------- */
  var pos; try { pos = JSON.parse(localStorage.getItem(POS) || 'null'); } catch (e) {}
  if (!pos) pos = { x: 12, y: 99999 };   // เริ่มที่มุมซ้ายล่าง (place() ดันให้อยู่ในจอ)
  function place() {
    var W = window.innerWidth, H = window.innerHeight, w = box.offsetWidth || 340, h = box.offsetHeight || 44;
    // ให้ทั้งกล่องอยู่ในจอ ถ้ากล่องสูงกว่าจอ ให้แถบด้านบนยังจับลากได้
    pos.x = Math.max(4 - w + 80, Math.min(pos.x, W - 80)); pos.y = Math.max(4, Math.min(pos.y, H - Math.min(h, H - 8) - 4));
    box.style.left = pos.x + 'px'; box.style.top = pos.y + 'px';
  }
  var drag = $('#muDrag');
  drag.addEventListener('pointerdown', function (e) {
    if (e.button > 0 || e.target.closest('button')) return;
    e.preventDefault(); drag.setPointerCapture(e.pointerId);
    var sx = e.clientX, sy = e.clientY, s = { x: pos.x, y: pos.y };
    // ระหว่างลาก iframe จะกินเมาส์ ปิดไว้ชั่วคราว
    box.classList.add('dragging');
    function mv(ev) { pos.x = s.x + ev.clientX - sx; pos.y = s.y + ev.clientY - sy; place(); }
    function up() { drag.removeEventListener('pointermove', mv); drag.removeEventListener('pointerup', up); drag.removeEventListener('pointercancel', up); box.classList.remove('dragging'); try { localStorage.setItem(POS, JSON.stringify(pos)); } catch (e) {} }
    drag.addEventListener('pointermove', mv); drag.addEventListener('pointerup', up); drag.addEventListener('pointercancel', up);
  });
  window.addEventListener('resize', function () { if (!box.hidden) place(); });
  if (window.ResizeObserver) new ResizeObserver(function () { if (!box.hidden) place(); }).observe(box);   // เนื้อหาในกล่องสูงขึ้น ดันกลับเข้าจอ

  /* ---------- เล่น ---------- */
  function paintRecent() {
    var r = recent();
    $('#muRecent').innerHTML = r.length ? '<small>เคยเล่น</small>' + r.map(function (u) { return '<button type="button" class="mu-r" data-u="' + esc(u) + '" title="' + esc(u) + '">' + esc(u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 44)) + '</button>'; }).join('') : '';
  }
  /* ---------- ควบคุมเสียงผ่าน YouTube IFrame API (ส่งคำสั่งด้วย postMessage) ---------- */
  var vol = 60, muted = false, paused = false;
  try { var sv = JSON.parse(localStorage.getItem('dsa-music-vol') || 'null'); if (sv) { vol = Math.max(0, Math.min(100, +sv.v || 0)); muted = !!sv.m; } } catch (e) {}
  function saveVol() { try { localStorage.setItem('dsa-music-vol', JSON.stringify({ v: vol, m: muted })); } catch (e) {} }
  function frame() { return $('#muVideo iframe'); }
  function cmd(func, args) {
    var f = frame(); if (!f || !f.contentWindow) return;
    try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), '*'); } catch (e) {}
  }
  function applyVol() { cmd('setVolume', [vol]); cmd(muted || vol === 0 ? 'mute' : 'unMute'); }
  function paintCtl() {
    $('#muVol').value = vol; $('#muVolV').textContent = muted ? 'ปิดเสียง' : vol + '%';
    $('#muMute').textContent = muted ? 'เปิดเสียง' : 'ปิดเสียง'; $('#muMute').setAttribute('aria-pressed', String(muted));
    $('#muPlay').textContent = paused ? 'เล่นต่อ' : 'หยุดชั่วคราว'; $('#muPlay').setAttribute('aria-label', paused ? 'เล่นต่อ' : 'หยุดชั่วคราว');
  }
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    var f = frame(); if (!f || e.source !== f.contentWindow) return;
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (err) { return; }
    if (!d) return;
    if (d.event === 'onReady') { applyVol(); listen(); }
    if (d.event === 'onError') { blocked(d.info); return; }
    var st = d.info && typeof d.info.playerState === 'number' ? d.info.playerState : (d.event === 'onStateChange' ? d.info : null);
    if (st === 1) { played = true; hint(''); paused = false; paintCtl(); } else if (st === 2) { paused = true; paintCtl(); }
  });
  var played = false, hintT = 0, cur = '';
  function listen() {
    var f = frame(); if (!f) return;
    try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'mu', channel: 'widget' }), '*'); } catch (e) {}
    ['onReady', 'onStateChange', 'onError'].forEach(function (ev) { cmd('addEventListener', [ev]); });
  }
  function hint(t, html) { var h = $('#muHint'); if (html) h.innerHTML = html; else h.textContent = t; h.hidden = !t && !html; }
  function ytLink() { var p = parse(cur); return p ? 'https://www.youtube.com/' + (p.id ? 'watch?v=' + p.id : 'playlist?list=' + p.list) : 'https://www.youtube.com/'; }
  // 101/150/152/153 = เจ้าของคลิปไม่ให้เล่นบนเว็บอื่น (เจอบ่อยกับเพลงของค่ายเพลง), 100 = คลิปถูกลบหรือเป็นส่วนตัว
  function blocked(code) {
    played = true; clearTimeout(hintT);
    var why = code === 100 ? 'คลิปนี้ถูกลบหรือตั้งเป็นส่วนตัว' : code === 2 ? 'ลิงก์นี้ไม่ถูกต้อง' : 'เจ้าของคลิปไม่อนุญาตให้เล่นบนเว็บอื่น (เจอบ่อยกับเพลงของค่ายเพลงและ MV)';
    hint('', '<b>เล่นคลิปนี้ไม่ได้:</b> ' + esc(why) + ' ลองค้นชื่อเพลงต่อด้วย "lyrics", "cover" หรือ "lofi" แล้วเลือกคลิปอื่น หรือ <a href="' + esc(ytLink()) + '" target="_blank" rel="noopener">เปิดใน YouTube ↗</a>');
  }
  function hook(f) {
    f.addEventListener('load', function () {
      // บอก player ว่าเราฟังอยู่ แล้วตั้งเสียงซ้ำสองสามครั้ง เผื่อ player ยังไม่พร้อม
      [0, 600, 2000].forEach(function (t) { setTimeout(listen, t); });
      [300, 1200, 3000, 6000].forEach(function (t) { setTimeout(applyVol, t); });
    });
    // มือถือบางรุ่น (โดยเฉพาะ iPhone) ไม่ยอมให้เล่นอัตโนมัติ ต้องแตะปุ่มเล่นในวิดีโอเอง
    clearTimeout(hintT); hintT = setTimeout(function () {
      if (!played) hint('ถ้ายังไม่มีเสียง แตะปุ่ม ▶ ในวิดีโอ 1 ครั้ง และเช็กว่าเครื่องไม่ได้ปิดเสียงอยู่');
    }, 7000);
  }
  $('#muVol').addEventListener('input', function () { vol = +this.value; if (vol > 0) muted = false; applyVol(); saveVol(); paintCtl(); });
  $('#muMute').addEventListener('click', function () { muted = !muted; if (!muted && vol === 0) vol = 40; applyVol(); saveVol(); paintCtl(); });
  $('#muPlay').addEventListener('click', function () { paused = !paused; cmd(paused ? 'pauseVideo' : 'playVideo'); paintCtl(); });
  $('#muStop').addEventListener('click', function () { stop(); });

  function play(url) {
    var p = parse(url), err = $('#muErr');
    if (!p) { err.textContent = 'ลิงก์นี้ไม่ใช่ลิงก์ YouTube ลองคัดลอกลิงก์จากปุ่มแชร์ของ YouTube'; err.hidden = false; return; }
    err.hidden = true; cur = url; played = false; hint('');
    $('#muVideo').innerHTML = '<iframe src="' + embed(p) + '" title="YouTube" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    $('#muNow').textContent = p.list ? 'playlist' : 'กำลังเล่น';
    hook(frame()); paused = false; $('#muCtl').hidden = false; paintCtl();
    window.__musicOn = true;
    remember(url); paintRecent(); $('#muUrl').value = '';
    btn.classList.add('run');
  }
  function stop() { clearTimeout(hintT); hint(''); $('#muVideo').innerHTML = '<p class="mu-empty">วางลิงก์ YouTube ด้านล่าง เป็นคลิปเดียวหรือ playlist ก็ได้</p>'; $('#muNow').textContent = ''; $('#muCtl').hidden = true; window.__musicOn = false; btn.classList.remove('run'); }

  $('#muForm').addEventListener('submit', function (e) { e.preventDefault(); play($('#muUrl').value); });
  $('#muPre').addEventListener('click', function (e) { var b = e.target.closest('[data-u]'); if (b) play(b.getAttribute('data-u')); });
  $('#muRecent').addEventListener('click', function (e) { var b = e.target.closest('[data-u]'); if (b) play(b.getAttribute('data-u')); });
  $('#muMin').addEventListener('click', function () {
    var min = box.classList.toggle('min');
    this.textContent = min ? 'ขยาย' : 'ย่อ'; this.setAttribute('aria-expanded', String(!min));
    place();
  });
  $('#muClose').addEventListener('click', function () { stop(); box.hidden = true; btn.setAttribute('aria-expanded', 'false'); });
  btn.addEventListener('click', function () {
    if (box.hidden) { box.hidden = false; box.classList.remove('min'); $('#muMin').textContent = 'ย่อ'; place(); paintRecent(); if (!window.__musicOn) $('#muUrl').focus(); }
    else if (box.classList.contains('min')) { box.classList.remove('min'); $('#muMin').textContent = 'ย่อ'; place(); }
    else { box.classList.add('min'); $('#muMin').textContent = 'ขยาย'; place(); }
    btn.setAttribute('aria-expanded', String(!box.hidden));
  });
})();

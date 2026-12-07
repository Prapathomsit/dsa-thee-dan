/* กระดาษทด: หน้าต่างลอยที่ลากไปไว้ตรงไหนของจอก็ได้ ย่อขยายได้ เขียนด้วยเมาส์ นิ้ว หรือปากกา
   เลือกสี ขนาดเส้น ยางลบ ย้อนกลับ ล้างหน้า ภาพเก็บไว้ในเครื่อง (localStorage) ปิดแล้วเปิดใหม่ยังอยู่ */
(function () {
  'use strict';
  var btn = document.getElementById('spBtn');
  if (!btn) return;
  var KEY = 'dsa-scratch', POS = 'dsa-scratch-pos';
  var COLORS = [['#14213d', 'ดำ'], ['#2b59c3', 'น้ำเงิน'], ['#c0392b', 'แดง'], ['#1b7f56', 'เขียว'], ['#a65f00', 'ส้ม']];

  var box = document.createElement('section');
  box.id = 'spBox'; box.className = 'sp-box'; box.hidden = true;
  box.setAttribute('aria-label', 'กระดาษทด');
  box.innerHTML =
    '<div class="sp-bar" id="spDrag" title="ลากตรงนี้เพื่อย้าย">' +
      '<b class="sp-title">กระดาษทด</b>' +
      '<div class="sp-tools">' +
        COLORS.map(function (c, i) { return '<button type="button" class="sp-c" data-c="' + c[0] + '" style="--c:' + c[0] + '" aria-label="ปากกาสี' + c[1] + '" aria-pressed="' + (i === 0) + '"></button>'; }).join('') +
        '<button type="button" class="sp-t" data-tool="erase" aria-pressed="false" title="ยางลบ">ยางลบ</button>' +
        '<select id="spSize" aria-label="ขนาดเส้น"><option value="2">เส้นเล็ก</option><option value="4" selected>เส้นกลาง</option><option value="8">เส้นใหญ่</option></select>' +
        '<button type="button" class="sp-t" id="spUndo" title="ย้อนกลับ">ย้อน</button>' +
        '<button type="button" class="sp-t" id="spClear" title="ล้างทั้งหน้า">ล้าง</button>' +
      '</div>' +
      '<button type="button" class="sp-x" id="spClose" aria-label="ปิดกระดาษทด">×</button>' +
    '</div>' +
    '<div class="sp-area" id="spArea"><canvas id="spCanvas" aria-label="พื้นที่ทดเลข ใช้เมาส์ นิ้ว หรือปากกาเขียน"></canvas></div>' +
    '<div class="sp-grip" id="spGrip" aria-hidden="true" title="ลากเพื่อย่อขยาย"></div>';
  document.body.appendChild(box);

  var cv = box.querySelector('#spCanvas'), ctx = cv.getContext('2d');
  var color = COLORS[0][0], erase = false, undo = [], dpr = Math.max(1, window.devicePixelRatio || 1);
  var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)');

  /* ---------- ตำแหน่งและขนาด ---------- */
  function clampPos(p) {
    var W = window.innerWidth, H = window.innerHeight;
    p.w = Math.max(260, Math.min(p.w, W - 8)); p.h = Math.max(220, Math.min(p.h, H - 8));
    p.x = Math.max(4 - p.w + 80, Math.min(p.x, W - 80)); p.y = Math.max(4, Math.min(p.y, H - 44));
    return p;
  }
  var pos; try { pos = JSON.parse(localStorage.getItem(POS) || 'null'); } catch (e) {}
  if (!pos) { var w = Math.min(460, window.innerWidth - 16), h = Math.min(380, window.innerHeight - 140); pos = { x: window.innerWidth - w - 12, y: window.innerHeight - h - 12, w: w, h: h }; }
  function place() {
    pos = clampPos(pos);
    box.style.left = pos.x + 'px'; box.style.top = pos.y + 'px'; box.style.width = pos.w + 'px'; box.style.height = pos.h + 'px';
  }
  function savePos() { try { localStorage.setItem(POS, JSON.stringify(pos)); } catch (e) {} }

  /* ---------- canvas ----------
     ขนาดจริงของ canvas (pixel) กับขนาดที่แสดงบนจอต้องตรงกันเสมอ (แสดง = pixel / dpr) ไม่อย่างนั้นเส้นจะไม่ตรงกับปลายปากกา
     กล่องเล็กลง canvas ไม่หด แค่ถูกบังไว้ ของที่เขียนไว้นอกกรอบจึงไม่หาย กล่องใหญ่ขึ้น canvas ขยายตาม */
  var area = box.querySelector('#spArea');
  function sizeCss() { cv.style.width = (cv.width / dpr) + 'px'; cv.style.height = (cv.height / dpr) + 'px'; }
  function grow(W, H) {
    if (cv.width >= W && cv.height >= H) return;
    var old = cv.width && cv.height ? ctx.getImageData(0, 0, cv.width, cv.height) : null;
    cv.width = Math.max(W, cv.width); cv.height = Math.max(H, cv.height);
    if (old) ctx.putImageData(old, 0, 0);
    sizeCss();
  }
  function fit() {
    var r = area.getBoundingClientRect();
    if (r.width && r.height) grow(Math.ceil(r.width * dpr), Math.ceil(r.height * dpr));
  }
  function store() { try { localStorage.setItem(KEY, cv.toDataURL('image/png')); } catch (e) {} }
  function restore() {
    var d = null; try { d = localStorage.getItem(KEY); } catch (e) {}
    if (!d) return;
    var img = new Image();
    img.onload = function () {
      grow(img.width, img.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = d;
  }
  function snapshot() { try { undo.push(ctx.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 25) undo.shift(); } catch (e) {} }

  /* ---------- วาด ---------- */
  var drawing = null;
  function pt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; }
  function inkColor() {
    // โหมดมืด: สีดำมองไม่เห็นบนพื้นเข้ม ให้กลายเป็นสีอ่อนแทน
    if (color === COLORS[0][0] && document.documentElement.getAttribute('data-theme') !== 'light' && (document.documentElement.getAttribute('data-theme') === 'dark' || (dark && dark.matches))) return '#e6edf7';
    return color;
  }
  cv.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    snapshot();
    var size = +box.querySelector('#spSize').value * dpr;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = inkColor();
    ctx.lineWidth = erase ? size * 5 : size * (e.pointerType === 'pen' && e.pressure ? 0.6 + e.pressure * 0.8 : 1);
    drawing = { id: e.pointerId, p: pt(e) };
    ctx.beginPath(); ctx.moveTo(drawing.p.x, drawing.p.y); ctx.lineTo(drawing.p.x + 0.01, drawing.p.y); ctx.stroke();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!drawing || e.pointerId !== drawing.id) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    ctx.beginPath(); ctx.moveTo(drawing.p.x, drawing.p.y);
    evs.forEach(function (ev) { var q = pt(ev); ctx.lineTo(q.x, q.y); drawing.p = q; });
    ctx.stroke();
  });
  function endDraw(e) { if (drawing && e.pointerId === drawing.id) { drawing = null; ctx.globalCompositeOperation = 'source-over'; store(); } }
  cv.addEventListener('pointerup', endDraw);
  cv.addEventListener('pointercancel', endDraw);

  /* ---------- ปุ่ม ---------- */
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) {
      color = b.dataset.c; erase = false;
      box.querySelectorAll('.sp-c,[data-tool]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    } else if (b.dataset.tool === 'erase') {
      erase = true;
      box.querySelectorAll('.sp-c,[data-tool]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    } else if (b.id === 'spUndo') {
      var u = undo.pop(); if (u) { ctx.clearRect(0, 0, cv.width, cv.height); ctx.putImageData(u, 0, 0); store(); }
    } else if (b.id === 'spClear') {
      snapshot(); ctx.clearRect(0, 0, cv.width, cv.height); store();
    } else if (b.id === 'spClose') toggle(false);
  });

  /* ---------- ลากย้าย / ย่อขยาย ---------- */
  function dragger(handle, onMove) {
    handle.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || (handle.id === 'spDrag' && e.target.closest('button,select'))) return;
      e.preventDefault(); handle.setPointerCapture(e.pointerId);
      var sx = e.clientX, sy = e.clientY, start = { x: pos.x, y: pos.y, w: pos.w, h: pos.h };
      function mv(ev) { onMove(start, ev.clientX - sx, ev.clientY - sy); place(); if (handle.id === 'spGrip') fit(); }
      function up() { handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); savePos(); }
      handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    });
  }
  dragger(box.querySelector('#spDrag'), function (s, dx, dy) { pos.x = s.x + dx; pos.y = s.y + dy; });
  dragger(box.querySelector('#spGrip'), function (s, dx, dy) { pos.w = s.w + dx; pos.h = s.h + dy; });
  window.addEventListener('resize', function () { if (!box.hidden) { place(); fit(); } });

  var ready = false;
  function toggle(open) {
    box.hidden = open === undefined ? !box.hidden : !open;
    btn.setAttribute('aria-expanded', String(!box.hidden));
    btn.classList.toggle('on', !box.hidden);
    if (!box.hidden) { place(); fit(); if (!ready) { ready = true; restore(); } }
  }
  btn.addEventListener('click', function () { toggle(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden && box.contains(document.activeElement)) { toggle(false); btn.focus(); } });
})();

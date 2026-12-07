/* โน้ตส่วนตัว: จดสรุประหว่างอ่าน เก็บในเครื่องนี้เท่านั้น (localStorage) ไม่ส่งไปไหน
   - มีหลายโน้ตได้ ชื่อโน้ตคือบรรทัดแรก บันทึกเองทุกครั้งที่พิมพ์
   - ลากคลุมข้อความในหน้าเว็บแล้วกด "จดลงโน้ต" จะคัดลอกข้อความนั้นพร้อมชื่อด่านมาต่อท้ายโน้ตที่เปิดอยู่
   - ดาวน์โหลดเป็นไฟล์ .txt ได้ (เผื่อย้ายเครื่องหรือเอาไปพิมพ์) */
(function () {
  'use strict';
  var btn = document.getElementById('ntBtn');
  if (!btn) return;
  var KEY = 'dsa-notes', CUR = 'dsa-notes-cur', POS = 'dsa-notes-pos';
  function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  var notes = load(), cur = localStorage.getItem(CUR) || '';
  function save() { try { localStorage.setItem(KEY, JSON.stringify(notes)); localStorage.setItem(CUR, cur); return true; } catch (e) { return false; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function title(n) { var t = (n.b || '').split('\n').map(function (l) { return l.replace(/^[#>\-*\s]+/, '').trim(); }).filter(Boolean)[0]; return (t || 'โน้ตว่าง').slice(0, 40); }
  function get() { for (var i = 0; i < notes.length; i++) if (notes[i].id === cur) return notes[i]; return null; }
  function add(body) { var n = { id: Date.now().toString(36), b: body || '', u: Date.now() }; notes.unshift(n); cur = n.id; save(); return n; }
  function chapter(from) {
    var a = null;
    // ถ้ารู้ว่าข้อความที่เลือกอยู่ในด่านไหน ใช้ด่านนั้น ไม่งั้นดูจาก #hash
    for (var e = from; e && !a; e = e.parentElement) if (e.id) a = document.getElementById('nv-' + e.id);
    if (!a) { var m = location.hash.match(/^#([a-z0-9]+)$/); a = m && document.getElementById('nv-' + m[1]); }
    if (!a) return '';
    var t = ''; a.childNodes.forEach(function (n) { if (n.nodeType === 3) t += n.textContent; });
    return t.trim();
  }

  var box = document.createElement('section');
  box.id = 'ntBox'; box.className = 'mu-box nt-box'; box.hidden = true;
  box.setAttribute('aria-label', 'โน้ตของฉัน');
  box.innerHTML =
    '<div class="mu-bar" id="ntDrag" title="ลากตรงนี้เพื่อย้าย"><b>โน้ต</b><span class="mu-now" id="ntState"></span>' +
      '<button type="button" class="mu-i" id="ntClose" aria-label="ปิดโน้ต">×</button></div>' +
    '<div class="nt-top"><select id="ntSel" aria-label="เลือกโน้ต"></select>' +
      '<button type="button" class="mu-i" id="ntNew">+ ใหม่</button>' +
      '<button type="button" class="mu-i" id="ntDel">ลบ</button></div>' +
    '<textarea id="ntText" class="nt-text" spellcheck="false" aria-label="เนื้อหาโน้ต" placeholder="จดสรุปตรงนี้ บรรทัดแรกจะเป็นชื่อโน้ต&#10;&#10;ทริก: ลากคลุมข้อความในหน้าเว็บ แล้วกด &quot;จดลงโน้ต&quot; เพื่อคัดลอกมาที่นี่"></textarea>' +
    '<div class="nt-foot"><button type="button" class="mu-i" id="ntStamp" title="ใส่ชื่อด่านที่อ่านอยู่">+ ชื่อด่าน</button>' +
      '<button type="button" class="mu-i" id="ntCopy">คัดลอก</button>' +
      '<button type="button" class="mu-i" id="ntDl">ดาวน์โหลด .txt</button></div>' +
    '<p class="ch-note">เก็บในเครื่องนี้เท่านั้น เพื่อนมองไม่เห็น ถ้าล้างข้อมูลเบราว์เซอร์โน้ตจะหาย ดาวน์โหลดเก็บไว้ได้</p>' +
    '<div class="nt-grip" id="ntGrip" aria-hidden="true"></div>';
  document.body.appendChild(box);
  var $ = function (s) { return box.querySelector(s); };
  var ta = $('#ntText'), sel = $('#ntSel');

  /* ---------- ตำแหน่งและขนาด ---------- */
  var pos; try { pos = JSON.parse(localStorage.getItem(POS) || 'null'); } catch (e) {}
  if (!pos) pos = { x: 99999, y: 70, w: 360, h: 420 };
  function place() {
    var W = window.innerWidth, H = window.innerHeight;
    pos.w = Math.max(260, Math.min(pos.w || 360, W - 8)); pos.h = Math.max(240, Math.min(pos.h || 420, H - 8));
    box.style.width = pos.w + 'px'; box.style.height = pos.h + 'px';
    pos.x = Math.max(4, Math.min(pos.x, W - pos.w - 4)); pos.y = Math.max(4, Math.min(pos.y, H - pos.h - 4));
    box.style.left = pos.x + 'px'; box.style.top = pos.y + 'px';
  }
  function keepPos() { try { localStorage.setItem(POS, JSON.stringify(pos)); } catch (e) {} }
  function dragOn(handle, fn) {
    handle.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || e.target.closest('button')) return;
      e.preventDefault(); handle.setPointerCapture(e.pointerId);
      var sx = e.clientX, sy = e.clientY, s = { x: pos.x, y: pos.y, w: pos.w, h: pos.h };
      function mv(ev) { fn(s, ev.clientX - sx, ev.clientY - sy); place(); }
      function up() { handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); keepPos(); }
      handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    });
  }
  dragOn($('#ntDrag'), function (s, dx, dy) { pos.x = s.x + dx; pos.y = s.y + dy; });
  dragOn($('#ntGrip'), function (s, dx, dy) { pos.w = s.w + dx; pos.h = s.h + dy; });
  window.addEventListener('resize', function () { if (!box.hidden) place(); });

  /* ---------- แก้ไข ---------- */
  function paintSel() {
    sel.innerHTML = notes.map(function (n) { return '<option value="' + esc(n.id) + '"' + (n.id === cur ? ' selected' : '') + '>' + esc(title(n)) + '</option>'; }).join('');
  }
  function show() {
    if (!notes.length) add('');
    if (!get()) cur = notes[0].id;
    ta.value = get().b; paintSel();
  }
  var saveT = 0;
  ta.addEventListener('input', function () {
    var n = get(); if (!n) return;
    n.b = ta.value; n.u = Date.now();
    clearTimeout(saveT); $('#ntState').textContent = '';
    saveT = setTimeout(function () {
      $('#ntState').textContent = save() ? 'บันทึกแล้ว' : 'บันทึกไม่ได้ (ที่เก็บในเครื่องเต็ม)';
      var o = sel.options[sel.selectedIndex]; if (o) o.textContent = title(n);
    }, 400);
  });
  sel.addEventListener('change', function () { cur = sel.value; save(); show(); });
  $('#ntNew').addEventListener('click', function () { add(''); show(); ta.focus(); });
  $('#ntDel').addEventListener('click', function () {
    var n = get(); if (!n) return;
    var b = this;
    if (n.b.trim() && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'กดอีกครั้งเพื่อลบ'; setTimeout(function () { b.dataset.sure = ''; b.textContent = 'ลบ'; }, 2500); return; }
    b.dataset.sure = ''; b.textContent = 'ลบ';
    notes = notes.filter(function (x) { return x.id !== n.id; }); cur = notes[0] ? notes[0].id : ''; save(); show();
  });
  function insert(text) {
    var a = ta.selectionStart, z = ta.selectionEnd;
    ta.value = ta.value.slice(0, a) + text + ta.value.slice(z);
    ta.selectionStart = ta.selectionEnd = a + text.length;
    ta.dispatchEvent(new Event('input'));
  }
  $('#ntStamp').addEventListener('click', function () { var c = chapter(); insert((ta.value && !/\n$/.test(ta.value) ? '\n' : '') + '## ' + (c || 'ด่าน') + '\n'); ta.focus(); });
  $('#ntCopy').addEventListener('click', function () {
    var st = $('#ntState');
    (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { st.textContent = 'คัดลอกแล้ว'; }, function () { ta.select(); st.textContent = 'กด Ctrl+C เพื่อคัดลอก'; });
  });
  $('#ntDl').addEventListener('click', function () {
    var n = get(); if (!n) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([n.b], { type: 'text/plain;charset=utf-8' }));
    a.download = title(n).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40) + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  /* ---------- เปิด/ปิด ---------- */
  function open(v) {
    box.hidden = !v; btn.setAttribute('aria-expanded', String(v));
    if (v) { place(); show(); }
  }
  btn.addEventListener('click', function () { open(box.hidden); if (!box.hidden) ta.focus(); });
  $('#ntClose').addEventListener('click', function () { open(false); btn.focus(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden && box.contains(document.activeElement)) { open(false); btn.focus(); } });

  /* ---------- ลากคลุมข้อความในหน้า แล้ว "จดลงโน้ต" ---------- */
  var clip = document.createElement('button');
  clip.type = 'button'; clip.className = 'nt-clip'; clip.hidden = true; clip.textContent = 'จดลงโน้ต';
  document.body.appendChild(clip);
  var picked = '', pickedEl = null;
  function selText() {
    var s = window.getSelection && window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return null;
    var r = s.getRangeAt(0), node = r.commonAncestorContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    // ไม่นับข้อความในกล่องเครื่องมือ ช่องพิมพ์ หรือแถบเมนู
    if (!el || el.closest('.mu-box,.sp-box,.nav,input,textarea,.ai-panel,#aiPanel,.nt-clip')) return null;
    var t = s.toString().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    return t ? { t: t.slice(0, 2000), r: r.getBoundingClientRect(), el: el } : null;
  }
  function placeClip() {
    var s = selText();
    if (!s) { clip.hidden = true; return; }
    picked = s.t; pickedEl = s.el; clip.hidden = false;
    var x = Math.max(6, Math.min(s.r.left + s.r.width / 2 - clip.offsetWidth / 2, window.innerWidth - clip.offsetWidth - 6));
    var y = s.r.top - clip.offsetHeight - 8; if (y < 60) y = s.r.bottom + 8;
    y = Math.max(6, Math.min(y, window.innerHeight - clip.offsetHeight - 6));
    clip.style.left = x + 'px'; clip.style.top = y + 'px';
  }
  var clipT = 0;
  document.addEventListener('selectionchange', function () { clearTimeout(clipT); clipT = setTimeout(placeClip, 250); });
  window.addEventListener('scroll', function () { if (!clip.hidden) placeClip(); }, { passive: true });
  clip.addEventListener('pointerdown', function (e) { e.preventDefault(); });   // อย่าให้การกดปุ่มล้างข้อความที่เลือก
  clip.addEventListener('click', function () {
    if (!picked) return;
    open(true);
    var c = chapter(pickedEl), n = get(), body = n ? n.b : '';
    var text = (body && !/\n$/.test(body) ? '\n' : '') + (c ? '[' + c + ']\n' : '') + picked.split('\n').map(function (l) { return '> ' + l; }).join('\n') + '\n';
    ta.selectionStart = ta.selectionEnd = ta.value.length;
    insert(text);
    ta.scrollTop = ta.scrollHeight;
    $('#ntState').textContent = 'จดแล้ว';
    clip.hidden = true;
    try { window.getSelection().removeAllRanges(); } catch (e) {}
  });
})();

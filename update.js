/* อัปเดตเว็บให้แท็บที่เปิดค้างไว้
   ทุก 2 นาทีเช็ก version.json ถ้าเลขไม่ตรงกับเวอร์ชันที่หน้านี้โหลดมา แปลว่ามีของใหม่:
   - แท็บอยู่เบื้องหลัง (ไม่ได้ดูอยู่): รีเฟรชเองเงียบ ๆ
   - กำลังดูอยู่: ขึ้นแถบเล็ก ๆ ให้กดรีเฟรช และจะรีเฟรชเองเมื่อสลับไปแท็บอื่น
   คำตอบ เวลาจับ และกระดาษทดเก็บใน localStorage อยู่แล้ว รีเฟรชแล้วไม่หาย */
(function () {
  'use strict';
  var me = document.currentScript && document.currentScript.src.match(/[?&]v=(\w+)/);
  var mine = me && me[1];
  if (!mine || !window.fetch) return;
  var fresh = null, bar = null;

  function busy() {
    if (window.__musicOn) return true;   // กำลังเปิดเพลงอยู่ รีเฟรชแล้วเพลงจะหยุด
    var a = document.activeElement;
    return a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type !== 'checkbox' && a.type !== 'radio'));
  }
  function reload() { location.reload(); }
  function show() {
    if (bar) return;
    bar = document.createElement('div');
    bar.className = 'pub-toast upd-toast'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<p>เว็บมีเวอร์ชันใหม่ กดรีเฟรชเพื่อใช้ คำตอบที่ทำไว้ไม่หาย</p><div><button type="button" data-a="go">รีเฟรชเลย</button><button type="button" class="ghost" data-a="later">ไว้ทีหลัง</button></div>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'go') reload(); else { bar.remove(); }
    });
  }
  function check() {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.v || j.v === mine) return;
      fresh = j.v;
      if (document.hidden && !busy()) reload(); else show();
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && fresh && !busy()) reload();
    else if (!document.hidden) check();
  });
  setInterval(check, 120000);
  setTimeout(check, 15000);
})();

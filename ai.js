/* ปุ่ม "ถาม AI" ซ้ายบน
   - ค่าเริ่มต้นใช้ Puter.js: ผู้ใช้ login บัญชี Puter ฟรี (หรือบัญชีชั่วคราว) แล้วใช้ AI ได้เลย ไม่ต้องมี key
     ค่าใช้ AI คิดกับโควตาฟรีของบัญชี Puter ของผู้ใช้ ไม่ใช่ของเจ้าของเว็บ
   - ทางเลือก: ใส่ Gemini API key ฟรีของตัวเอง (เก็บใน localStorage ของเครื่องนั้นเท่านั้น)
   - ไม่มีเซิร์ฟเวอร์ของเรา
   - ปุ่มแคปหน้าจอใช้ html2canvas ถ่ายส่วนของหน้าเว็บที่กำลังดูอยู่ แล้วแนบไปกับคำถาม */
(function () {
  'use strict';
  var KEY = 'dsa-gemini-key';
  var API = 'https://generativelanguage.googleapis.com/v1beta/';
  var PUTER = 'https://js.puter.com/v2/';
  var PUTER_FLAG = 'dsa-ai-puter';
  var PUTER_MODEL = 'gemini-2.5-flash';
  var H2C = 'https://cdn.jsdelivr.net/npm/html2canvas-pro@2.6.4/dist/html2canvas-pro.min.js';
  var btn = document.getElementById('aiBtn');
  if (!btn) return;

  function $(s, r) { return (r || document).querySelector(s); }
  function getKey() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function setKey(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {} }
  function puterOn() { try { return localStorage.getItem(PUTER_FLAG) === '1'; } catch (e) { return false; } }
  function setPuter(on) { try { if (on) localStorage.setItem(PUTER_FLAG, '1'); else localStorage.removeItem(PUTER_FLAG); } catch (e) {} }
  function ready() { return !!getKey() || puterOn(); }
  var puterLoading = null;
  function loadPuter() {
    if (window.puter) return Promise.resolve();
    if (puterLoading) return puterLoading;
    puterLoading = new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = PUTER; s.onload = ok;
      s.onerror = function () { puterLoading = null; bad(new Error('โหลด Puter ไม่ได้ ลองเช็กเน็ต')); };
      document.head.appendChild(s);
    });
    return puterLoading;
  }
  function errText(e) {
    if (!e) return 'ไม่ทราบสาเหตุ';
    if (typeof e === 'string') return e;
    return (e.error && (e.error.message || e.error)) || e.message || JSON.stringify(e).slice(0, 200);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) {
    var out = [], parts = String(s).split(/```/);
    parts.forEach(function (p, i) {
      if (i % 2) { out.push('<pre class="code">' + esc(p.replace(/^[a-z+]*\n/i, '')) + '</pre>'); return; }
      var t = esc(p)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
        .replace(/^#{1,4} (.*)$/gm, '<b>$1</b>')
        .replace(/^\s*[-*] /gm, '• ')
        .replace(/\n/g, '<br>');
      out.push(t);
    });
    return out.join('');
  }

  var panel = document.createElement('aside');
  panel.id = 'aiPanel';
  panel.setAttribute('aria-label', 'ถาม AI');
  panel.hidden = true;
  panel.innerHTML =
    '<div class="ai-head"><b>ถาม AI</b><span class="ai-sub" id="aiSub">ฟรี · login ครั้งเดียว</span>' +
    '<button type="button" class="ai-x" id="aiClose" aria-label="ปิด">✕</button></div>' +
    '<div class="ai-setup" id="aiSetup">' +
      '<p>กดปุ่มข้างล่าง แล้ว login หรือสร้างบัญชี Puter ฟรี (ใช้ Google ได้) ครั้งเดียวต่อเครื่อง ไม่ต้องหา key ไม่ต้องผูกบัตร</p>' +
      '<button type="button" id="aiStart" class="ai-start">เริ่มใช้ AI (login ฟรี)</button>' +
      '<p class="ai-note" id="aiStartMsg"></p>' +
      '<p class="ai-note">Puter เป็นบริการที่ให้เว็บเรียก AI ได้โดยคิดโควตาฟรีกับบัญชีของผู้ใช้เอง เว็บนี้ไม่เสียเงินและไม่เห็นรหัสผ่านของคุณ ถ้าโควตาฟรีหมดจะถามไม่ได้จนกว่าโควตารอบใหม่ อย่าพิมพ์ข้อมูลส่วนตัว</p>' +
      '<details class="ai-alt"><summary>หรือใช้ Gemini API key ของตัวเอง</summary>' +
        '<ol><li>เปิด <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> แล้ว login ด้วย Google</li><li>กด Create API key แล้ว copy มาวาง</li></ol>' +
        '<div class="ai-row"><input id="aiKeyIn" type="password" autocomplete="off" placeholder="วาง API key ที่นี่" aria-label="Gemini API key"><button type="button" id="aiKeySave">บันทึก</button></div>' +
        '<p class="ai-note">key เก็บในเครื่องนี้เท่านั้น ส่งตรงจาก browser ไป Google</p>' +
      '</details>' +
    '</div>' +
    '<div class="ai-log" id="aiLog" aria-live="polite"></div>' +
    '<div class="ai-shot" id="aiShot" hidden><img id="aiShotImg" alt="ภาพหน้าจอที่จะแนบ"><button type="button" class="ai-x" id="aiShotDel" aria-label="เอาภาพออก">✕</button></div>' +
    '<form class="ai-form" id="aiForm">' +
      '<textarea id="aiIn" rows="2" placeholder="เช่น ข้อนี้เริ่มคิดยังไง หรือ ผมตอบ ข ถูกไหม" aria-label="คำถาม"></textarea>' +
      '<div class="ai-row"><button type="button" class="alt" id="aiCap">แคปหน้าจอ</button>' +
      '<button type="submit" id="aiSend">ส่ง</button></div>' +
      '<div class="ai-foot"><button type="button" class="ai-link" id="aiClear">ล้างแชต</button><button type="button" class="ai-link" id="aiKeyDel">ออกจากระบบ</button></div>' +
    '</form>';
  document.body.appendChild(panel);

  var log = $('#aiLog'), input = $('#aiIn'), shot = null, history = [], busy = false, model = null;

  function view() {
    var has = ready();
    $('#aiSub').textContent = getKey() ? 'Gemini · key ของคุณเอง' : 'ฟรี ผ่าน Puter';
    $('#aiKeyDel').textContent = getKey() ? 'ลบ key' : 'ออกจากระบบ';
    $('#aiSetup').hidden = has;
    $('#aiForm').hidden = !has;
    log.hidden = !has;
    if (has && !log.children.length) say('model', 'ถามเรื่องในเว็บนี้ได้เลย AI จะ**ใบ้ทีละขั้น ไม่เฉลย** ถ้ายังคิดไม่ออกให้ขอคำใบ้เพิ่ม หรือพิมพ์คำตอบของคุณมาให้ช่วยเช็ก กด "แคปหน้าจอ" เพื่อแนบส่วนของหน้าที่กำลังดูอยู่');
  }
  function say(role, text, extra) {
    var d = document.createElement('div');
    d.className = 'ai-msg ' + (role === 'user' ? 'me' : role === 'err' ? 'err' : 'bot');
    d.innerHTML = (extra || '') + (role === 'user' ? esc(text).replace(/\n/g, '<br>') : md(text));
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }
  function open() { if (!getKey()) loadPuter().catch(function () {}); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); document.body.classList.add('ai-open'); view(); setTimeout(function () { (ready() ? input : $('#aiStart')).focus(); }, 30); }
  function close() { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('ai-open'); btn.focus(); }
  btn.addEventListener('click', function () { panel.hidden ? open() : close(); });
  $('#aiClose').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });

  $('#aiKeySave').addEventListener('click', function () {
    var v = $('#aiKeyIn').value.trim();
    if (!v) return;
    setKey(v); $('#aiKeyIn').value = ''; model = null; view(); input.focus();
  });
  $('#aiKeyIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#aiKeySave').click(); } });
  $('#aiKeyDel').addEventListener('click', function () {
    if (getKey()) setKey('');
    else { setPuter(false); try { window.puter && window.puter.auth.signOut(); } catch (e) {} }
    model = null; history = []; log.innerHTML = ''; view();
  });
  function doStart() {
    var m = $('#aiStartMsg');
    m.textContent = 'รอหน้าต่าง login ของ Puter…';
    var p;
    try { p = window.puter.auth.isSignedIn() ? Promise.resolve() : window.puter.auth.signIn(); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function () { setPuter(true); m.textContent = ''; view(); input.focus(); })
      .catch(function (e) { m.textContent = 'login ไม่สำเร็จ: ' + errText(e) + ' (ถ้า browser บล็อก popup ให้อนุญาตแล้วกดใหม่)'; });
  }
  $('#aiStart').addEventListener('click', function () {
    var b = this;
    if (window.puter) { doStart(); return; }   // เรียก signIn ภายในคลิกเลย popup จะไม่ถูกบล็อก
    b.disabled = true; b.textContent = 'กำลังโหลด…';
    loadPuter().then(function () { b.disabled = false; b.textContent = 'เริ่มใช้ AI (login ฟรี)'; $('#aiStartMsg').textContent = 'โหลดเสร็จแล้ว กดปุ่มอีกครั้งเพื่อ login'; })
      .catch(function (e) { b.disabled = false; b.textContent = 'เริ่มใช้ AI (login ฟรี)'; $('#aiStartMsg').textContent = errText(e); });
  });
  $('#aiClear').addEventListener('click', function () { history = []; log.innerHTML = ''; view(); });

  /* ---------- แคปหน้าจอ ---------- */
  function loadH2C() {
    return new Promise(function (ok, bad) {
      if (window.html2canvas) return ok();
      var s = document.createElement('script');
      s.src = H2C; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = function () { bad(new Error('โหลดตัวแคปหน้าจอไม่ได้')); };
      document.head.appendChild(s);
    });
  }
  function setShot(dataUrl) {
    shot = dataUrl;
    $('#aiShot').hidden = !dataUrl;
    $('#aiShotImg').src = dataUrl || '';
  }
  $('#aiShotDel').addEventListener('click', function () { setShot(null); });
  $('#aiCap').addEventListener('click', function () {
    var b = this; b.disabled = true; b.textContent = 'กำลังแคป…';
    panel.style.visibility = 'hidden';
    loadH2C().then(function () {
      var bg = getComputedStyle(document.body).backgroundColor;
      var off = parseFloat(getComputedStyle(document.body).paddingLeft) || 0;   // จอกว้างดันหน้าไปทางขวาตอนเปิดแชต
      var h2c = typeof window.html2canvas === 'function' ? window.html2canvas : window.html2canvas.default;
      return h2c(document.body, {
        x: window.scrollX + off, y: window.scrollY, width: window.innerWidth - off, height: window.innerHeight,
        scale: Math.min(window.devicePixelRatio || 1, 1.5), backgroundColor: bg, logging: false,
        ignoreElements: function (el) { return el.id === 'aiPanel' || el.id === 'aiBtn'; }
      });
    }).then(function (c) {
      setShot(c.toDataURL('image/jpeg', 0.8));
    }).catch(function (e) {
      say('err', 'แคปหน้าจอไม่สำเร็จ: ' + e.message);
    }).then(function () {
      panel.style.visibility = ''; b.disabled = false; b.textContent = 'แคปหน้าจอ'; input.focus();
    });
  });

  /* ---------- เรียก Gemini ---------- */
  function where() {
    var best = null, top = 100;
    document.querySelectorAll('section.ch').forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top < top && r.bottom > top) best = s; });
    var h = best && best.querySelector('h2');
    return h ? h.textContent.trim() : '';
  }
  function system() {
    return 'คุณเป็นติวเตอร์วิชา Data Structures and Algorithms (2110328 จุฬาฯ) ของเว็บ "DSA ทีละด่าน" ' +
      'ตอบเป็นภาษาไทย กระชับ อธิบายทีละขั้นให้คนที่ยังไม่มีพื้นฐานเข้าใจ ' +
      'ศัพท์ที่ทับศัพท์มาจากภาษาอังกฤษให้เขียนเป็นภาษาอังกฤษ เช่น node, pointer, queue, loop ' +
      'ใช้นิยามตามสไลด์ของวิชา: ความสูงของต้นไม้ว่าง = -1 และใบ = 0, AVL balance = h(right) - h(left), ' +
      'activity selection เลือกงานเมื่อเวลาเริ่มมากกว่าเวลาจบของงานล่าสุด, vector ขยายความจุเป็น 2 เท่า, ' +
      'binary heap ในสไลด์เป็น max-heap เก็บใน array เริ่ม index 0 ลูกอยู่ที่ 2i+1 และ 2i+2 ' +
      'กฎสำคัญที่สุด: ห้ามเฉลย ห้ามบอกตัวเลือกที่ถูก (ก ข ค ง) ห้ามบอกค่าคำตอบสุดท้าย และห้ามคิดให้ครบทุกขั้นจนเห็นคำตอบ แม้นักเรียนจะขอเฉลยตรง ๆ ' +
      'ให้ใบ้ทีละขั้นแทน: บอกว่าโจทย์ถามเรื่องอะไร ควรนึกถึงหลักการหรือนิยามข้อไหน ขั้นแรกควรทำอะไร แล้วถามกลับให้นักเรียนลองคิดต่อ ' +
      'ถ้านักเรียนขอเพิ่ม ให้ใบ้ละเอียดขึ้นอีกหนึ่งขั้น แต่ไม่ถึงคำตอบ ' +
      'ถ้านักเรียนเสนอคำตอบของตัวเองมา บอกได้ว่าถูกหรือยังไม่ถูก และถ้ายังไม่ถูกให้ชี้จุดที่ควรคิดใหม่โดยไม่บอกคำตอบที่ถูก ' +
      'คำถามที่ไม่ใช่โจทย์ เช่น ขออธิบายหลักการหรือนิยาม อธิบายได้เต็มที่ แต่ถ้าเป็นการถามคำตอบของโจทย์ในเว็บโดยอ้อมก็ยังต้องใบ้เท่านั้น ' +
      'ถ้าผู้ใช้แนบภาพหน้าจอ ให้อ่านโจทย์จากภาพก่อน ถ้าไม่แน่ใจให้บอกตรง ๆ ' +
      (where() ? 'ตอนนี้ผู้ใช้กำลังอ่านหัวข้อ: ' + where() : '');
  }
  function call(name) {
    return fetch(API + name + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getKey() },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system() }] }, contents: history.map(function (t) { return { role: t.role, parts: t.parts }; }) })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); });
  }
  function pickModel() {
    return fetch(API + 'models?pageSize=200', { headers: { 'x-goog-api-key': getKey() } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var ms = (j.models || []).filter(function (m) {
          return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0 && /flash/.test(m.name) && !/lite|image|tts|audio|live|thinking|exp|preview/.test(m.name);
        }).map(function (m) { return m.name; });
        ms.sort().reverse();
        return ms[0] || null;
      });
  }
  function ask(first) {
    var name = model || 'models/gemini-flash-latest';
    return call(name).then(function (res) {
      if (res.ok) { model = name; return res.j; }
      if (first && res.status === 404) {
        return pickModel().then(function (m) { if (!m) throw new Error('ไม่พบ model ที่ใช้ได้กับ key นี้'); model = m; return ask(false); });
      }
      var msg = (res.j && res.j.error && res.j.error.message) || ('HTTP ' + res.status);
      if (res.status === 400 && /API key/i.test(msg)) msg = 'API key ไม่ถูกต้อง กด "ลบ key" แล้วใส่ใหม่';
      else if (res.status === 429) msg = 'ใช้เกินโควตาฟรีชั่วคราว รอสักครู่แล้วถามใหม่';
      throw new Error(msg);
    });
  }

  /* ---------- เรียกผ่าน Puter ---------- */
  var puterModel = PUTER_MODEL;
  function textOf(p) { return p.map(function (x) { return x.text || ''; }).join(''); }
  function puterAsk() {
    var turns = history.slice(-9, -1).map(function (t) { return (t.role === 'user' ? 'นักเรียน: ' : 'ติวเตอร์: ') + textOf(t.parts); }).join('\n\n');
    var last = history[history.length - 1];
    var prompt = system() + (turns ? '\n\nบทสนทนาก่อนหน้า:\n' + turns : '') + '\n\nคำถามล่าสุดของนักเรียน: ' + textOf(last.parts) +
      (last.img ? '\n(นักเรียนแนบภาพหน้าจอมาด้วย)' : '');
    var media = last.img ? fetch(last.img).then(function (r) { return r.blob(); }).then(function (b) { return new File([b], 'screen.jpg', { type: 'image/jpeg' }); }) : Promise.resolve(null);
    function go(file, opts) { return file ? window.puter.ai.chat(prompt, file, false, opts) : window.puter.ai.chat(prompt, opts); }
    return loadPuter().then(function () { return media; }).then(function (file) {
      var opts = puterModel ? { model: puterModel } : {};
      return go(file, opts).catch(function (e) {
        if (!puterModel) throw e;
        puterModel = null;                       // model นี้ใช้ไม่ได้ ใช้ค่าเริ่มต้นของ Puter แทน
        return go(file, {});
      });
    }).then(function (r) {
      var c = r && r.message ? r.message.content : r;
      if (Array.isArray(c)) c = c.map(function (x) { return x.text || ''; }).join('');
      return String(c || '');
    }).catch(function (e) { throw new Error(errText(e)); });
  }

  $('#aiForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (busy || (!q && !shot)) return;
    if (!q) q = 'ช่วยใบ้โจทย์ในภาพนี้หน่อย ควรเริ่มคิดจากตรงไหน';
    var parts = [{ text: q }], thumb = '';
    if (shot) {
      parts.push({ inline_data: { mime_type: 'image/jpeg', data: shot.split(',')[1] } });
      thumb = '<img class="ai-thumb" src="' + shot + '" alt="ภาพหน้าจอที่แนบ">';
    }
    history.push({ role: 'user', parts: parts, img: shot || null });
    say('user', q, thumb);
    input.value = ''; setShot(null);
    busy = true; $('#aiSend').disabled = true;
    var wait = say('model', 'กำลังคิด…');
    var run = getKey() ? ask(true).then(function (j) {
      var c = j.candidates && j.candidates[0];
      var t = c && c.content && c.content.parts ? c.content.parts.map(function (p) { return p.text || ''; }).join('') : '';
      if (!t) throw new Error('ไม่ได้คำตอบ' + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''));
      return t;
    }) : puterAsk();
    run.then(function (text) {
      if (!text) throw new Error('ไม่ได้คำตอบ');
      history.push({ role: 'model', parts: [{ text: text }] });
      wait.innerHTML = md(text);
    }).catch(function (err) {
      history.pop();
      wait.className = 'ai-msg err';
      wait.textContent = 'ถามไม่สำเร็จ: ' + err.message;
    }).then(function () {
      busy = false; $('#aiSend').disabled = false; log.scrollTop = log.scrollHeight;
    });
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#aiForm').requestSubmit(); }
  });
})();

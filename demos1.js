(function(){
"use strict";

/* ===== ด่าน 1: ตารางความโตและตัวนับก้าว ===== */
(function(){
  var m=$('#d-growth');if(!m)return;
  m.innerHTML='<div class="row"><label for="gk">n = 2^k เลือก k =</label><input id="gk" type="range" min="1" max="20" value="10"><b id="gn" class="mono"></b></div><p class="note" style="margin:6px 0 10px">สมมติ computer ทำได้ 100 ล้านก้าวต่อวินาที</p><div class="scroll"><table id="gt"></table></div>';
  function fmt(x){if(x<1e7)return Math.round(x).toLocaleString('en');return x.toExponential(1).replace('e+','×10^')}
  function tm(s){var x=s/1e8;if(x<0.5)return 'เสี้ยววินาที';if(x<60)return x.toFixed(1)+' วินาที';if(x<3600)return (x/60).toFixed(0)+' นาที';if(x<86400)return (x/3600).toFixed(0)+' ชั่วโมง';if(x<3.15e7*5)return (x/86400).toFixed(0)+' วัน';return 'นานเกินจะรอ'}
  function draw(){
    var k=+$('#gk').value,n=Math.pow(2,k);$('#gn').textContent='n = '+n.toLocaleString('en');
    var rows=[['log n',k],['n',n],['n log n',n*k],['n²',n*n],['n³',n*n*n],['2ⁿ',n>60?Infinity:Math.pow(2,n)]];
    var h2='<tr><th>แบบ</th><th>จำนวนก้าว</th><th>ใช้เวลา</th></tr>';
    rows.forEach(function(r){h2+='<tr><td><b>'+r[0]+'</b></td><td class="mono">'+(r[1]===Infinity?'เกินจะนับ':fmt(r[1]))+'</td><td>'+(r[1]===Infinity?'ไม่มีวันเสร็จ':tm(r[1]))+'</td></tr>'});
    $('#gt').innerHTML=h2;
  }
  $('#gk').addEventListener('input',draw);draw();
})();

(function(){
  var m=$('#d-count');if(!m)return;
  var SN={
    a:{code:'for (i=0; i&lt;n; i++)\n  s++;',ns:[4,8,16,32,64],f:function(n){var c=0;for(var i=0;i<n;i++)c++;return c},ex:'n เพิ่ม 2 เท่า จำนวนก้าวก็เพิ่มราว 2 เท่า จึงเป็น <b>Θ(n)</b>'},
    b:{code:'for (i=0; i&lt;n; i++)\n  for (j=0; j&lt;=i; j++)\n    s++;',ns:[4,8,16,32,64],f:function(n){var c=0;for(var i=0;i<n;i++)for(var j=0;j<=i;j++)c++;return c},ex:'n เพิ่ม 2 เท่า จำนวนก้าวเพิ่มราว 4 เท่า จึงเป็น <b>Θ(n²)</b> (1+2+…+n)'},
    c:{code:'for (i=0; i&lt;n; i++)\n  for (j=0; j&lt;n; j++)\n    if (i==j)\n      for (k=0; k&lt;n; k++) s++;',ns:[4,8,16,32,64],f:function(n){var c=0;for(var i=0;i<n;i++)for(var j=0;j<n;j++)if(i==j)for(var k=0;k<n;k++)c++;return c},ex:'s++ ทำงาน n×n ครั้ง พอ n เพิ่ม 2 เท่า จำนวนก้าวเพิ่ม 4 เท่า จึงเป็น <b>Θ(n²)</b>'},
    d:{code:'for (i=1; i&lt;n; i*=2)\n  s++;',ns:[4,8,16,32,64,128,1024],f:function(n){var c=0;for(var i=1;i<n;i*=2)c++;return c},ex:'n เพิ่ม 2 เท่า จำนวนก้าวเพิ่มแค่ 1 จึงเป็น <b>Θ(log n)</b>'},
    e:{code:'void f(int n){\n  if (n&gt;0){ f(n-3); f(n-3); }\n}\n// นับจำนวนครั้งที่ f ถูกเรียก',ns:[3,6,9,12,15,18,21],f:function(n){function g(x){if(x<=0)return 1;return 1+2*g(x-3)}return g(n)},ex:'n เพิ่มทีละ 3 จำนวนก้าวเพิ่มราว 2 เท่าทุกครั้ง จึงเป็น <b>Θ(2^(n/3))</b> (exponential)'}
  };
  m.innerHTML='<div class="row"><label for="cs">เลือก code</label><select id="cs"><option value="a">loop เดียว</option><option value="b">loop ซ้อน j ≤ i</option><option value="c">loop ซ้อน + if(i==j)</option><option value="d">i *= 2</option><option value="e">เรียกตัวเอง 2 ครั้ง n−3</option></select></div><pre id="cc" class="code"></pre><div class="scroll"><table id="ct"></table></div><p id="cx" class="msg"></p>';
  function draw(){
    var s=SN[$('#cs').value];$('#cc').innerHTML=s.code;
    var t='<tr><th>n</th><th>จำนวนก้าวที่นับได้จริง</th><th>เทียบกับแถวก่อนหน้า</th></tr>',prev=null;
    s.ns.forEach(function(n){var c=s.f(n);t+='<tr><td class="mono">'+n+'</td><td class="mono">'+c.toLocaleString('en')+'</td><td class="mono">'+(prev?(prev?('×'+(c/prev).toFixed(2)):''):'—')+'</td></tr>';prev=c});
    $('#ct').innerHTML=t;$('#cx').innerHTML=s.ex;
  }
  $('#cs').addEventListener('change',draw);draw();
})();

/* ===== ด่าน 2: vector ===== */
(function(){
  var m=$('#d-vec');if(!m)return;
  var st;
  function init(){st={a:[10,20,30],cap:4,addr:1,it:null,msg:'vector นี้มีของ 3 ชิ้น ความจุ 4 ลอง push_back สองครั้งดู'}}
  init();
  m.innerHTML='<div class="row"><button type="button" id="vPush">push_back</button><button type="button" class="alt" id="vIt">จด iterator ไว้ที่ตัวแรก</button><button type="button" class="alt" id="vRes">reserve (ขอความจุ ×2)</button><button type="button" class="alt" id="vReset">เริ่มใหม่</button></div><div id="vView"></div><p id="vMsg" class="msg" aria-live="polite"></p>';
  function draw(){
    var h2='<div class="vhead">ตู้หมายเลข <b>#'+st.addr+'</b> · size = '+st.a.length+' · capacity = '+st.cap+'</div><div class="cells">';
    for(var i=0;i<st.cap;i++){var f=i<st.a.length;h2+='<div class="cell'+(f?'':' empty')+(st.it&&i===0?' itm':'')+'">'+(f?st.a[i]:'ว่าง')+'<small>'+i+'</small></div>'}
    h2+='</div>';
    if(st.it){var ok=st.it.addr===st.addr;h2+='<p class="vit '+(ok?'good':'bad')+'">iterator ที่จดไว้ ชี้ตู้ #'+st.it.addr+' ช่อง 0 → '+(ok?'ยังใช้ได้ (ตู้เดิม)':'ใช้ไม่ได้แล้ว (ตู้นั้นถูกคืนไปแล้ว)')+'</p>'}
    $('#vView').innerHTML=h2;$('#vMsg').textContent=st.msg;
  }
  $('#vPush').addEventListener('click',function(){
    var v=(st.a.length+1)*10;
    if(st.a.length===st.cap){st.cap*=2;st.addr++;st.msg='ตู้เต็ม ขอตู้ใหม่ขนาด '+st.cap+' ช่อง ย้ายทุกชิ้นไปตู้ใหม่ (O(n)) แล้วค่อยใส่ '+v}
    else st.msg='ยังมีช่องว่าง ใส่ '+v+' ได้เลย ไม่ต้องย้ายตู้ (O(1)) iterator เดิมยังใช้ได้';
    st.a.push(v);draw();
  });
  $('#vIt').addEventListener('click',function(){st.it={addr:st.addr};st.msg='จดที่อยู่ช่อง 0 ของตู้ปัจจุบันไว้แล้ว ลอง push_back จนเต็มแล้วเกินดู';draw()});
  $('#vRes').addEventListener('click',function(){st.cap*=2;st.addr++;st.msg='reserve ขอความจุใหญ่ขึ้น จึงย้ายตู้ทันที (ถึงยังไม่ได้ใส่ของเพิ่ม) iterator เก่าใช้ไม่ได้';draw()});
  $('#vReset').addEventListener('click',function(){init();draw()});
  draw();
})();

/* ===== ด่าน 3: linked list ===== */
(function(){
  var m=$('#d-list');if(!m)return;
  var L,hl=[],msg='';
  function init(){L=[7,3,9,5];hl=[];msg='แต่ละกล่องเก็บค่า และมีลูกศรไปหาตัวถัดไปกับตัวก่อนหน้า'}
  init();
  m.innerHTML='<div class="row"><button type="button" id="lHead">ใส่ที่หัว</button><label for="lK">ตำแหน่ง k (1 = หัว)</label><input id="lK" type="number" value="3" min="1" style="width:70px"><button type="button" class="alt" id="lGo">เดินไปหาตัวที่ k</button><button type="button" class="alt" id="lDel">ลบตัวที่ k (ถือ pointer อยู่แล้ว)</button><button type="button" class="alt" id="lReset">เริ่มใหม่</button></div><div id="lView" class="chain"></div><p id="lMsg" class="msg" aria-live="polite"></p>';
  function draw(){
    var h2='<span class="hd">head</span>';
    L.forEach(function(v,i){h2+='<span class="ar">'+(i===0?'→':'⇄')+'</span><span class="nd2'+(hl.indexOf(i)>=0?' on':'')+'">'+v+'</span>'});
    h2+='<span class="ar">→</span><span class="hd">NULL</span>';
    $('#lView').innerHTML=h2;$('#lMsg').textContent=msg;
  }
  function K(){var k=parseInt($('#lK').value,10)||1;return Math.max(1,Math.min(L.length,k))}
  $('#lHead').addEventListener('click',function(){L.unshift(Math.floor(Math.random()*90)+10);hl=[0];msg='สร้างกล่องใหม่ ให้ next ของมันชี้หัวเดิม ให้ prev ของหัวเดิมชี้กล่องใหม่ แล้วย้าย head มาที่กล่องใหม่ แก้ pointer 3 ตัวโดยไม่ต้องเดินผ่าน node อื่น จึงเป็น O(1) (ถ้าเป็น singly แก้แค่ 2 ตัว)';draw()});
  $('#lGo').addEventListener('click',function(){var k=K();hl=[];for(var i=0;i<k;i++)hl.push(i);msg='ต้องเดินจากหัว '+(k-1)+' ก้าวถึงตัวที่ '+k+' ส่วน array ไปได้ทันทีใน O(1) ถ้า list ยาว n การไปตัวสุดท้ายต้องเดิน n−1 ก้าว จึงเป็น O(n)';draw()});
  $('#lDel').addEventListener('click',function(){
    if(L.length<=1){msg='เหลือตัวเดียวแล้ว';draw();return}
    var k=K(),v=L[k-1];L.splice(k-1,1);hl=[];
    msg='ลบ '+v+' โดยให้ ตัวก่อนหน้า.next ชี้ตัวถัดไป และ ตัวถัดไป.prev ชี้ตัวก่อนหน้า แก้แค่ 2 ที่และไม่ต้องเลื่อนของ (ถ้าเป็นหัวหรือท้าย จะแก้ที่เดียวแล้วย้าย head หรือ tail)';draw();
  });
  $('#lReset').addEventListener('click',function(){init();draw()});
  draw();
})();

/* ===== ด่าน 4: stack + วงเล็บ ===== */
(function(){
  var m=$('#d-stack');if(!m)return;
  var A=[1,2,3],cnt=4;
  m.innerHTML='<div class="grid2"><div class="box"><h4>กองจาน</h4><div class="row"><button type="button" id="sPush">push</button><button type="button" class="alt" id="sPop">pop</button><button type="button" class="alt" id="sTop">top</button></div><div id="sView" class="stk"></div><p id="sMsg" class="msg"></p></div><div class="box"><h4>ตรวจวงเล็บด้วย stack</h4><div class="row"><input id="bIn" type="text" value="( [ ] { [ ] ( ) { { ( ) }" size="26" aria-label="สายวงเล็บ"></div><div class="row" style="margin-top:8px"><button type="button" id="bNext">ตัวถัดไป</button><button type="button" class="alt" id="bAll">รันจนจบ</button><button type="button" class="alt" id="bReset">เริ่มใหม่</button></div><div id="bView"></div></div></div>';
  function drawS(msg){var h2='';for(var i=A.length-1;i>=0;i--)h2+='<div class="plate'+(i===A.length-1?' top':'')+'">'+A[i]+(i===A.length-1?' ← top':'')+'</div>';if(!A.length)h2='<div class="plate ghost">ว่าง</div>';$('#sView').innerHTML=h2;if(msg!==undefined)$('#sMsg').textContent=msg}
  $('#sPush').addEventListener('click',function(){A.push(cnt++);drawS('push ใส่บนสุด size = '+A.length)});
  $('#sPop').addEventListener('click',function(){if(!A.length){drawS('stack ว่าง pop ไม่ได้ (ใน code จริงต้อง check empty() ก่อน)');return}var v=A.pop();drawS('pop เอา '+v+' ออก (std::stack::pop ไม่คืนค่า ถ้าอยากรู้ค่าให้ top() ก่อน)')});
  $('#sTop').addEventListener('click',function(){drawS(A.length?'top = '+A[A.length-1]+' (ดูเฉยๆ ไม่เอาออก)':'ว่าง ไม่มี top')});
  drawS('ลองกด push / pop / top');
  var bi=0,bs=[],bstat='',bchars=[];
  var PAIR={')':'(',']':'[','}':'{'};
  function bReset(){bchars=$('#bIn').value.replace(/\s+/g,'').split('');bi=0;bs=[];bstat='';bDraw()}
  function bDraw(){
    var s='<p class="mono" style="word-break:break-all">';
    bchars.forEach(function(c,i){s+='<span class="'+(i<bi?'pd':'')+(i===bi-1?' cur':'')+'">'+c+'</span>'});
    s+='</p><div class="stk">';
    for(var i=bs.length-1;i>=0;i--)s+='<div class="plate">'+bs[i]+'</div>';
    if(!bs.length)s+='<div class="plate ghost">ว่าง</div>';
    s+='</div><p class="msg">'+bstat+'</p>';
    $('#bView').innerHTML=s;
  }
  function bStep(){
    if(bstat.indexOf('ผิด')===0||bstat.indexOf('ถูก')===0)return false;
    if(bi>=bchars.length){bstat=bs.length?'ผิด: อ่านจบแล้วแต่ใน stack ยังเหลือ '+bs.length+' ตัว (เปิดแล้วไม่ได้ปิด)':'ถูก: วงเล็บครบทุกคู่ stack ว่าง';bDraw();return false}
    var c=bchars[bi++];
    if(c==='('||c==='['||c==='{'){bs.push(c);bstat='เจอ '+c+' (เปิด) → push'}
    else if(PAIR[c]){
      if(!bs.length){bstat='ผิด: เจอ '+c+' แต่ stack ว่าง ไม่มีตัวเปิดให้จับคู่';bDraw();return false}
      if(bs[bs.length-1]!==PAIR[c]){bstat='ผิด: เจอ '+c+' แต่ตัวบนสุดคือ '+bs[bs.length-1]+' (ชนิดไม่ตรง)';bDraw();return false}
      bs.pop();bstat='เจอ '+c+' (ปิด) ตรงกับตัวบนสุด → pop'
    }else bstat='ข้ามตัวอักษร '+c;
    bDraw();return true;
  }
  $('#bNext').addEventListener('click',bStep);
  $('#bAll').addEventListener('click',function(){var g=0;while(bStep()&&g++<500){}});
  $('#bReset').addEventListener('click',bReset);
  $('#bIn').addEventListener('change',bReset);
  bReset();
})();

/* ===== ด่าน 5: queue วงกลม ===== */
(function(){
  var m=$('#d-queue');if(!m)return;
  var cap,arr,head,size,nxt,msg;
  function init(){cap=6;arr=new Array(cap).fill(null);head=0;size=0;nxt=1;msg='queue นี้เก็บใน array 6 ช่อง หัว queue (H) และท้าย queue (T) เดินวนรอบได้'}
  init();
  m.innerHTML='<div class="row"><button type="button" id="qEn">enqueue (เข้าท้าย)</button><button type="button" class="alt" id="qDe">dequeue (ออกหัว)</button><button type="button" class="alt" id="qRs">resize ×2</button><button type="button" class="alt" id="qRe">เริ่มใหม่</button></div><div id="qView"></div><p id="qMsg" class="msg" aria-live="polite"></p>';
  function draw(){
    var h2='<div class="cells">';
    for(var i=0;i<cap;i++){var isH=size>0&&i===head,isT=size>0&&i===(head+size-1)%cap;h2+='<div class="cell'+(arr[i]===null?' empty':'')+'">'+(arr[i]===null?'ว่าง':arr[i])+'<small>'+i+'</small>'+((isH||isT)?'<em>'+(isH?'H':'')+(isT?'T':'')+'</em>':'')+'</div>'}
    h2+='</div><p class="mono" style="margin:6px 0 0">ลำดับใน queue (หน้า→หลัง): '+order().join(' , ')+' · size = '+size+'</p>';
    $('#qView').innerHTML=h2;$('#qMsg').textContent=msg;
  }
  function order(){var o=[];for(var i=0;i<size;i++)o.push(arr[(head+i)%cap]);return o}
  $('#qEn').addEventListener('click',function(){
    if(size===cap){msg='เต็มแล้ว! ต้อง resize ก่อน';draw();return}
    var p=(head+size)%cap;arr[p]=String.fromCharCode(64+((nxt-1)%26)+1);nxt++;size++;
    msg='ใส่ที่ช่อง (head+size) mod cap = '+p+(p<head?' (วนกลับมาต้น array แล้ว)':'');draw();
  });
  $('#qDe').addEventListener('click',function(){
    if(!size){msg='queue ว่าง ไม่มีอะไรให้ pop (size ยังเป็น 0)';draw();return}
    arr[head]=null;head=(head+1)%cap;size--;msg='เอาตัวหน้าออก head ขยับไปช่อง '+head+' (ช่องเก่าว่าง แต่ไม่ต้องเลื่อนใคร)';draw();
  });
  $('#qRs').addEventListener('click',function(){
    var o=order(),nc=cap*2,na=new Array(nc).fill(null);
    o.forEach(function(v,i){na[i]=v});
    var wrapped=(head+size>cap);
    arr=na;cap=nc;head=0;
    msg='resize คัดลอกข้อมูลตามลำดับจากหัวไปท้ายมาเรียงตั้งแต่ช่อง 0 ของ array ใหม่ แล้วตั้ง head = 0'+(wrapped?' (ข้อมูลชุดนี้วนข้ามปลาย array อยู่ ถ้าคัดลอกช่องต่อช่อง ลำดับจะผิด)':'');draw();
  });
  $('#qRe').addEventListener('click',function(){init();draw()});
  draw();
})();
})();

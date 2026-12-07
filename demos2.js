(function(){
"use strict";

/* ===== ด่าน 6: BST ===== */
function bstIns(n,k){if(!n)return {k:k,l:null,r:null};if(k<n.k)n.l=bstIns(n.l,k);else if(k>n.k)n.r=bstIns(n.r,k);return n}
function inO(n,o){if(n){inO(n.l,o);o.push(n.k);inO(n.r,o)}return o}
function preO(n,o){if(n){o.push(n.k);preO(n.l,o);preO(n.r,o)}return o}
function postO(n,o){if(n){postO(n.l,o);postO(n.r,o);o.push(n.k)}return o}
(function(){
  var m=$('#d-bst');if(!m)return;
  var seq=[],pos=0,root=null,path=[];
  m.innerHTML='<div class="row"><label for="bsIn">ลำดับที่จะใส่</label><input id="bsIn" type="text" value="5,3,8,1,4" size="16"><button type="button" id="bsNext">ใส่ตัวถัดไป</button><button type="button" class="alt" id="bsAll">ใส่ทั้งหมด</button><button type="button" class="alt" id="bsReset">เริ่มใหม่</button></div><div class="row" style="margin-top:8px"><span>ลองชุดนี้:</span><button type="button" class="alt" data-s="5,3,8,1,4">5,3,8,1,4</button><button type="button" class="alt" data-s="1,2,3,4,5">1,2,3,4,5 (เรียงมาแล้ว)</button><button type="button" class="alt" data-s="4,2,6,1,3,5,7">4,2,6,1,3,5,7</button></div><div id="bsView" class="box" style="margin-top:10px;overflow-x:auto"></div><div class="row"><label for="bsF">ค้นหา</label><input id="bsF" type="number" value="4" style="width:80px"><button type="button" class="alt" id="bsFind">ค้นหา</button></div><p id="bsMsg" class="msg" aria-live="polite"></p>';
  function parse(){var o=[];$('#bsIn').value.split(/[\s,]+/).forEach(function(t){var v=parseInt(t,10);if(!isNaN(v)&&o.indexOf(v)<0&&o.length<12)o.push(v)});return o}
  function draw(){
    $('#bsView').innerHTML=treeSvg(root,false,{hl:path})+(root?'<p class="mono" style="margin:6px 0 0">in-order: <b>'+inO(root,[]).join(' ')+'</b> · pre-order: '+preO(root,[]).join(' ')+' · post-order: '+postO(root,[]).join(' ')+' · สูง '+ht(root)+'</p>':'');
  }
  function reset(){seq=parse();pos=0;root=null;path=[];draw();$('#bsMsg').textContent='กด "ใส่ตัวถัดไป" ดูว่าแต่ละตัวไปทางซ้ายหรือขวา'}
  function step(){if(pos>=seq.length)return false;var k=seq[pos++];path=[];var n=root;while(n){path.push(n.k);if(k<n.k)n=n.l;else if(k>n.k)n=n.r;else break}root=bstIns(root,k);$('#bsMsg').textContent='ใส่ '+k+(path.length?': เทียบกับ '+path.join(' → ')+' (น้อยกว่าไปซ้าย มากกว่าไปขวา) แล้ววางเป็นใบใหม่':': เป็นราก');draw();return true}
  $('#bsNext').addEventListener('click',function(){if(pos===0&&!root)seq=parse();step()});
  $('#bsAll').addEventListener('click',function(){if(pos===0)seq=parse();while(step()){}});
  $('#bsReset').addEventListener('click',reset);
  $('#bsIn').addEventListener('change',reset);
  $$('button[data-s]',m).forEach(function(b){b.addEventListener('click',function(){$('#bsIn').value=b.getAttribute('data-s');reset();while(step()){}})});
  $('#bsFind').addEventListener('click',function(){var k=parseInt($('#bsF').value,10),n=root,p=[];while(n){p.push(n.k);if(k===n.k)break;n=k<n.k?n.l:n.r}path=p;draw();var found=p.length&&p[p.length-1]===k;$('#bsMsg').textContent='ค้นหา '+k+': เดินผ่าน '+(p.join(' → ')||'(ต้นไม้ว่าง)')+' = '+p.length+' ก้าว · '+(found?'เจอ':'ไม่เจอ')+' · ต้นสูง '+ht(root)+' ก้าวมากสุดไม่เกินความสูง'});
  reset();while(step()){}
})();

/* ===== ด่าน 7: AVL ===== */
function rotR(y){var x=y.l;y.l=x.r;x.r=y;return x}
function rotL(x){var y=x.r;x.r=y.l;y.l=x;return y}
function avlIns(n,k,log){
  if(!n)return {k:k,l:null,r:null};
  if(k<n.k)n.l=avlIns(n.l,k,log);else if(k>n.k)n.r=avlIns(n.r,k,log);else return n;
  var b=ht(n.l)-ht(n.r);
  if(b>1&&k<n.l.k){log.push('node '+n.k+' bal = '+(-b)+' (หนักซ้าย) ลูกซ้ายเอียงซ้าย → หมุนขวาที่ '+n.k);return rotR(n)}
  if(b<-1&&k>n.r.k){log.push('node '+n.k+' bal = +'+(-b)+' (หนักขวา) ลูกขวาเอียงขวา → หมุนซ้ายที่ '+n.k);return rotL(n)}
  if(b>1&&k>n.l.k){log.push('node '+n.k+' bal = '+(-b)+' (หนักซ้าย) แต่ลูกซ้ายเอียงขวา → หมุนซ้ายที่ '+n.l.k+' แล้วหมุนขวาที่ '+n.k);n.l=rotL(n.l);return rotR(n)}
  if(b<-1&&k<n.r.k){log.push('node '+n.k+' bal = +'+(-b)+' (หนักขวา) แต่ลูกขวาเอียงซ้าย → หมุนขวาที่ '+n.r.k+' แล้วหมุนซ้ายที่ '+n.k);n.r=rotR(n.r);return rotL(n)}
  return n;
}
function shapes(lo,hi){if(lo>hi)return [null];var o=[];for(var r=lo;r<=hi;r++){var L=shapes(lo,r-1),R=shapes(r+1,hi);for(var i=0;i<L.length;i++)for(var j=0;j<R.length;j++)o.push({k:r,l:L[i],r:R[j]})}return o}
function isAvl(n){return !n||(Math.abs(ht(n.l)-ht(n.r))<=1&&isAvl(n.l)&&isAvl(n.r))}
(function(){
  var m=$('#d-avl');if(!m)return;
  var seq=[],pos=0,pl=null,av=null,logs=[];
  m.innerHTML='<div class="row"><label for="avIn">ลำดับที่จะใส่</label><input id="avIn" type="text" value="1,2,3,4,5" size="16"><button type="button" id="avNext">ใส่ตัวถัดไป</button><button type="button" class="alt" id="avAll">ใส่ทั้งหมด</button><button type="button" class="alt" id="avReset">เริ่มใหม่</button></div><div class="pair"><div class="box"><h4>BST ธรรมดา</h4><div id="avPl"></div></div><div class="box"><h4>AVL</h4><div id="avAv"></div></div></div><ol id="avLog" class="logbox" aria-live="polite"></ol>';
  function parse(){var o=[];$('#avIn').value.split(/[\s,]+/).forEach(function(t){var v=parseInt(t,10);if(!isNaN(v)&&o.indexOf(v)<0&&o.length<12)o.push(v)});return o}
  function draw(){$('#avPl').innerHTML=treeSvg(pl,false,{bal:true});$('#avAv').innerHTML=treeSvg(av,false,{bal:true});var ol=$('#avLog');ol.innerHTML='';logs.forEach(function(t){ol.appendChild(h('li',null,t))})}
  function reset(){seq=parse();pos=0;pl=null;av=null;logs=['พร้อมแล้ว ใส่ '+seq.join(', ')+' ตามลำดับ'];draw()}
  function step(){if(pos>=seq.length)return false;var k=seq[pos++],lg=[];pl=bstIns(pl,k);av=avlIns(av,k,lg);logs.push('ใส่ '+k+(lg.length?' → '+lg.join('; '):' → ไม่ต้องหมุน'));draw();return true}
  $('#avNext').addEventListener('click',function(){if(pos===0&&!pl){seq=parse();logs=[]}step()});
  $('#avAll').addEventListener('click',function(){if(pos===0){seq=parse();logs=[]}while(step()){}});
  $('#avReset').addEventListener('click',reset);$('#avIn').addEventListener('change',reset);
  reset();
})();
(function(){
  var m=$('#d-avlenum');if(!m)return;
  var all=shapes(1,4),good=all.filter(isAvl),s='<p class="hi" style="display:inline-block">BST ที่เป็นไปได้ '+all.length+' รูป · เป็น AVL '+good.length+' ต้น</p><div class="enum">';
  good.forEach(function(t,i){s+='<div class="box"><h4 style="font-size:14px">ต้นที่ '+(i+1)+' · ราก '+t.k+'</h4>'+treeSvg(t,true,{bal:true})+'</div>'});
  m.innerHTML=s+'</div>';
})();

/* ===== ด่าน 8: heap ===== */
(function(){
  var m=$('#d-heap');if(!m)return;
  var H=[9,5,8,1,2],log=[];
  m.innerHTML='<div class="row"><label for="hV">ค่า</label><input id="hV" type="number" value="7" style="width:80px"><button type="button" id="hIns">insert</button><button type="button" class="alt" id="hExt">extract-max</button><button type="button" class="alt" id="hRs">เริ่มใหม่</button></div><div id="hView" class="box" style="margin-top:10px;overflow-x:auto"></div><div id="hArr" class="cells"></div><ol id="hLog" class="logbox" aria-live="polite"></ol>';
  function tree(i){return i<H.length?{k:H[i],l:tree(2*i+1),r:tree(2*i+2)}:null}
  function draw(){
    $('#hView').innerHTML=treeSvg(tree(0),false,{});
    var a='';H.forEach(function(v,i){a+='<div class="cell">'+v+'<small>'+i+'</small></div>'});$('#hArr').innerHTML=a;
    var ol=$('#hLog');ol.innerHTML='';log.forEach(function(t){ol.appendChild(h('li',null,t))});
  }
  function sw(i,j){var t=H[i];H[i]=H[j];H[j]=t}
  $('#hIns').addEventListener('click',function(){
    var v=parseInt($('#hV').value,10);if(isNaN(v))return;
    if(H.length>=15){log=['เต็มภาพแล้ว กดเริ่มใหม่'];draw();return}
    log=['ใส่ '+v+' ที่ท้าย array (ตำแหน่ง '+H.length+')'];H.push(v);var i=H.length-1;
    while(i>0){var p=(i-1)>>1;if(H[i]>H[p]){log.push(H[i]+' > พ่อ '+H[p]+' → สลับขึ้น');sw(i,p);i=p}else{log.push(H[i]+' ≤ พ่อ '+H[p]+' → หยุด');break}}
    if(i===0&&H.length>1)log.push('ขึ้นถึงรากแล้ว');
    log.push('ขึ้นได้อย่างมากเท่าความสูงต้นไม้ = O(log n)');draw();
  });
  $('#hExt').addEventListener('click',function(){
    if(!H.length){log=['heap ว่าง'];draw();return}
    var mx=H[0];log=['ตัวใหญ่สุดคือราก = '+mx+' เอาออก'];
    var last=H.pop();if(H.length){H[0]=last;log.push('เอาตัวท้าย ('+last+') ขึ้นไปวางที่ราก');var i=0;
      for(;;){var l=2*i+1,r=2*i+2,b=i;if(l<H.length&&H[l]>H[b])b=l;if(r<H.length&&H[r]>H[b])b=r;if(b===i){log.push('ไม่มีลูกที่ใหญ่กว่า '+H[i]+' → หยุด (fixdown)');break}log.push(H[i]+' เล็กกว่าลูกใหญ่ที่สุด '+H[b]+' → สลับลง');sw(i,b);i=b}}
    draw();
  });
  $('#hRs').addEventListener('click',function(){H=[9,5,8,1,2];log=[];draw()});
  draw();
})();

/* ===== ด่าน 9: sorting stepper ===== */
(function(){
  var m=$('#d-sort');if(!m)return;
  function bubble(a){a=a.slice();var f=[],n=a.length,c=0;f.push({a:a.slice(),hi:[],note:'เริ่มต้น'});
    for(var i=0;i<n-1;i++){var sw=false;for(var j=0;j<n-1-i;j++){c++;f.push({a:a.slice(),hi:[j,j+1],note:'เทียบ '+a[j]+' กับ '+a[j+1]});if(a[j]>a[j+1]){var t=a[j];a[j]=a[j+1];a[j+1]=t;sw=true;f.push({a:a.slice(),hi:[j,j+1],note:'สลับ'})}}if(!sw)break}
    f.push({a:a.slice(),hi:[],note:'เสร็จ · เทียบทั้งหมด '+c+' ครั้ง',done:1});return f}
  function insertion(a){a=a.slice();var f=[],c=0;f.push({a:a.slice(),hi:[],note:'เริ่มต้น (ส่วนซ้ายถือว่าเรียงแล้ว)'});
    for(var i=1;i<a.length;i++){var key=a[i],j=i-1;f.push({a:a.slice(),hi:[i],note:'หยิบ '+key+' มาแทรกในส่วนที่เรียงแล้ว'});
      while(j>=0){c++;if(a[j]>key){a[j+1]=a[j];j--;f.push({a:a.slice(),hi:[j+1],note:'เลื่อน '+a[j+1]+' ไปขวา'})}else break}
      a[j+1]=key;f.push({a:a.slice(),hi:[j+1],note:'วาง '+key+' ลงช่อง '+(j+1)})}
    f.push({a:a.slice(),hi:[],note:'เสร็จ · เทียบ '+c+' ครั้ง',done:1});return f}
  function quick(a){a=a.slice();var f=[];f.push({a:a.slice(),hi:[],note:'เริ่มต้น เลือก pivot = ตัวท้ายของช่วง'});
    function qs(lo,hi){if(lo>=hi)return;var p=a[hi],i=lo-1;f.push({a:a.slice(),hi:[hi],note:'ช่วง ['+lo+'..'+hi+'] pivot = '+p});
      for(var j=lo;j<hi;j++){if(a[j]<p){i++;var t=a[i];a[i]=a[j];a[j]=t;f.push({a:a.slice(),hi:[i,j],note:a[i]+' < pivot '+p+' → ย้ายไปฝั่งซ้าย'})}}
      var t2=a[i+1];a[i+1]=a[hi];a[hi]=t2;f.push({a:a.slice(),hi:[i+1],note:'วาง pivot '+p+' ลงที่ช่อง '+(i+1)+' (ซ้ายเล็กกว่า ขวาใหญ่กว่า)'});
      qs(lo,i);qs(i+2,hi)}
    qs(0,a.length-1);f.push({a:a.slice(),hi:[],note:'เสร็จ',done:1});return f}
  function merge(a){a=a.slice();var f=[];f.push({a:a.slice(),hi:[],note:'เริ่มต้น แบ่งครึ่งไปเรื่อย ๆ แล้วรวม'});
    function ms(lo,hi){if(lo>=hi)return;var mid=(lo+hi)>>1;ms(lo,mid);ms(mid+1,hi);
      var L=a.slice(lo,mid+1),R=a.slice(mid+1,hi+1),i=0,j=0,k=lo;
      while(i<L.length&&j<R.length){if(L[i]<=R[j])a[k++]=L[i++];else a[k++]=R[j++]}
      while(i<L.length)a[k++]=L[i++];while(j<R.length)a[k++]=R[j++];
      var hh=[];for(var x=lo;x<=hi;x++)hh.push(x);
      f.push({a:a.slice(),hi:hh,note:'รวมช่วง ['+lo+'..'+hi+'] (เทียบหัวสองกอง เลือกตัวน้อยกว่า "<=" ตัวซ้ายก่อน เพื่อให้เสถียร)'})}
    ms(0,a.length-1);f.push({a:a.slice(),hi:[],note:'เสร็จ',done:1});return f}
  var ALG={bubble:bubble,insertion:insertion,quick:quick,merge:merge},NAME={bubble:'Bubble sort · เสถียร · แย่สุด O(n²) ดีสุด O(n)',insertion:'Insertion sort · เสถียร · แย่สุด O(n²) ดีสุด O(n)',quick:'Quick sort · ไม่เสถียร · เฉลี่ย O(n log n) แย่สุด O(n²)',merge:'Merge sort · เสถียร · O(n log n) ทุกกรณี · ใช้พื้นที่เพิ่ม O(n)'};
  var data=[5,2,9,1,7,3,8],frames=[],fi=0,timer=null;
  m.innerHTML='<div class="row"><label for="soA">วิธี</label><select id="soA"><option value="bubble">Bubble</option><option value="insertion">Insertion</option><option value="quick">Quick</option><option value="merge">Merge</option></select><button type="button" class="alt" id="soNew">สุ่มข้อมูลใหม่</button><button type="button" id="soN">ก้าวถัดไป</button><button type="button" class="alt" id="soP">เล่นอัตโนมัติ</button></div><p id="soName" class="note"></p><div id="soBars" class="bars"></div><p id="soNote" class="msg" aria-live="polite"></p>';
  function build(){clearInterval(timer);timer=null;frames=ALG[$('#soA').value](data);fi=0;$('#soName').textContent=NAME[$('#soA').value];draw()}
  function draw(){var f=frames[fi],mx=Math.max.apply(null,data),s='';f.a.forEach(function(v,i){s+='<div class="bar2'+(f.hi.indexOf(i)>=0?' hi':'')+(f.done?' dn':'')+'" style="height:'+(20+v*100/mx)+'px"><span>'+v+'</span></div>'});$('#soBars').innerHTML=s;$('#soNote').textContent='ก้าว '+fi+'/'+(frames.length-1)+' · '+f.note}
  function next(){if(fi<frames.length-1){fi++;draw()}else{clearInterval(timer);timer=null}}
  $('#soA').addEventListener('change',build);
  $('#soNew').addEventListener('click',function(){var o=[];while(o.length<7){var v=1+Math.floor(Math.random()*9);if(o.indexOf(v)<0)o.push(v)}data=o;build()});
  $('#soN').addEventListener('click',next);
  $('#soP').addEventListener('click',function(){if(timer){clearInterval(timer);timer=null;return}timer=setInterval(next,700)});
  build();
})();

/* ===== ด่าน 10: Master + recursion tree ===== */
(function(){
  var m=$('#d-master');if(!m)return;
  m.innerHTML='<div class="row"><span class="mono">T(n) =</span><input id="mA" type="number" value="2" min="1" style="width:60px" aria-label="a"><span class="mono">· T(n /</span><input id="mB" type="number" value="2" min="2" style="width:60px" aria-label="b"><span class="mono">) + n^</span><input id="mK" type="number" value="1" min="0" step="0.5" style="width:70px" aria-label="k"></div><div class="row" style="margin-top:8px"><span>ตัวอย่าง:</span><button type="button" class="alt" data-p="2,2,1">merge sort</button><button type="button" class="alt" data-p="1,2,0">binary search</button><button type="button" class="alt" data-p="4,2,1">4T(n/2)+n</button><button type="button" class="alt" data-p="2,2,2">ข้อสอบ 5.43</button></div><div id="mOut" class="box" style="margin-top:10px"></div>';
  function calc(){
    var a=+$('#mA').value,b=+$('#mB').value,k=+$('#mK').value;if(!(a>=1&&b>1&&k>=0))return;
    var c=Math.log(a)/Math.log(b),r;function pw0(e){e=Math.round(e*1000)/1000;return e===0?'1':(e===1?'n':'n^'+e)}
    var cs=Math.abs(c-k)<1e-9?'เท่ากัน':(c>k?'ฝั่งใบ (ล่างสุด) ชนะ':'ฝั่งงานรวมผล f(n) ชนะ');
    function pw(e){e=Math.round(e*1000)/1000;return e===0?'1':(e===1?'n':'n^'+e)}
    if(Math.abs(c-k)<1e-9)r='Θ('+(k===0?'log n':pw(k)+' log n')+')';else if(c>k)r='Θ('+pw(c)+')';else r='Θ('+pw(k)+')';
    $('#mOut').innerHTML='<p>1) ตัวแทน "งานฝั่งใบ" = n^(log<sub>b</sub> a) = n^(log<sub>'+b+'</sub> '+a+') = <b>'+pw0(c)+'</b></p><p>2) ตัวแทน "งานรวมผล" f(n) = <b>'+pw0(k)+'</b></p><p>3) เทียบเลขชี้กำลัง '+(Math.round(c*1000)/1000)+' กับ '+k+' → <b>'+cs+'</b></p><p class="hi" style="display:inline-block">ได้ '+r+'</p>';
  }
  ['mA','mB','mK'].forEach(function(id){$('#'+id).addEventListener('input',calc)});
  $$('button[data-p]',m).forEach(function(b){b.addEventListener('click',function(){var p=b.getAttribute('data-p').split(',');$('#mA').value=p[0];$('#mB').value=p[1];$('#mK').value=p[2];calc()})});
  calc();
})();
(function(){
  var m=$('#d-rt');if(!m)return;
  m.innerHTML='<div class="row"><label for="rtN">n =</label><input id="rtN" type="number" value="10" min="0" max="40" style="width:80px"><button type="button" id="rtGo">วาด recursion tree</button><span id="rtCount" class="hi"></span></div><div class="box" style="margin-top:10px;max-height:420px;overflow:auto"><ul id="rtTree" class="rt"></ul></div>';
  var calls=0;
  function rt(n){calls++;var o={n:n,k:[]};if(n>0){if(n%2===0)o.k=[rt(n/2),rt(n/2)];else o.k=[rt(n-1)]}return o}
  function hh(o){return '<li><span'+(o.n===0?' class="z"':'')+'>test('+o.n+')</span>'+(o.k.length?'<ul>'+o.k.map(hh).join('')+'</ul>':'')+'</li>'}
  function go(){var n=parseInt($('#rtN').value,10);if(isNaN(n)||n<0)n=0;if(n>40)n=40;calls=0;var t=rt(n);$('#rtCount').textContent='เรียก test ทั้งหมด '+calls+' ครั้ง';$('#rtTree').innerHTML=hh(t)}
  $('#rtGo').addEventListener('click',go);go();
})();
})();

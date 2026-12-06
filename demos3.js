(function(){
"use strict";
var INF=Infinity;
function fmtD(x){return x===INF?'∞':String(x)}

/* ===== ด่าน 11: DP ===== */
(function(){
  var m=$('#d-fib');if(!m)return;
  m.innerHTML='<div class="row"><label for="fN">F(n), n =</label><input id="fN" type="range" min="2" max="30" value="10"><b id="fV" class="mono"></b></div><div class="grid2" style="margin-top:10px"><div class="box"><h4>เรียกซ้ำตรง ๆ</h4><p class="mono" id="fA"></p><p class="note">F(n)=F(n−1)+F(n−2) คำนวณ F(3) ซ้ำแล้วซ้ำอีก</p></div><div class="box"><h4>จดคำตอบไว้ (DP / memo)</h4><p class="mono" id="fB"></p><p class="note">แต่ละ F(k) คำนวณครั้งเดียว</p></div></div>';
  function naive(n){var c=0;(function f(x){c++;if(x>1){f(x-1);f(x-2)}})(n);return c}
  function draw(){var n=+$('#fN').value;$('#fV').textContent='n = '+n;$('#fA').textContent='เรียก function '+naive(n).toLocaleString('en')+' ครั้ง';$('#fB').textContent='คำนวณ '+(n+1)+' ค่า'}
  $('#fN').addEventListener('input',draw);draw();
})();

(function(){
  var m=$('#d-grid');if(!m)return;
  var R=4,C=5,ob={'1,1':1,'2,3':1};
  m.innerHTML='<p class="note" style="margin-top:0">แตะช่องเพื่อวาง/เอาสิ่งกีดขวาง (X) · เดินได้แค่ลงหรือขวา · ตัวเลขในช่อง = จำนวนเส้นทางที่ไปถึงช่องนั้น</p><div id="gView" class="gridv"></div><p id="gMsg" class="msg" aria-live="polite"></p>';
  function draw(){
    var dp=[],s='';
    for(var r=0;r<R;r++){dp.push([]);for(var c=0;c<C;c++){var v;if(ob[r+','+c])v=0;else if(r===0&&c===0)v=1;else v=(r?dp[r-1][c]:0)+(c?dp[r][c-1]:0);dp[r].push(v)}}
    for(r=0;r<R;r++){s+='<div class="grow">';for(c=0;c<C;c++){var o=ob[r+','+c];s+='<button type="button" class="gc'+(o?' x':'')+'" data-r="'+r+'" data-c="'+c+'" aria-label="ช่อง '+r+','+c+'">'+(o?'X':dp[r][c])+'</button>'}s+='</div>'}
    $('#gView').innerHTML=s;
    $('#gMsg').textContent='dp[r][c] = dp[บน] + dp[ซ้าย] และช่อง X เป็น 0 ไปถึงมุมขวาล่างได้ '+dp[R-1][C-1]+' เส้นทาง ใช้เวลา O(แถว×หลัก)';
    $$('.gc',m).forEach(function(b){b.addEventListener('click',function(){var k=b.getAttribute('data-r')+','+b.getAttribute('data-c');if(k==='0,0'||k===(R-1)+','+(C-1))return;if(ob[k])delete ob[k];else ob[k]=1;draw()})});
  }
  draw();
})();

(function(){
  var m=$('#d-knap');if(!m)return;
  var items=[[1,15],[3,20],[4,30]],W=4,k=0,dp=[0,0,0,0,0],msg='เริ่มต้น dp[0..4] เป็น 0 ทั้งหมด (dp[j] = มูลค่าสูงสุดเมื่อถุงจุ j)';
  m.innerHTML='<p class="note" style="margin-top:0">ของ 3 ชิ้น (น้ำหนัก, มูลค่า): (1,15) (3,20) (4,30) ถุงจุ 4 · หยิบแต่ละชิ้นได้ครั้งเดียว</p><div class="row"><button type="button" id="kN">ใส่ของชิ้นถัดไป</button><button type="button" class="alt" id="kR">เริ่มใหม่</button></div><div id="kV" class="cells"></div><p id="kM" class="msg" aria-live="polite"></p>';
  function draw(){var s='';dp.forEach(function(v,j){s+='<div class="cell">'+v+'<small>j='+j+'</small></div>'});$('#kV').innerHTML=s;$('#kM').textContent=msg}
  $('#kN').addEventListener('click',function(){
    if(k>=items.length){msg='ครบทุกชิ้นแล้ว คำตอบ = dp['+W+'] = '+dp[W];draw();return}
    var w=items[k][0],v=items[k][1],note=[];
    for(var j=W;j>=w;j--){var nv=Math.max(dp[j],dp[j-w]+v);if(nv!==dp[j])note.push('dp['+j+'] = max(เดิม, dp['+(j-w)+']+'+v+') = '+nv);dp[j]=nv}
    k++;msg='ชิ้นที่ '+k+' (น้ำหนัก '+w+', มูลค่า '+v+'): วน j จาก '+W+' ลงไป '+w+' (วนจากมากไปน้อย จะได้ไม่ใช้ชิ้นเดิมซ้ำ) '+(note.length?'· '+note.join(' · '):'· ไม่มีช่องไหนดีขึ้น');draw();
  });
  $('#kR').addEventListener('click',function(){k=0;dp=[0,0,0,0,0];msg='เริ่มต้นใหม่';draw()});
  draw();
})();

(function(){
  var m=$('#d-part');if(!m)return;
  var A=[1,5,11,5],T=11,tab=[];
  tab.push([true].concat(new Array(T).fill(false)));
  for(var i=0;i<A.length;i++){var row=[];for(var s=0;s<=T;s++)row.push(tab[i][s]||(s>=A[i]&&tab[i][s-A[i]]));tab.push(row)}
  var h2='<p class="note" style="margin-top:0">set {1, 5, 11, 5} รวมได้ 22 จึงต้องหา subset ที่รวมได้ 11 ช่อง ✓ แปลว่าใช้ i ตัวแรกแล้วได้ผลรวม s</p><div class="scroll"><table class="mono"><tr><th>ใช้กี่ตัว</th>';
  for(s=0;s<=T;s++)h2+='<th>'+s+'</th>';h2+='</tr>';
  tab.forEach(function(r,i){h2+='<tr><th>'+(i?i+' (เพิ่ม '+A[i-1]+')':'0')+'</th>';r.forEach(function(v){h2+='<td'+(v?' class="ch"':'')+'>'+(v?'✓':'·')+'</td>'});h2+='</tr>'});
  m.innerHTML=h2+'</table></div><p class="msg">dp[i][s] = dp[i−1][s] หรือ dp[i−1][s−ค่าตัวที่ i] ช่องคอลัมน์ s = 11 ในแถวสุดท้ายเป็น '+(tab[A.length][T]?'✓ จึงแบ่งได้ (เช่น {11} กับ {1,5,5})':'· จึงแบ่งไม่ได้')+'</p>';
})();

/* ===== ด่าน 12: greedy ===== */
(function(){
  var m=$('#d-coin');if(!m)return;
  m.innerHTML='<div class="row"><label for="cC">เหรียญ</label><input id="cC" type="text" value="1,3,4" size="12"><label for="cA">ยอดทอน</label><input id="cA" type="number" value="6" style="width:80px"><button type="button" id="cGo">คำนวณ</button></div><div id="cOut" class="box" style="margin-top:10px"></div>';
  function go(){
    var coins=$('#cC').value.split(/[\s,]+/).map(Number).filter(function(x){return x>0}),A=Math.max(0,Math.min(500,parseInt($('#cA').value,10)||0));
    var srt=coins.slice().sort(function(a,b){return b-a}),g=[],r=A;srt.forEach(function(c){while(r>=c){g.push(c);r-=c}});
    var dp=[0],par=[];for(var a=1;a<=A;a++){dp[a]=INF;coins.forEach(function(c){if(a>=c&&dp[a-c]+1<dp[a]){dp[a]=dp[a-c]+1;par[a]=c}})}
    var best=[];if(dp[A]<INF){var x=A;while(x>0){best.push(par[x]);x-=par[x]}}
    $('#cOut').innerHTML='<p><b>Greedy</b> (หยิบเหรียญใหญ่สุดก่อน): '+(r?'ทอนไม่ครบ (เหลือ '+r+')':g.join(' + ')+' = '+g.length+' เหรียญ')+'</p><p><b>DP</b> (ดีที่สุดจริง): '+(dp[A]<INF?best.join(' + ')+' = '+dp[A]+' เหรียญ':'ทำไม่ได้')+'</p><p class="'+((!r&&g.length===dp[A])?'ok':'no')+'">'+((!r&&g.length===dp[A])?'ชุดนี้ greedy ได้ผลเท่ากับ DP':'ชุดนี้ greedy พลาด ต้องใช้ DP')+'</p>';
  }
  $('#cGo').addEventListener('click',go);go();
})();

(function(){
  var m=$('#d-act');if(!m)return;
  var I=[[1,4],[3,5],[0,6],[5,7],[8,9],[5,9]],srt=I.slice().sort(function(a,b){return a[1]-b[1]}),pick=[],end=-1;
  srt.forEach(function(x){if(x[0]>=end){pick.push(x);end=x[1]}});
  var s='<svg class="gsvg" viewBox="0 0 440 '+(30+I.length*28)+'" role="img" aria-label="กิจกรรมบนเส้นเวลา">';
  for(var t=0;t<=9;t++)s+='<text class="sb" x="'+(30+t*40)+'" y="14">'+t+'</text><line class="ed" x1="'+(30+t*40)+'" y1="20" x2="'+(30+t*40)+'" y2="'+(24+I.length*28)+'" style="stroke-width:.5;opacity:.4"/>';
  srt.forEach(function(x,i){var ch=pick.indexOf(x)>=0,y=28+i*28;s+='<rect x="'+(30+x[0]*40)+'" y="'+y+'" width="'+((x[1]-x[0])*40)+'" height="20" rx="4" class="actb'+(ch?' pk':'')+'"/><text class="nm" x="'+(30+x[0]*40+4)+'" y="'+(y+14)+'" style="text-anchor:start;font-size:12px">('+x[0]+','+x[1]+')'+(ch?' ✓':'')+'</text>'});
  m.innerHTML='<p class="note" style="margin-top:0">เรียงตามเวลา "จบ" แล้วหยิบอันที่เริ่มหลังจากอันที่เลือกล่าสุดจบ · ที่เลือก: '+pick.map(function(x){return '('+x[0]+','+x[1]+')'}).join(' → ')+' = '+pick.length+' กิจกรรม</p>'+s+'</svg>';
})();

/* ===== ด่าน 13: graph พื้นฐาน ===== */
(function(){
  var m=$('#d-adj');if(!m)return;
  var N={1:[60,70],2:[180,40],3:[180,150],4:[310,70],5:[420,130]},E=[[1,2],[1,3],[2,4],[3,4],[4,5]],dir=true;
  m.innerHTML='<div class="row"><label><input type="radio" name="gd" id="gdD" checked> graph มีทิศ</label><label><input type="radio" name="gd" id="gdU"> graph ไม่มีทิศ</label></div><div class="grid2" style="margin-top:10px"><div id="aG"></div><div id="aM" class="scroll"></div></div><p id="aT" class="msg"></p>';
  function draw(){
    $('#aG').innerHTML=gsvg(N,E.map(function(e){return [e[0],e[1],null]}),{dir:dir,w:480,h:190,noW:true});
    var M=[];for(var i=0;i<5;i++){M.push([0,0,0,0,0])}
    E.forEach(function(e){M[e[0]-1][e[1]-1]=1;if(!dir)M[e[1]-1][e[0]-1]=1});
    var t='<table class="mono"><tr><th>จาก\\ไป</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr>';
    M.forEach(function(r,i){t+='<tr><th>'+(i+1)+'</th>';r.forEach(function(v,j){t+='<td'+(v?' class="ch"':'')+'>'+v+'</td>'});t+='</tr>'});
    $('#aM').innerHTML=t+'</table>';
    $('#aT').textContent=dir?'graph มีทิศ ช่อง (i,j) = 1 แปลว่ามีเส้นจาก i ไป j ช่อง (2,4) = 1 แต่ (4,2) = 0 ตารางจึงไม่สมมาตร ใช้พื้นที่ n×n = O(n²)':'graph ไม่มีทิศ เส้น 2–4 ใช้ได้สองทาง ช่อง (2,4) และ (4,2) จึงเป็น 1 ทั้งคู่ และตารางสมมาตร ใช้พื้นที่ O(n²)';
  }
  $('#gdD').addEventListener('change',function(){dir=true;draw()});$('#gdU').addEventListener('change',function(){dir=false;draw()});
  draw();
})();

(function(){
  var m=$('#d-trav');if(!m)return;
  var N={1:[240,30],2:[120,100],3:[360,100],4:[60,180],5:[190,180],6:[320,180],7:[430,180]},E=[[1,2],[1,3],[2,4],[2,5],[3,6],[3,7],[5,6]],adj={};
  for(var k=1;k<=7;k++)adj[k]=[];E.forEach(function(e){adj[e[0]].push(e[1]);adj[e[1]].push(e[0])});for(k in adj)adj[k].sort();
  function bfs(){var f=[],q=[1],vis={1:1},order=[],lvl={1:0};f.push({cur:null,cont:q.slice(),order:order.slice(),note:'เริ่ม: ใส่ปม 1 ลง queue',lvl:{1:0}});
    while(q.length){var u=q.shift();order.push(u);var add=[];adj[u].forEach(function(v){if(!vis[v]){vis[v]=1;lvl[v]=lvl[u]+1;q.push(v);add.push(v)}});f.push({cur:u,cont:q.slice(),order:order.slice(),note:'ดึง '+u+' ออกจาก queue (ระดับ '+lvl[u]+')'+(add.length?' · ใส่เพื่อนบ้านที่ยังไม่เคยเห็น '+add.join(', ')+' ท้าย queue':' · ไม่มีเพื่อนบ้านใหม่'),lvl:JSON.parse(JSON.stringify(lvl))})}
    f.push({cur:null,cont:[],order:order.slice(),note:'เสร็จ: ลำดับ '+order.join(' → ')+' (ไปทีละระดับ)',lvl:lvl});return f}
  function dfs(){var f=[],order=[],path=[],vis={};
    (function go(u){vis[u]=1;order.push(u);path.push(u);f.push({cur:u,cont:path.slice(),order:order.slice(),note:'เข้าปม '+u+' (ดำดิ่งต่อทันที)'});
      adj[u].forEach(function(v){if(!vis[v])go(v)});path.pop();f.push({cur:u,cont:path.slice(),order:order.slice(),note:'ปม '+u+' ไม่มีทางไปต่อ → ถอยกลับ'})})(1);
    f.push({cur:null,cont:[],order:order.slice(),note:'เสร็จ: ลำดับ '+order.join(' → ')+' (ดำดิ่งก่อน)'});return f}
  var mode='bfs',fr=[],fi=0;
  m.innerHTML='<div class="row"><label for="tM">วิธี</label><select id="tM"><option value="bfs">BFS (ใช้ queue)</option><option value="dfs">DFS (ใช้ stack / recursion)</option></select><button type="button" id="tN">ก้าวถัดไป</button><button type="button" class="alt" id="tR">เริ่มใหม่</button></div><div id="tG"></div><p id="tC" class="mono"></p><p id="tMs" class="msg" aria-live="polite"></p>';
  function draw(){
    var f=fr[fi],nc={};f.order.forEach(function(v){nc[v]='done'});(f.cont||[]).forEach(function(v){if(nc[v]!=='done')nc[v]='wait'});if(f.cur)nc[f.cur]='on';
    $('#tG').innerHTML=gsvg(N,E.map(function(e){return [e[0],e[1],null]}),{w:480,h:220,noW:true,nc:nc,sub:f.lvl&&mode==='bfs'?f.lvl:undefined});
    $('#tC').textContent=(mode==='bfs'?'queue (หน้า→หลัง): ':'stack/สายที่กำลังเดิน (ล่าง→บน): ')+(f.cont.length?f.cont.join(' , '):'(ว่าง)')+'   |   ลำดับที่เยี่ยมแล้ว: '+f.order.join(' → ');
    $('#tMs').textContent='ก้าว '+fi+'/'+(fr.length-1)+' · '+f.note+(mode==='bfs'?' · เลขเหนือปม = ระดับ (จำนวนเส้นจากปม 1)':'');
  }
  function build(){mode=$('#tM').value;fr=mode==='bfs'?bfs():dfs();fi=0;draw()}
  $('#tM').addEventListener('change',build);$('#tN').addEventListener('click',function(){if(fi<fr.length-1){fi++;draw()}});$('#tR').addEventListener('click',build);
  build();
})();

(function(){
  var m=$('#d-cyc');if(!m)return;
  var N={a:[60,130],b:[190,50],c:[190,210],d:[340,130]},base=[['a','b'],['a','c'],['b','d'],['c','d']];
  m.innerHTML='<div class="row"><label><input type="checkbox" id="cyX"> เพิ่มเส้น d → a (ทำให้วน)</label></div><div id="cyG"></div><ol id="cyL" class="logbox" aria-live="polite"></ol>';
  function run(extra){
    var E=base.slice();if(extra)E.push(['d','a']);var adj={a:[],b:[],c:[],d:[]};E.forEach(function(e){adj[e[0]].push(e[1])});
    var col={},log=[],fin=[],ec={},found=false;
    (function go(u){col[u]=1;log.push('เข้า '+u+' (สีเทา = อยู่ในสายที่กำลังเดิน)');
      adj[u].forEach(function(v){var idx=E.findIndex(function(e){return e[0]===u&&e[1]===v});
        if(!col[v])go(v);
        else if(col[v]===1){found=true;ec[idx]='no';log.push('เดิน '+u+' → '+v+': '+v+' ยังเป็นสีเทา (อยู่ในเส้นทางที่กำลังเดิน) เส้นนี้จึงเป็น <b>back edge และมี cycle</b>')}
        else log.push('เดิน '+u+' → '+v+': '+v+' เสร็จไปแล้ว (สีดำ) จึงไม่ใช่ cycle แค่เดินไปเจอปมที่เคยทำเสร็จ')});
      col[u]=2;fin.push(u);log.push('ออกจาก '+u+' (ปิดเป็นสีดำ)')})('a');
    log.push(found?'<b>สรุป: เจอ back edge จึงมี cycle (จัด topological order ไม่ได้)</b>':'<b>สรุป: ไม่เจอ back edge จึงไม่มี cycle topological order คือลำดับที่ออกจากปม เรียงกลับด้าน ได้ '+fin.slice().reverse().join(' → ')+'</b>');
    $('#cyG').innerHTML=gsvg(N,E.map(function(e){return [e[0],e[1],null]}),{dir:true,w:420,h:260,noW:true,ec:ec});
    var ol=$('#cyL');ol.innerHTML='';log.forEach(function(t){ol.appendChild(h('li',null,t))});
  }
  $('#cyX').addEventListener('change',function(){run($('#cyX').checked)});run(false);
})();

/* ===== ด่าน 14: Kruskal ===== */
(function(){
  var m=$('#d-kru');if(!m)return;
  var N={A:[50,130],B:[170,50],C:[170,210],D:[330,60],E:[450,150]};
  var E=[['A','B',4],['A','C',2],['B','C',1],['B','D',5],['C','D',8],['C','E',10],['D','E',2]];
  var ord=E.map(function(e,i){return i}).sort(function(a,b){return E[a][2]-E[b][2]||a-b});
  var i,par,acc,ec,tot,log;
  function find(x){while(par[x]!==x)x=par[x];return x}
  m.innerHTML='<div class="row"><button type="button" id="kuN">พิจารณาเส้นถัดไป</button><button type="button" class="alt" id="kuA">ทำจนจบ</button><button type="button" class="alt" id="kuR">เริ่มใหม่</button></div><div id="kuG"></div><p id="kuS" class="mono"></p><ol id="kuL" class="logbox" aria-live="polite"></ol>';
  function init(){i=0;par={};Object.keys(N).forEach(function(k){par[k]=k});acc=0;ec={};tot=0;log=['เรียงเส้นจากถูก → แพง: '+ord.map(function(x){return E[x][0]+'–'+E[x][1]+' ('+E[x][2]+')'}).join(', ')+' · เริ่มต้นทุกปมอยู่กลุ่มของตัวเอง'];draw()}
  function groups(){var g={};Object.keys(N).forEach(function(k){var r=find(k);(g[r]=g[r]||[]).push(k)});return Object.keys(g).map(function(r){return '{'+g[r].join(',')+'}'}).join(' ')}
  function draw(){$('#kuG').innerHTML=gsvg(N,E,{w:520,h:260,ec:ec});$('#kuS').textContent='กลุ่มตอนนี้: '+groups()+' · เลือกแล้ว '+acc+' เส้น · น้ำหนักรวม '+tot;var ol=$('#kuL');ol.innerHTML='';log.forEach(function(t){ol.appendChild(h('li',null,t))})}
  function step(){
    if(acc===Object.keys(N).length-1||i>=ord.length)return false;
    var idx=ord[i++],e=E[idx],a=find(e[0]),b=find(e[1]);
    if(a===b){ec[idx]='no';log.push(e[0]+'–'+e[1]+' ('+e[2]+'): '+e[0]+' กับ '+e[1]+' อยู่กลุ่มเดียวกันแล้ว จึงข้าม เพราะเลือกแล้วจะเกิดวง')}
    else{par[a]=b;ec[idx]='ok';acc++;tot+=e[2];log.push(e[0]+'–'+e[1]+' ('+e[2]+'): อยู่คนละกลุ่ม จึงเลือกเส้นนี้และรวมสองกลุ่มเข้าด้วยกัน')}
    if(acc===Object.keys(N).length-1)log.push('ครบ n−1 = '+acc+' เส้น เสร็จ น้ำหนัก MST = '+tot);
    draw();return true;
  }
  $('#kuN').addEventListener('click',step);$('#kuA').addEventListener('click',function(){while(step()){}});$('#kuR').addEventListener('click',init);
  init();
})();

/* ===== ด่าน 15: Dijkstra / Bellman-Ford / Floyd ===== */
(function(){
  var m=$('#d-dij');if(!m)return;
  var N={S:[50,130],A:[170,45],C:[180,215],B:[330,130],D:[470,130]};
  var E=[['S','A',2],['S','C',5],['A','B',4],['A','C',1],['C','B',2],['B','D',1]];
  var ord=['S','A','B','C','D'],dist,done,ec,log,cur;
  m.innerHTML='<div class="row"><button type="button" id="djN">ก้าวถัดไป</button><button type="button" class="alt" id="djA">จนจบ</button><button type="button" class="alt" id="djR">เริ่มใหม่</button></div><div id="djG"></div><div class="scroll"><table id="djT" class="mono"></table></div><ol id="djL" class="logbox" aria-live="polite"></ol>';
  function init(){dist={S:0,A:INF,B:INF,C:INF,D:INF};done={};ec={};cur=null;log=['เริ่ม: ระยะ S = 0 ที่เหลือ ∞ · แต่ละรอบ "เลือกปมที่ยังไม่ปิดและระยะน้อยสุด" แล้วปิดมัน'];draw()}
  function draw(){
    var nc={};Object.keys(done).forEach(function(k){nc[k]='done'});if(cur)nc[cur]='on';
    $('#djG').innerHTML=gsvg(N,E,{dir:true,w:520,h:260,ec:ec,nc:nc,sub:Object.fromEntries?Object.fromEntries(ord.map(function(k){return [k,fmtD(dist[k])]})):undefined});
    var t='<tr><th>ปม</th>'+ord.map(function(k){return '<th>'+k+'</th>'}).join('')+'</tr><tr><th>ระยะ</th>'+ord.map(function(k){return '<td'+(done[k]?' class="ch"':'')+'>'+fmtD(dist[k])+'</td>'}).join('')+'</tr><tr><th>ปิดแล้ว</th>'+ord.map(function(k){return '<td>'+(done[k]?'✓':'')+'</td>'}).join('')+'</tr>';
    $('#djT').innerHTML=t;var ol=$('#djL');ol.innerHTML='';log.forEach(function(x){ol.appendChild(h('li',null,x))});
  }
  function step(){
    var b=null;ord.forEach(function(k){if(!done[k]&&dist[k]<INF&&(b===null||dist[k]<dist[b]))b=k});
    if(b===null){log.push('ไม่เหลือปมที่ไปถึงได้ จบ');draw();return false}
    done[b]=1;cur=b;var msg=['ปิด '+b+' (ระยะ '+dist[b]+')'];ec={};
    E.forEach(function(e,i){if(e[0]===b){var nd=dist[b]+e[2];if(nd<dist[e[1]]){msg.push('คลาย '+b+'→'+e[1]+': '+dist[b]+'+'+e[2]+' = '+nd+' ดีกว่า '+fmtD(dist[e[1]])+' → update');dist[e[1]]=nd;ec[i]='ok'}else{msg.push('คลาย '+b+'→'+e[1]+': '+nd+' ไม่ดีกว่า '+fmtD(dist[e[1]]));ec[i]='no'}}});
    log.push(msg.join(' · '));draw();return true;
  }
  $('#djN').addEventListener('click',step);$('#djA').addEventListener('click',function(){while(step()){}});$('#djR').addEventListener('click',init);
  init();
})();

(function(){
  var m=$('#d-bf');if(!m)return;
  var N={S:[50,135],A:[150,225],B:[205,45],C:[320,225],D:[400,45],E:[470,140]};
  var E=[['S','B',5],['S','A',10],['A','B',-11],['A','C',10],['C','B',-22],['C','E',10],['E','B',-33],['B','D',20],['E','D',20]];
  var O=['S','A','B','C','D','E'],rows=[{S:0,A:INF,B:INF,C:INF,D:INF,E:INF}],why=[{}];
  for(var k=1;k<=5;k++){var p=rows[k-1],c={},w={};O.forEach(function(v){c[v]=p[v]});E.forEach(function(e){if(p[e[0]]!==INF&&p[e[0]]+e[2]<c[e[1]]){c[e[1]]=p[e[0]]+e[2];w[e[1]]=e[1]+' = '+e[0]+'(แถวก่อน '+p[e[0]]+') + ('+e[2]+') = '+c[e[1]]}});rows.push(c);why.push(w)}
  var shown=0;
  m.innerHTML='<div id="bfG"></div><div class="row" style="margin:8px 0"><button type="button" id="bfN">แสดงแถวถัดไป</button><button type="button" class="alt" id="bfA">แสดงทั้งหมด</button><button type="button" class="alt" id="bfR">เริ่มใหม่</button></div><div class="scroll"><table id="bfT" class="mono"></table></div><ul id="bfW" class="logbox"></ul>';
  $('#bfG').innerHTML=gsvg(N,E,{dir:true,w:520,h:270,label:'graph ข้อสอบ Part I ข้อ 4'});
  function draw(){
    var t='<tr><th>k</th>'+O.map(function(v){return '<th>'+v+'</th>'}).join('')+'</tr>';
    for(var i=0;i<=shown;i++){t+='<tr><th>'+i+'</th>'+O.map(function(v){var ch=i>0&&rows[i][v]!==rows[i-1][v];return '<td'+(ch?' class="ch"':'')+'>'+fmtD(rows[i][v])+'</td>'}).join('')+'</tr>'}
    $('#bfT').innerHTML=t;var ul=$('#bfW');ul.innerHTML='';
    if(shown>0){var w=why[shown],ks=Object.keys(w);if(!ks.length)ul.appendChild(h('li',null,'แถว '+shown+': ไม่มีค่าไหนเปลี่ยน ตารางนิ่งแล้ว'));ks.forEach(function(v){ul.appendChild(h('li',null,'แถว '+shown+' เปลี่ยน: '+w[v]))})}
  }
  $('#bfN').addEventListener('click',function(){if(shown<5)shown++;draw()});$('#bfA').addEventListener('click',function(){shown=5;draw()});$('#bfR').addEventListener('click',function(){shown=0;draw()});
  draw();
})();

(function(){
  var m=$('#d-floyd');if(!m)return;
  var V=['A','B','C'],D=[[0,1,INF],[INF,0,-3],[1,INF,0]];
  var init=D.map(function(r){return r.slice()});
  for(var k=0;k<3;k++)for(var i=0;i<3;i++)for(var j=0;j<3;j++)if(D[i][k]+D[k][j]<D[i][j])D[i][j]=D[i][k]+D[k][j];
  function tbl(M,diag){var t='<table class="mono"><tr><th></th>'+V.map(function(v){return '<th>'+v+'</th>'}).join('')+'</tr>';M.forEach(function(r,i){t+='<tr><th>'+V[i]+'</th>'+r.map(function(x,j){return '<td'+(diag&&i===j&&x<0?' class="ch neg"':'')+'>'+fmtD(x)+'</td>'}).join('')+'</tr>'});return t+'</table>'}
  m.innerHTML='<p class="note" style="margin-top:0">graph A→B 1, B→C −3, C→A 1 (วนรอบ A→B→C→A รวม 1−3+1 = −1 เป็น cycle ลบ)</p><div class="grid2"><div><h4>ตารางเริ่มต้น (เส้นตรง)</h4>'+tbl(init,false)+'</div><div><h4>หลัง Floyd-Warshall (3 รอบ k)</h4>'+tbl(D,true)+'</div></div><p class="msg">เส้นทแยงมีค่าติดลบ (เช่น D[A][A] = '+D[0][0]+') แปลว่าเดินออกจาก A แล้ววนกลับ A ได้ระยะน้อยกว่า 0 จึงมี cycle ลบ</p>';
})();
})();

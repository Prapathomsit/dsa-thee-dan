(function(){
"use strict";
var W=window;
W.$=function(s,r){return (r||document).querySelector(s)};
W.$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
W.h=function(tag,props,html){var e=document.createElement(tag);if(props)for(var k in props){if(k==='class')e.className=props[k];else e.setAttribute(k,props[k])}if(html!=null)e.innerHTML=html;return e};
W.btn=function(label,fn,alt,id){var b=h('button',{type:'button',class:alt?'alt':''},label);if(id)b.id=id;b.addEventListener('click',fn);return b};

/* ---------- storage ---------- */
var S={ans:{}};
try{var raw=JSON.parse(localStorage.getItem('dsa2')||'{}');if(raw&&raw.ans)S=raw}catch(e){}
function save(){try{localStorage.setItem('dsa2',JSON.stringify(S))}catch(e){}}

/* ---------- chapters ---------- */
var CHAPS=[['c0','ศัพท์'],['cb','พื้นฐาน'],['c1','นับก้าว'],['c2','vector'],['c3','linked list'],['c4','stack'],['c5','queue'],['c6','BST'],['c7','AVL'],['c8','heap'],['c9','sorting'],['c9h','search & hash'],['c10','แบ่งแล้วชนะ'],['c11','DP'],['c12','greedy'],['c13','graph'],['c14','MST'],['c15','ทางสั้นสุด'],['css','search & NP'],['c16','สอบจำลอง']];
var Q=W.QUIZ||{};
Object.keys(Q).forEach(function(ch){Q[ch].forEach(function(q,i){q.id=ch+'-'+i;q.ch=ch})});

function chStat(ch){var l=Q[ch]||[],ok=0;l.forEach(function(q){if(S.ans[q.id]&&S.ans[q.id].ok)ok++});return {ok:ok,n:l.length}}
function updateProgress(){
  var ok=0,n=0;
  Object.keys(Q).forEach(function(ch){var s=chStat(ch);ok+=s.ok;n+=s.n});
  var pct=n?Math.round(ok*100/n):0;
  var bar=$('#pfill');if(bar)bar.style.width=pct+'%';
  var t=$('#ptext');if(t)t.textContent='ตอบถูกแล้ว '+ok+' / '+n+' ข้อ ('+pct+'%)';
  CHAPS.forEach(function(c){var a=$('#nv-'+c[0]+' small');if(!a)return;var s=chStat(c[0]);a.textContent=s.n?(s.ok+'/'+s.n):''; var A=$('#nv-'+c[0]);if(A)A.classList.toggle('done',s.n>0&&s.ok===s.n)});
  var m=$('#mistakeCount');if(m)m.textContent=mistakes().length;
}
function mistakes(){var out=[];Object.keys(Q).forEach(function(ch){Q[ch].forEach(function(q){if(S.ans[q.id]&&S.ans[q.id].ok===false)out.push(q)})});return out}
function record(q,ok,pick){S.ans[q.id]={ok:ok,p:pick};save();updateProgress()}

/* ---------- nav ---------- */
(function(){
  var box=$('#navchips');if(!box)return;
  CHAPS.forEach(function(c,i){
    var a=h('a',{href:'#'+c[0],id:'nv-'+c[0]},(/^c([1-9]|1[0-5])$/.test(c[0])?c[0].slice(1)+' ':'')+c[1]+' <small></small>');
    box.appendChild(a);
  });
})();

/* ---------- fill normalise ---------- */
function norm(s){
  var t=String(s).toLowerCase().replace(/\s+/g,'').replace(/[−–—]/g,'-').replace(/²/g,'^2').replace(/³/g,'^3').replace(/θ/g,'theta').replace(/√/g,'sqrt');
  t=t.replace(/^(theta|o)\((.*)\)$/,'$2');
  t=t.replace(/^\((.*)\)$/,'$1');
  return t;
}
var LET=['ก','ข','ค','ง','จ'];

/* ---------- quiz engine ---------- */
W.renderQuiz=function(box,list,opt){
  opt=opt||{};box.innerHTML='';
  list.forEach(function(q,qi){
    var card=h('div',{class:'q'});
    card.innerHTML='<div class="qn">ข้อ '+(qi+1)+(q.s?' <span class="src">ข้อสอบ 2023 · '+q.s+'</span>':'')+(q.type==='fill'?' <span class="src fillt">เติมคำ</span>':'')+'</div><div class="qt">'+q.q+'</div>';
    var fb=h('div',{class:'fb',role:'status','aria-live':'polite'});
    var done=false;
    function show(ok){
      done=true;
      fb.className='fb show '+(ok?'good':'bad');
      fb.innerHTML='<b>'+(ok?'ถูก':'ยังไม่ใช่')+'</b> '+(q.type==='fill'&&!ok?'เฉลย: <code>'+q.ans[0]+'</code> · ':'')+q.w;
    }
    function finish(ok,pick){
      show(ok);
      record(q,ok,pick);
      if(opt.onAnswer)opt.onAnswer(q,ok);
    }
    /* restore a saved answer (chapter quizzes only) */
    var saved=opt.restore?S.ans[q.id]:null;
    if(q.type==='fill'){
      var row=h('div',{class:'row'});
      var inp=h('input',{type:'text',id:'f-'+q.id+'-'+Math.random().toString(36).slice(2,5),'aria-label':'คำตอบ','placeholder':'พิมพ์คำตอบ'});
      var go=h('button',{type:'button'},'ตอบ');
      function submit(){if(done||!inp.value.trim())return;var v=norm(inp.value);var ok=q.ans.some(function(a){return norm(a)===v});inp.disabled=true;go.disabled=true;finish(ok,inp.value)}
      go.addEventListener('click',submit);inp.addEventListener('keydown',function(e){if(e.key==='Enter')submit()});
      if(saved){inp.value=typeof saved.p==='string'?saved.p:(saved.ok?q.ans[0]:'');inp.disabled=true;go.disabled=true;show(saved.ok)}
      row.appendChild(inp);row.appendChild(go);card.appendChild(row);
    }else{
      var ob=h('div',{class:'opts'});
      q.o.forEach(function(t,oi){
        var b=h('button',{type:'button',class:'opt'},'<span class="lt">'+LET[oi]+'</span><span>'+t+'</span>');
        b.addEventListener('click',function(){
          if(done)return;
          $$('.opt',ob).forEach(function(x,xi){x.disabled=true;if(xi===q.a)x.classList.add('right');});
          if(oi!==q.a)b.classList.add('wrong');
          finish(oi===q.a,oi);
        });
        ob.appendChild(b);
      });
      if(saved){
        /* answers saved before this change have no pick: a right one must have been q.a */
        var pk=typeof saved.p==='number'?saved.p:(saved.ok?q.a:-1);
        $$('.opt',ob).forEach(function(x,xi){x.disabled=true;if(xi===q.a)x.classList.add('right');if(xi===pk&&pk!==q.a)x.classList.add('wrong')});
        show(saved.ok);
      }
      card.appendChild(ob);
    }
    card.appendChild(fb);
    box.appendChild(card);
  });
};

/* chapter quizzes */
function mountChapter(el){
  var ch=el.getAttribute('data-ch'),list=Q[ch]||[];
  var holder=h('div');el.innerHTML='';
  var head=h('div',{class:'qhead'},'<b>ลองตอบก่อนดูเฉลย</b> <span>'+list.length+' ข้อ · ตอบแล้วเฉลยอธิบายทันที</span>');
  el.appendChild(head);el.appendChild(holder);
  var again=btn('ทำด่านนี้ใหม่',function(){list.forEach(function(q){delete S.ans[q.id]});save();updateProgress();renderQuiz(holder,list,{restore:true})},true);
  var wrap=h('div',{class:'row'});wrap.appendChild(again);el.appendChild(wrap);
  renderQuiz(holder,list,{restore:true});
}
$$('.quiz[data-ch]').forEach(mountChapter);

/* ---------- mock exam ---------- */
(function(){
  var m=$('#mock');if(!m)return;
  var all=[],fills=[];
  Object.keys(Q).forEach(function(ch){if(ch==='cb')return;Q[ch].forEach(function(q){(q.type==='fill'?fills:all).push(q)})});
  m.innerHTML='<div class="row"><label for="mN">จำนวนข้อปรนัย</label><input id="mN" type="number" min="5" max="'+all.length+'" value="30" style="width:80px"><label><input id="mPen" type="checkbox" checked> หักข้อผิด −0.5 (แบบข้อสอบ 2023)</label><button type="button" id="mStart">เริ่มสอบจำลอง</button><button type="button" class="alt" id="mMis">ทบทวนข้อที่เคยผิด (<span id="mistakeCount">0</span>)</button></div><div id="mBody"></div>';
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
  $('#mMis').addEventListener('click',function(){
    var l=mistakes(),b=$('#mBody');
    if(!l.length){b.innerHTML='<p class="note">ยังไม่มีข้อที่ตอบผิด ไปทำด่านต่าง ๆ ก่อน หรือเริ่มสอบจำลอง</p>';return}
    b.innerHTML='<h3>ข้อที่เคยผิด: ตอบใหม่แบบปิดตำรา</h3><div id="mr"></div>';
    renderQuiz($('#mr'),l);
  });
  $('#mStart').addEventListener('click',function(){
    var n=Math.max(5,Math.min(all.length,parseInt($('#mN').value,10)||30)),pen=$('#mPen').checked?0.5:0;
    var picked=shuffle(all).slice(0,n),fl=shuffle(fills).slice(0,8);
    var ans={},b=$('#mBody');b.innerHTML='';
    var secA=h('div',{class:'q'},'<h3 style="margin-top:0">Part II จำลอง · ปรนัย '+n+' ข้อ</h3>');
    picked.forEach(function(q,i){
      var c=h('div',{class:'q'});c.innerHTML='<div class="qn">ข้อ '+(i+1)+'</div><div class="qt">'+q.q+'</div>';
      var ob=h('div',{class:'opts'});
      q.o.forEach(function(t,oi){
        var bt=h('button',{type:'button',class:'opt'},'<span class="lt">'+LET[oi]+'</span><span>'+t+'</span>');
        bt.addEventListener('click',function(){ans[i]=oi;$$('.opt',ob).forEach(function(x,xi){x.classList.toggle('picked',xi===oi)})});
        ob.appendChild(bt);
      });
      c.appendChild(ob);b.appendChild(c);
    });
    var fh=h('h3',null,'Part I จำลอง · เติมคำ '+fl.length+' ข้อ (ไม่หักคะแนน)');b.appendChild(fh);
    var fin={};
    fl.forEach(function(q,i){
      var c=h('div',{class:'q'});c.innerHTML='<div class="qn">เติมคำ '+(i+1)+'</div><div class="qt">'+q.q+'</div>';
      var inp=h('input',{type:'text','aria-label':'คำตอบ เติมคำ '+(i+1),id:'mf'+i});inp.addEventListener('input',function(){fin[i]=inp.value});
      c.appendChild(inp);b.appendChild(c);
    });
    var sub=btn('ส่งข้อสอบและตรวจ',function(){
      var sc=0,right=0,wrong=0,blank=0,rev='';
      picked.forEach(function(q,i){
        if(ans[i]===undefined){blank++;}
        else if(ans[i]===q.a){right++;sc+=1;record(q,true)}
        else{wrong++;sc-=pen;record(q,false)}
      });
      var fs=0;fl.forEach(function(q,i){var v=norm(fin[i]||'');var ok=q.ans.some(function(a){return norm(a)===v});if(ok)fs++;record(q,ok)});
      var total=n+fl.length,got=Math.max(0,sc)+fs,pct=Math.round(got*100/total);
      var msg='ปรนัยถูก '+right+' · ผิด '+wrong+' · ว่าง '+blank+' · เติมคำถูก '+fs+'/'+fl.length;
      var r=h('div',{class:'q result'},'<h3 style="margin-top:0">ได้ '+got.toFixed(1)+' / '+total+' ('+pct+'%)</h3><p>'+msg+'</p><p>'+(pct>=50?'ผ่านเกณฑ์ 50% ของข้อสอบจำลองนี้ ทำซ้ำอีกรอบให้นิ่ง':'ยังไม่ถึง 50% ไม่เป็นไร ข้อที่ผิดถูกเก็บไว้ในปุ่ม "ทบทวนข้อที่เคยผิด" ให้ตอบใหม่')+'</p>');
      var rv=h('div');
      picked.forEach(function(q,i){
        var ok=ans[i]===q.a,st=ans[i]===undefined?'ว่าง':(ok?'ถูก':'ผิด');
        var d=h('div',{class:'fb show '+(ok?'good':'bad')},'<b>ข้อ '+(i+1)+' '+st+'</b> เฉลย '+LET[q.a]+'. '+q.w);
        if(!ok)rv.appendChild(d);
      });
      r.appendChild(rv);b.insertBefore(r,b.firstChild);r.scrollIntoView({behavior:'smooth',block:'start'});
      sub.disabled=true;
    });
    b.appendChild(sub);
  });
})();

updateProgress();

/* ---------- shared tree svg ---------- */
function ht(n){return n?1+Math.max(ht(n.l),ht(n.r)):-1}
W.ht=ht;
W.treeSvg=function(root,small,o){
  o=o||{};
  if(!root)return '<p class="mono" style="color:var(--mute)">(ว่าง)</p>';
  var sp=small?34:46,lv=small?46:56,r=small?12:15,pad=small?14:24,idx=0,pts=[];
  function walk(n,d){if(!n)return null;var l=walk(n.l,d+1),me={n:n,x:idx++,d:d,l:l,r:null};me.r=walk(n.r,d+1);pts.push(me);return me}
  walk(root,0);
  var md=0;pts.forEach(function(p){if(p.d>md)md=p.d});
  var Wd=idx*sp+pad*2,Hd=(md+1)*lv+pad;
  function px(p){return pad+p.x*sp+sp/2}
  function py(p){return pad+p.d*lv-4}
  var s='<svg class="tsvg" viewBox="0 0 '+Wd+' '+Hd+'" style="max-width:'+Wd+'px" role="img" aria-label="ต้นไม้">';
  pts.forEach(function(p){[p.l,p.r].forEach(function(c){if(c)s+='<line class="e" x1="'+px(p)+'" y1="'+py(p)+'" x2="'+px(c)+'" y2="'+py(c)+'"/>'})});
  pts.forEach(function(p){
    var b=ht(p.n.r)-ht(p.n.l),bad=o.bal&&Math.abs(b)>1?' bad':'',hl=(o.hl&&o.hl.indexOf(p.n.k)>=0)?' hl':'';
    s+='<circle class="n'+bad+hl+'" cx="'+px(p)+'" cy="'+py(p)+'" r="'+r+'"/>';
    s+='<text class="k" x="'+px(p)+'" y="'+(py(p)+5)+'" style="font-size:'+(small?12:14)+'px">'+p.n.k+'</text>';
    if(o.bal)s+='<text class="bv'+bad+'" x="'+px(p)+'" y="'+(py(p)+r+11)+'">'+(b>0?'+'+b:b)+'</text>';
  });
  return s+'</svg>';
};

/* ---------- shared graph svg ---------- */
var gid=0;
W.gsvg=function(nodes,edges,o){
  o=o||{};gid++;var R=o.r||19,w=o.w||520,hh=o.h||260,mid='mk'+gid;
  var s='<svg class="gsvg" viewBox="0 0 '+w+' '+hh+'" role="img" aria-label="'+(o.label||'graph')+'">';
  if(o.dir)s+='<defs><marker id="'+mid+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="var(--ink)"/></marker></defs>';
  edges.forEach(function(e,i){
    var a=nodes[e[0]],b=nodes[e[1]],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.sqrt(dx*dx+dy*dy),ux=dx/L,uy=dy/L;
    var x1=a[0]+ux*R,y1=a[1]+uy*R,x2=b[0]-ux*(R+(o.dir?3:0)),y2=b[1]-uy*(R+(o.dir?3:0));
    var cl=(o.ec&&o.ec[i])||'';
    s+='<line class="ed '+cl+'" x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'"'+(o.dir?' marker-end="url(#'+mid+')"':'')+'/>';
    if(e[2]!==undefined&&e[2]!==null&&!o.noW){var mx=(x1+x2)/2-uy*13,my=(y1+y2)/2+ux*13+4;s+='<text class="w" x="'+mx.toFixed(1)+'" y="'+my.toFixed(1)+'">'+e[2]+'</text>'}
  });
  Object.keys(nodes).forEach(function(k){
    var p=nodes[k],cl=(o.nc&&o.nc[k])||'';
    s+='<circle class="nd '+cl+'" cx="'+p[0]+'" cy="'+p[1]+'" r="'+R+'"/><text class="nm" x="'+p[0]+'" y="'+(p[1]+5)+'">'+k+'</text>';
    if(o.sub&&o.sub[k]!==undefined)s+='<text class="sb" x="'+p[0]+'" y="'+(p[1]-R-5)+'">'+o.sub[k]+'</text>';
  });
  return s+'</svg>';
};
})();

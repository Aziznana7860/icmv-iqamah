(function(){
'use strict';
const $=s=>document.querySelector(s);
const B=window.Iq||null;   // Android bridge
const P=[
 {k:'imsak',en:'Imsaak',ar:'الإمساك',b:12,i:-1},
 {k:'fajr',en:'Fajr',ar:'الفجر',b:1,i:7},
 {k:'sunrise',en:'Sunrise',ar:'الشروق',b:2,i:-1},
 {k:'dhuhr',en:'Dhuhr',ar:'الظهر',b:3,i:8},
 {k:'asr',en:'Asr',ar:'العصر',b:4,i:9},
 {k:'maghrib',en:'Maghrib',ar:'المغرب',b:5,i:10},
 {k:'isha',en:'Isha',ar:'العشاء',b:6,i:11}];
const CHG=['fajr','dhuhr','asr','isha'];
const HM=['Muḥarram','Ṣafar','Rabīʿ I','Rabīʿ II','Jumādā I','Jumādā II','Rajab','Shaʿbān','Ramaḍān','Shawwāl','Dhū al-Qaʿdah','Dhū al-Ḥijjah'];
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

let TT=null, DAYS={}, ORDER=[], view=null, monthCur=null, S={};

function fmt(m){ if(m==null) return '–'; m=((m%1440)+1440)%1440; let h=Math.floor(m/60), mi=m%60; h=(h+11)%12+1; return h+':'+String(mi).padStart(2,'0'); }
function key(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function parse(k){ const [y,m,d]=k.split('-').map(Number); return new Date(y,m-1,d); }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }
function nowMin(){ const n=new Date(); return n.getHours()*60+n.getMinutes()+n.getSeconds()/60; }
function row(k){ const r=DAYS[k]; if(!r) return null; const o={date:k}; TT.cols.forEach((c,i)=>o[c]=r[i]);
  if(o.imsak==null) o.imsak=o.fajr-15; if(o.asrShafi==null) o.asrShafi=null;
  o.asrHanafi=o.asr; if(S.asr==='shafi'&&o.asrShafi!=null) o.asr=o.asrShafi; return o; }
function isDst(r){ return r.dhuhr>=13*60; }
function jumuah(r){ return isDst(r)?[13*60+30,14*60+15]:[12*60+45,13*60+30]; }
function isFri(k){ return parse(k).getDay()===5; }
function iqOf(r,p){ return r['iq'+p[0].toUpperCase()+p.slice(1)]; }
function prevRow(k){ return row(key(addDays(parse(k),-1))); }
function changes(k){ const r=row(k), p=prevRow(k); if(!r||!p) return []; const out=[];
  CHG.forEach(c=>{ const a=iqOf(p,c), b=iqOf(r,c); if(a!==b) out.push({p:c,from:a,to:b}); }); return out; }
function inRamadan(k){ return TT.ramadan && k>=TT.ramadan[0] && k<=TT.ramadan[1]; }
function hijri(d){
  try{ const f=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',year:'numeric'});
    const pr={}; f.formatToParts(d).forEach(x=>pr[x.type]=x.value);
    return parseInt(pr.day)+' '+HM[parseInt(pr.month)-1]+' '+parseInt(pr.year)+' AH';
  }catch(e){ return ''; }
}
function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('show'); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('show'),2600); }

function load(json){
  TT=JSON.parse(json); DAYS={}; TT.days.forEach(r=>DAYS[r[0]]=r); ORDER=Object.keys(DAYS).sort();
}

/* ---------------- TODAY ---------------- */
function renderToday(){
  const today=key(new Date());
  const k=view||today; const d=parse(k); const isToday=(k===today);
  $('#greg').textContent=DOW[d.getDay()]+', '+d.getDate()+' '+MON[d.getMonth()];
  $('#hijri').textContent=hijri(d);
  const diff=Math.round((parse(k)-parse(today))/864e5);
  $('#dayLabel').textContent= diff===0?'Today':diff===1?'Tomorrow':diff===-1?'Yesterday':d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  $('#prevDay').disabled=!DAYS[key(addDays(d,-1))]; $('#nextDay').disabled=!DAYS[key(addDays(d,1))];
  const r=row(k);
  if(!r){ $('#hero').style.display='none'; $('#list').innerHTML='<div class="pr"><div class="en" style="grid-column:1/-1;color:var(--muted);font-size:16px;line-height:1.5">No timetable loaded for this date yet. Load the masjid’s updated Excel in Settings.</div></div>'; $('#notice').hidden=true; return; }
  $('#hero').style.display='';
  const fri=isFri(k), jm=jumuah(r);
  // next iqama
  let next=null, prevT=null;
  if(isToday){
    const t=nowMin(); const ev=[];
    P.forEach(p=>{ if(p.i<0)return; let iq=iqOf(r,p.k); if(p.k==='dhuhr'&&fri) iq=jm[0]; ev.push({p,iq,beg:r[p.k]}); });
    for(const e of ev){ if(e.iq>t){ next=e; break; } prevT=e.iq; }
    if(!next){ const rn=row(key(addDays(d,1))); if(rn){ next={p:P.find(x=>x.k==='fajr'),iq:iqOf(rn,'fajr')+1440,beg:rn.fajr+1440,tomorrow:true}; } }
    if(prevT==null){ const rp=prevRow(k); prevT=rp?iqOf(rp,'isha')-1440:0; }
  }
  const chip=$('#heroChip'), ringFg=$('#ringFg'); const C=2*Math.PI*50; ringFg.style.strokeDasharray=C;
  if(next){
    const t=nowMin(); const left=next.iq-t; const span=Math.max(1,next.iq-prevT); const pct=Math.min(1,Math.max(0,1-left/span));
    const nm=(next.p.k==='dhuhr'&&fri&&!next.tomorrow)?'Jumuah':next.p.en;
    $('#heroKicker').textContent=next.tomorrow?'Tomorrow’s first iqama':'Next iqama';
    $('#heroName').textContent=nm; $('#heroAr').textContent=(nm==='Jumuah')?'الجمعة':next.p.ar;
    $('#ringTime').textContent=fmt(next.iq);
    $('#ringCd').textContent=left<60?('in '+Math.ceil(left)+' min'):('in '+Math.floor(left/60)+'h '+String(Math.floor(left%60)).padStart(2,'0')+'m');
    ringFg.style.strokeDashoffset=C*(1-pct);
    $('#heroSub').textContent=(next.beg<=t?'Began ':'Begins ')+fmt(next.beg);
    chip.textContent=inRamadan(k)?'RAMADAN · MILL VALLEY':'MILL VALLEY';
  } else {
    const lbl=d.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});
    $('#heroKicker').textContent=lbl;
    $('#heroName').textContent=fri?'Jumuah':'Fajr'; $('#heroAr').textContent=fri?'الجمعة':'الفجر';
    $('#ringTime').textContent=fri?fmt(jm[0]):fmt(iqOf(r,'fajr')); $('#ringCd').textContent='iqama';
    ringFg.style.strokeDashoffset=C; $('#heroSub').textContent='Begins '+(fri?fmt(r.dhuhr):fmt(r.fajr)); chip.textContent=inRamadan(k)?'RAMADAN · MILL VALLEY':'MILL VALLEY';
  }
  { const hn=$('#heroName'); hn.style.fontSize=hn.textContent.length>5?'44px':''; }
  ringFg.style.opacity=(ringFg.style.strokeDashoffset==String(C)||+ringFg.style.strokeDashoffset>=C-0.5)?0:1;
  $('#heroRight').textContent= fri? 'Jumuah '+fmt(jm[0])+' · '+fmt(jm[1]) : '';
  // hero foot: change info
  const ch=changes(k);
  const tomorrowK=key(addDays(d,1)); const chT=changes(tomorrowK);
  let foot='';
  if(ch.length) foot='New iqama times from <b>'+(isToday?'today':DOW[d.getDay()])+'</b>';
  else if(chT.length) foot='Iqama times change <b>tomorrow</b>';
  else { const nx=nextChange(k); foot= nx? 'Next change <b>'+parse(nx).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})+'</b>' : ''; }
  $('#heroFoot').innerHTML=foot;
  // notice
  const nxK=ch.length?k:nextChange(k);
  const nt=$('#notice');
  if(nxK && (Math.round((parse(nxK)-parse(k))/864e5)<=7)){
    const lst=changes(nxK); const when=nxK===k?(isToday?'From today':'From this day'):(nxK===tomorrowK?'From tomorrow':'From '+parse(nxK).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}));
    nt.innerHTML='<svg class="bulb" viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg><div class="nt"><b>'+when+'</b><br>'+
      lst.map(c=>'<span class="chg">'+P.find(p=>p.k===c.p).en+' <s>'+fmt(c.from)+'</s> → <b>'+fmt(c.to)+'</b></span>').join(' ')+'</div>';
    nt.hidden=false;
  } else nt.hidden=true;
  // list
  const t=isToday?nowMin():-1;
  let h='';
  P.forEach(p=>{
    const beg=r[p.k]; let iq=p.i<0?null:iqOf(r,p.k); let en=p.en, ar=p.ar, extra='';
    if(p.k==='dhuhr'&&fri){ en='Jumuah'; ar='الجمعة'; }
    const cls=['pr']; if(p.i<0) cls.push('sun');
    if(next && !next.tomorrow && next.p.k===p.k) cls.push('next');
    else if(isToday && iq!=null && iq<t) cls.push('past');
    const c=chT.find(x=>x.p===p.k); if(c && !(p.k==='dhuhr'&&isFri(tomorrowK))) extra+='<div class="tag">From tomorrow: '+fmt(c.to)+'</div>';
    const c0=ch.find(x=>x.p===p.k); if(c0 && !extra && !(p.k==='dhuhr'&&fri)) extra+='<div class="tag">New today · was '+fmt(c0.from)+'</div>';
    let iqTxt = p.i<0?'':(p.k==='dhuhr'&&fri? fmt(jm[0]) : fmt(iq));
    if(p.k==='dhuhr'&&fri) extra+='<div class="jum">Two Jumuah: '+fmt(jm[0])+' and '+fmt(jm[1])+' (athān)</div>';
    if(p.k==='maghrib') extra+='';
    h+='<div class="'+cls.join(' ')+'"><div class="nm"><span class="en">'+en+'</span><span class="ar">'+ar+'</span></div>'+
       '<div class="beg"><small>Begins</small>'+fmt(beg)+'</div><div class="iq"><small>'+(p.i<0?'&nbsp;':'Iqama')+'</small>'+(iqTxt||'&nbsp;')+'</div>'+extra+'</div>';
  });
  $('#list').innerHTML=h;
  $('#footNote').textContent='As on the masjid timetable: Dhuhr begins 10 min after zawāl (midday) and Maghrib 5 min after sunset. Stop eating at Imsaak, not Fajr. Asr: '+(S.asr==='shafi'?'standard (Shāfiʿī) start':'Ḥanafī start')+'. '+(inRamadan(k)?'Ramadan dates are approximate until the moon is sighted.':'');
}
function nextChange(k){ let d=parse(k); for(let i=1;i<=60;i++){ const kk=key(addDays(d,i)); if(!DAYS[kk]) return null; if(changes(kk).length) return kk; } return null; }

/* ---------------- MONTH ---------------- */
function renderMonth(){
  if(!monthCur){ const d=parse(view||key(new Date())); monthCur=new Date(d.getFullYear(),d.getMonth(),1); }
  const y=monthCur.getFullYear(), m=monthCur.getMonth();
  $('#monthLabel').textContent=MON[m]+' '+y;
  $('#prevMonth').disabled=!DAYS[key(new Date(y,m,0))]; $('#nextMonth').disabled=!DAYS[key(new Date(y,m+1,1))];
  const today=key(new Date());
  let h='<tr><th></th><th>Fajr</th><th>Rise</th><th>Dhuhr</th><th>Asr</th><th>Maghrib</th><th>Isha</th></tr>';
  const n=new Date(y,m+1,0).getDate();
  for(let i=1;i<=n;i++){
    const k=key(new Date(y,m,i)); const r=row(k); const dw=new Date(y,m,i).getDay();
    const cls=[]; if(dw===5)cls.push('fri'); if(k===today)cls.push('today'); if(inRamadan(k))cls.push('ram');
    if(!r){ h+='<tr class="'+cls.join(' ')+'"><td class="d">'+i+'<span>'+DOW[dw].slice(0,2)+'</span></td><td colspan="6" class="dim">—</td></tr>'; continue; }
    const ch=changes(k).map(c=>c.p);
    const cell=c=>{ let iq=iqOf(r,c), t=fmt(iq); if(c==='dhuhr'&&dw===5) t=fmt(jumuah(r)[0]);
      return '<td><div class="iq'+(ch.includes(c)&&!(c==='dhuhr'&&dw===5)?' c':'')+'">'+t+'</div><div class="bg">'+fmt(r[c])+'</div></td>'; };
    h+='<tr class="'+cls.join(' ')+'"><td class="d">'+i+'<span>'+DOW[dw].slice(0,2)+'</span></td>'+cell('fajr')+'<td><div class="bg sr">'+fmt(r.sunrise)+'</div></td>'+cell('dhuhr')+cell('asr')+cell('maghrib')+cell('isha')+'</tr>';
  }
  $('#monthTable').innerHTML=h;
}

/* ---------------- SETTINGS ---------------- */
const DEF={asr:'hanafi',friday:true,fridayTime:16*60,change:true,changeLead:45,daily:false,dailyLead:15,dailyPrayers:['fajr','isha']};
function loadSettings(){ try{ S=Object.assign({},DEF,JSON.parse(B?B.getSettings():(localStorage.iqS||'{}'))); }catch(e){ S=Object.assign({},DEF); } }
function saveSettings(){ const j=JSON.stringify(S); if(B) B.saveSettings(j); else try{localStorage.iqS=j;}catch(e){} }
function opt(sel,vals,lab,cur){ sel.innerHTML=vals.map(v=>'<option value="'+v+'"'+(v==cur?' selected':'')+'>'+lab(v)+'</option>').join(''); }
function hm12(m){ let h=Math.floor(m/60),mi=m%60; const ap=h<12?'am':'pm'; h=(h+11)%12+1; return h+':'+String(mi).padStart(2,'0')+' '+ap; }
function renderSettings(){
  document.querySelectorAll('#sAsr .chipb').forEach(b=>b.classList.toggle('on',b.dataset.a===S.asr));
  $('#srcName').textContent='Masjid timetable';
  $('#srcInfo').textContent=(ORDER.length?('Covers '+parse(ORDER[0]).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})+' – '+parse(ORDER[ORDER.length-1]).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})):'')+'';
}
function bindSettings(){
  $('#sAsr').onclick=e=>{ const b=e.target.closest('.chipb'); if(!b)return; S.asr=b.dataset.a; saveSettings(); renderSettings(); };
}
window.onImported=function(ok,msg,json){ if(ok&&json){ load(json); refresh(); } toast(msg); };
window.onResume=function(){ if(B){ load(B.getTimetable()); } refresh(); };

/* ---------------- NAV ---------------- */
let cur='today';
function show(v){ cur=v; ['today','month','settings'].forEach(x=>$('#v-'+x).hidden=(x!==v)); document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.v===v)); refresh(); window.scrollTo(0,0); }
function refresh(){ if(cur==='today'){ $('#greg').parentNode.parentNode.hidden=false; renderToday(); } if(cur==='month'){ renderToday(); renderMonth(); } if(cur==='settings'){ renderToday(); renderSettings(); } }
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>show(t.dataset.v));
$('#prevDay').onclick=()=>{ view=key(addDays(parse(view||key(new Date())),-1)); renderToday(); };
$('#nextDay').onclick=()=>{ view=key(addDays(parse(view||key(new Date())),1)); renderToday(); };
$('#dayLabel').onclick=()=>{ view=null; renderToday(); };
$('#prevMonth').onclick=()=>{ monthCur=new Date(monthCur.getFullYear(),monthCur.getMonth()-1,1); renderMonth(); };
$('#nextMonth').onclick=()=>{ monthCur=new Date(monthCur.getFullYear(),monthCur.getMonth()+1,1); renderMonth(); };
// swipe between days
let sx=null; $('#v-today').addEventListener('touchstart',e=>{sx=e.touches[0].clientX;},{passive:true});
$('#v-today').addEventListener('touchend',e=>{ if(sx==null)return; const dx=e.changedTouches[0].clientX-sx; sx=null; if(Math.abs(dx)<70)return; (dx>0?$('#prevDay'):$('#nextDay')).click(); });

// pinch-to-zoom on the month table
(function(){
  const wrap=$('#tableWrap'), tb=$('#monthTable'); let z=1, d0=0, z0=1, lastTap=0;
  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const apply=()=>{ tb.style.zoom=z; };
  wrap.addEventListener('touchstart',e=>{ if(e.touches.length===2){ d0=dist(e.touches); z0=z; } else { const n=Date.now(); if(n-lastTap<300){ z=1; apply(); } lastTap=n; } },{passive:true});
  wrap.addEventListener('touchmove',e=>{ if(e.touches.length===2&&d0){ e.preventDefault(); z=Math.min(2.6,Math.max(1,z0*dist(e.touches)/d0)); apply(); } },{passive:false});
  wrap.addEventListener('touchend',e=>{ if(e.touches.length<2) d0=0; },{passive:true});
})();
async function boot(){
  if(B) load(B.getTimetable()); else load(await (await fetch('timetable.json')).text());
  loadSettings(); bindSettings(); show(location.hash==='#month'?'month':location.hash==='#settings'?'settings':'today');
  setInterval(()=>{ if(cur==='today') renderToday(); },30000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) refresh(); });
  if('serviceWorker' in navigator && location.protocol==='https:' && !/claude|claudeusercontent/.test(location.host)){ try{ navigator.serviceWorker.register('sw.js').catch(()=>{}); }catch(e){} }
}
boot();
})();

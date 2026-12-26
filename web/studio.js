// ===== Tools tab, keyboard options, sharing, MIDI/WAV/PDF files. Uses the page's own theory, sound, metronome, staff and keyboard. =====
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const mod=(a,n)=>(a%n+n)%n,opts=(a,v)=>a.map(([k,t])=>`<option value="${esc(k)}"${String(k)===String(v)?' selected':''}>${esc(t)}</option>`).join('');
const KEYS=[...CMAJ.map(k=>[k,k]),...CMIN.map(k=>[k+'m',k+'m'])],keyOf=v=>KEYS.some(k=>k[0]===v)?{rn:v.replace('m',''),min:v.endsWith('m')}:null;

// ---------- chord names in links and files ----------
const chordK=t=>CTYPES.find(K=>nameOf(K)===t);
function parseChord(s){const m=/^([A-G](?:#|b)?)(.*)$/.exec(s||''),K=m&&chordK(m[2]);return K?{rn:m[1],K}:null}
const pageUrl=o=>{const u=new URL(location.pathname,location.origin);if(isAr())u.searchParams.set('lang','ar');u.hash=new URLSearchParams(o);return u.href}; // the content goes after #, which browsers never send to a server;
async function copyText(t,done){
 let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{ok=document.execCommand('copy')}catch(x){}a.remove()}
 done(ok?TR(['Copied ✓','اتنسخ ✓']):t)}
async function shareUrl(u,done){if(matchMedia('(pointer:coarse)').matches&&navigator.share){try{await navigator.share({url:u});return}catch(e){if(e.name==='AbortError')return}}copyText(u,done)}
function save(name,data,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}

// ---------- keyboard options ----------
function setKT(v){KT=v;$('bClr').click();keyMark()}
function keyMark(){$('bOpt').classList.toggle('mod',!!(KT||KO));$('oOc').textContent=(KO>0?'+':'')+KO;redrawKeys();optNote()}
function setKO(d){const v=Math.max(-2,Math.min(2,KO+d));if(v===KO)return;$('bClr').click();KO=v;keyMark()}
$('oDn').onclick=()=>setKO(-1);$('oUp').onclick=()=>setKO(1);
function optNote(){$('oKTn').innerHTML=KT?TR([`Pressing C now sounds and reads as ${tbl(mod(KT,12))}. Chord names, staff and MIDI input follow.`,`لما تدوس C هتسمع وتقرا ${ltr(tbl(mod(KT,12)))}. واسم الكورد والنوتة وMIDI كلهم ماشيين معاه.`]):TR(['Off: keys sound as written.','مقفول: كل مفتاح بصوته.'])}
optLang=()=>{
 $('oKT').innerHTML=opts([...Array(13)].map((_,i)=>[i-6,(i>6?'+':'')+(i-6)]),KT);
 $('oLab').innerHTML=opts([['c',TR(['C only','C بس'])],['abc','C D E'],['sol','Do Re Mi'],['ar','دو ري مي'],['kbd',TR(['Computer keys','مفاتيح الكمبيوتر'])],['off',TR(['Off','من غير'])]],LAB);
 $('oKey').innerHTML=opts([['',TR(['Off','من غير'])],...KEYS],KEYC?keyNm():'');optNote();sndUI();panDraw()};
try{const l=localStorage.getItem('jc-lab');if(['c','abc','sol','ar','kbd','off'].includes(l))LAB=l}catch(e){}
$('oKT').onchange=e=>setKT(+e.target.value);
$('oLab').onchange=e=>{LAB=e.target.value;try{localStorage.setItem('jc-lab',LAB)}catch(x){}redrawKeys()};
function setKey(k){KEYC=k;if(k){const s=keySigOf(k.rn,k.min?'Natural minor':'Major');if(s?.n){useFlats=s.t==='b';$('bAcc').textContent=useFlats?'♭':'♯'}}redrawKeys()}
$('oKey').onchange=e=>setKey(keyOf(e.target.value));
$('bSus').onclick=()=>{spaceSus=false;setSus(!sus)};
const FULL=document.querySelector('.tool');$('oFull').hidden=!document.fullscreenEnabled; // iPhone Safari has no page full screen
$('oFull').onclick=()=>{setPan('');if(document.fullscreenElement)document.exitFullscreen();else FULL.requestFullscreen().catch(()=>{})};
document.addEventListener('fullscreenchange',()=>redrawKeys());
FULL.addEventListener('click',e=>{if(e.detail)e.target.closest('button')?.blur()}); // so Space is the pedal again after a mouse or touch click

// ---------- chord finder extras ----------
const fDone=t=>say('fNotes',esc(t),'y'),fChord=()=>({rn:$('fRoot').value,K:CTYPES[+$('fChord').value]});
$('fArp').onclick=()=>{hush();const {rn,K}=fChord(),c=chordOf(rn,K,F.inv);if(F.kind==='scale'){finder(true);return}hearRun(c.m,240);later(()=>hearChord(c),c.m.length*240+60)};
$('fCopy').onclick=()=>copyText(F.kind==='chord'?$('fName').textContent+': '+chordOf(fChord().rn,fChord().K,F.inv).res.items.map(i=>i.name).join(' '):$('fRoot').value+' '+$('fScale').value+': '+spellScale($('fRoot').value,PAT[$('fScale').value],DEG[$('fScale').value]).map(n=>n.name).join(' '),fDone);
$('fLink').onclick=()=>shareUrl(pageUrl(F.kind==='chord'?{chord:fChord().rn+nameOf(fChord().K),inv:F.inv}:{scale:$('fRoot').value,type:$('fScale').value}),fDone);

// ---------- Standard MIDI File, format 0. Times in quarter beats. Half-flats go to channel 2 with a fixed bend of -50 cents. ----------
function smf({bpm,num=4,den=4,notes,marks=[]}){
 const ev=[],T=t=>Math.max(0,Math.round(t*480)),vl=n=>{const b=[n&127];while(n>>=7)b.unshift(n&127|128);return b};
 const us=Math.round(6e7/bpm);ev.push([0,0,[255,81,3,us>>16,us>>8&255,us&255]],[0,0,[255,88,4,num,Math.log2(den),24,8]]);
 if(notes.some(n=>n.m%1))ev.push([0,1,[0xB1,101,0]],[0,1,[0xB1,100,0]],[0,1,[0xB1,6,2]],[0,1,[0xE1,0,48]]); // bend range 2 half steps, value 6144
 for(const x of marks){const b=[...x.s].map(c=>c.charCodeAt(0)&127);ev.push([T(x.t),1,[255,6,b.length,...b]])}
 for(const n of notes){const c=n.m%1?1:0,k=Math.ceil(n.m);if(k<0||k>127)continue;ev.push([T(n.t),3,[0x90|c,k,Math.max(1,Math.min(127,Math.round(n.v*127)))]],[Math.max(T(n.t)+1,T(n.t+n.d)),2,[0x80|c,k,0]])}
 ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let last=0;const tr=[];for(const [t,,b] of ev){tr.push(...vl(t-last),...b);last=t}tr.push(0,255,47,0);
 const L4=n=>[n>>>24,n>>16&255,n>>8&255,n&255];return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,...L4(tr.length),...tr])}

// ---------- shared by the tools: tempo, start and stop on the page's metronome ----------
const METERS={'2/4':[2,1],'3/4':[2,1,1],'4/4':[2,1,1,1],'5/4':[2,1,1,2,1],'6/8':[2,1,1,2,1,1],'7/8':[2,1,2,1,2,1,1],'9/8':[2,1,1,2,1,1,2,1,1],'12/8':[2,1,1,2,1,1,2,1,1,2,1,1]};
let RUN=0;const T={id:'prog',run:false};
const bpmUI=()=>`<label class="jbpm"><span>BPM</span><input type="range" data-c="bpm" min="40" max="200" value="${PROG.bpm}" aria-label="BPM"><b id="tBpm">${PROG.bpm}</b></label>`;
const btn=(a,t,c='',x='')=>`<button type="button" data-a="${a}" class="${c}" ${x}>${t}</button>`,tog=(a,t,on)=>btn(a,t,on?'on':'',`aria-pressed="${!!on}"`);
const goBtn=()=>btn('go',T.run?TR(['Stop','وقّف']):TR(['Play','شغّل']),'go');
function setBpm(v){PROG.bpm=Math.max(40,Math.min(200,Math.round(v)));saveProg();document.querySelectorAll('#tBpm,#pBpmN,#dkBpm').forEach(e=>e.textContent=PROG.bpm);document.querySelectorAll('[data-c=bpm],#pBpm').forEach(e=>e.value=PROG.bpm)}
async function tGo(o){
 dockStop();const run=++RUN;hush();const a=audio();loadPiano();loadBank(sndMode);await Promise.race([a.resume().catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);
 if(run!==RUN||MET.on)return;if(a.state!=='running'){tMsg(TR(['Sound could not start. Press again.','الصوت ماشتغلش. دوس تاني.']),'n');return}
 T.run=true;redraw();metStart({fail:()=>{tStop();tMsg(TR(['Sound was interrupted. Press Play.','الصوت اتقطع. دوس شغّل.']),'n')},...o})}
function tStop(){RUN++;if(!T.run)return;T.run=false;metStop();hush();playing=-1;view=[];kbIn=true;render();if(TAB==='tools')redraw()}
function ahead(m,v,t,ms){const d=Math.max(0,t-ac.currentTime),h=startNote(m,v,d);jTones.add(h);later(()=>{h.stop();jTones.delete(h)},d*1000+ms)}
const tMsg=(t,c)=>{if($('tMsg'))say('tMsg',t,c)},msgBox=t=>`<span class="jmsg" id="tMsg" role="status">${t||''}</span>`;
const TOOLS={};

// ---------- progression builder. Chords are kept relative to the key, so changing the key moves them. ----------
const PB={k:'C',it:[],sev:false,meter:'4/4',loop:true,sel:-1,rn:'C',ty:0};
const M7=['3','5','b7'],PRE={maj:{'I – V – vi – IV':[0,4,5,3],'I – vi – IV – V':[0,5,3,4],'ii – V – I':[1,4,0],'vi – IV – I – V':[5,3,0,4],'I – IV – V – IV':[0,3,4,3],'I – V – vi – iii – IV – I – IV – V':[0,4,5,2,3,0,3,4],'12-bar blues':[0,0,0,0,3,3,0,0,4,3,0,4].map(d=>[d,M7])},
 min:{'i – VI – III – VII':[0,5,2,6],'i – iv – V – i':[0,3,[4,['3','5']],0],'i – VII – VI – V':[0,6,5,[4,['3','5']]],'iiø – V7 – i':[[1,['b3','b5','b7']],[4,M7],0],'i – iv – v – i':[0,3,4,0]}};
const pbKey=()=>keyOf(PB.k),pbBeats=()=>METERS[PB.meter].length;
const pbName=x=>{const k=pbKey();return spell(L.indexOf(k.rn[0]),pcOf(k.rn),x.st,x.s)};
const pbSym=x=>pbName(x)+nameOf(x.K);
function pbItem(rn,K,b=pbBeats()){const k=pbKey();return{s:mod(L.indexOf(rn[0])-L.indexOf(k.rn[0]),7),st:mod(pcOf(rn)-pcOf(k.rn),12),K,b}}
const pbDia=()=>{const k=pbKey();return diatonic(k.rn,k.min,PB.sev)};
function pbRoman(x){const old=KEYC;KEYC=pbKey();const r=romanOf(chordRes(pcOf(pbName(x)),pbName(x),x.K,null)).ro;KEYC=old;return r}
function pbVoice(){ // root in the bass, upper notes in the inversion nearest to the chord before
 let prev=62;return PB.it.map(x=>{const rn=pbName(x),r=pcOf(rn);let best=null;for(let i=0;i<4;i++)for(const o of [0,12]){const u=chordOf(rn,x.K,i).m.map(m=>m+o),c=u.reduce((a,b)=>a+b)/u.length,d=Math.abs(c-prev)+Math.abs(c-63)*.3;if(!best||d<best.d)best={d,c,u}}
  prev=best.c;return{m:[36+r,...best.u.filter(m=>m>36+r)],res:chordRes(r,rn,x.K,r)}})}
const pbUrl=()=>pageUrl({prog:PB.it.map(x=>pbSym(x)+(x.b===pbBeats()?'':'*'+x.b)).join(','),key:PB.k,bpm:PROG.bpm,meter:PB.meter});
function pbPlay(){
 if(!PB.it.length){tMsg(TR(['Add a chord first.','زوّد كورد الأول.']),'n');return}
 const vs=pbVoice(),at=[];let tot=0;PB.it.forEach((x,i)=>{at[tot]=i;tot+=x.b});
 const lo=Math.min(...vs.flatMap(v=>v.m.slice(1)));
 tGo({beats:pbBeats(),acc:METERS[PB.meter],sched(n,t){if(!PB.loop&&n>=tot)return;const i=at[n%tot];if(i!==undefined)vs[i].m.forEach(m=>ahead(m,.62,t,PB.it[i].b*60000/PROG.bpm*.96))},
  hit(n){if(!PB.loop&&n>=tot){tStop();return}const i=at[n%tot];if(i===undefined)return;showKeys(lo,lo+12);show(vs[i].m,vs[i].res);document.querySelectorAll('.slots [data-i]').forEach(b=>b.classList.toggle('now',+b.dataset.i===i))}})}
function pbMidi(){const [num,den]=PB.meter.split('/').map(Number),q=4/den,notes=[],marks=[];let t=0;pbVoice().forEach((v,i)=>{const d=PB.it[i].b*q;marks.push({t,s:pbSym(PB.it[i])});v.m.forEach(m=>notes.push({m,t,d:d*.96,v:.62}));t+=d});
 return smf({bpm:PROG.bpm*q,num,den,notes,marks})} // BPM counts the meter's own beat, so x/8 is halved to quarters
TOOLS.prog={n:['Progression builder','بناء المتتاليات'],d:['Pick a key and a preset, or tap chords to add them.','اختار سلم ومتتالية جاهزة، أو دوس على الكوردات عشان تضيفها.'],
 html(){const k=pbKey(),x=PB.it[PB.sel],no=PB.it.length?'':'disabled',B=pbBeats(),bars=Math.max(1,Math.min(4,16/B|0)),n=bars*B,k2=Math.min(2,bars),m=k2*B,sum=PB.it.reduce((a,y)=>a+y.b,0)/B;return`<div class="tbar">${goBtn()}${bpmUI()}<select data-c="meter" aria-label="${TR(['Meter','الميزان'])}">${opts(Object.keys(METERS).map(m=>[m,m]),PB.meter)}</select>${tog('loop',TR(['Loop','تكرار']),PB.loop)}${tog('click',TR(['Click','تكّة']),MET.click)}${msgBox()}</div>
  <div class="jrow"><select data-c="key" aria-label="${TR(['Key','السلم'])}">${opts(KEYS,PB.k)}</select><select data-c="pre" aria-label="${TR(['Preset','جاهزة'])}"><option value="">${TR(['Presets…','جاهزة…'])}</option>${opts(Object.keys(PRE[k.min?'min':'maj']).map(p=>[p,p]))}</select>${tog('sev',TR(['7th chords','سابعة']),PB.sev)}
  <span class="jseg"><select data-c="crn" aria-label="Root">${opts(ROOTS.map(r=>[r,r]),PB.rn)}</select><select data-c="cty" aria-label="Type">${opts(CTYPES.map((K,i)=>[i,nameOf(K)||'major']),PB.ty)}</select>${btn('cus',TR(['+ Add','+ ضيف']),'',`aria-label="${TR(['Add this chord','ضيف الكورد ده'])}"`)}</span></div>
  <span class="wl">${TR(['Chords in this key. Tap to add.','كوردات السلم. دوس عشان تضيف.'])}</span><div class="jdia" style="margin:0">${pbDia().map((d,i)=>btn('add',`<b>${d.c.res.name}</b><small>${d.ro}</small>`,'',`data-i="${i}"`)).join('')}</div>
  <span class="wl">${TR(['Timeline','الخط الزمني'])}${sum?` · ${ltr(+sum.toFixed(2))} ${TR([sum===1?'bar':'bars','مازورة'])}`:''}</span><div class="slots" style="--n:${n};--k:${bars};--m:${m};--k2:${k2}">${PB.it.map((y,i)=>btn('sel',`<b>${pbSym(y)}</b><small>${pbRoman(y)} · ${y.b}</small>`,i===PB.sel?'on':'',`data-i="${i}" style="--s:${Math.min(y.b,n)};--t:${Math.min(y.b,m)}"`)).join('')||`<span class="jmsg" dir="auto">${TR(['Empty. Tap a chord above or choose a preset.','فاضي. دوس على كورد فوق أو اختار متتالية جاهزة.'])}</span>`}</div>
  <div class="jrow sed" dir="ltr">${x?`${btn('left','◀','',`aria-label="${TR(['Move left','لشمال'])}"`)}${btn('right','▶','',`aria-label="${TR(['Move right','لليمين'])}"`)}${btn('less','−','',`aria-label="${TR(['Fewer beats','نقرات أقل'])}"`)}<b>${x.b} ${TR([x.b>1?'beats':'beat','نقرة'])}</b>${btn('more','+','',`aria-label="${TR(['More beats','نقرات أكتر'])}"`)}${btn('del',TR(['Remove','شيل']))}`:PB.it.length?`<span class="jmsg" dir="auto">${TR(['Tap a chord in the timeline to move it, change its length or remove it.','دوس على كورد في الخط الزمني عشان تحركه أو تغير طوله أو تشيله.'])}</span>`:''}<span class="xp">${btn('mid',TR(['Save MIDI','احفظ MIDI']),'',no)}${btn('copy',TR(['Copy','نسخ']),'',no)}${btn('link',TR(['Link','لينك']),'',no)}${btn('clr',TR(['Clear all','امسح الكل']),'',no)}</span></div>`},
 set:{key(v){const a=pbKey().min,b=keyOf(v).min;PB.k=v;if(a!==b){PB.it=[];PB.sel=-1}},pre(v){const k=pbKey(),p=PRE[k.min?'min':'maj'][v];if(!p)return;const d=pbDia(),sp=spellScale(k.rn,PAT[k.min?'Natural minor':'Major']);PB.it=p.map(x=>Array.isArray(x)?pbItem(sp[x[0]].name,x[1]):pbItem(sp[x].name,d[x].K));PB.sel=-1},
  crn(v){PB.rn=v},cty(v){PB.ty=+v},meter(v){const o=pbBeats();PB.meter=v;PB.it.forEach(x=>{if(x.b===o)x.b=pbBeats()})}},
 act:{add(i){if(PB.it.length<32){const d=pbDia()[i];PB.it.push(pbItem(d.c.res.rn,d.K));hearChord(d.c,800)}},cus(){if(PB.it.length<32){PB.it.push(pbItem(PB.rn,CTYPES[PB.ty]));hearChord(chordOf(PB.rn,CTYPES[PB.ty]),800)}},
  sel(i){PB.sel=PB.sel===i?-1:i;const x=PB.it[i];hearChord(chordOf(pbName(x),x.K),800)},del(){PB.it.splice(PB.sel,1);PB.sel=-1},clr(){PB.it=[];PB.sel=-1},
  left(){const i=PB.sel;if(i>0){[PB.it[i-1],PB.it[i]]=[PB.it[i],PB.it[i-1]];PB.sel--}},right(){const i=PB.sel;if(i<PB.it.length-1){[PB.it[i+1],PB.it[i]]=[PB.it[i],PB.it[i+1]];PB.sel++}},
  less(){const x=PB.it[PB.sel];x.b=Math.max(1,x.b-1)},more(){const x=PB.it[PB.sel];x.b=Math.min(16,x.b+1)},sev(){PB.sev=!PB.sev},loop(){PB.loop=!PB.loop;return 0},click(){MET.click=!MET.click;return 0},
  go(){T.run?tStop():pbPlay();return 1},mid(){save('jaschord-progression.mid',pbMidi(),'audio/midi');return 1},copy(){copyText(PB.it.map(pbSym).join(' | '),t=>tMsg(esc(t),'y'));return 1},link(){shareUrl(pbUrl(),t=>tMsg(esc(t),'y'));return 1}}};

// ---------- metronome ----------
const MM={meter:'4/4',sub:1,acc:METERS['4/4'].slice(),taps:[]};
TOOLS.metro={n:['Metronome','مترونوم'],d:['BPM counts the beat of the meter: a quarter in x/4, an eighth in x/8. Tap a beat to change its accent.','السرعة بتعد نقرة الميزان: نوار في x/4 وكروش في x/8. دوس على أي نقرة عشان تغير قوتها.'],
 html:()=>`<div class="jrow">${goBtn()}${bpmUI()}${btn('tap',TR(['Tap tempo','دوس السرعة']))}${msgBox()}</div><div class="jrow"><select data-c="meter" aria-label="${TR(['Meter','الميزان'])}">${opts(Object.keys(METERS).map(m=>[m,m]),MM.meter)}</select>
  <select data-c="sub" aria-label="${TR(['Subdivision','التقسيم'])}">${opts([[1,TR(['No subdivision','من غير تقسيم'])],[2,TR(['2 per beat','٢ في النقرة'])],[3,TR(['3 per beat','٣ في النقرة'])],[4,TR(['4 per beat','٤ في النقرة'])]],MM.sub)}</select>
  <div class="accs">${MM.acc.map((a,i)=>btn('acc',i+1,'a'+a,`data-i="${i}" aria-label="${TR(['Beat ','نقرة '])}${i+1}: ${TR([['silent','normal','accent'],['ساكتة','عادية','قوية']])[a]}"`)).join('')}</div></div>`,
 set:{meter(v){MM.meter=v;MM.acc=METERS[v].slice();tStop()},sub(v){MM.sub=MET.sub=+v}},
 act:{acc(i){MM.acc[i]=(MM.acc[i]+2)%3},tap(_,e){const t=e.timeStamp,a=MM.taps;if(a.length&&t-a[a.length-1]>2000)a.length=0;a.push(t);if(a.length>6)a.shift();if(a.length>1)setBpm(60000*(a.length-1)/(t-a[0]));return 1},
  go(){if(T.run)tStop();else{const c=MET.click;MET.click=true;tGo({beats:MM.acc.length,acc:MM.acc,sub:MM.sub,hit(n){document.querySelectorAll('.accs button').forEach((b,i)=>b.classList.toggle('now',i===n%MM.acc.length))}}).then(()=>MM.was=c)}return 1}},
 leave(){if(MM.was!==undefined){MET.click=MM.was;delete MM.was}}};

// ---------- intervals and note finder ----------
const IQ=[[0,0,'P1'],[1,1,'m2'],[2,1,'M2'],[3,2,'m3'],[4,2,'M3'],[5,3,'P4'],[6,3,'A4'],[6,4,'d5'],[7,4,'P5'],[8,5,'m6'],[9,5,'M6'],[10,6,'m7'],[11,6,'M7'],[12,7,'P8']];
const iqNm=q=>q[2]==='A4'?TR(['Augmented 4th','رابعة زايدة']):q[2]==='d5'?TR(['Diminished 5th','خامسة ناقصة']):TR([IVN[q[0]],IV_AR[q[0]]]);
const NF={rn:'C',i:4,down:false,one:false};
const nfGet=()=>{const q=IQ[NF.i],r=60+pcOf(NF.rn),up=!NF.down,nm=up?spell(L.indexOf(NF.rn[0]),pcOf(NF.rn),q[0],q[1]):spell(L.indexOf(NF.rn[0]),pcOf(NF.rn),mod(-q[0],12),mod(-q[1],7));return{q,r,m:r+(up?q[0]:-q[0]),nm}};
TOOLS.notes={n:['Interval & note finder','المسافات والنغمات'],d:['Find a note above or below another, or every place a note lives.','لاقي نغمة فوق أو تحت نغمة، أو كل أماكن نغمة على البيانو.'],
 html(){const x=nfGet(),same=[...new Set(ROOTS.filter(r=>pcOf(r)===pcOf(NF.rn)))].join(' = ');return`<div class="jrow"><div class="jseg">${tog('iv',TR(['Interval','مسافة']),!NF.one)}${tog('nt',TR(['Note','نغمة']),NF.one)}</div><select data-c="rn" aria-label="${TR(['Note','النغمة'])}">${opts(ROOTS.map(r=>[r,r]),NF.rn)}</select>
  ${NF.one?'':`<select data-c="iv" aria-label="${TR(['Interval','المسافة'])}">${IQ.map((q,i)=>`<option value="${i}"${i===NF.i?' selected':''}>${iqNm(q)} (${q[2]})</option>`).join('')}</select><div class="jseg">${tog('up',TR(['Above','فوق']),!NF.down)}${tog('dn',TR(['Below','تحت']),NF.down)}</div>`}${btn('hear',TR(['Listen','اسمع']),'go')}</div>
  <div class="jask"><div class="jbig">${NF.one?same:x.r===x.m?NF.rn:NF.rn+' → '+x.nm}</div><span class="jmsg">${NF.one?ltr([21,33,45,57,69,81,93,105].map(m=>m-9+pcOf(NF.rn)).filter(m=>m>=21&&m<=108).map(m=>NF.rn+Math.floor((m-accN(NF.rn))/12-1)+' '+(440*2**((m-69)/12)).toFixed(1)+' Hz').join(' · ')):iqNm(x.q)+' · '+x.q[0]+TR([' half steps',' نص تون'])+(x.q[0]&&x.q[0]<12?' · '+TR(['turned over: ','لما تتقلب: '])+iqNm(IQ.find(q=>q[0]===12-x.q[0]&&q[1]===7-x.q[1])):'')}</span></div>`},
 after(){const x=nfGet();if(NF.one)tint([pcOf(NF.rn)],pcOf(NF.rn));else{tint([]);const a=[{m:x.r,name:NF.rn},{m:x.m,name:x.nm}];staffNotes(a);showKeys(Math.min(x.r,x.m),Math.max(x.r,x.m));show([...new Set([x.r,x.m])].sort((p,q)=>p-q))}},
 set:{rn(v){NF.rn=v},iv(v){NF.i=+v}},act:{iv(){NF.one=false},nt(){NF.one=true;resetView()},up(){NF.down=false},dn(){NF.down=true},
  hear(){hush();const x=nfGet();if(NF.one)tone(x.r,1200);else{tone(x.r,600);later(()=>tone(x.m,600),650);later(()=>{tone(x.r,1200);tone(x.m,1200)},1400)}return 1}}};

// ---------- guitar: shapes are searched on the real fretboard, so every shown shape contains exactly the chord ----------
const GT=[40,45,50,55,59,64],GMEMO={};
function guitarShapes(rn,K){
 const id=pcOf(rn)+nameOf(K);if(GMEMO[id])return GMEMO[id];
 const r=pcOf(rn),st=K.map(k=>mod(R[k][0],12)),all=new Set([0,...st]),drop=K.length>3?[7,...(K.includes('13')?[2]:[]),...(K.includes('11')?[4]:[])]:[],need=[...all].filter(s=>!drop.includes(s)),out=[];
 for(let p=1;p<=9;p++){const ch=GT.map(o=>{const a=[-1];for(let f=0;f<=p+3;f=f?f+1:p)if(all.has(mod(o+f-r,12)))a.push(f);return a});
  const go=(i,s)=>{if(i===6){rate(s,p);return}for(const f of ch[i]){const first=s.every(x=>x<0);if(first&&f>=0&&mod(GT[i]+f-r,12))continue;go(i+1,[...s,f])}};go(0,[])}
 function rate(s,p){const on=s.map((f,i)=>f<0?-1:i).filter(i=>i>=0),fr=s.filter(f=>f>0);if(on.length<Math.max(3,Math.min(4,need.length))||p>1&&!fr.includes(p))return;
  const got=new Set(on.map(i=>mod(GT[i]+s[i]-r,12)));if(need.some(n=>!got.has(n)))return;
  let fing=fr.length;const lo=Math.min(...fr);if(fing>4){const b=s.map((f,i)=>f===lo?i:-1).filter(i=>i>=0);if(s.slice(b[0]).some(f=>f===0||f<0))return;fing=fing-b.length+1;if(fing>4)return}
  const gap=s.slice(on[0]).filter(f=>f<0).length;if(gap>1)return;
  out.push({s,c:lo*(fr.length?1.2:0)+gap*5+(6-on.length)*1.1+fing*.6+(Math.max(0,...fr)-lo)*.5+(all.size-got.size)*3,miss:[...all].filter(x=>!got.has(x))})}
 out.sort((a,b)=>a.c-b.c);const pick=[];for(const x of out){const lo=Math.min(...x.s.filter(f=>f>0));if(pick.every(y=>Math.abs(y.lo-lo)>1)){pick.push({...x,lo});if(pick.length===4)break}}
 return GMEMO[id]=pick}
const GU={rn:'C',ty:0};
TOOLS.guitar={n:['Guitar chords','كوردات الجيتار'],d:['Standard tuning E A D G B E. Tap a shape to hear it.','دوزان عادي E A D G B E. دوس على الشكل عشان تسمعه.'],
 html(){const K=CTYPES[GU.ty],g=guitarShapes(GU.rn,K),nm=x=>chordRes(pcOf(GU.rn),GU.rn,K,null).items.filter(i=>x.miss.includes(mod(i.pc-pcOf(GU.rn),12))).map(i=>i.label).join(' ');return`<div class="jrow"><select data-c="rn" aria-label="${TR(['Root','الأساس'])}">${opts(ROOTS.map(r=>[r,r]),GU.rn)}</select><select data-c="ty" aria-label="${TR(['Type','النوع'])}">${opts(CTYPES.map((k,i)=>[i,nameOf(k)||'major']),GU.ty)}</select><div class="jbig">${GU.rn+nameOf(K)}</div>${msgBox()}</div>
  <div class="gtr jrow">${g.map((x,i)=>btn('str',DG.fret(x.s)+(x.miss.length?`<small>${TR(['no ','من غير '])}${nm(x)}</small>`:''),'',`data-i="${i}" aria-label="${x.s.map(f=>f<0?'x':f).join(' ')}"`)).join('')}</div>`},
 after(){const c=chordOf(GU.rn,CTYPES[GU.ty]);showKeys(c.m[0],c.m[c.m.length-1]);show(c.m,c.res)},set:{rn(v){GU.rn=v},ty(v){GU.ty=+v}},
 act:{str(i){hush();const x=guitarShapes(GU.rn,CTYPES[GU.ty])[i],m=x.s.map((f,j)=>f<0?null:GT[j]+f).filter(v=>v);m.forEach((n,j)=>later(()=>tone(n,1700),j*45));show(m,chordRes(pcOf(GU.rn),GU.rn,CTYPES[GU.ty],m[0]%12));return 1}}};

// ---------- tuner: the microphone opens only from the Start button; sound is analysed here and never stored or sent ----------
const TU={a4:440,on:false};
function yin(d,sr){ // YIN pitch detection: difference function, cumulative mean, first dip under the threshold
 const W=d.length>>1,mx=Math.min(W-1,Math.floor(sr/38)),mn=Math.floor(sr/1500),c=new Float32Array(mx+1);let e=0;for(let i=0;i<W;i++)e+=d[i]*d[i];if(Math.sqrt(e/W)<.004)return 0;
 let sum=0;c[0]=1;for(let t=1;t<=mx;t++){let s=0;for(let i=0;i<W;i++){const x=d[i]-d[i+t];s+=x*x}sum+=s;c[t]=sum?s*t/sum:1}
 let t=mn;while(t<mx&&c[t]>.13)t++;if(t>=mx)return 0;while(t+1<mx&&c[t+1]<c[t])t++;
 const a=c[t-1],b=c[t],g=c[t+1],k=a+g-2*b;return sr/(t+(k?(a-g)/(2*k):0))}
const brief=(p,ms=1500)=>Promise.race([p.catch(()=>{}),new Promise(r=>setTimeout(r,ms))]); // iPhone can leave resume() pending
async function tunerStart(){
 if(TU.on||TU.wait&&TU.wait===RUN)return;if(!navigator.mediaDevices?.getUserMedia){tMsg(TR(['This browser gives no microphone access here.','المتصفح ده مش بيفتح المايك هنا.']),'n');return}
 const run=TU.wait=++RUN,live=()=>run===RUN&&T.id==='tuner'&&TAB==='tools'&&!document.hidden;tMsg(TR(['Allow the microphone to tune.','اسمح بالمايك عشان الدوزان.']));let st;
 try{if(navigator.audioSession)navigator.audioSession.type='play-and-record';st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
 catch(e){if(run!==RUN)return;tunerStop();tMsg(e.name==='NotAllowedError'?TR(['Microphone not allowed. Nothing was recorded.','المايك مش مسموح. مفيش حاجة اتسجلت.']):TR(['No microphone found.','مفيش مايك.']),'n');return}
 const drop=()=>{st.getTracks().forEach(t=>t.stop());if(TU.wait===run)tunerStop()}; // stops only this stream; a newer Start keeps its own
 if(!live()){drop();return}
 TU.st=st;const a=audio();await brief(a.resume());
 if(!live()){drop();return}
 try{if(a.state!=='running')throw 0;TU.src=a.createMediaStreamSource(st);TU.an=a.createAnalyser();TU.an.fftSize=4096;TU.src.connect(TU.an)} // never connected to the speakers
 catch(e){drop();tMsg(TR(['The tuner could not start. Press again.','الدوزان ماشتغلش. دوس تاني.']),'n');return}
 TU.wait=0;TU.on=true;st.getTracks().forEach(t=>t.onended=()=>{if(TU.st===st){tunerStop();tMsg(TR(['The microphone was disconnected.','المايك اتفصل.']),'n')}});
 const d=new Float32Array(4096),last=[];redraw();
 TU.t=setInterval(()=>{TU.an.getFloatTimeDomainData(d);const f=yin(d,a.sampleRate);if(!f){last.length=0;return}last.push(f);if(last.length>5)last.shift();const m=[...last].sort((x,y)=>x-y)[last.length>>1];
  const n=69+12*Math.log2(m/TU.a4),k=Math.round(n),ct=Math.round((n-k)*100);TU.r={k,ct,f:m};if(!$('uN'))return;$('uN').textContent=noteNm(k);$('uI').style.left=50+ct+'%';
  say('tMsg',ltr(m.toFixed(1)+' Hz · '+(ct>0?'+':'')+ct+' cents')+' · '+(Math.abs(ct)<=5?TR(['in tune','مظبوطة']):ct<0?TR(['too low, tighten','واطية، شد']):TR(['too high, loosen','عالية، رخي'])),Math.abs(ct)<=5?'y':'')},70)}
function tunerRoute(){if(navigator.audioSession)navigator.audioSession.type='playback'}
function tunerStop(){const was=TU.on;TU.on=false;TU.wait=0;clearInterval(TU.t);TU.src?.disconnect();TU.src=null;TU.st?.getTracks().forEach(t=>t.stop());TU.st=null;tunerRoute();if(was&&TAB==='tools'&&T.id==='tuner')redraw()} // so the button says Start again
TOOLS.tuner={n:['Tuner','دوزان بالمايك'],d:['Uses the microphone only after you press Start. The sound stays on this device and is not recorded.','المايك بيشتغل بس لما تدوس ابدأ. الصوت بيفضل على جهازك ومش بيتسجل.'],
 html:()=>`<div class="jrow">${btn('go',TU.on?TR(['Stop','وقّف']):TR(['Start microphone','شغّل المايك']),'go')}<label class="jbpm">A4 <input type="number" data-c="a4" min="430" max="450" value="${TU.a4}" style="width:84px"> Hz</label></div>
  <div class="jask"><div class="jbig" id="uN">–</div><div class="meter" aria-hidden="true"><i id="uI"></i></div>${msgBox()}</div><div class="jrow"><span class="jmsg" style="flex:0 1 auto">${TR(['Guitar strings by ear:','أوتار الجيتار بالودن:'])}</span>${GT.map((m,i)=>btn('ref',noteNm(m),'',`data-i="${i}"`)).join('')}</div>`,
 set:{a4(v){const n=+v;TU.a4=n>=430&&n<=450?n:440}},act:{go(){if(TU.on){tunerStop();return}tunerStart();return 1},ref(i){hush();tone(GT[i],1800);return 1}},leave(){RUN++;tunerStop()}};

// ---------- recorder: taps the page's own output bus; WAV is exact 16-bit PCM, MIDI is every note that sounded ----------
const RC={max:300,run:0}; // shortcut: five minutes kept in memory, stream to disk when longer takes are needed
const recTap=a=>RC.mod??=(async()=>{const u=URL.createObjectURL(new Blob(["registerProcessor('jc-tap',class extends AudioWorkletProcessor{constructor(){super();this.on=true;this.port.onmessage=()=>this.on=false}process(i){const c=i[0];if(this.on&&c.length)this.port.postMessage([c[0].slice(),(c[1]||c[0]).slice()]);return this.on}})"],{type:'text/javascript'}));
 try{await a.audioWorklet.addModule(u)}finally{URL.revokeObjectURL(u)}})().catch(e=>{RC.mod=null;throw e}); // one shared load: a second registration would throw
const recUI=()=>{if(TAB==='tools')redraw();panDraw()},recErr=t=>{tMsg(t,'n');if($('dkMsg'))say('dkMsg',t,'n')};
async function recStart(){
 if(RC.on||RC.wait)return;RC.wait=true;RC.msg='';const run=++RC.run,live=()=>run===RC.run&&!document.hidden;let node;
 try{const a=audio();await brief(a.resume());if(!live())return;
  if(a.state!=='running'){recErr(TR(['Sound could not start. Press again.','الصوت ماشتغلش. دوس تاني.']));return}
  await Promise.race([recTap(a),new Promise((_,no)=>setTimeout(no,5000))]);if(!live())return;
  node=new AudioWorkletNode(a,'jc-tap',{numberOfOutputs:1,channelCount:2,channelCountMode:'explicit'});outBus.connect(node);node.connect(a.destination)} // silent output, keeps the node running
 catch(e){if(live())recErr(TR(['Recording could not start in this browser.','التسجيل ماشتغلش في المتصفح ده.']));return}
 finally{if(run===RC.run)RC.wait=false}
 if(RC.url)URL.revokeObjectURL(RC.url);Object.assign(RC,{on:true,node,url:null,wav:null,ch:[],n:0,notes:[],t0:ac.currentTime,sr:ac.sampleRate});
 node.port.onmessage=e=>{if(!RC.on)return;const [l,r]=e.data,k=Math.min(l.length,RC.max*RC.sr-RC.n/2),b=new Int16Array(k*2);for(let i=0;i<k;i++){b[2*i]=Math.max(-1,Math.min(1,l[i]))*32767;b[2*i+1]=Math.max(-1,Math.min(1,r[i]))*32767}RC.ch.push(b);RC.n+=b.length;if(RC.n/2>=RC.max*RC.sr){RC.msg=TR(['Stopped at the 5-minute limit.','وقف عند حد الـ٥ دقايق.']);recStop()}};
 REC={note(m,v,delay,h){const x={m,v,on:Math.max(0,ac.currentTime+delay-RC.t0)};RC.notes.push(x);return{stop(){if(x.off===undefined)x.off=Math.max(x.on+.03,ac.currentTime-RC.t0);h.stop()}}}};
 document.body.classList.add('recon');RC.t=setInterval(()=>{document.querySelectorAll('#rT,.rT').forEach(e=>e.textContent=clock(ac.currentTime-RC.t0))},250);recUI()}
// Leaving the page cancels a start that is still loading and ends a running take, so nothing records in the background.
const recAway=()=>{RC.run++;RC.wait=false;if(RC.on){RC.msg=TR(['Stopped because you left the page. Your take is here.','وقف عشان خرجت من الصفحة. التسجيل موجود.']);recStop()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)recAway()});addEventListener('pagehide',recAway);
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function wavBytes(ch,n,sr){const b=new ArrayBuffer(44+n*2),d=new DataView(b),w=(o,s)=>[...s].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');d.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,sr,true);d.setUint32(28,sr*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);w(36,'data');d.setUint32(40,n*2,true);
 let o=22;const out=new Int16Array(b);for(const c of ch){out.set(c,o);o+=c.length}return b}
function recStop(){if(!RC.on)return;RC.on=false;REC=null;clearInterval(RC.t);const end=ac.currentTime-RC.t0;RC.node.port.onmessage=null;RC.node.port.postMessage(0);outBus.disconnect(RC.node);RC.node.disconnect();RC.node=null;RC.notes.forEach(x=>{if(x.off===undefined)x.off=end});
 RC.len=RC.n/2/RC.sr;RC.wav=wavBytes(RC.ch,RC.n,RC.sr);RC.ch=[];RC.url=URL.createObjectURL(new Blob([RC.wav],{type:'audio/wav'}));document.body.classList.remove('recon');recUI()}
const recMidi=()=>smf({bpm:PROG.bpm,notes:RC.notes.map(x=>({m:x.m,v:x.v,t:x.on*PROG.bpm/60,d:(x.off-x.on)*PROG.bpm/60}))});
TOOLS.rec={n:['Recorder','مسجل'],d:['Records what this page plays, not the microphone. Keep recording while you use the other tabs, up to 5 minutes. It stops if you leave the page. Nothing is uploaded; save the file to keep it.','بيسجل صوت الصفحة نفسها، مش المايك. كمّل تسجيل وانت في أي تبويب، لحد 5 دقايق. وبيقف لو خرجت من الصفحة. مفيش حاجة بتترفع، واحفظ الملف لو عايزه.'],
 html:()=>`<div class="jrow">${btn('go',RC.on?TR(['Stop recording','وقّف التسجيل']):TR(['Record','سجّل']),'go')}<b id="rT" dir="ltr">${RC.on?clock(ac.currentTime-RC.t0):RC.url?clock(RC.len):'0:00'}</b>${RC.url?`<audio controls src="${RC.url}"></audio>${btn('wav',TR(['Save WAV','احفظ WAV']))}${btn('mid',TR(['Save MIDI','احفظ MIDI']),'',RC.notes.length?'':'disabled')}`:''}${msgBox(RC.msg)}</div>`,
 act:{go(){RC.on?recStop():recStart();return 1},wav(){save('jaschord-recording.wav',RC.wav,'audio/wav');return 1},mid(){save('jaschord-recording.mid',recMidi(),'audio/midi');return 1}}};

// ---------- printable staff paper, written as a small PDF ----------
const SP={size:'A4',kind:'staff',n:10};
const SPK={staff:[TR,['Single staves','مدرجات مفردة'],1],grand:[TR,['Grand staff (piano)','مدرج بيانو'],2],tab:[TR,['Guitar tab, 6 lines','تاب جيتار، ٦ خطوط'],1]};
function staffPdf({size,kind,n}){
 const [w,h]=size==='A4'?[595.28,841.89]:[612,792],mx=42,top=54,gap=kind==='tab'?8:6.5,ln=kind==='tab'?6:5,one=(ln-1)*gap,sys=kind==='grand'?one*2+34:one,step=n>1?(h-2*top-sys)/(n-1):0;let c='0.6 w 0 G\n';
 const L1=(x1,y1,x2,y2)=>{c+=`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S\n`};
 for(let i=0;i<n;i++){const y=h-top-i*step;for(let s=0;s<(kind==='grand'?2:1);s++)for(let k=0;k<ln;k++)L1(mx,y-s*(one+34)-k*gap,w-mx,y-s*(one+34)-k*gap);L1(mx,y,mx,y-sys);L1(w-mx,y,w-mx,y-sys)}
 const o=['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Kids[3 0 R]/Count 1>>',`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<<>>/Contents 4 0 R>>`,`<</Length ${c.length}>>\nstream\n${c}endstream`];
 let p='%PDF-1.4\n';const at=o.map((x,i)=>{const a=p.length;p+=`${i+1} 0 obj\n${x}\nendobj\n`;return a}),xr=p.length;p+=`xref\n0 5\n0000000000 65535 f \n${at.map(a=>String(a).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size 5/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`;return p}
const spMax=()=>SP.kind==='grand'?7:14;
TOOLS.paper={n:['Staff paper (PDF)','ورق نوتة (PDF)'],d:['Blank music paper to print. The file is made in your browser.','ورق نوتة فاضي للطباعة. الملف بيتعمل في متصفحك.'],
 html:()=>`<div class="jrow"><select data-c="kind" aria-label="${TR(['Kind','النوع'])}">${opts(Object.keys(SPK).map(k=>[k,TR(SPK[k][1])]),SP.kind)}</select><select data-c="size" aria-label="${TR(['Paper size','مقاس الورق'])}">${opts([['A4','A4'],['Letter','Letter']],SP.size)}</select><select data-c="n" aria-label="${TR(['Rows per page','صفوف في الصفحة'])}">${opts([...Array(spMax()-3)].map((_,i)=>[i+4,(i+4)+TR([' rows',' صفوف'])]),SP.n)}</select>${btn('pdf',TR(['Download PDF','نزّل PDF']),'go')}${msgBox()}</div>`,
 set:{kind(v){if(SPK[v])SP.kind=v;SP.n=v==='grand'?6:10},size(v){SP.size=v==='A4'?v:'Letter'},n(v){SP.n=Math.max(4,Math.min(spMax(),+v))}},act:{pdf(){save(`staff-paper-${SP.kind}-${SP.size}.pdf`,staffPdf(SP),'application/pdf');return 1}}};

// ---------- name the scale by ear ----------
const SQ={lvl:0,q:null},SQL=[['Major','Natural minor'],['Major','Natural minor','Harmonic minor','Major pentatonic','Minor blues'],['Major','Dorian','Phrygian','Lydian','Mixolydian','Natural minor','Locrian']];
function sqNew(){const s=SQL[SQ.lvl],t=rnd(s,SQ.q?.t),r=rnd(FL,SQ.q?.r);let o=s.filter(x=>x!==t);while(o.length>3)o.splice(Math.random()*o.length|0,1);o=[...o,t].sort((a,b)=>s.indexOf(a)-s.indexOf(b));SQ.q={t,r,o,no:[]}}
function sqHear(){hush();const q=SQ.q,b=(pcOf(q.r)>6?48:60)+pcOf(q.r);spellScale(q.r,PAT[q.t],DEG[q.t]).forEach((n,i)=>later(()=>tone(b+n.semi,330),i*340))}
const scNm=t=>TR([t,PAT_AR[t]]);
TOOLS.scaleq={n:['Name the scale','اعرف السلم'],d:['Listen to a scale and choose its name. Your score is saved on this device.','اسمع السلم واختار اسمه. النتيجة محفوظة على جهازك.'],
 html(){const g=PROG.scale,q=SQ.q;return`<div class="jrow"><div class="jseg">${[['2 scales','سلمين'],['5 scales','٥ سلالم'],['7 modes','٧ مودات']].map((t,i)=>btn('lvl',TR(t),i===SQ.lvl?'on':'',`data-i="${i}" aria-pressed="${i===SQ.lvl}"`)).join('')}</div>${btn('hear',q?TR(['Again','تاني']):TR(['Start','ابدأ']),'go')}${q?btn('next',TR(['Next','التالي'])):''}<span class="jscore">✓ ${ltr(g.ok+' / '+g.n)}</span></div>
  <div class="jrow">${q?q.o.map((t,i)=>btn('ans',scNm(t),q.done&&t===q.t?'on':'',`data-i="${i}" ${q.done||q.no.includes(t)?'disabled':''}`)).join(''):''}${msgBox(q?.msg)}</div>`},
 act:{lvl(i){SQ.lvl=i;SQ.q=null;hush();resetView()},hear(){if(!SQ.q)sqNew();sqHear()},next(){resetView();sqNew();sqHear()},
  ans(i){const q=SQ.q,t=q.o[i],g=PROG.scale,ok=t===q.t;if(!q.no.length){g.n++;if(ok)g.ok++;saveProg()}
   if(ok){q.done=true;const sp=spellScale(q.r,PAT[q.t],DEG[q.t]),b=(pcOf(q.r)>6?48:60)+pcOf(q.r);q.msg='✓ '+ltr(q.r)+' '+scNm(q.t);staffNotes(sp.map(n=>({m:b+n.semi,name:n.name})),keySigOf(q.r,q.t));tint(sp.map(n=>pcOf(n.name)),pcOf(q.r))}else{q.no.push(t);q.msg=TR(['Not that one. Listen again.','مش ده. اسمع تاني.'])}}}};

// ---------- drills: original mechanical patterns, built from the key you choose ----------
const there=a=>a.concat(a.slice(0,-1).reverse());
const DRILLS=[
 {t:['Five fingers, up and down','خمس صوابع طالع نازل'],k:'five',l:1,per:2,f:()=>[0,1,2,3,4,3,2,1,0],fg:[1,2,3,4,5,4,3,2,1]},
 {t:['Five fingers, skipping','خمس صوابع بالتنطيط'],k:'five',l:1,per:2,f:()=>[0,2,1,3,2,4,3,1,0],fg:[1,3,2,4,3,5,4,2,1]},
 {t:['Five fingers, anchored thumb','خمس صوابع والإبهام ثابت'],k:'five',l:2,per:4,f:()=>[0,1,0,2,0,3,0,4,0,3,0,2,0,1,0],fg:[1,2,1,3,1,4,1,5,1,4,1,3,1,2,1]},
 {t:['Scale, one octave','سلم أوكتاف'],k:'scale',l:1,per:2,f:()=>there([0,1,2,3,4,5,6,7])},
 {t:['Scale, two octaves','سلم أوكتافين'],k:'scale',l:2,per:2,f:()=>there([...Array(15).keys()])},
 {t:['Scale in broken thirds','سلم بتالتات مفرودة'],k:'scale',l:2,per:2,f:()=>[0,2,1,3,2,4,3,5,4,6,5,7,6,8,7]},
 {t:['Scale in groups of four','سلم أربعات'],k:'scale',l:3,per:4,f:()=>[0,1,2,3,1,2,3,4,2,3,4,5,3,4,5,6,4,5,6,7,7]},
 {t:['Triad arpeggio','أربيج ثلاثي'],k:'arp',l:1,per:2,f:()=>there([0,2,4,7])},
 {t:['Triad arpeggio, two octaves','أربيج ثلاثي أوكتافين'],k:'arp',l:2,per:3,f:()=>there([0,2,4,7,9,11,14])},
 {t:['Seventh arpeggio','أربيج سابعة'],k:'arp',l:2,per:2,f:()=>there([0,2,4,6,7])},
 {t:['Triad inversions','قلبات الثلاثي'],k:'chord',l:1,per:1,f:()=>[[0,2,4],[2,4,7],[4,7,9],[7,9,11],[4,7,9],[2,4,7],[0,2,4]]},
 {t:['Seventh-chord inversions','قلبات السابعة'],k:'chord',l:3,per:1,f:()=>[[0,2,4,6],[2,4,6,7],[4,6,7,9],[6,7,9,11],[4,6,7,9],[2,4,6,7],[0,2,4,6]]}];
const DK={'':['All kinds','كل الأنواع'],five:['Five fingers','خمس صوابع'],scale:['Scales','سلالم'],arp:['Arpeggios','أربيج'],chord:['Chords','كوردات']};
const DR={i:0,k:'C',kind:'',lvl:0,loop:true,lh:false};
function drillNotes(){const d=DRILLS[DR.i],key=keyOf(DR.k),sp=spellScale(key.rn,PAT[key.min?'Natural minor':'Major']),r=pcOf(key.rn),b=(DR.lh?36:r>6?48:60)+r,n=x=>({m:b+sp[x%7].semi+12*Math.floor(x/7),name:sp[x%7].name});return d.f().map(x=>[].concat(x).map(n))}
const drList=()=>DRILLS.map((d,i)=>({d,i})).filter(x=>(!DR.kind||x.d.k===DR.kind)&&(!DR.lvl||x.d.l===DR.lvl));
function drPlay(){const seq=drillNotes(),per=DRILLS[DR.i].per,len=Math.ceil(seq.length/per/4)*4,flat=seq.flat().map(n=>n.m),lo=Math.min(...flat),hi=Math.max(...flat);showKeys(lo,hi);
 tGo({sched(n,t){n-=4;if(n<0||!DR.loop&&n>=len)return;n%=len;const b=60/PROG.bpm;for(let k=0;k<per;k++)seq[n*per+k]?.forEach(x=>ahead(x.m,.7,t+k*b/per,b/per*930))},
  hit(n){n-=4;if(n<0){tMsg(TR(['Count: ','العدّ: '])+(n+5));return}if(!DR.loop&&n>=len){tStop();return}if(!n)tMsg('');n%=len;const b=60000/PROG.bpm;for(let k=0;k<per;k++)if(seq[n*per+k])later(()=>{const c=seq[n*per+k];if(!T.run)return;playing=n*per+k;if(DRILLS[DR.i].k==='chord')staffMode='live';if(hi-lo>23)showKeys(c[0].m,c[c.length-1].m);show(c.map(x=>x.m))},k*b/per)}})}
TOOLS.drill={n:['Technique exercises','تمارين تكنيك'],d:['Original technique patterns in any key. Watch the keys, then play along.','تمارين تكنيك أصلية في أي سلم. تابع المفاتيح وبعدين اعزف معاها.'],
 html(){const l=drList(),d=DRILLS[DR.i];return`<div class="jrow"><select data-c="kind" aria-label="${TR(['Kind','النوع'])}">${opts(Object.keys(DK).map(k=>[k,TR(DK[k])]),DR.kind)}</select><select data-c="lvl" aria-label="${TR(['Level','المستوى'])}">${opts([[0,TR(['All levels','كل المستويات'])],...[1,2,3].map(i=>[i,TR(['Level ','مستوى '])+i])],DR.lvl)}</select>
  <select data-c="i" aria-label="${TR(['Exercise','التمرين'])}">${opts(l.map(x=>[x.i,TR(x.d.t)]),DR.i)}</select><select data-c="key" aria-label="${TR(['Key','السلم'])}">${opts(KEYS,DR.k)}</select>${tog('lh',TR(['Lower octave','أوكتاف أوطى']),DR.lh)}</div>
  <div class="jrow">${goBtn()}${bpmUI()}${tog('loop',TR(['Loop','تكرار']),DR.loop)}${tog('click',TR(['Click','تكّة']),MET.click)}${d.fg?`<span class="jmsg">${TR(['Fingers ','الصوابع '])}${ltr((DR.lh?d.fg.map(f=>6-f):d.fg).join(' '))}</span>`:''}${msgBox()}</div>`},
 after(){if(T.run)return;const s=drillNotes(),f=s.flat().map(n=>n.m);if(DRILLS[DR.i].k==='chord'){setStaffMode('live');showKeys(f[0],f[0]+12);show(s[0].map(n=>n.m))}else{view=[];kbIn=true;staffNotes(s.map(n=>n[0]),null,s.length<=16);showKeys(f[0],f[0]+12);render()}},
 set:{kind(v){DR.kind=v;const l=drList();if(!l.length)DR.lvl=0;DR.i=drList()[0].i;tStop()},lvl(v){DR.lvl=+v;const l=drList();if(!l.length)DR.kind='';DR.i=drList()[0].i;tStop()},i(v){DR.i=+v;tStop()},key(v){DR.k=v;tStop()}},
 act:{lh(){DR.lh=!DR.lh;tStop()},loop(){DR.loop=!DR.loop;return 0},click(){MET.click=!MET.click;return 0},go(){T.run?tStop():drPlay();return 1}}};

// ---------- practice pieces: melody and accompaniment, data in course.js. Everything fits C3 to B4, one phone screen of keys. ----------
const LHP={block:[[0,8]],half:[[0,4],[4,4]],push:[[0,3],[3,5]],charleston:[[0,3],[3,2]],three:[[0,3],[3,3],[6,2]],waltz:[[0,2,v=>v.slice(0,1)],[2,2,v=>v.slice(1)],[4,2,v=>v.slice(1)]],alberti:[0,2,1,2,0,2,1,2].map((k,i)=>[i,1,v=>[v[k]]])};
const PL={i:0,style:'',lvl:0,hand:'',loop:true};
function plCols(p,hand=PL.hand){ // one column for each moment a note starts: {t, chord, notes:[{m,name,t,d,rh}]}, times in half beats
 const W=+p.mt[0]*2,mel=melodyOf(p),bars=(mel.at(-1).t+mel.at(-1).d)/W,at={},put=x=>(at[x.t]??=[]).push(x),ch=[];
 if(hand!=='l')mel.forEach(e=>e.n&&put({t:e.t,d:e.d,m:60+pcOf(e.n),name:e.n,rh:1}));
 for(let b=0;b<bars;b++){
  if(p.drone){if(hand!=='r')put({t:b*W,d:W,m:48+pcOf(p.drone),name:p.drone});continue}
  const s=p.c.split(' ')[b],{rn,K}=parseChord(s),it=chordRes(pcOf(rn),rn,K,null).items,v=it.map(i=>({m:48+i.pc,name:i.name})).sort((x,y)=>x.m-y.m);
  ch[b]={s,res:chordRes(pcOf(rn),rn,K,v[0].m%12)};if(hand!=='r')for(const [o,d,f] of LHP[p.lh])(f?f(v):v).forEach(n=>put({t:b*W+o,d,...n}))}
 return Object.assign(Object.keys(at).map(Number).sort((a,b)=>a-b).map(t=>({t,chord:ch[t/W|0],first:t%W===0,notes:at[t].sort((a,b)=>a.m-b.m)})),{len:bars*W/2})}
const plList=()=>PIECES.map((p,i)=>({p,i})).filter(x=>(!PL.style||x.p.st===PL.style)&&(!PL.lvl||x.p.l===PL.lvl));
function plStaff(){const p=PIECES[PL.i],c=plCols(p),k=keyOf(p.k);CW=50;
 TNAME={};c.forEach(x=>x.notes.forEach(n=>{if(n.name[1])TNAME[n.m%12]=n.name}));
 scaleData={long:true,ks:k?keySigOf(k.rn,k.min?'Natural minor':'Major'):null,cols:c.map(x=>({m:x.notes.map(n=>n.m),res:null,names:Object.fromEntries(x.notes.map(n=>[n.m,n.name])),label:x.first&&x.chord?x.chord.s:' '}))};
 document.body.classList.add('jstaff');setStaffMode('scale')}
function plPlay(){
 const p=PIECES[PL.i],cols=plCols(p),nb=+p.mt[0],all=cols.flatMap(c=>c.notes),beat=t=>(t>>1)+(t%2?(p.sw?2/3:.5):0),by={};cols.forEach((c,i)=>(by[c.t>>1]??=[]).push([c,i]));
 $('staffw').scrollLeft=0;
 tGo({beats:nb,acc:METERS[p.mt],sched(n,t){n-=nb;if(n<0||!PL.loop&&n>=cols.len)return;n%=cols.len;const b=60/PROG.bpm;for(const [c] of by[n]||[])c.notes.forEach(x=>ahead(x.m,x.rh?.8:.48,t+(beat(c.t)-n)*b,(beat(x.t+x.d)-beat(x.t))*b*940))},
  hit(n){n-=nb;if(n<0){tMsg(TR(['Count: ','العدّ: '])+(n+nb+1));return}if(!PL.loop&&n>=cols.len){tStop();return}if(!n)tMsg('');n%=cols.len;
   for(const [c,i] of by[n]||[])later(()=>{if(!T.run)return;playing=i;show([...new Set(all.filter(x=>x.t<=c.t&&c.t<x.t+x.d).map(x=>x.m))].sort((a,b)=>a-b),c.chord?.res);const w=$('staffw'),r=w.querySelector('.colbg.p')?.getBoundingClientRect();if(r)w.scrollLeft+=r.left+r.width/2-w.getBoundingClientRect().left-w.clientWidth/2},(beat(c.t)-n)*60000/PROG.bpm)}})}
const plPick=()=>{let l=plList();if(!l.length){PL.lvl=0;l=plList()}if(!l.some(x=>x.i===PL.i))PL.i=l[0].i;tStop()};
TOOLS.pieces={n:['Practice pieces','مقطوعات للتدريب'],d:['Short original studies written for this page, not known songs. The staff shows the notes in order, without note lengths.','مقطوعات قصيرة أصلية مكتوبة للصفحة دي، مش أغاني معروفة. المدرج بيعرض النغمات بالترتيب من غير أطوالها.'],
 html(){const l=plList(),h=[['',['Both hands','الإيدين']],['r',['Melody','اللحن']],['l',['Left hand','الشمال']]];return`<div class="jrow"><select data-c="style" aria-label="${TR(['Style','النوع'])}">${opts(Object.keys(STYLES).map(k=>[k,TR(STYLES[k])]),PL.style)}</select><select data-c="lvl" aria-label="${TR(['Level','المستوى'])}">${opts([[0,TR(['All levels','كل المستويات'])],...[1,2,3].map(i=>[i,TR(['Level ','مستوى '])+i])],PL.lvl)}</select>
  <select data-c="i" aria-label="${TR(['Piece','المقطوعة'])}">${opts(l.map(x=>[x.i,TR(x.p.t)]),PL.i)}</select><select data-c="hand" aria-label="${TR(['Hands','الإيد'])}">${opts(h.map(([k,t])=>[k,TR(t)]),PL.hand)}</select></div>
  <div class="jrow">${goBtn()}${bpmUI()}${tog('loop',TR(['Loop','تكرار']),PL.loop)}${tog('click',TR(['Click','تكّة']),MET.click)}${msgBox()}</div>`},
 after(){if(T.run)return;view=[];kbIn=true;plStaff();redrawKeys();showKeys(48,71);render()},
 set:{style(v){if(own(STYLES,v))PL.style=v;plPick()},lvl(v){PL.lvl=+v;if(!plList().length)PL.style='';plPick()},i(v){if(PIECES[+v])PL.i=+v;tStop()},hand(v){PL.hand=['r','l'].includes(v)?v:'';tStop()}},
 act:{loop(){PL.loop=!PL.loop;return 0},click(){MET.click=!MET.click;return 0},go(){T.run?tStop():plPlay();return 1}}};

// ---------- maqam: retunes the page's own notes, so keys, demos, WAV and MIDI all carry the quarter tones ----------
setTune=k=>{const was=Object.keys(TNAME).length;TUNE={};TNAME={};if(k)for(const s of MAQAM[k].notes){const n=noteOf(s);TNAME[n.key%12]=n.name;if(n.midi%1)TUNE[n.key%12]=(n.midi-n.key)*100}if(k||was){releaseSilent([]);redrawKeys()}};
const MQ={k:'Rast'},mqKeys=k=>MAQAM[k].notes.map(s=>noteOf(s).key);
const mqShow=q=>{setTune(q);const k=mqKeys(q);staffNotes(MAQAM[q].notes.map(s=>({m:noteOf(s).key,name:noteOf(s).name})));showKeys(k[0],k[7]);tint(k.map(m=>m%12),k[0]%12)};
TOOLS.maqam={n:['Maqam & quarter tones','المقامات والأرباع'],d:['The keys are really retuned here: half-flat notes sound 50 cents lower. Leaving this tool restores normal tuning.','المفاتيح هنا دوزانها بيتغير فعلًا: النص بيمول أوطى بـ 50 سنت. ولما تخرج بيرجع الدوزان العادي.'],
 html(){const q=MAQAM[MQ.k],h=Object.keys(TUNE).map(p=>TNAME[p]);return`<div class="jrow"><select data-c="k" aria-label="${TR(['Maqam','المقام'])}">${opts(Object.keys(MAQAM).map(k=>[k,TR(maqamNm(k))]),MQ.k)}</select>${btn('hear',TR(['Listen','اسمع']),'go')}${btn('ph',TR(['Example phrase','جملة مثال']))}${h.length?btn('cmp',TR(['Compare with normal keys','قارن بالمفاتيح العادية'])):''}${msgBox()}</div>
  <p>${isAr()?bidi(q.d[1]):q.d[0]} ${TR([`Lower jins: ${q.low} on ${q.on}. Upper: ${q.up[0]}.`,`الجنس الأول: ${JINS[q.low][0]} على ${ltr(q.on)}. والتاني: ${q.up[1]}.`])} ${h.length?TR(['Retuned keys: ','المفاتيح المتغيرة: '])+ltr(h.join(', ')):TR(['No retuned keys.','مفيش مفاتيح متغيرة.'])}. ${TR(['Equal 50-cent quarter tones are a teaching standard; real performances vary.','الأرباع المتساوية 50 سنت معيار تعليمي، والعزف الحقيقي فيه فروق.'])}</p>${mqDg(MQ.k)}`},
 after(){mqShow(MQ.k)},
 set:{k(v){if(MAQAM[v]){hush();MQ.k=v;setTune(v)}}},
 act:{hear(){hush();const k=mqKeys(MQ.k);hearRun(there(k),420);return 1},ph(){hush();const n=phraseOf(MQ.k),B=330;let t=0;const end=n.reduce((a,x)=>a+x.b,0)*B;tone(n[0].key-12,end);n.forEach(x=>{later(()=>{show([x.key]);tone(x.key,x.b*B*.96)},t);t+=x.b*B});later(()=>{view=[];render()},end);tMsg(TR(['A short original outline over a held home note.','ملامح قصيرة أصلية فوق نغمة الأساس.']));return 1},cmp(){const p=+Object.keys(TUNE)[0],k=mqKeys(MQ.k).find(m=>m%12===p);playDemo({pitches:[k-1,k-.5,k]});tMsg(ltr([tbl(mod(p-1,12)),TNAME[p],TNAME[p][0]].join(' → ')));return 1}}};
// ---------- name the maqam by ear: exact quarter-tone pitches, every question on the same home note, so pitch gives nothing away ----------
function exact(p,ms,v=.75){const s=startVoice(p,v),h=REC?REC.note(p,v,0,s):s;jTones.add(h);later(()=>{h.stop();jTones.delete(h)},ms)}
const MZ={lvl:0,kind:'ph',q:null},MZL=[['Rast','Bayati','Hijaz','Nahawand'],Object.keys(MAQAM)];
function mzNew(){const s=MZL[MZ.lvl],k=rnd(s,MZ.q?.k),o=s.filter(x=>x!==k);while(o.length>3)o.splice(Math.random()*o.length|0,1);MZ.q={k,o:[...o,k].sort((a,b)=>s.indexOf(a)-s.indexOf(b)),no:[]}}
function mzHear(){hush();const k=MZ.q.k,n=MZ.kind==='ph'?phraseOf(k):there(MAQAM[k].notes.map(noteOf)).map(x=>({...x,b:1.2})),up=62-n[0].midi,B=330;let t=0;
 if(MZ.kind==='ph')exact(50,n.reduce((a,x)=>a+x.b,0)*B,.45);n.forEach(x=>{later(()=>exact(x.midi+up,x.b*B*.96),t);t+=x.b*B})}
TOOLS.maqamq={n:['Name the maqam','اعرف المقام'],d:['Real quarter tones, always from the same home note. Nominal 50-cent steps for teaching; players tune them with small differences.','أرباع حقيقية، ودايمًا من نفس نغمة الأساس. الربع هنا 50 سنت للتعليم، والعازفين بيختلفوا فيه شوية.'],
 html(){const g=PROG.maqam,q=MZ.q;return`<div class="jrow"><div class="jseg">${[['4 maqamat','٤ مقامات'],['All 9','التسعة']].map((t,i)=>btn('lvl',TR(t),i===MZ.lvl?'on':'',`data-i="${i}" aria-pressed="${i===MZ.lvl}"`)).join('')}</div><div class="jseg">${tog('ph',TR(['Phrase','جملة']),MZ.kind==='ph')}${tog('sc',TR(['Scale','سلم']),MZ.kind==='sc')}</div>${btn('hear',q?TR(['Again','تاني']):TR(['Start','ابدأ']),'go')}${q?btn('next',TR(['Next','التالي'])):''}<span class="jscore">✓ ${ltr(g.ok+' / '+g.n)}</span></div>
  <div class="jrow">${q?q.o.map((k,i)=>btn('ans',TR(maqamNm(k)),q.done&&k===q.k?'on':'',`data-i="${i}" ${q.done||q.no.includes(k)?'disabled':''}`)).join(''):''}${msgBox(q?.msg)}</div>`},
 act:{lvl(i){MZ.lvl=i;MZ.q=null;setTune();resetView()},ph(){MZ.kind='ph';if(MZ.q)mzHear()},sc(){MZ.kind='sc';if(MZ.q)mzHear()},hear(){if(!MZ.q)mzNew();mzHear()},next(){setTune();resetView();mzNew();mzHear()},
  ans(i){const q=MZ.q,k=q.o[i],g=PROG.maqam,ok=k===q.k;if(!q.no.length){g.n++;if(ok)g.ok++;saveProg()}
   if(ok){q.done=true;hush();mqShow(k);const x=MAQAM[k];q.msg='✓ '+TR([`${maqamNm(k)[0]}: ${x.low} on ${x.on}, then ${x.up[0]}. The keys are now tuned to it.`,`${maqamNm(k)[1]}: ${JINS[x.low][0]} على ${ltr(x.on)}، وبعده ${x.up[1]}. والمفاتيح دلوقتي على دوزانه.`])}else{q.no.push(k);q.msg=TR(['Not that one. Listen again.','مش ده. اسمع تاني.'])}}}};
playDemo=d=>{ // demos written as data in course.js
 if(d.run)hearRun(d.run,420);
 if(d.pitches)d.pitches.forEach((p,i)=>later(()=>{const h=startVoice(p,.75);jTones.add(h);later(()=>{h.stop();jTones.delete(h)},850)},i*950)); // exact pitches, past the tuning table
 const v=d.voicings||d.chords?.map(([rn,K,i])=>{const c=chordOf(rn,K,i||0);return[c.m.map(m=>m+12),null,c.res]});
 if(v){const f=v.flatMap(x=>x[0]);v.forEach(([m,n,res],i)=>later(()=>{showKeys(m[0],m[m.length-1]);show(m,res);m.forEach(x=>tone(x,1150));if(n)say('lMsg',ltr(n))},i*1300))}};

// ---------- dictionary ----------
const DI={s:''},norm=s=>s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
const diHtml=()=>{const q=norm(DI.s.trim()),l=DICT.filter(d=>!q||d.some(x=>norm(x).includes(q)));return l.length?`<dl>${l.map(d=>`<dt>${isAr()?d[1]+' <span dir="ltr">'+d[0]+'</span>':d[0]+' <span lang="ar" dir="rtl">'+d[1]+'</span>'}</dt><dd>${isAr()?bidi(d[3]):d[2]}</dd>`).join('')}</dl>`:`<p>${TR(['No match.','مفيش نتيجة.'])}</p>`};
TOOLS.dict={n:['Dictionary','قاموس'],d:['Music words in English and Arabic.','مصطلحات المزيكا بالعربي والإنجليزي.'],
 html:()=>`<div class="jrow"><input type="search" data-c="s" value="${esc(DI.s)}" placeholder="${TR(['Search in either language','ابحث بأي لغة'])}" aria-label="${TR(['Search','بحث'])}"></div><div class="dict" id="diL" tabindex="0" role="region" aria-label="${TR(['Terms','المصطلحات'])}">${diHtml()}</div>`,live:{s(v){DI.s=v;$('diL').innerHTML=diHtml()}}};

// ---------- tools tab ----------
function redraw(){const f=document.activeElement?.closest?.('#tBody [data-a],#tBody [data-c]'),key=f&&(f.dataset.a?`[data-a="${f.dataset.a}"]${f.dataset.i?`[data-i="${f.dataset.i}"]`:''}`:`[data-c="${f.dataset.c}"]`),t=TOOLS[T.id];
 if(T.id==='maqam')setTune(MQ.k);$('tBody').dataset.id=T.id;$('tBody').innerHTML=t.html();t.after?.();if(key)$('tBody').querySelector(key)?.focus({preventScroll:true})}
toolLeave=()=>{tStop();if(TAB==='tools')TOOLS[T.id].leave?.()};
const TNAV=[[['Play along','اعزف معاها'],{drill:'M4 18h3v-4h4v-4h4V6h5',pieces:'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zm10-2a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z'}],
 [['Ear quizzes','أسئلة سمع'],{scaleq:'M4 13a8 8 0 0 1 16 0v5h-4v-5h4M4 13v5h4v-5z',maqamq:'M8 9a4 4 0 1 1 5 4c-1 .5-1 1-1 2.500M12 19v.1'}],
 [['Reference','مراجع'],{notes:'M4 8h16M4 16h16M8 5v6m8 2v6',maqam:'M12 3c5 5 5 13 0 18-5-5-5-13 0-18zM12 3v18',dict:'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6'}],
 [['Studio','استوديو'],{metro:'M9 3h6l4 18H5zM12 16l6-10',rec:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'}]];
const UNLISTED=['guitar','tuner','paper']; // not offered in the web tools; their old links and guide pages still open them
const icon=d=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
toolOpen=()=>{const solo=T.id==='prog';if(!solo)T.last=T.id;press('jTabs','t',solo?'prog':'tools');$('jTools').classList.toggle('solo',solo);$('tSel').parentNode.hidden=solo;
 $('tNav').innerHTML=TNAV.map(([n,l])=>`<span class="wl">${TR(n)}</span>`+Object.keys(l).map(k=>`<button type="button" data-t="${k}" class="${k===T.id?'on':''}" aria-pressed="${k===T.id}">${icon(l[k])}${TR(TOOLS[k].n)}</button>`).join('')).join('');
 $('tSel').innerHTML=opts(Object.keys(TOOLS).filter(k=>!UNLISTED.includes(k)||k===T.id).map(k=>[k,TR(TOOLS[k].n)]),T.id);$('tAbout').textContent=TR(TOOLS[T.id].d);redraw()};
const setTool=id=>{toolLeave();T.id=id;setTune();resetView();toolOpen()};
$('tSel').onchange=e=>setTool(e.target.value);
$('tNav').onclick=e=>{const b=e.target.closest('button');if(b){setTool(b.dataset.t);$('tNav').querySelector('.on')?.focus({preventScroll:true})}};
$('tBody').onclick=e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const f=TOOLS[T.id].act[b.dataset.a];if(!f(+b.dataset.i||0,e))redraw()}; // a handler returns 1 when it draws by itself
$('tBody').onchange=e=>{const c=e.target.dataset.c,f=TOOLS[T.id].set?.[c];if(f){f(e.target.value);redraw()}};
$('tBody').oninput=e=>{const c=e.target.dataset.c;if(c==='bpm')setBpm(+e.target.value);else TOOLS[T.id].live?.[c]?.(e.target.value)};

// ---------- toolbar: one panel at a time under the strip ----------
let PAN='',DM=false,dmClick;
const FAM=[['piano',['Acoustic piano','بيانو أكوستيك']],['rhodes',['Electric piano','بيانو كهربائي']],['organ',['Organ','أورجن']],['strings',['Strings','وتريات']],['nylon',['Guitar','جيتار']],['synth',['Synth','سينث']]];
const FAMI={piano:'M3 6h18v12H3zM9 6v7m6-7v7',rhodes:'M13 3 6 13h5l-1 8 8-11h-5z',organ:'M5 20V9m4 11V5m4 15V3m4 17V7M3 20h18',strings:'M5 19 19 5M8 19 19 8M9 8c-4 1-6 5-4 8s6 3 8-1',nylon:'M14 10l6-6M9 9a4 4 0 0 0-3 4 4 4 0 0 0-2 5c2 3 6 2 7-1a4 4 0 0 0 4-4c0-3-4-5-6-4z',synth:'M2 12h3l2-7 4 14 4-14 3 7h4'};
const sndSet=v=>{$('snd').value=v;$('snd').dispatchEvent(new Event('change',{bubbles:true}))};
sndUI=()=>{const v=$('snd').value,i=FAM.findIndex(f=>f[0]===v);$('sFam').textContent=i<0?TR(['Sound off','الصوت مقفول']):`${TR(FAM[i][1])} · ${i+1}/${FAM.length}`;
 $('sPrev').setAttribute('aria-label',TR(['Previous sound','الصوت السابق']));$('sNext').setAttribute('aria-label',TR(['Next sound','الصوت التالي']));
 document.querySelectorAll('#dkB [data-s]').forEach(b=>{b.classList.toggle('on',b.dataset.s===v);b.setAttribute('aria-pressed',b.dataset.s===v)})};
const sndStep=d=>{const i=FAM.findIndex(f=>f[0]===$('snd').value);sndSet(FAM[i<0?0:mod(i+d,FAM.length)][0])};
$('sPrev').onclick=()=>sndStep(-1);$('sNext').onclick=()=>sndStep(1);
const kb2=(k,t,c='',x='')=>`<button type="button" data-k="${k}" class="${c}" ${x}>${t}</button>`;
const PANH={
 snd:()=>FAM.map(([v,n])=>`<div class="fam"><b>${icon(FAMI[v])}${TR(n)}</b><div class="pr"><button type="button" data-s="${v}">${esc([...$('snd').options].find(o=>o.value===v).textContent)}</button></div></div>`).join('')+`<div class="fam"><b>${TR(['Mute','كتم'])}</b><div class="pr"><button type="button" data-s="off">${TR(['Off','من غير صوت'])}</button></div></div><div class="fam"><b>${TR(['No sound?','مفيش صوت؟'])}</b><div class="pr">${kb2('test',TR(['Test sound','جرّب الصوت']))}</div></div><span class="jmsg" id="dkMsg" role="status" style="align-self:center;font-size:14px"></span>`,
 metro:()=>`${kb2('met',DM?TR(['Stop','وقّف']):TR(['Start','ابدأ']),'go',`style="align-self:center;min-width:96px"`)}<div class="pf"><span>${TR(['Tempo','السرعة'])}</span><div class="pr" dir="ltr">${kb2('b-','−','',`aria-label="${TR(['Slower','أبطأ'])}"`)}<output id="dkBpm">${PROG.bpm}</output>${kb2('b+','+','',`aria-label="${TR(['Faster','أسرع'])}"`)}</div></div>
  <label class="pf"><span>${TR(['Meter','الميزان'])}</span><select data-k="meter">${opts(Object.keys(METERS).map(m=>[m,m]),MM.meter)}</select></label><div class="pf"><span>${TR(['Beat','النقرة'])}</span><div class="jdots pr" style="min-height:44px">${MM.acc.map(()=>'<i></i>').join('')}</div></div>
  ${kb2('metro',TR(['Accents & tap tempo','النبر ودوس السرعة']),'',`style="align-self:center"`)}`,
 rec:()=>`${kb2('rec',RC.on?TR(['Stop','وقّف']):TR(['Record','سجّل']),'go',`style="align-self:center;min-width:104px"`)}<b class="rT" dir="ltr" style="align-self:center">${RC.on?clock(ac.currentTime-RC.t0):RC.url?clock(RC.len):'0:00'}</b>${RC.url?`<div class="pr"><audio controls src="${RC.url}"></audio>${kb2('wav',TR(['Save WAV','احفظ WAV']))}${kb2('mid',TR(['Save MIDI','احفظ MIDI']),'',RC.notes.length?'':'disabled')}</div>`:''}<span class="jmsg" id="dkMsg" role="status" style="align-self:center;font-size:14px">${RC.msg||(RC.url||RC.on?'':TR(['Records what you play here, not the microphone. Up to 5 minutes.','بيسجل عزفك هنا، مش المايك. لحد 5 دقايق.']))}</span>`,
 lib:()=>`<div class="lib sgl">${SONGS.map(g=>`<button type="button" data-g="${g.id}"><b>${TR(g.t)}</b><span>${TR(g.c)}</span><small class="lvl l${g.l}">${TR(SGL[g.l])}</small></button>`).join('')}<a href="/web/${isAr()?'ar':'en'}/piano-songs/">${TR(['All songs and sources','كل الأغاني والمصادر'])}</a></div>`};
function panDraw(){if(!PAN||PAN==='key')return;const f=document.activeElement?.closest?.('#dkB [data-k]')?.dataset.k;$('dkB').innerHTML=PANH[PAN]();sndUI();if(f)$('dkB').querySelector(`[data-k="${f}"]`)?.focus({preventScroll:true})}
function setPan(p){PAN=p;document.querySelectorAll('#dock [data-p],#sgL').forEach(b=>b.setAttribute('aria-expanded',b.dataset.p===p));$('pan').hidden=!p;$('opt').hidden=p!=='key';$('dkB').hidden=!p||p==='key';FULL.classList.toggle('dk',!!p);if(p==='key')optLang();else panDraw();$('pan').scrollLeft=0}
$('dock').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)setPan(PAN===b.dataset.p?'':b.dataset.p)});
$('oOk').onclick=()=>panShut();
function panShut(){const b=TAB==='song'&&PAN==='lib'?$('sgL'):document.querySelector(`#dock [data-p="${PAN}"]`);setPan('');b?.focus({preventScroll:true})}
FULL.addEventListener('keydown',e=>{if(e.key==='Escape'&&PAN){e.preventDefault();panShut()}});
// the toolbar metronome shares the engine and settings of the metronome tool; anything else that needs the beat takes it over
dockStop=()=>{if(!DM)return;DM=false;metStop();MET.click=dmClick;$('dMet').classList.remove('mod');panDraw()};
async function dmGo(){if(DM){dockStop();return}pStop();tStop();const run=++RUN,a=audio();await brief(a.resume());if(run!==RUN||MET.on||a.state!=='running')return;
 DM=true;dmClick=MET.click;MET.click=true;$('dMet').classList.add('mod');metStart({beats:MM.acc.length,acc:MM.acc,sub:MM.sub,fail:dockStop,hit(n){document.querySelectorAll('#dkB .jdots i').forEach((d,i)=>d.className=i===n%MM.acc.length?'on':'')}});panDraw()}
$('dkB').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.s){sndSet(b.dataset.s);return}
 if(b.dataset.g){songOpen(b.dataset.g);return}
 const go=id=>{setPan('');T.id=id;openTab('tools')};
 ({test:sndTest,met:dmGo,'b-':()=>setBpm(PROG.bpm-5),'b+':()=>setBpm(PROG.bpm+5),rec:()=>RC.on?recStop():recStart(),wav:()=>TOOLS.rec.act.wav(),mid:()=>TOOLS.rec.act.mid(),metro:()=>go('metro'),
 })[b.dataset.k]?.()};
$('dkB').onchange=e=>{if(e.target.dataset.k==='meter'){const on=DM;dockStop();TOOLS.metro.set.meter(e.target.value);panDraw();if(TAB==='tools')redraw();if(on)dmGo()}};
sndUI();

// ---------- sound check: a fresh output, a short chime, and a plain answer ----------
audioLost=()=>{if(RC.on){RC.msg=TR(['Stopped because the sound output was lost. Your take is here.','وقف عشان مخرج الصوت اتقطع. التسجيل موجود.']);recStop()}RC.mod=null;tStop();dockStop();songLeave();hush()};
let badWhy='';
sndBad=w=>{badWhy=w;const b=$('sndBad');b.hidden=!w;if(!w)return;b.firstElementChild.textContent=TR([(w==='maybe'?'Hear nothing? ':'No sound: ')+'The computer is not giving this page a speaker. Another music program may be holding it (exclusive mode), or the output was unplugged. Close or stop that program, then press the button.',(w==='maybe'?'مش سامع حاجة؟ ':'مفيش صوت: ')+'الكمبيوتر مش مدي الصفحة سماعة. ممكن برنامج مزيكا تاني ماسكها لوحده (exclusive mode)، أو السماعة اتفصلت. اقفل البرنامج ده أو وقّفه، وبعدين دوس الزرار.']);const [t,q]=b.querySelectorAll('button');t.textContent=TR(['Try again','جرّب تاني']);q.textContent=TR(['I can hear it','أنا سامع']);q.hidden=w!=='maybe'};
audioBusy=()=>RC.on||MET.on||SG.run||jTones.size>0;
async function sndTest(){
 const say2=(t,c)=>{if($('dkMsg'))say('dkMsg',t,c)};
 if($('snd').value==='off')sndSet('piano');if(+$('vol').value<5){$('vol').value=80;$('vol').dispatchEvent(new Event('input',{bubbles:true}))}
 audioLost();if(ac&&ac.state!=='closed')await brief(ac.close());acDead=true;const a=audio();say2('…');await brief(a.resume());loadPiano();
 const an=a.createAnalyser(),d=new Float32Array(an.fftSize);outBus.connect(an);let top=0;const t=setInterval(()=>{an.getFloatTimeDomainData(d);for(const x of d)top=Math.max(top,Math.abs(x))},30);
 [60,64,67].forEach((m,i)=>later(()=>tone(m,700),i*180));await new Promise(r=>setTimeout(r,1500));clearInterval(t);if(ac!==a)return;outBus.disconnect(an);
 if(acDead||acSus||a.state!=='running'){if(!acSus)sndBad('lost');say2(TR(['No speaker for this page yet. See the message above the panel.','لسه مفيش سماعة للصفحة. شوف الرسالة.']),'n')}
 else if(top>.001){sndBad('');say2(TR(['The page is playing sound now. Nothing heard? Check that this tab is not muted, and which output the computer uses.','الصفحة بتطلّع صوت دلوقتي. مش سامع؟ اتأكد إن التبويب مش مكتوم، وشوف الكمبيوتر بيطلّع على أنهي سماعة.']),'y')}
 else say2(TR(['The sound did not start. Reload the page and try again.','الصوت ماشتغلش. اعمل تحديث للصفحة وجرّب تاني.']),'n')}
{const [t,q]=$('sndBad').querySelectorAll('button');t.onclick=sndTest;q.onclick=()=>{susOff=true;acSus=false;sndBad('')}}

// ---------- songs: tiles fall onto the real keys. Data in songs.js, every piece from a named public-domain edition. ----------
const SGL={1:['Easy','سهل'],2:['Medium','متوسط'],3:['Hard','صعب']};
const SG={s:null,ns:[],mode:'listen',hand:'',pct:100,pos:0,run:false,n:0,x:{},xk:'',due:'',best:{}};
try{SG.best=JSON.parse(localStorage.getItem('jc-songs'))||{}}catch(e){}
const sgPhone=matchMedia('(orientation:portrait) and (max-width:860px)'),SGI={play:'M8 5v14l11-7z',pause:'M9 5v14M15 5v14',again:'M5 5v5h5M5 10a8 8 0 1 1-1 5',big:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',small:'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'};
const sgQ=()=>SG.s.q*SG.pct/6000,sgLat=()=>Math.min(.3,ac.outputLatency||0); // sgQ: quarter notes a second
const sgPos=()=>SG.run&&!SG.hold?SG.p0+(ac.currentTime-SG.t0-sgLat())*sgQ():SG.pos;
const sgHand=n=>!SG.hand||n.h===SG.hand,sgMine=n=>SG.mode!=='listen'&&sgHand(n)&&!!SG.x[n.m]; // a note whose key is off a phone's two octaves is played by the page
const sgWait=()=>SG.ns.find((n,i)=>i>=SG.mi&&!n.st&&sgMine(n));
function songOpen(id){const s=SONGS.find(x=>x.id===id);if(!s)return;if(TAB!=='song')Object.assign(SG,{flats:useFlats,key0:kb.querySelector('[data-m]')?.dataset.m-KT,left0:$('kbView').scrollLeft});
 songLeave();SG.s=s;SG.hand=sgPhone.matches&&SG.mode!=='listen'?'r':'';SG.ns=[];
 for(const h of ['r','l']){const a=(h==='r'?s.r:s.h).split(',');let t=0;for(let i=0;i<a.length;i+=3){t+=+a[i];SG.ns.push({t:t/48,d:a[i+1]/48,m:+a[i+2],h})}}
 SG.ns.sort((a,b)=>a.t-b.t||a.m-b.m);sgReset(0);setPan('');openTab('song');scrollTo(0,0)}
// tall (default) or with the tabs, toolbar and bigger keys. --sgt is what stands above the tool; CSS gives the tiles the rest
function sgSize(){document.body.classList.toggle('sgf',!SG.small);if(TAB==='song')FULL.style.setProperty('--sgt',(document.fullscreenElement?0:Math.round(FULL.getBoundingClientRect().top+scrollY))+'px')}
addEventListener('resize',sgSize);
function sgReset(p){SG.pos=p;SG.from=p;SG.end=false;SG.hold=false;SG.ns.forEach(n=>n.st=0);SG.mi=SG.si=Math.max(0,SG.ns.findIndex(n=>n.t>=p-.001));Object.assign(SG,{score:0,hit:0,bad:0,row:0,top:0,last:''})}
songTab=()=>{if(!SG.s){openTab('play');return}
 useFlats=!!SG.s.f;$('bAcc').textContent=useFlats?'♭':'♯';redrawKeys();sgSize();SG.xk='';sgKeys();sgFollow(SG.pos);sgUI();sgDraw()};
songLeave=()=>{SG.n++;if(SG.run){SG.pos=Math.max(0,sgPos());SG.run=false;hush();clearInterval(SG.tm)}SG.hold=false;sgDue([]);if(TAB==='song'){view=[];kbIn=true;render();sgUI();sgDraw()}};
{const o=openTab;openTab=function(t,tap){const from=TAB;o(t,tap);if(from==='song'&&TAB!=='song'&&SG.flats!==undefined){useFlats=SG.flats;$('bAcc').textContent=useFlats?'♭':'♯';redrawKeys();if(sgPhone.matches)showKeys(SG.key0+KT,SG.key0+23+KT);else $('kbView').scrollLeft=SG.left0}}}
const sgAcc=()=>SG.hit+SG.bad?Math.round(100*SG.hit/(SG.hit+SG.bad)):0;
function sgUI(){const s=SG.s;if(!s)return;$('sgT').textContent=TR(s.t);$('sgC').textContent=TR(s.c)+' · '+TR(SGL[s.l]);$('sgL').setAttribute('aria-label',TR(['Choose a song. Now: ','اختار أغنية. دلوقتي: '])+TR(s.t));$('sgZ').innerHTML=icon(SG.small?SGI.big:SGI.small);$('sgZ').title=TR(SG.small?['Bigger notes area','مساحة أكبر للنغمات']:['Show the toolbar and bigger keys','أظهر الأدوات ومفاتيح أكبر']);$('sgZ').setAttribute('aria-label',$('sgZ').title);$('sgL').title=TR(['Edition: ','الطبعة: '])+TR(s.src);
 $('sgP').innerHTML=icon(SG.run?SGI.pause:SGI.play)+(SG.run?TR(['Pause','وقّف']):TR(['Play','شغّل']));$('sgR').innerHTML=icon(SGI.again)+`<span class="xt">${TR(['Restart','من الأول'])}</span>`;$('sgR').setAttribute('aria-label',TR(['Restart','من الأول']));
 $('sgM').setAttribute('aria-label',TR(['How to play','طريقة العزف']));$('sgM').innerHTML=[['listen',['Listen','اسمع']],['play',['Play along','اعزف معاها']],['wait',['Wait for me','استناني']]].map(([k,t])=>`<button type="button" data-m2="${k}" class="${k===SG.mode?'on':''}" aria-pressed="${k===SG.mode}">${TR(t)}</button>`).join('');
 $('sgH').innerHTML=opts((sgPhone.matches?[['',['Both','الكل']],['r',['Right','يمين']],['l',['Left','شمال']]]:[['',['Both hands','الإيدين']],['r',['Right hand','اليمين']],['l',['Left hand','الشمال']]]).map(([k,t])=>[k,TR(t)]),SG.hand);$('sgH').setAttribute('aria-label',TR(['Hands','الإيد']));
 $('sgQ').textContent=SG.pct+'%';$('sgD').setAttribute('aria-label',TR(['Slower','أبطأ']));$('sgU').setAttribute('aria-label',TR(['Faster','أسرع']));$('sgX').setAttribute('aria-label',TR(['Close the song','اقفل الأغنية']));$('sgK').setAttribute('aria-label',TR(['Position in the song','المكان في الأغنية']));
 $('sgV').setAttribute('aria-label',TR(['Falling notes for ','النغمات النازلة لـ '])+TR(s.t));sgStat()}
function sgStat(){const b=SG.best[SG.s.id];$('sgS').textContent=SG.mode==='listen'?'':SG.hit+SG.bad?`${TR(['Score','النقط'])} ${SG.score} · ${sgAcc()}%${SG.row>2?' · ×'+SG.row:''}`:b?TR(['Best ','أحسن نتيجة '])+b:TR(['Score 0','النقط 0'])}
// where each key is, read from the piano itself, so tiles always land on their key
function sgKeys(){const r=$('sgV').getBoundingClientRect(),v=$('kbView'),k=[r.width,r.height,v.scrollLeft,kb.firstChild?.firstChild?.dataset.m,kb.clientWidth].join();if(k===SG.xk&&SG.row0===kb.firstChild)return false;
 SG.xk=k;SG.row0=kb.firstChild;SG.due='';SG.x={};kb.querySelectorAll('[data-m]').forEach(e=>{const q=e.getBoundingClientRect();SG.x[e.dataset.m]={x:q.left-r.left,w:q.width,b:e.classList.contains('b'),e}});return true}
function sgFollow(p){const n=SG.ns.filter(n=>n.t+n.d>p&&n.t<p+2&&sgHand(n)).map(n=>n.m);if(!n.length)return;const a=Math.min(...n),z=Math.max(...n);
 if(!sgPhone.matches){if($('kbView').classList.contains('zoomed'))showKeys(a,z);return}
 if(n.every(m=>SG.x[m]))return;const first=Math.min(...Object.keys(SG.x))-KT,c=Math.max(12,Math.ceil((z-KT-23)/12)*12);if(c!==(first<24?12:first)){showKeys(c+KT,c+23+KT);sgKeys()}}
function sgDue(a){const k=a.map(n=>n.h+n.m).join();if(k===SG.due)return;SG.due=k;kb.querySelectorAll('.gr,.gl').forEach(e=>e.classList.remove('gr','gl'));a.forEach(n=>SG.x[n.m]?.e.classList.add('g'+n.h))}
async function sgPlay(){if(SG.run){songLeave();return}
 if(SG.end)sgReset(0);dockStop();tStop();hush();const run=++SG.n,a=audio();loadPiano();loadBank(sndMode);await brief(a.resume());if(run!==SG.n||TAB!=='song')return;
 if(a.state!=='running'||acDead){$('sgS').textContent=TR(['Sound could not start. Press again.','الصوت ماشتغلش. دوس تاني.']);return}
 const lead=SG.pos<.01?-1.6*sgQ():SG.pos;SG.mi=SG.si=SG.ns.findIndex(n=>n.t>=SG.pos-.001);if(SG.mi<0){sgReset(0);SG.mi=SG.si=0}
 SG.p0=lead;SG.t0=ac.currentTime+.05;SG.run=true;SG.tm=setInterval(sgTick,25);sgUI();requestAnimationFrame(sgFrame)}
function sgTick(){if(!SG.run)return;const q=sgQ(),now=ac.currentTime;let p=sgPos();
 if(ac.state!=='running'){songLeave();return}
 sgKeys();sgFollow(p);const w=SG.mode==='wait'?sgWait():null;
 if(w&&p>=w.t){if(!SG.hold){SG.pos=w.t;SG.hold=true}p=w.t}
 else if(SG.hold){SG.p0=SG.pos;SG.t0=now-sgLat();SG.hold=false}
 if(!SG.hold)for(;SG.si<SG.ns.length;SG.si++){const n=SG.ns[SG.si];if(n.t>p+(.16+sgLat())*q||w&&n.t>=w.t)break;
  if(!sgMine(n)&&(SG.mode!=='listen'||sgHand(n)))ahead(n.m,n.h==='r'?.75:.55,SG.t0+(n.t-SG.p0)/q,Math.max(90,n.d/q*940))}
 for(;SG.mi<SG.ns.length&&SG.ns[SG.mi].t<p-.2*q;SG.mi++){const n=SG.ns[SG.mi];if(SG.mode==='play'&&!n.st&&sgMine(n)){n.st=-1;SG.bad++;SG.row=0;sgStat()}}
 const on=SG.ns.filter(n=>n.t<=p+.02&&p<n.t+n.d*.94&&(sgHand(n)||SG.mode!=='listen'));sgDue(on);
 if(SG.mode==='listen'){const v=on.map(n=>n.m).sort((a,b)=>a-b),k=v.join();if(k!==SG.last){SG.last=k;if(v.length)show(v)}}
 if(p>SG.s.len+.3){SG.end=true;SG.pos=SG.s.len;SG.run=false;clearInterval(SG.tm);sgDue([]);view=[];kbIn=true;render();
  if(SG.mode==='play'&&!SG.from&&SG.hit&&!(SG.best[SG.s.id]>=SG.score)){SG.best[SG.s.id]=SG.score;SG.top=1;try{localStorage.setItem('jc-songs',JSON.stringify(SG.best))}catch(e){}}sgUI();sgDraw()}}
songHit=m=>{if(!SG.run||SG.mode==='listen')return;const q=sgQ(),p=sgPos();let n;
 if(SG.mode==='wait'){const w=sgWait();if(!w)return;if(SG.hold||w.t-p<=.45*q)n=SG.ns.find(x=>!x.st&&x.m===m&&Math.abs(x.t-w.t)<.03&&sgMine(x));else if(w.m===m)return}
 else for(const x of SG.ns)if(!x.st&&x.m===m&&Math.abs(x.t-p)<=.2*q&&sgMine(x)&&(!n||Math.abs(x.t-p)<Math.abs(n.t-p)))n=x;
 if(n){n.st=SG.mode==='wait'||Math.abs(n.t-p)<=.08*q?1:2;SG.hit++;SG.row++;SG.score+=n.st===1?100:60}else{SG.bad++;SG.row=0}
 sgStat();if(SG.mode==='wait')sgTick()};
function sgFrame(){if(TAB!=='song'||!SG.run)return;sgDraw();requestAnimationFrame(sgFrame)}
function sgDraw(){const c=$('sgV'),s=SG.s;if(!s||TAB!=='song')return;const w=c.clientWidth,h=c.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(!w||!h)return;if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
 sgKeys();const g=c.getContext('2d'),p=sgPos(),px=h/((h<190?2.2:h<420?3:4)*sgQ());g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 g.fillStyle='#15222b';for(const m in SG.x)if(m%12===0)g.fillRect(Math.round(SG.x[m].x),0,1,h);
 g.textAlign='center';g.textBaseline='alphabetic';
 for(const n of SG.ns){const k=SG.x[n.m];if(!k||n.t>p+h/px+1)continue;const y1=h-(n.t-p)*px,ln=Math.max(7,n.d*px-3),y0=y1-ln;if(y0>h||y1<0)continue;
  const other=!sgHand(n);g.globalAlpha=other?.3:1;g.fillStyle=n.st>0?'#7ff0a8':n.st<0?'#8a4040':n.h==='r'?(k.b?'#1fa99c':'#35d6c6'):(k.b?'#4d78d6':'#7aa7ff');
  g.beginPath();const x=k.x+1,ww=Math.max(4,k.w-2);g.roundRect?g.roundRect(x,y0,ww,ln,Math.min(6,ww/3)):g.rect(x,y0,ww,ln);g.fill();
  if(ww>=13&&ln>=15){g.fillStyle='#04211f';g.font=`700 ${ww>=20?13:10}px Inter,sans-serif`;g.fillText(tbl(n.m%12),x+ww/2,Math.min(h-5,y1-5))}g.globalAlpha=1}
 g.fillStyle=SG.hold?'#f8b94f':'#2b9d95';g.fillRect(0,h-3,w,3);
 if(document.activeElement!==$('sgK')||SG.run)$('sgK').value=Math.round(1000*Math.max(0,p)/s.len);
 const big=SG.end&&SG.mode!=='listen'?[TR(['Finished!','خلصت!']),`${TR(['Score','النقط'])} ${SG.score} · ${sgAcc()}%`+(SG.top?TR([' · new best',' · أحسن نتيجة']):'')]:!SG.run&&!SG.end&&SG.pos<.01?[TR(SG.mode==='listen'?['Press Play and watch the tiles','دوس شغّل وتابع النغمات']:SG.mode==='play'?['Play each tile as it reaches the keys','اعزف كل نغمة أول ما توصل للمفاتيح']:['The song waits until you press the right keys','الأغنية بتستناك لحد ما تدوس المفاتيح الصح'])]:null;
 if(big){const f=Math.max(15,Math.min(26,w/19));g.fillStyle='#070c11d9';g.fillRect(0,h*.42-f*1.5,w,f*(big.length*1.5+1));g.direction=isAr()?'rtl':'ltr';big.forEach((t,i)=>{g.fillStyle=i?'#a5f3ea':'#eef3fa';g.font=`700 ${i?f*.8:f}px Inter,system-ui,sans-serif`;g.fillText(t,w/2,h*.42+i*f*1.4)});g.direction='ltr'}}
$('sgP').onclick=sgPlay;$('sgX').onclick=()=>{setPan('');openTab('play')};$('sgL').onclick=()=>setPan(PAN==='lib'?'':'lib');
$('sgZ').onclick=()=>{SG.small=!SG.small;sgSize();sgUI();sgDraw()};
const sgGo=(p,f)=>{const was=SG.run;songLeave();f?.();sgReset(p);sgKeys();sgFollow(p);sgUI();sgDraw();if(was)sgPlay()};
$('sgR').onclick=()=>sgGo(0);
$('sgM').onclick=e=>{const b=e.target.closest('button');if(b)sgGo(0,()=>{SG.mode=b.dataset.m2;if(sgPhone.matches&&SG.mode!=='listen'&&!SG.hand)SG.hand='r'})};
$('sgH').onchange=e=>{const v=e.target.value;sgGo(0,()=>{SG.hand=v})};
const sgSpeed=d=>{const p=sgPos(),v=Math.max(30,Math.min(150,SG.pct+d));if(SG.run){hush();if(!SG.hold){SG.p0=p;SG.t0=ac.currentTime-sgLat();SG.si=SG.ns.findIndex(n=>n.t>=p);if(SG.si<0)SG.si=SG.ns.length}}SG.pct=v;$('sgQ').textContent=v+'%';sgDraw()};
$('sgD').onclick=()=>sgSpeed(-10);$('sgU').onclick=()=>sgSpeed(10);
$('sgK').onchange=e=>sgGo(e.target.value/1000*SG.s.len);
new ResizeObserver(()=>{if(TAB==='song'&&!SG.run)sgDraw()}).observe($('lane'));$('kbView').addEventListener('scroll',()=>{if(TAB==='song'&&!SG.run)sgDraw()},{passive:true});
// the side menu closes on Escape and on a press outside it
{const m=document.querySelector('.mn');if(m){addEventListener('keydown',e=>{if(e.key==='Escape'&&m.open){m.open=false;m.firstElementChild.focus()}});addEventListener('pointerdown',e=>{if(m.open&&!m.contains(e.target))m.open=false})}}

// ---------- links into the page: every value is checked against the page's own lists ----------
const own=(o,k)=>k!==null&&Object.hasOwn(o,k); // so ?tool=constructor finds nothing
FIRST.forEach((l,i)=>{l.ck=FIRST_X[i].ck}); // the nine first steps get their three checks
deepLink=q=>{
 if(SONGS.some(s=>s.id===q.get('song'))){songOpen(q.get('song'));return}
 const c=parseChord(q.get('chord')),pick=(s,v)=>[...$(s).options].some(o=>o.value===v)&&($(s).value=v,true);
 if(c&&pick('fRoot',c.rn)){F.kind='chord';$('fChord').value=CTYPES.indexOf(c.K);F.inv=Math.max(0,Math.min(3,parseInt(q.get('inv'))||0));openTab('find');return}
 if(q.get('scale')&&own(PAT,q.get('type'))&&pick('fRoot',q.get('scale'))){F.kind='scale';$('fScale').value=q.get('type');openTab('find');return}
 if(q.get('prog')){const k=q.get('key');if(keyOf(k))PB.k=k;if(own(METERS,q.get('meter')))PB.meter=q.get('meter');if(+q.get('bpm'))setBpm(+q.get('bpm'));
  const it=q.get('prog').split(',').slice(0,32).map(s=>{const [n,b]=s.split('*'),x=parseChord(n);return x&&pbItem(x.rn,x.K,Math.max(1,Math.min(16,parseInt(b)||pbBeats())))});if(it.every(Boolean)){PB.it=it;T.id='prog';openTab('tools');return}}
 if(own(TOOLS,q.get('tool'))){T.id=q.get('tool');openTab('tools');return}
 const l=/^([0-5])\.(\d+)$/.exec(q.get('lesson')||'');if(l){const v=+l[1],n=(v?COURSE[v-1].lessons:FIRST).length;openTab('learn');lessonLevel(v,Math.max(0,Math.min(n-1,l[2]-1)));return}
 if(own(PANES,q.get('tab')))openTab(q.get('tab'))};

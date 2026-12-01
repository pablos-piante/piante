/* Piante · diario delle piante
   I dati restano sul telefono (IndexedDB). L'interfaccia può essere aggiornata senza toccarli. */
'use strict';
const VERSION='1.0.0';
const SCHEMA=1;

/* ---------- date ---------- */
const DAY=864e5;
let T0=noon(new Date());
function noon(d){const x=new Date(d);x.setHours(12,0,0,0);return x}
const dt=n=>new Date(T0.getTime()+n*DAY);
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parseYmd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const off=s=>Math.round((parseYmd(s)-T0)/DAY);
const MES=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const MESL=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const GIO=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
const fd=n=>{const d=dt(n);return String(d.getDate()).padStart(2,'0')+' '+MES[d.getMonth()]+(d.getFullYear()!=T0.getFullYear()?' '+String(d.getFullYear()).slice(2):'')};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- archivio dati (IndexedDB) ---------- */
let dbp;
function db(){return dbp||(dbp=new Promise((ok,ko)=>{const r=indexedDB.open('piante',1);
 r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');if(!d.objectStoreNames.contains('photos'))d.createObjectStore('photos')};
 r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}))}
async function tx(store,mode,fn){const d=await db();return new Promise((ok,ko)=>{const t=d.transaction(store,mode),s=t.objectStore(store);let res;const q=fn(s);if(q)q.onsuccess=()=>res=q.result;t.oncomplete=()=>ok(res);t.onerror=t.onabort=()=>ko(t.error)})}
const kvGet=k=>tx('kv','readonly',s=>s.get(k));
const kvPut=(k,v)=>tx('kv','readwrite',s=>s.put(v,k));
const phGet=k=>tx('photos','readonly',s=>s.get(k));
const phPut=(k,v)=>tx('photos','readwrite',s=>s.put(v,k));
const phDel=k=>tx('photos','readwrite',s=>s.delete(k));
const phKeys=()=>tx('photos','readonly',s=>s.getAllKeys());

/* stato in memoria: copia dei dati salvati */
let ST=null;
const clean=s=>JSON.parse(JSON.stringify(s,(k,v)=>k=='d'?undefined:v));
let saving=Promise.resolve();
function save(){const snap=clean(ST);saving=saving.then(()=>kvPut('state',snap)).catch(e=>{console.error(e);toast('Errore nel salvataggio: riprova')});return saving}

/* migrazioni: una funzione per ogni nuova versione dei dati */
const MIG={
 // 2: s => { ...modifica s...; return s },
};
async function migrate(s){if(s.schema>SCHEMA)throw new Error('Dati creati da una versione più nuova dell’app');
 if(s.schema<SCHEMA){await kvPut('state-before-v'+SCHEMA,clean(s));for(let v=s.schema+1;v<=SCHEMA;v++){if(MIG[v])s=MIG[v](s);s.schema=v}}
 return s}

/* ---------- foto ---------- */
const urls=new Map();
async function photoURL(id){if(urls.has(id))return urls.get(id);const b=await phGet(id);if(!b)return '';const u=URL.createObjectURL(b);urls.set(id,u);return u}
function hydrate(root=document){root.querySelectorAll('img[data-ph]').forEach(async im=>{if(im.dataset.done)return;im.dataset.done=1;const u=await photoURL(im.dataset.ph);if(u)im.src=u;else im.closest('.photo')?.remove()})}
const imgRef=(ref,cls='',alt='Foto')=>ref?.startsWith('blob:')?`<img src="${ref}" alt="${alt}" class="${cls}">`:`<img data-ph="${esc(ref)}" alt="${alt}" class="${cls}">`;
/* compressione: lato lungo 1600 px, JPEG qualità 0.82 */
async function compress(file){const u=URL.createObjectURL(file);try{const im=new Image();im.src=u;await im.decode();
 const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.round(im.naturalWidth*k),h=Math.round(im.naturalHeight*k);
 const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);
 return await new Promise(ok=>c.toBlob(b=>ok(b||file),'image/jpeg',.82))}catch(e){return file}finally{URL.revokeObjectURL(u)}}
async function pickPhoto(file){const b=await compress(file);return {blob:b,url:URL.createObjectURL(b)}}
async function storePhoto(blob){const id=uid('ph');await phPut(id,blob);return id}
async function dropPhoto(id){if(!id)return;try{await phDel(id)}catch(e){}if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}}

/* ---------- disegni ---------- */
const DRAW=['monstera','albo','adenia','zebrina','jacklyn','fockea','anthurium','aloe','sansevieria','hedera','orchidea','bonsai'];
const G=(x,y,r,s,inner)=>`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${s})">${inner}</g>`;
const sp=(d,c,w)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
function sprout(){const lf=(x,y,r,s)=>G(x,y,r,s,'<path d="M0 0C-.45-.25-.45-.8 0-1C.45-.8 .45-.25 0 0Z" fill="url(#sg)"/><path d="M0-.05L0-.9" stroke="#a9cf6a" stroke-width=".06" fill="none"/>');
 return '<defs><linearGradient id="sg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3f7a22"/><stop offset="1" stop-color="#7bb23f"/></linearGradient><linearGradient id="pg" x1="0" x2="1"><stop offset="0" stop-color="#e06d31"/><stop offset="1" stop-color="#bf501f"/></linearGradient></defs>'
 +'<ellipse cx="60" cy="125" rx="24" ry="2" fill="rgba(190,90,40,.12)"/>'
 +sp('M60 98C59 86 57 78 60 68','#5d8f2c',2.2)+lf(59.5,80,-62,16)+lf(60.5,74,58,18)+lf(60,68,6,15)
 +'<path d="M43 103.5L46.5 123.5Q47 125 48.5 125H71.5Q73 125 73.5 123.5L77 103.5Z" fill="url(#pg)"/><rect x="40" y="96" width="40" height="8.5" rx="1.6" fill="#e57636"/><rect x="40" y="103" width="40" height="1.6" fill="#b44a1c" opacity=".35"/>'}
const art=p=>p.img?imgRef(p.img,'pimg',''):(p.draw&&DRAW.includes(p.draw))?`<img src="img/${p.draw}.webp" alt="" class="dimg">`:`<svg viewBox="0 0 120 130" aria-hidden="true">${sprout()}</svg>`;

/* ---------- primo avvio: diario vuoto (le piante si aggiungono o si importano da un backup) ---------- */
function seedState(){return {schema:SCHEMA,app:'Piante',plants:[],events:[],meta:{created:ymd(T0),lastBackup:null}}}

/* ---------- calcoli ---------- */
const EVT=['crescita','rinvaso','incidente','caduta foglia','altro'];
const ADJ={umida:2,giusta:0,arida:-2};
const P=()=>ST.plants;
const E=id=>ST.events.filter(x=>x.pid==id);
function stamp(){ST.events.forEach(x=>x.d=off(x.date))}
const ws=id=>E(id).filter(x=>x.k=='w').sort((a,b)=>b.d-a.d);
function stats(id){const w=ws(id),last=w[0],prev=w[1];if(!prev)return {last,prev,iv:null,sugg:null,adj:0,next:null,left:null};const iv=last.d-prev.d,sugg=Math.max(1,iv+(ADJ[last.t]||0)),next=last.d+sugg;return {last,prev,iv,sugg,adj:sugg-iv,next,left:next}}
const ago=n=>n==0?'oggi':n==1?'ieri':n+' giorni fa';
const cat=l=>l==null?'mute':l<=2?'red':l<=4?'orange':l<=6?'green':'grey';
const lt=l=>l==null?'—':l<0?`−${-l}g`:l==0?'oggi':l+'g';
const ltLong=l=>l==null?'da definire':l<0?`in ritardo di ${-l} ${-l==1?'giorno':'giorni'}`:l==0?'oggi':`tra ${l} ${l==1?'giorno':'giorni'}`;
const bkOld=()=>{const b=ST.meta.lastBackup;return !b||off(b)<-30};

/* ---------- stato dell'interfaccia ---------- */
const S={mo:0,all:false,add:null,np:null,ar:null,upd:null};
const cur=()=>P().find(p=>p.id==decodeURIComponent(location.hash.slice(1)));
const act=()=>P().filter(p=>!p.arch);
const WHY=['regalata','buttata','morta'];
const uk=s=>s.left==null?-10000+(s.last?s.last.d+500:0):s.left;

function home(){
 const AP=act(),AR=P().filter(p=>p.arch);
 const rows=AP.map(p=>({p,s:stats(p.id)})).sort((a,b)=>uk(a.s)-uk(b.s));
 const urg=rows.filter(r=>r.s.left!=null&&r.s.left<=2).length,late=rows.filter(r=>r.s.left<0).length;const t=dt(0),lb=ST.meta.lastBackup;
 return `<header class="c"><h1 class="disp">plants <span>journaling</span></h1>
 <div class="mono mute">${GIO[t.getDay()]} ${t.getDate()} ${MESL[t.getMonth()]} ${t.getFullYear()}</div>
 <div class="mono mute" style="margin-top:6px">${AP.length} ${AP.length==1?'pianta':'piante'}</div></header>
 ${S.upd?`<div class="upd"><span class="mono" style="font-size:12px">Nuova versione dell’app pronta</span><button class="mono" data-upd>Aggiorna</button></div>`:''}
 ${AP.length&&bkOld()?`<button class="bkwarn" data-bk><span class="mono" style="color:var(--red)">Promemoria</span><span>${lb?'Ultimo backup più di un mese fa.':'Non hai ancora fatto un backup.'} Tocca per esportare.</span></button>`:''}
 <div class="div mono">Le piante</div>
 ${rows.length?`<div class="grid">${rows.map(({p,s})=>`<button class="pc" data-go="${esc(p.id)}" style="--k:var(--${cat(s.left)})"><span class="bd num"><i class="dot"></i>${lt(s.left)}</span>${art(p)}<div class="nm disp">${esc(p.n)}</div></button>`).join('')}</div>`:'<p class="c" style="margin:0 0 6px">Il diario è vuoto.</p><p class="mono mute c" style="font-size:12px;margin:0">Aggiungi una pianta, oppure riprendi i tuoi dati da un file di backup.</p><div class="more"><button class="pill mono" data-bk>Importa un backup</button></div>'}
 <div class="more"><button class="pill mono" data-newp>+ Aggiungi pianta</button></div>
 <div class="div mono">Il riepilogo</div>
 <div class="cards"><div class="sc"><span class="mono">Da annaffiare entro 2 giorni</span><span class="v num" style="color:var(--red)">${urg}</span><span class="s">ritardi compresi</span></div><div class="sc"><span class="mono">In ritardo</span><span class="v num" style="color:${late?'var(--red)':'var(--mute)'}">${late}</span><span class="s">${late?'data prevista passata':'nessuna'}</span></div></div>
 <div class="legend mono" style="margin-top:18px"><span><i class="dot" style="--k:var(--red)"></i>≤2g o ritardo</span><span><i class="dot" style="--k:var(--orange)"></i>≤4g</span><span><i class="dot" style="--k:var(--green)"></i>≤6g</span><span><i class="dot" style="--k:var(--grey)"></i>oltre</span></div>
 ${AR.length?`<div class="div mono">L'archivio</div>${AR.map(p=>`<button class="rk ar" data-go="${esc(p.id)}"><span class="no num">—</span><span class="nm disp mute">${esc(p.n)}</span><span class="tag" style="justify-self:start">${esc(p.arch.why)}</span><span class="mono mute" style="text-align:right">${fd(off(p.arch.date))}</span></button>`).join('')}`:''}
 <div class="div mono">Il backup</div>
 <div class="sc wide" style="padding:16px"><span class="mono" style="min-height:0">Ultimo backup</span><span class="v num" style="font-size:32px;color:${bkOld()?'var(--red)':'var(--ink)'}">${lb?fd(off(lb)).toUpperCase():'MAI'}</span><button class="pill mono" style="margin-top:12px" data-bk>Esporta o importa</button></div>
 <p class="foot mono ver">Piante · versione ${VERSION}</p>`;
}

function calLimits(p){const all=E(p.id);let first=T0;all.forEach(x=>{const d=parseYmd(x.date);if(d<first)first=d});return -((T0.getFullYear()-first.getFullYear())*12+T0.getMonth()-first.getMonth())}
function calendar(p,s){
 const base=dt(0),first=new Date(base.getFullYear(),base.getMonth()+S.mo,1,12),Y=first.getFullYear(),M=first.getMonth();
 const n=new Date(Y,M+1,0).getDate(),lead=(first.getDay()+6)%7;let c='';const ev=E(p.id),min=calLimits(p);
 for(let i=0;i<lead;i++)c+='<span></span>';
 for(let g=1;g<=n;g++){const o=Math.round((new Date(Y,M,g,12)-T0)/DAY);const es=ev.filter(x=>x.d==o);
  const cl=['dy'];if(es.some(x=>x.k=='w'))cl.push('w');if(es.some(x=>x.k=='e'))cl.push('e');if(es.some(x=>x.fert))cl.push('f');if(o==s.next&&o>0)cl.push('nx');if(o==0)cl.push('td');if(o>0&&!cl.includes('nx'))cl.push('fu');
  c+=es.length?`<button class="${cl.join(' ')}" data-day="${o}" aria-label="${g} ${MESL[M]}">${g}</button>`:`<span class="${cl.join(' ')}">${g}</span>`}
 return `<div class="cal"><div class="calh"><button class="arr" data-mo="-1" ${S.mo<=min?'disabled':''} aria-label="Mese precedente">${CH(-1)}</button><div class="c"><span class="disp">${MESL[M]}</span> <span class="mono mute">${Y}</span></div><button class="arr" data-mo="1" ${S.mo>=1?'disabled':''} aria-label="Mese successivo">${CH(1)}</button></div>
 <div class="wk mono">${['L','M','M','G','V','S','D'].map(x=>`<span>${x}</span>`).join('')}</div><div class="days">${c}</div>
 <div class="calk mono"><span><i class="ring" style="--k:var(--blue)"></i>Annaffiatura</span><span><i class="ring" style="--k:var(--orange)"></i>Evento</span><span><i class="dot" style="--k:var(--green)"></i>Concime</span><span><i class="ring ds" style="--k:var(--blue)"></i>Prevista</span></div></div>`;
}
const CH=d=>`<svg width="16" height="16" viewBox="0 0 16 16"><path d="${d<0?'M10 3L5 8l5 5':'M6 3l5 5-5 5'}" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>`;

function history(p){
 const w=ws(p.id);const iv=new Map(w.map((x,i)=>[x,w[i+1]?x.d-w[i+1].d:null]));const ev=E(p.id);
 if(!ev.length)return '<p class="mono mute c" style="font-size:12px">Ancora niente. Usa + in alto per la prima annaffiatura.</p>';
 const all=[...ev].sort((a,b)=>b.d-a.d||(a.k=='w'?-1:1));const mx=Math.max(1,...[...iv.values()].filter(Boolean));
 const list=S.all?all:all.slice(0,6);
 return list.map(x=>x.k=='w'?`<button class="hr" data-day="${x.d}"><span class="mono mute">${fd(x.d)}</span><span class="t disp">annaffiatura ${x.t?`<span class="tag">${esc(x.t)}</span>`:''}${x.fert?'<span class="tag" style="color:var(--green)">concime</span>':''}${x.ph?'<span class="tag">foto</span>':''}</span><span class="v num">${iv.get(x)?iv.get(x)+'g':''}</span>${iv.get(x)?`<span class="x bar" style="--k:var(--blue)"><i style="width:${iv.get(x)/mx*100}%"></i></span>`:''}${x.note?`<span class="x n1">${esc(x.note)}</span>`:''}</button>`
 :`<button class="hr" data-day="${x.d}"><span class="mono mute">${fd(x.d)}</span><span class="t disp" style="color:var(--orange)"><i class="dot" style="--k:var(--orange)"></i><span style="color:var(--ink)">${esc(x.t)}</span>${x.vaso?`<span class="tag">Ø ${esc(x.vaso)} cm</span>`:''}${x.ph?'<span class="tag">foto</span>':''}</span><span></span>${x.note?`<span class="x n1">${esc(x.note)}</span>`:''}</button>`).join('')
 +(all.length>6?`<div class="more"><button class="pill mono" data-all>${S.all?'Mostra meno':'Vedi tutto · '+all.length}</button></div>`:'');
}

const TK=[['Livello di cura','cura'],['Luce','luce'],['Acqua','acqua'],['Terriccio','terra'],['Umidità','umid'],['Tossicità','tox']];
const SC=['#6b4a2f','#c9a27a','#e9e6dc','#a65a2e','#8f8f86','#3a2f28','#b9b07a','#5d7a4a'];
const vaso=p=>{const r=E(p.id).filter(x=>x.t=='rinvaso'&&x.vaso).sort((a,b)=>b.d-a.d)[0];return r?r.vaso:p.vaso};
function subst(p){const vs=vaso(p),v=`<p class="mono mute" style="font-size:12px;margin:14px 0 0">Vaso attuale · ${vs?'Ø '+esc(vs)+' cm':'diametro non indicato'}</p>`;
 if(!p.sub||!p.sub.length)return '<p class="mute" style="margin:0">Indefinito</p>'+v;
 const tot=p.sub.reduce((a,c)=>a+(+c.p||0),0)||1;
 return `<div class="sbar">${p.sub.map((c,i)=>`<i style="width:${(+c.p||0)/tot*100}%;background:${SC[i%SC.length]}"></i>`).join('')}</div><ul class="sub">${p.sub.map((c,i)=>`<li><i class="sw" style="background:${SC[i%SC.length]}"></i><span>${esc(c.n)}</span><span class="num">${+c.p||0}%</span></li>`).join('')}</ul>`+v}
function plant(p){
 const s=stats(p.id),k=cat(s.left),nd=s.next==null?null:dt(s.next),i=P().indexOf(p),L=s.last,no='<span class="v num mute">—</span>';
 return `<div class="nav"><button class="back mono" data-back>${CH(-1)} Piante</button>${p.arch?'<span></span>':'<button class="plus" data-add aria-label="Aggiungi annaffiatura o evento"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M11 2v18M2 11h18" stroke="currentColor" stroke-width="2.2"/></svg></button>'}</div>
 <section class="hero c" style="--k:var(--${k})"><div class="mono mute">N. ${String(i+1).padStart(2,'0')} di ${P().length}${p.lat?' · '+esc(p.lat):''}</div>
 <h1 class="disp">${esc(p.n.toLowerCase())}</h1><div class="mono mute">Con me dal ${p.da?esc(p.da):'—'}</div>
 <div class="circ" ${p.arch?'style="--k:var(--mute);filter:grayscale(1)"':''}>${art(p)}</div>${p.arch?`<div class="status mono">Archiviata · ${esc(p.arch.why)} · ${fd(off(p.arch.date))}</div><div class="more" style="margin-top:10px"><button class="ghost mono" data-unarch>Ripristina</button></div>`:`<div class="status mono"><i class="dot"></i>${s.left==null?(L?'Serve ancora una annaffiatura':'Nessuna annaffiatura ancora'):'Annaffiare '+ltLong(s.left)}</div>`}</section>
 <div class="div mono">La scheda</div>
 <div class="tech">${TK.map(([l,k])=>`<div><span class="mono tl">${l}</span><span class="tv${p[k]?'':' mute'}">${p[k]?esc(p[k]):'da scrivere'}</span></div>`).join('')}</div>
 <span class="mono tl" style="margin-bottom:10px">Descrizione</span>
 ${p.desc?p.desc.split(/\n+/).map(t=>`<p class="desc">${esc(t)}</p>`).join(''):'<p class="desc mute">Descrizione da scrivere.</p>'}
 ${p.arch?'':'<div class="more" style="margin-top:6px"><button class="chip mono" data-edit>✎ Modifica scheda</button></div>'}
 <div class="div mono">Il substrato</div>${subst(p)}
 <div class="div mono">Il calendario</div>${calendar(p,s)}
 <div class="div mono">Le annaffiature</div>
 <div class="cards">
 <div class="sc"><span class="mono">Ultima annaffiatura</span>${L?`<span class="v num">${fd(L.d).toUpperCase()}</span><span class="s">${ago(-L.d)}${L.t?' · terra '+esc(L.t):''}</span>`:no}</div>
 <div class="sc"><span class="mono">Intervallo annaffiatura precedente</span>${s.iv==null?no:`<span class="v num">${s.iv}g</span><span class="s">dal ${fd(s.prev.d)} al ${fd(L.d)}</span>`}</div>
 <div class="sc"><span class="mono">Prossimo intervallo suggerito</span>${s.sugg==null?no:`<span class="v num" style="color:var(--blue)">${s.sugg}g</span><span class="s">${s.adj==0?'uguale al precedente':(s.adj>0?'+':'−')+Math.abs(s.adj)+'g sul precedente'}</span>`}</div>
 <div class="sc"><span class="mono">Prossima annaffiatura tra</span>${nd?`<span class="v num" style="color:var(--${k})">${s.left<0?'−'+(-s.left)+'g':s.left==0?'OGGI':s.left+'g'}</span><span class="s">${GIO[nd.getDay()]} ${nd.getDate()} ${MES[nd.getMonth()]}</span>`:no+`<span class="s">${L?'dopo la prossima annaffiatura':'dopo due annaffiature'}</span>`}</div>
 ${(()=>{const c=E(p.id).filter(x=>x.fert).sort((a,b)=>b.d-a.d)[0];return `<div class="sc wide"><span class="mono">Ultima concimazione</span>${c?`<span class="v num" style="color:var(--green)">${fd(c.d).toUpperCase()}</span><span class="s">${ago(-c.d)}</span>`:no+'<span class="s">nessuna ancora</span>'}</div>`})()}</div>
 <div class="div mono">Lo storico</div>${history(p)}
 ${p.arch?'':'<div class="more" style="margin-top:36px"><button class="ghost mono" data-arch>Archivia pianta</button></div>'}`;
}

function render(){if(!ST)return;stamp();const p=cur();$('app').innerHTML=p?plant(p):home();document.title=p?p.n+' · Piante':'Piante';hydrate($('app'))}

/* ---------- foglio in basso ---------- */
const photo=x=>x.ph?`<div class="photo">${imgRef(x.ph)}<div class="mono">Foto · ${fd(x.d)}</div></div>`:'';
function openSheet(h,keep){$('toast').hidden=true;const sc=$('sheet').scrollTop;$('sheet').innerHTML=h;$('ov').hidden=false;document.body.style.overflow='hidden';$('sheet').scrollTop=keep?sc:0;hydrate($('sheet'))}
function closeSheet(){if(S.add?.blobUrl)URL.revokeObjectURL(S.add.blobUrl);if(S.np?.blobUrl)URL.revokeObjectURL(S.np.blobUrl);$('ov').hidden=true;S.add=null;S.np=null;S.ar=null;document.body.style.overflow=''}
function openDay(o){const p=cur();const es=E(p.id).filter(x=>x.d==o).sort(a=>a.k=='w'?-1:1);S.dayEs=es;S.dayOff=o;const w=ws(p.id);const d=dt(o);
 if(!es.length){closeSheet();return}
 openSheet(`<div class="mono mute">${GIO[d.getDay()]} ${d.getDate()} ${MESL[d.getMonth()]} ${d.getFullYear()}</div>`+es.map((x,i)=>{let sub='';if(x.k=='w'){const j=w.indexOf(x);if(w[j+1])sub=`<div class="mono mute">${x.d-w[j+1].d} giorni dopo la precedente</div>`}
 return `<div class="ent"><h3><span class="disp" style="font-size:34px;${x.k=='e'?'color:var(--orange)':'color:var(--blue)'}">${esc(x.k=='w'?'annaffiatura':x.t)}</span>${x.fert?'<span class="tag" style="color:var(--green)">con concime</span>':''}${x.k=='w'&&x.t?`<span class="tag">terra ${esc(x.t)}</span>`:''}</h3>${sub}${x.vaso?`<div class="mono mute">Nuovo vaso · Ø ${esc(x.vaso)} cm</div>`:''}${photo(x)}<p>${x.note?esc(x.note):'<span class="mono mute">Nessuna nota</span>'}</p>${p.arch?'':`<div class="eacts"><button class="ghost mono" data-ee="${i}">Modifica</button><button class="ghost mono" style="color:var(--red)" data-ed="${i}">Elimina</button></div>`}</div>`}).join('')+`<div class="acts"><span></span><button class="pill mono" data-close>Chiudi</button></div>`)}
const WI={umida:'Terra ancora bagnata: era presto. Allungo il prossimo intervallo di 2 giorni.',giusta:'Asciutta in superficie: momento giusto. Intervallo invariato.',arida:'Secca anche in profondità: era tardi. Accorcio il prossimo intervallo di 2 giorni.'};
function rAdd(keep){const a=S.add,p=cur(),t=dt(0),today=`Oggi, ${t.getDate()} ${MES[t.getMonth()]}`;let h;
 if(!a.kind)h=`<div class="mono mute">${esc(p.n)} · ${today}</div><h3 class="disp">aggiungi</h3><div class="two">
  <button class="big" data-kind="w"><svg width="34" height="40" viewBox="0 0 34 40"><path d="M17 3C11 13 5 20 5 27a12 12 0 0 0 24 0c0-7-6-14-12-24Z" fill="var(--blue)"/></svg><b class="disp">annaffiatura</b><span class="mono mute" style="font-size:12px">Umida · giusta · arida</span></button>
  <button class="big" data-kind="e"><svg width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="none" stroke="var(--orange)" stroke-width="3"/><circle cx="20" cy="20" r="6" fill="var(--orange)"/></svg><b class="disp">evento</b><span class="mono mute" style="font-size:12px">Rinvaso, crescita…</span></button></div>
  <div class="acts"><button class="ghost mono" data-close>Annulla</button></div>`;
 else{const w=a.kind=='w',ph=a.blobUrl||a.ph;
  h=`<div class="mono mute">${esc(p.n)}</div>${a.ref?'<div class="mono" style="color:var(--blue);margin-top:4px">Modifica</div>':''}<h3 class="disp">${w?'com’era la terra?':'che evento?'}</h3><span class="lbl mono" style="margin-top:-4px">Data</span><input class="fld" type="date" id="dt" value="${esc(a.date)}" max="${ymd(T0)}" style="margin-bottom:18px">`+
  (w?['umida','giusta','arida'].map(x=>`<button class="opt ${a.type==x?'on':''}" data-type="${x}"><span class="disp">${x}</span><span class="mono" style="color:var(--blue)">${ADJ[x]>0?'+2g':ADJ[x]<0?'−2g':'='}</span><small>${WI[x]}</small></button>`).join('')+`<span class="lbl mono">Concime</span><button class="opt ${a.fert?'on':''}" data-fert><span class="disp">con concime</span><span class="mono" style="color:var(--green)">${a.fert?'✓ SÌ':'NO'}</span><small>Acqua fertilizzata: aggiorna anche l’ultima concimazione.</small></button>`
   :`<div class="chips">${EVT.map(x=>`<button class="chip mono ${a.type==x?'on':''}" data-type="${x}">${x}</button>`).join('')}</div>`+(a.type=='rinvaso'?`<span class="lbl mono">Diametro nuovo vaso · cm</span><input class="fld" id="vs" type="number" inputmode="numeric" min="1" value="${esc(a.vaso||'')}" placeholder="Es. 20">`:''))+
  `<span class="lbl mono">Foto · facoltativa</span><label class="phf">${ph?imgRef(ph,'','Anteprima foto'):`<span class="mono mute">${a.busy?'Preparo la foto…':'+ Aggiungi foto'}</span>`}<input type="file" accept="image/*" class="vh" id="phin"></label>${ph?'<div class="more" style="margin-top:4px"><button class="ghost mono" data-phx>Togli foto</button></div>':''}
  <span class="lbl mono">Nota · facoltativa</span><textarea id="nt" placeholder="Scrivi qualcosa, se vuoi">${esc(a.note)}</textarea>
  <div class="acts">${a.ref?'<button class="ghost mono" data-close>Annulla</button>':'<button class="ghost mono" data-kind="">← Indietro</button>'}<button class="pill mono" data-ok ${(a.type||(a.ref&&w))&&!a.busy?'':'disabled'}>${a.ref?'Salva':'Conferma'}</button></div>`}
 openSheet(h,keep);
 const f=$('phin');if(f)f.onchange=async()=>{const file=f.files[0];if(!file)return;a.busy=1;rAdd(1);const r=await pickPhoto(file);if(S.add!==a){URL.revokeObjectURL(r.url);return}if(a.blobUrl)URL.revokeObjectURL(a.blobUrl);a.blob=r.blob;a.blobUrl=r.url;a.busy=0;rAdd(1)};
 const n=$('nt');if(n)n.oninput=()=>a.note=n.value;
 const vs=$('vs');if(vs)vs.oninput=()=>a.vaso=vs.value;
 const dte=$('dt');if(dte)dte.oninput=dte.onchange=()=>a.date=dte.value;
}
async function confirmAdd(){const a=S.add,p=cur();let date=a.date&&/^\d{4}-\d\d-\d\d$/.test(a.date)?a.date:ymd(T0);if(off(date)>0)date=ymd(T0);
 let ph=a.ph||'';const old=a.ref?a.ref.ph:'';
 if(a.blob)ph=await storePhoto(a.blob);
 const v={date,fert:a.kind=='w'&&!!a.fert,t:a.type||'',note:(a.note||'').trim(),ph,vaso:a.type=='rinvaso'&&+a.vaso>0?String(+a.vaso):''};
 if(old&&old!==ph)dropPhoto(old);
 if(a.ref){Object.assign(a.ref,v);closeSheet();save();render();toast('Modifica salvata');return}
 const x={id:uid('e'),pid:p.id,k:a.kind,...v};
 if(x.k=='w'){ST.events.filter(y=>y.pid==p.id&&y.k=='w'&&y.date==date).forEach(y=>dropPhoto(y.ph));ST.events=ST.events.filter(y=>!(y.pid==p.id&&y.k=='w'&&y.date==date))}
 ST.events.push(x);closeSheet();S.mo=0;save();render();
 if(x.k=='w'){const s=stats(p.id);toast(s.sugg==null?'Annaffiatura salvata · dalla prossima calcolo l’intervallo':`Annaffiatura salvata · prossima ${ltLong(s.left)}`)}else toast(`Evento salvato · ${x.t}`)}
const F=(lab,k,a,ph,ta)=>`<span class="lbl mono">${lab}</span>${ta?`<textarea class="fld" data-f="${k}" rows="${ta}" placeholder="${ph}">${esc(a[k]||'')}</textarea>`:`<input class="fld" data-f="${k}" value="${esc(a[k]||'')}" placeholder="${ph}" autocomplete="off">`}`;
function rForm(keep){const a=S.np,isNew=!a.id;
 openSheet(`<div class="mono mute">${isNew?'Nuova pianta':esc(a.n)}</div><h3 class="disp">${isNew?'aggiungi pianta':'modifica scheda'}</h3>
 ${F('Nome','n',a,'Es. Monstera del salotto')}${F('Specie · facoltativa','lat',a,'Es. Monstera deliciosa')}${F('Con me dal','da',a,'Es. marzo 2024')}
 ${isNew?`<span class="lbl mono">Foto di partenza · facoltativa</span><label class="phf">${a.blobUrl?imgRef(a.blobUrl,'','Anteprima foto'):`<span class="mono mute">${a.busy?'Preparo la foto…':'+ Aggiungi foto'}</span>`}<input type="file" accept="image/*" class="vh" id="np-f"></label>
 <p class="mono mute" style="font-size:12px;margin:6px 0 0">Finisce nello storico come primo giorno del diario</p>
 <span class="lbl mono">Ultima annaffiatura · facoltativa</span><input class="fld" type="date" data-f="lw" value="${esc(a.lw||'')}" max="${ymd(T0)}">
 <p class="mono mute" style="font-size:12px;margin:6px 0 0">Così il diario parte già con un dato</p>`:''}
 <div class="div mono" style="margin:30px 0 0">La scheda</div>
 ${TK.map(([l,k])=>F(l,k,a,'')).join('')}${F('Descrizione','desc',a,'Origine, habitat, curiosità',6)}
 <div class="div mono" style="margin:30px 0 0">Il substrato</div>
 <label class="chk mono"><input type="checkbox" id="sub-ind" ${a.subInd?'checked':''}> Indefinito</label>
 ${a.subInd?'':a.sub.map((c,i)=>`<div class="srow"><input class="fld" data-si="${i}" data-sk="n" value="${esc(c.n)}" placeholder="Es. pomice" autocomplete="off"><input class="fld" type="number" inputmode="numeric" min="0" max="100" data-si="${i}" data-sk="p" value="${esc(c.p)}"><span class="mono">%</span><button class="ghost" data-subdel="${i}" aria-label="Togli componente">×</button></div>`).join('')+`<div class="srow-f"><button class="ghost mono" data-subadd>+ Componente</button><span class="mono mute" id="sub-tot"></span></div>`}
 ${F('Vaso attuale · diametro in cm','vaso',a,'Es. 18')}
 <div class="acts"><button class="ghost mono" data-close>Annulla</button><button class="pill mono" data-npok ${a.n.trim()&&!a.busy?'':'disabled'}>${isNew?'Conferma':'Salva'}</button></div>`,keep);
 const tt=()=>{const e=$('sub-tot');if(e){const t=a.sub.reduce((x,c)=>x+(+c.p||0),0);e.textContent='Totale '+t+'%';e.style.color=t==100?'':'var(--red)'}};tt();
 document.querySelectorAll('[data-si]').forEach(el=>el.oninput=()=>{a.sub[+el.dataset.si][el.dataset.sk]=el.value;tt()});
 $('sub-ind').onchange=e=>{a.subInd=e.target.checked;rForm(1)};
 const ok=document.querySelector('[data-npok]');
 document.querySelectorAll('[data-f]').forEach(el=>el.oninput=el.onchange=()=>{a[el.dataset.f]=el.value;if(el.dataset.f=='n')ok.disabled=!a.n.trim()||!!a.busy});
 const f=$('np-f');if(f)f.onchange=async e=>{const file=e.target.files[0];if(!file)return;a.busy=1;rForm(1);const r=await pickPhoto(file);if(S.np!==a){URL.revokeObjectURL(r.url);return}if(a.blobUrl)URL.revokeObjectURL(a.blobUrl);a.blob=r.blob;a.blobUrl=r.url;a.busy=0;rForm(1)}}
async function savePlant(){const a=S.np,t=dt(0),T=k=>(a[k]||'').trim();const v={n:T('n'),lat:T('lat'),da:T('da')||MESL[t.getMonth()]+' '+t.getFullYear(),desc:T('desc'),cura:T('cura'),luce:T('luce'),acqua:T('acqua'),terra:T('terra'),umid:T('umid'),tox:T('tox'),vaso:T('vaso')};
 const sb=a.subInd?[]:a.sub.filter(c=>(c.n||'').trim()).map(c=>({n:c.n.trim(),p:+c.p||0}));v.sub=sb.length?sb:null;
 if(a.id){Object.assign(P().find(p=>p.id==a.id),v);closeSheet();save();render();toast('Scheda salvata');return}
 const p={id:uid('p'),draw:'',img:'',arch:null,...v};
 if(a.blob){const id=await storePhoto(a.blob);p.img=id;ST.events.push({id:uid('e'),pid:p.id,date:ymd(T0),k:'e',t:'inizio diario',fert:false,note:'Foto di partenza.',ph:id,vaso:''})}
 if(a.lw&&/^\d{4}-\d\d-\d\d$/.test(a.lw)&&off(a.lw)<=0)ST.events.push({id:uid('e'),pid:p.id,date:a.lw,k:'w',t:'',fert:false,note:'Inserita quando hai aggiunto la pianta.',ph:'',vaso:''});
 ST.plants.push(p);closeSheet();save();location.hash=p.id;toast('Pianta aggiunta')}
function rArch(){const a=S.ar,p=cur();
 openSheet(`<div class="mono mute">${esc(p.n)}</div><h3 class="disp">archivia</h3><p style="margin:-6px 0 16px" class="mute">La pianta esce dalla home. Lo storico resta, e puoi ripristinarla.</p><div class="chips">${WHY.map(x=>`<button class="chip mono ${a.why==x?'on':''}" data-why="${x}">${x}</button>`).join('')}</div>
 <span class="lbl mono">Nota · facoltativa</span><textarea id="ar-n" placeholder="Es. regalata a mia sorella">${esc(a.note)}</textarea>
 <div class="acts"><button class="ghost mono" data-close>Annulla</button><button class="pill mono" data-arok ${a.why?'':'disabled'}>Archivia</button></div>`);
 $('ar-n').oninput=e=>a.note=e.target.value}
function archive(){const a=S.ar,p=cur();p.arch={why:a.why,date:ymd(T0)};ST.events.push({id:uid('e'),pid:p.id,date:ymd(T0),k:'e',t:'archiviata · '+a.why,fert:false,note:a.note.trim(),ph:'',vaso:''});closeSheet();save();location.hash='';toast(`${p.n} archiviata · ${a.why}`)}

/* ---------- backup: esporta e importa ---------- */
function openBackup(){const lb=ST.meta.lastBackup;openSheet(`<div class="mono mute">Ultimo backup · ${lb?fd(off(lb)):'mai'}</div><h3 class="disp">backup</h3>
 <p style="margin:0 0 14px">Esporta crea un unico file con tutte le piante, gli eventi, le note e le foto. Salvalo su iCloud Drive: tocca <b>Salva su File</b> e scegli iCloud Drive. Se cambi o perdi il telefono, con Importa riprendi tutto da quel file.</p>
 <p class="mono mute" style="font-size:12px;margin:0 0 18px">Formato standard e leggibile (JSON): puoi usarlo anche in altre app.</p>
 <div class="two"><button class="big" data-exp><b class="disp">esporta</b><span class="mono mute" style="font-size:12px">Crea il file</span></button><label class="big" style="cursor:pointer"><b class="disp">importa</b><span class="mono mute" style="font-size:12px">Da un file</span><input type="file" accept=".json,application/json" class="vh" id="impf"></label></div>
 <div class="acts"><span></span><button class="ghost mono" data-close>Chiudi</button></div>`);
 $('impf').onchange=e=>{const f=e.target.files[0];if(f)readImport(f)}}
const b64=blob=>new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>ko(r.error);r.readAsDataURL(blob)});
async function exportData(){toast('Preparo il file…');
 const used=new Set([...ST.plants.map(p=>p.img),...ST.events.map(x=>x.ph)].filter(Boolean)),photos={};
 for(const id of used){const b=await phGet(id);if(b)photos[id]=await b64(b)}
 const data={app:'Piante',schema:SCHEMA,version:VERSION,exportedAt:new Date().toISOString(),...clean(ST),photos};
 const name=`piante-backup-${ymd(T0)}.json`,file=new File([JSON.stringify(data)],name,{type:'application/json'});
 try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name})}
  else{const u=URL.createObjectURL(file),l=document.createElement('a');l.href=u;l.download=name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
  ST.meta.lastBackup=ymd(T0);await save();closeSheet();render();toast('Backup creato')}
 catch(e){if(e.name=='AbortError'){toast('Backup annullato');return}console.error(e);toast('Backup non riuscito')}}
async function readImport(f){let d;try{d=JSON.parse(await f.text())}catch(e){toast('File non valido');return}
 if(!d||d.app!=='Piante'||!Array.isArray(d.plants)||!Array.isArray(d.events)){toast('Questo file non è un backup di Piante');return}
 if(d.schema>SCHEMA){toast('Backup di una versione più nuova: aggiorna prima l’app');return}
 S.imp=d;const ex=d.exportedAt?new Date(d.exportedAt):null;
 openSheet(`<div class="mono mute">Importa</div><h3 class="disp">sostituire i dati?</h3><p style="margin:0 0 10px">Il file contiene ${d.plants.length} piante, ${d.events.length} voci di storico e ${Object.keys(d.photos||{}).length} foto${ex?`, salvate il ${ex.getDate()} ${MESL[ex.getMonth()]} ${ex.getFullYear()}`:''}.</p><p style="margin:0">I dati attuali sul telefono verranno sostituiti da quelli del file.</p>
 <div class="acts"><button class="ghost mono" data-close>Annulla</button><button class="pill mono" data-impok>Importa</button></div>`)}
async function doImport(){const d=S.imp;if(!d)return;try{
  await kvPut('state-before-import',clean(ST));
  for(const [id,u] of Object.entries(d.photos||{})){const b=await (await fetch(u)).blob();await phPut(id,b)}
  let s={schema:d.schema||1,app:'Piante',plants:d.plants,events:d.events,meta:{...(d.meta||{}),lastBackup:d.meta?.lastBackup||null}};
  s=await migrate(s);ST=s;await save();urls.forEach(u=>URL.revokeObjectURL(u));urls.clear();S.imp=null;closeSheet();location.hash='';render();toast('Dati importati')}
 catch(e){console.error(e);toast('Importazione non riuscita: i dati di prima sono intatti')}}

let tt;function toast(m){const e=$('toast');e.textContent=m;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,2600)}

document.addEventListener('click',ev=>{const b=ev.target.closest('button,#ov');if(!b||!ST)return;
 if(b.id=='ov'){if(ev.target.id=='ov')closeSheet();return}
 const d=b.dataset;
 if('go' in d){location.hash=d.go}
 else if('back' in d){location.hash=''}
 else if('arch' in d){S.ar={why:'',note:''};rArch()}
 else if('why' in d){S.ar.why=d.why;rArch()}
 else if('arok' in d){archive()}
 else if('unarch' in d){const p=cur();p.arch=null;ST.events.push({id:uid('e'),pid:p.id,date:ymd(T0),k:'e',t:'ripristinata',fert:false,note:'',ph:'',vaso:''});save();render();toast('Pianta ripristinata')}
 else if('newp' in d){const t=dt(0);S.np={n:'',lat:'',da:MESL[t.getMonth()]+' '+t.getFullYear(),lw:'',sub:[{n:'',p:''}],subInd:false,vaso:''};rForm()}
 else if('edit' in d){const p=cur();S.np={...p,sub:p.sub?p.sub.map(c=>({...c})):[{n:'',p:''}],subInd:!p.sub};rForm()}
 else if('subadd' in d){S.np.sub.push({n:'',p:''});rForm(1)}
 else if('subdel' in d){S.np.sub.splice(+d.subdel,1);if(!S.np.sub.length)S.np.sub.push({n:'',p:''});rForm(1)}
 else if('npok' in d){b.disabled=true;savePlant()}
 else if('ee' in d){const x=S.dayEs[+d.ee];S.add={kind:x.k,fert:!!x.fert,type:x.t,note:x.note||'',ph:x.ph||'',vaso:x.vaso||'',ref:x,date:x.date};rAdd()}
 else if('ed' in d){const x=S.dayEs[+d.ed],nm=x.k=='w'?'annaffiatura':x.t;openSheet(`<div class="mono mute">${fd(x.d)}</div><h3 class="disp">eliminare?</h3><p style="margin:0">${esc(nm.charAt(0).toUpperCase()+nm.slice(1))} del ${fd(x.d)}. ${x.k=='w'?'Gli intervalli e la previsione verranno ricalcolati.':''} Non si può annullare.</p><div class="acts"><button class="ghost mono" data-day="${S.dayOff}">Annulla</button><button class="pill mono" style="background:var(--red);color:#fff" data-edok="${d.ed}">Elimina</button></div>`)}
 else if('edok' in d){const x=S.dayEs[+d.edok];ST.events=ST.events.filter(y=>y!==x);dropPhoto(x.ph);closeSheet();save();render();toast('Eliminato · dati ricalcolati')}
 else if('fert' in d){S.add.fert=!S.add.fert;rAdd(1)}
 else if('phx' in d){const a=S.add;if(a.blobUrl)URL.revokeObjectURL(a.blobUrl);a.blob=null;a.blobUrl='';a.ph='';rAdd(1)}
 else if('add' in d){S.add={kind:'',type:'',note:'',ph:'',date:ymd(T0)};rAdd()}
 else if('bk' in d){openBackup()}
 else if('exp' in d){exportData()}
 else if('impok' in d){b.disabled=true;doImport()}
 else if('kind' in d){S.add.kind=d.kind;S.add.type='';rAdd()}
 else if('type' in d){S.add.type=d.type;rAdd()}
 else if('ok' in d){b.disabled=true;confirmAdd()}
 else if('close' in d){closeSheet()}
 else if('day' in d){openDay(+d.day)}
 else if('mo' in d){S.mo+=+d.mo;render()}
 else if('all' in d){S.all=!S.all;render()}
 else if('upd' in d){S.upd.postMessage('skip-waiting')}
});
addEventListener('hashchange',()=>{S.mo=0;S.all=false;closeSheet();render();scrollTo(0,0)});
/* a mezzanotte, o riaprendo l'app un altro giorno, i conti ripartono da oggi */
function refreshDay(){const n=noon(new Date());if(n.getTime()!==T0.getTime()){T0=n;if(!S.add&&!S.np)render()}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay()});
setInterval(refreshDay,60e3);

/* ---------- avvio ---------- */
async function start(){
 try{let s=await kvGet('state');
  if(!s){s=seedState();await kvPut('state',s)}
  const v0=s.schema;ST=await migrate(s);if(v0!==ST.schema)await save();
  navigator.storage?.persist?.().catch(()=>{});
  render()}
 catch(e){console.error(e);$('app').innerHTML=`<p class="err mono c" style="margin-top:40vh">Non riesco ad aprire i dati.<br>${esc(e.message||e)}</p>`}
 if(navigator.serviceWorker&&location.protocol!=='file:'){try{const reg=await navigator.serviceWorker.register('sw.js');
  const watch=w=>{if(!w)return;w.addEventListener('statechange',()=>{if(w.state=='installed'&&navigator.serviceWorker.controller){S.upd=w;render()}})};
  if(reg.waiting&&navigator.serviceWorker.controller){S.upd=reg.waiting;render()}
  reg.addEventListener('updatefound',()=>watch(reg.installing));
  const hadCtl=!!navigator.serviceWorker.controller;let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadCtl&&!reloaded){reloaded=true;location.reload()}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})})}catch(e){console.warn(e)}}
}
start();

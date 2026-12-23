'use strict';
/* ============ Estadísticas e historial, guardados en este teléfono ============
   Se carga después de resultado.js. Anota cada ronda terminada y calcula todo a partir de esa lista. */
const STATS_KEY='clave-historial',STATS_MAX=2000,STATS_PAGE=20;
const STATS_MODES={online:'En línea',solo:'Con el bot',local:'Mismo teléfono'};
const BOT_LEVELS={easy:'fácil',normal:'normal',hard:'difícil'};
const pastRounds=()=>{const l=store.get(STATS_KEY);return Array.isArray(l)?l:[]};

/* Huella de la ronda: al reconectar o reanudar llega otra vez el mismo final y no debe contarse dos veces. */
function roundId(v){
  let h=0;
  for(const c of JSON.stringify([v.me,v.round,v.secrets,v.log.map(l=>l.map(e=>e.v||e.t))])) h=(h*31+c.charCodeAt(0))|0;
  return (h>>>0).toString(36);
}
function recordRound(v){
  if(v.phase!=='round'&&v.phase!=='match') return;
  const list=pastRounds(),id=roundId(v);
  if(list.slice(-50).some(r=>r.id===id)) return;
  list.push({id,at:Date.now(),mode:mode==='host'||mode==='guest'?'online':mode,level:mode==='solo'?v.cfg.level:undefined,
    kind:v.cfg.kind,digits:v.cfg.digits,me:v.me,names:[...v.names],winner:v.winner,secrets:[...v.secrets],
    tries:v.log.map(l=>l.length),found:v.log.map((l,p)=>l.some(e=>e.t==='g'&&e.v===v.secrets[1-p]))});
  store.set(STATS_KEY,list.slice(-STATS_MAX));
}
const setViewBase=setView;
setView=function(v){setViewBase(v);recordRound(v)};

/* ---- Cálculos ---- */
const average=a=>a.length?(a.reduce((x,y)=>x+y,0)/a.length).toLocaleString('es',{maximumFractionDigits:1}):'–';
function summary(list){
  let now=0,best=0,wins=0,draws=0;
  for(const r of list){
    if(r.winner===r.me){wins++;now++;best=Math.max(best,now)}else{now=0;if(r.winner<0)draws++}
  }
  return {played:list.length,wins,draws,losses:list.length-wins-draws,now,best,tries:list.filter(r=>r.found[r.me]).map(r=>r.tries[r.me])};
}

/* ---- Pantalla ---- */
let statsMode=null,statsShown=STATS_PAGE;
const statBox=(n,t)=>`<div class="stat"><b class="num">${n}</b><small>${t}</small></div>`;
function myStats(list){
  const s=summary(list),word=r=>r.kind==='word';
  // primero los números y después las palabras, de menor a mayor largo
  const groups=[false,true].flatMap(w=>[...new Set(list.filter(r=>word(r)===w).map(r=>r.digits))].sort().map(d=>[w,d]));
  return `<div class="stats">${statBox(s.wins,s.wins===1?'victoria':'victorias')}${statBox(Math.round(s.wins/s.played*100)+' %','de rondas ganadas')}${statBox(s.now,'racha actual')}${statBox(s.best,'mejor racha')}</div>
  <p class="soft">${plural(s.played,'ronda','rondas')}: ${plural(s.wins,'ganada','ganadas')}, ${plural(s.losses,'perdida','perdidas')} y ${plural(s.draws,'empate','empates')}.</p>
  <div class="card"><b>Intentos para descubrir ${list.some(word)?list.every(word)?'la palabra':'el número o la palabra':'el número'}</b>${groups.map(([w,d])=>{
    const t=summary(list.filter(r=>word(r)===w&&r.digits===d)).tries;
    return `<div class="line"><span>${w?`Palabras de ${d} letras`:`Con ${d} dígitos`}</span><span class="soft">${t.length?`promedio <b class="num">${average(t)}</b>, mejor <b class="num">${Math.min(...t)}</b>`:w?'todavía no la descubres':'todavía no lo descubres'}</span></div>`;
  }).join('')}</div>`;
}
/* Cuando dos personas comparten el teléfono no hay un "yo": se muestra a cada quien por su nombre. */
function sharedStats(list){
  const people=new Map();
  for(const r of list) r.names.forEach((n,p)=>{
    const k=n.toLowerCase(),x=people.get(k)||{name:n,played:0,wins:0,tries:[]};
    x.name=n;x.played++;if(r.winner===p)x.wins++;if(r.found[p])x.tries.push(r.tries[p]);people.set(k,x);
  });
  return `<div class="card">${[...people.values()].sort((a,b)=>b.wins-a.wins).map(x=>`<div class="line"><span class="who">${esc(x.name)}</span><span class="soft"><b class="num">${x.wins}</b> de ${plural(x.played,'ronda','rondas')}, promedio <b class="num">${average(x.tries)}</b></span></div>`).join('')}</div>
  <p class="soft">Rondas ganadas por cada quien y promedio de intentos para acertar.</p>`;
}
function historyRow(r){
  const me=r.mode==='local'?0:r.me,o=1-me,win=r.winner===me;
  const title=r.winner<0?'Empate':r.mode==='local'?`Ganó ${esc(r.names[r.winner])}`:win?'Ganaste':'Perdiste';
  const rival=r.mode==='local'?`${esc(r.names[0])} y ${esc(r.names[1])}`:`contra ${esc(r.names[o])}${BOT_LEVELS[r.level]?` (${BOT_LEVELS[r.level]})`:''}`;
  const did=p=>r.found[p]?`en ${plural(r.tries[p],'intento','intentos')}`:'sin descubrir';
  const w=r.kind==='word';
  const who=p=>r.mode==='local'?`${w?'La':'El'} de ${esc(r.names[p])}`:p===me?(w?'Tu palabra':'Tu número'):w?'La suya':'El suyo';
  return `<li class="past ${r.winner<0?'draw':r.mode==='local'?'c'+r.winner:win?'won':'lost'}"><div class="row"><b class="grow">${title}</b><small class="soft">${new Date(r.at).toLocaleDateString('es',{day:'numeric',month:'short'})}</small></div>
  <small class="soft">${rival}</small>
  <small>${who(o)}: <b class="num">${r.secrets[o]}</b>, ${did(me)}</small>
  <small>${who(me)}: <b class="num">${r.secrets[me]}</b>, ${did(o)}</small></li>`;
}
screens.stats=()=>{
  const all=pastRounds(),head='<div class="row"><h2 class="grow">Estadísticas</h2><button class="link" data-act="home">Volver</button></div>';
  if(!all.length) return `${head}<p class="empty">Aquí verás tus victorias, tus rachas y tu promedio de intentos cuando termines la primera ronda.</p>`;
  const modes=Object.keys(STATS_MODES).filter(m=>all.some(r=>r.mode===m));
  if(!modes.includes(statsMode)) statsMode=all[all.length-1].mode;
  const list=all.filter(r=>r.mode===statsMode),past=list.slice(-statsShown).reverse();
  return `${head}
  ${modes.length>1?`<div class="seg" role="group" aria-label="Tipo de partida" style="margin-top:0;background:var(--card)">${modes.map(m=>`<button data-act="statsMode" data-v="${m}" aria-pressed="${m===statsMode}">${STATS_MODES[m]}</button>`).join('')}</div>`:''}
  ${statsMode==='local'?sharedStats(list):myStats(list)}
  <h3>Historial</h3>
  <ul class="stack">${past.map(historyRow).join('')}</ul>
  ${list.length>past.length?'<button class="btn alt" data-act="statsMore">Ver más</button>':''}
  <p class="soft" style="font-size:14px">Solo cuentan las rondas terminadas. Se guardan en este teléfono: si borras los datos del navegador, se pierden.</p>
  <button class="link" data-act="statsClear">Borrar todo el historial</button>`;
};
Object.assign(acts,{
  stats(){statsMode=null;statsShown=STATS_PAGE;screen='stats';render()},
  statsMode(b){statsMode=b.dataset.v;statsShown=STATS_PAGE;render()},
  statsMore(){statsShown+=STATS_PAGE;render()},
  statsClear(){if(confirm('¿Borrar todas las estadísticas y el historial? No se pueden recuperar.')){store.set(STATS_KEY,null);render()}}
});

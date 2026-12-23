'use strict';
/* ============ Reto diario ============
   Un número igual para todos cada día, sin servidor: sale de la fecha del teléfono.
   Se carga al final, después de juego.js y resultado.js. */
const DAILY={digits:5,max:8,repeat:true,fb:'pos'};
const DAILY_KEY='clave-diario';
const DAY=864e5,DAILY_FIRST=Date.UTC(2026,11,22); // el día del reto 1

/* Número del reto según la fecha local. Con UTC se evitan los días de 23 o 25 horas. */
function dailyNumber(date=new Date()){
  return Math.round((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-DAILY_FIRST)/DAY)+1;
}
/* Si esta fórmula cambia, cambian los números de todos los días: no tocarla. */
function dailySecret(n){
  let h=2166136261,s='';
  const next=c=>{h=Math.imul(h^c,16777619);let t=h;t=Math.imul(t^t>>>15,0x85ebca6b);t=Math.imul(t^t>>>13,0xc2b2ae35);return (t^t>>>16)>>>0};
  for(const c of 'clave-a-dos/'+n) next(c.charCodeAt(0));
  for(let i=0;i<DAILY.digits;i++) s+=next(i)%10;
  return s;
}

/* D: {n, log:[intentos], streak, best, last}. "last" es el último reto ganado. */
let D=null,dailyNew=false,dailyDay=dailyNumber();
function dailyLoad(){
  const s=store.get(DAILY_KEY)||{},n=dailyNumber();
  return {n,log:s.n===n&&Array.isArray(s.log)?s.log:[],streak:s.streak||0,best:s.best||0,last:s.last||0};
}
const dailyWon=d=>d.log.includes(dailySecret(d.n));
const dailyOver=d=>dailyWon(d)||d.log.length>=DAILY.max;
/* La racha sigue viva si se ganó el reto de hoy o el de ayer. */
const dailyStreak=d=>d.last>=d.n-1?d.streak:0;
function dailyGuess(v){
  if(dailyOver(D)||problem(DAILY,v)) return;
  D.log.push(v);
  if(dailyWon(D)&&D.n>D.last){
    D.streak=dailyStreak(D)+1;D.last=D.n;D.best=Math.max(D.best,D.streak);
  }
  store.set(DAILY_KEY,D);
}
function dailyText(){
  const secret=dailySecret(D.n),icon={g:'🟩',y:'🟨',x:'⬜'};
  const rows=D.log.map(v=>[...feedback(secret,v)].map(c=>icon[c]).join(''));
  const link=location.protocol==='file:'?'':'\n\n'+location.href.split('#')[0]+'#diario';
  return `Clave a dos, reto ${D.n}: ${dailyWon(D)?D.log.length:'X'}/${DAILY.max}\n\n${rows.join('\n')}${link}`;
}
function dailyLeft(){
  const now=new Date(),m=Math.ceil((new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-now)/6e4);
  return m<60?`${m} min`:`${Math.floor(m/60)} h ${m%60} min`;
}

function dailyLabel(){
  const d=dailyLoad();
  return !d.log.length?'Reto diario':dailyWon(d)?`Reto diario: resuelto en ${d.log.length}`:dailyOver(d)?'Reto diario: ver resultado':`Reto diario: vas ${d.log.length} de ${DAILY.max}`;
}
function dailyEnd(){
  const streak=dailyStreak(D),won=dailyWon(D);
  return `<h2 role="status">${won?`¡Resuelto en ${plural(D.log.length,'intento','intentos')}!`:`El número era <span class="num">${dailySecret(D.n)}</span>`}</h2>
  <p class="soft">${won?`Racha: ${plural(streak,'día','días')}. Mejor racha: ${plural(D.best,'día','días')}.`:'Mañana hay otra oportunidad.'}</p>
  <button class="btn c0" data-act="dailyShare">Compartir resultado</button>
  ${D.n===dailyNumber()?`<p class="soft center">Próximo reto en <span id="dleft">${dailyLeft()}</span></p>`:'<button class="btn alt" data-act="daily">Jugar el reto de hoy</button>'}`;
}
screens.daily=()=>{
  const secret=dailySecret(D.n),over=dailyOver(D),best={},last=D.log[D.log.length-1];
  const rows=Array.from({length:DAILY.max},(_,i)=>{
    const v=D.log[i];
    if(v===undefined) return `<div class="h" aria-hidden="true"><i>${i+1}</i><div class="tiles">${tile('').repeat(DAILY.digits)}</div></div>`;
    const fb=feedback(secret,v);
    [...v].forEach((d,j)=>{if(best[d]===undefined||'xyg'.indexOf(fb[j])>'xyg'.indexOf(best[d]))best[d]=fb[j]});
    return rowView({t:'g',v,fb},i,dailyNew&&i===D.log.length-1);
  });
  const c=last&&countOf({v:last,fb:feedback(secret,last)}),[tone,title]=c?verdict(c):[];
  return `<div class="diario"><div class="row"><h2 class="grow">Reto diario ${D.n}</h2>${soundBtn()}<button class="link" data-act="dailyExit">Salir</button></div>
  <div class="board">${over?rows.slice(0,D.log.length).join(''):rows.join('')}</div>
  ${over?dailyEnd():`${c?`<div class="say ${tone}" role="status"><b>${title}</b>${c.g||c.y?`<small>${detail(c)}</small>`:''}</div>`
    :'<p class="soft">Hoy todos buscan el mismo número de 5 dígitos. Se pueden repetir.</p>'}
  <div class="in" aria-label="Número escrito">${Array.from({length:DAILY.digits},(_,i)=>tile(ui.buf[i]===undefined?'':ui.buf[i],i===ui.buf.length?'cur':'')).join('')}</div>
  ${padView(best)}
  <div class="row"><button class="btn alt" style="flex:1" data-act="del" ${ui.buf?'':'disabled'}>Borrar</button><button class="btn c0" style="flex:2" data-act="ok" ${ui.buf.length===DAILY.digits?'':'disabled'}>Probar</button></div>`}</div>`;
};

/* El teclado de la partida normal también sirve aquí. */
const dailyKeys={
  key(b){if(dailyOver(D)||ui.buf.length>=DAILY.digits)return;ui.buf+=b.dataset.d;Sonido.key(+b.dataset.d);render()},
  del(){if(!ui.buf)return;Sonido.del();ui.buf=ui.buf.slice(0,-1);render()},
  ok(){
    const v=ui.buf;if(dailyOver(D)||v.length<DAILY.digits)return;
    ui.buf='';dailyGuess(v);
    dailyWon(D)?Sonido.win():dailyOver(D)?Sonido.lose():Sonido.reveal({v,fb:feedback(dailySecret(D.n),v)});
    dailyNew=true;render();dailyNew=false;
  }
};
for(const k in dailyKeys){const base=acts[k];acts[k]=b=>(screen==='daily'?dailyKeys[k]:base)(b)}
Object.assign(acts,{
  daily(){D=dailyLoad();resetUi();screen='daily';render()},
  dailyExit(){if(location.hash)history.replaceState(null,'',location.pathname+location.search);leave()},
  async dailyShare(){
    const text=dailyText();
    if(navigator.share){try{await navigator.share({text})}catch(e){}return}
    try{await navigator.clipboard.writeText(text);toast('Resultado copiado')}catch(e){prompt('Copia tu resultado:',text)}
  }
});
document.addEventListener('keydown',e=>{
  if(screen!=='daily'||e.ctrlKey||e.metaKey||e.altKey) return;
  if(/^\d$/.test(e.key))acts.key({dataset:{d:e.key}});
  else if(e.key==='Backspace')acts.del();
  else if(e.key==='Enter'&&e.target.tagName!=='BUTTON')acts.ok();
});
setInterval(()=>{
  const el=document.getElementById('dleft'),n=dailyNumber();
  if(el)el.textContent=dailyLeft();
  if(n!==dailyDay){dailyDay=n;if(screen==='home'||screen==='daily')render()}
},1000);

if(location.hash==='#diario') acts.daily(); else render();

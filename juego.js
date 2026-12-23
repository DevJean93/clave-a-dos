'use strict';
/* ============ Motor del juego (no toca la pantalla) ============ */
const DEF={kind:'num',letters:5,digits:5,max:10,repeat:true,fb:'pos',last:true,hint:true,timer:0,wins:1,prize:'',level:'normal'};
const PRIZES=['Quien pierde prepara el desayuno','Quien pierde da un masaje de 10 minutos','Quien gana elige la película','Quien pierde invita el postre','Quien pierde lava los platos','Quien gana elige la próxima cita'];

/* Se puede jugar con números o con palabras (kind). En una partida, digits es siempre el largo de lo que se adivina. */
const isWord=c=>c.kind==='word';
const by=(c,num,word)=>isWord(c)?word:num;
const matchCfg=()=>Object.assign({},cfg,isWord(cfg)?{digits:cfg.letters,repeat:true}:{});

function feedback(secret,guess){
  const r=Array(guess.length).fill('x'),left={};
  for(let i=0;i<guess.length;i++) if(guess[i]===secret[i]) r[i]='g'; else left[secret[i]]=(left[secret[i]]||0)+1;
  for(let i=0;i<guess.length;i++) if(r[i]!=='g'&&left[guess[i]]>0){r[i]='y';left[guess[i]]--}
  return r.join('');
}
function problem(cfg,v){
  if(isWord(cfg)){
    if(!/^[A-ZÑ]+$/.test(v)||v.length!==cfg.digits) return `Escribe una palabra de ${cfg.digits} letras`;
    return isRealWord(v)?'':`${v} no está en la lista de palabras`;
  }
  if(!/^\d+$/.test(v)||v.length!==cfg.digits) return `Escribe ${cfg.digits} dígitos`;
  if(!cfg.repeat&&new Set(v).size!==v.length) return 'En esta partida no se repiten dígitos';
  return '';
}
function randomSecret(cfg){
  if(isWord(cfg)) return randomWord(cfg.digits);
  const pool=[...'0123456789'];let s='';
  while(s.length<cfg.digits){const i=Math.floor(Math.random()*pool.length);s+=pool[i];if(!cfg.repeat)pool.splice(i,1)}
  return s;
}
function newMatch(cfg,names){
  return freshRound({cfg,names,score:[0,0],round:0,starter:Math.random()<.5?0:1});
}
function freshRound(S){
  return Object.assign(S,{phase:'secret',round:S.round+1,starter:1-S.starter,turn:1-S.starter,secrets:[null,null],log:[[],[]],hints:[false,false],ready:[false,false],winner:null,deadline:null,paused:null});
}
const solved=(S,p)=>S.log[p].some(e=>e.t==='g'&&e.v===S.secrets[1-p]);
function canHint(S,p){
  return S.cfg.hint&&!S.hints[p]&&S.phase==='play'&&S.turn===p&&!solved(S,1-p)&&!(S.cfg.max&&S.log[p].length>=S.cfg.max-1);
}
function arm(S){S.paused=null;S.deadline=S.phase==='play'&&S.cfg.timer?Date.now()+S.cfg.timer*1000:null}
/* Aplica una jugada. Devuelve un texto si no es válida. */
function act(S,p,a){
  const o=1-p;
  if(a.t==='secret'){
    if(S.phase!=='secret'||S.secrets[p]) return by(S.cfg,'Ya elegiste tu número','Ya elegiste tu palabra');
    const e=problem(S.cfg,String(a.v));if(e) return e;
    S.secrets[p]=String(a.v);
    if(S.secrets[o]) S.phase='play';
    return '';
  }
  if(a.t==='next'){
    if(S.phase!=='round'&&S.phase!=='match') return '';
    S.ready[p]=true;
    if(S.ready[0]&&S.ready[1]){if(S.phase==='match'){S.score=[0,0];S.round=0}freshRound(S)}
    return '';
  }
  if(S.phase!=='play'||S.turn!==p) return 'Todavía no es tu turno';
  if(a.t==='guess'){
    const v=String(a.v),e=problem(S.cfg,v);if(e) return e;
    S.log[p].push({t:'g',v,fb:feedback(S.secrets[o],v)});
  }else if(a.t==='hint'){
    if(!canHint(S,p)) return 'Ahora no puedes pedir pista';
    const known=new Set();
    S.log[p].forEach(e=>{if(e.t==='g')[...e.fb].forEach((c,i)=>c==='g'&&known.add(i))});
    let opts=[...Array(S.cfg.digits).keys()];
    if(S.cfg.fb==='pos'){const u=opts.filter(i=>!known.has(i));if(u.length)opts=u}
    const i=opts[Math.floor(Math.random()*opts.length)];
    S.hints[p]=true;S.log[p].push({t:'h',i,d:S.secrets[o][i]});
  }else if(a.t==='skip') S.log[p].push({t:'s'});
  else return '';
  S.deadline=S.paused=null;
  const w=[solved(S,0),solved(S,1)],even=S.log[0].length===S.log[1].length;
  if((w[0]||w[1])&&(!S.cfg.last||even)) finish(S,w[0]&&w[1]?-1:w[0]?0:1);
  else if(!w[0]&&!w[1]&&S.cfg.max&&even&&S.log[0].length>=S.cfg.max) finish(S,-1);
  else S.turn=o;
  return '';
}
function finish(S,w){
  S.winner=w;if(w>=0)S.score[w]++;
  S.phase=w>=0&&S.score[w]>=S.cfg.wins?'match':'round';
}
/* Lo que puede ver cada jugador: nunca incluye el secreto del rival. */
function viewOf(S,p){
  const end=S.phase==='round'||S.phase==='match',count=S.cfg.fb==='count';
  const log=S.log.map(l=>l.map(e=>e.t!=='g'?e:count?{t:'g',v:e.v,g:[...e.fb].filter(c=>c==='g').length,y:[...e.fb].filter(c=>c==='y').length}:e));
  return {me:p,cfg:S.cfg,names:S.names,phase:S.phase,round:S.round,score:S.score,turn:S.turn,starter:S.starter,log,
    mine:S.secrets[p],theirsReady:!!S.secrets[1-p],secrets:end?S.secrets:null,winner:S.winner,ready:S.ready,
    hint:canHint(S,p),lastCall:S.phase==='play'&&solved(S,1-S.turn),
    left:S.deadline?Math.max(0,S.deadline-Date.now()):S.paused};
}

/* ============ Estado de la app ============ */
const $=document.getElementById('app');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const prefs=store.get('clave-prefs')||{};
let cfg=Object.assign({},DEF,prefs.cfg);
let names=prefs.names||['',''];
let screen='home',mode=null;      // mode: local | host | guest | solo
let S=null,V=null;                // S no existe en quien entra a una sala ajena
let ui={},viewer=0,cover=false,handoff=false,clockEnd=null;
let room='',tok=prefs.tok||Math.random().toString(36).slice(2),guestTok=null,joinErr='';
const savePrefs=()=>store.set('clave-prefs',{cfg,names,tok});savePrefs();
const resetUi=()=>{ui={buf:'',tab:'me',note:false,marks:{},peek:false,hide:true,seen:-1}};resetUi();

function persist(){
  if(mode==='guest') store.set('clave-save',{mode,room});
  else if(S) store.set('clave-save',{mode,room,S,guestTok,viewer});
}
function sync(){ // después de cualquier cambio en S
  if(mode==='solo'&&S.phase==='secret'&&!S.secrets[1]) act(S,1,{t:'secret',v:randomSecret(S.cfg)});
  persist();
  if(mode==='host') send({t:'state',v:viewOf(S,1)});
  setView(viewOf(S,mode==='local'?viewer:0));
  if(mode==='solo') botPlay();
}
let botTimer=null;
function botPlay(){ // espera un poco para que se alcance a leer el resultado propio
  clearTimeout(botTimer);
  if(S.phase!=='play'||S.turn!==1) return;
  botTimer=setTimeout(()=>apply(1,{t:'guess',v:botGuess(viewOf(S,1),S.cfg.level)}),1900+Math.random()*900);
}
function setView(v){
  const key=x=>x&&x.phase+x.round;
  const before=V;
  if(!V||key(V)!==key(v)||V.me!==v.me){const m=V&&V.me===v.me&&V.round===v.round?ui.marks:(marksBy[v.me+'-'+v.round]||{});resetUi();ui.marks=m;ui.seen=v.log[v.me].length}
  V=v;clockEnd=v.left!=null&&online()?Date.now()+v.left:null;
  screen='game';
  Sonido.change(before,v,mode==='local');
  if(before&&before.phase==='play'&&v.phase==='play'&&before.turn!==v.turn&&v.turn===v.me&&mode!=='local'){ui.tab='me';if(navigator.vibrate)navigator.vibrate(60)}
  render();
}
let marksBy={};
function play(a){
  if(mode==='guest'){send({t:'act',a});return}
  const p=mode==='local'?viewer:0;
  apply(p,a);
}
function apply(p,a){
  const phase=S.phase,err=act(S,p,a);
  if(err){if(mode==='host'&&p===1)send({t:'err',m:err});else toast(err);return}
  if(mode==='local'){
    if(a.t==='secret'){viewer=S.phase==='play'?S.turn:1-p;cover=true}
    else if(a.t==='next'){act(S,1-p,{t:'next'});viewer=0;cover=true;marksBy={}}
    else if(S.phase==='play'){handoff=true}
  }else{
    if(mode==='solo'&&a.t==='next') act(S,1,{t:'next'});
    if(S.phase==='play') arm(S);
    if(phase!==S.phase&&S.phase==='secret') marksBy={};
    if(!online()) pause();
  }
  sync();
}
function pause(){if(S&&S.deadline){S.paused=Math.max(0,S.deadline-Date.now());S.deadline=null}}
function unpause(){if(S&&S.paused!=null){S.deadline=Date.now()+S.paused;S.paused=null}}
const online=()=>mode==='local'||mode==='solo'||linkUp;

let lastTick=null;
setInterval(()=>{
  if(S&&S.phase==='play'&&S.deadline&&Date.now()>=S.deadline){
    const p=S.turn;S.deadline=null;toast(`Se acabó el tiempo de ${S.names[p]}`);
    if(mode==='host')send({t:'toast',m:`Se acabó el tiempo de ${S.names[p]}`});
    apply(p,{t:'skip'});
  }
  const c=document.getElementById('clk');
  if(c){const s=clockEnd?Math.max(0,Math.ceil((clockEnd-Date.now())/1000)):null;
    if(s!==lastTick){lastTick=s;if(s&&s<=5&&V.turn===V.me)Sonido.tick()}
    c.textContent=s===null?'':s+' s';c.parentNode.classList.toggle('low',s!==null&&s<=10)}
},250);

/* ============ Conexión entre teléfonos (PeerJS / WebRTC) ============ */
let peer=null,conn=null,linkUp=false,lastRx=0,retry=null,fresh=false;
const PRE='clave-a-dos-';
const mkCode=()=>Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random()*23)]).join('');
function send(m){if(conn&&conn.open)try{conn.send(m)}catch(e){}}
function mkPeer(id){const o=window.CLAVE_PEER||{};return id?new Peer(id,o):new Peer(o)}
/* La sala en espera se guarda aparte: al ir a mandar el enlace, el teléfono puede cerrar la pestaña y al volver debe seguir abierta. */
const LOBBY='clave-sala',LOBBY_TIME=30*60*1000;
const saveLobby=()=>store.set(LOBBY,{room,at:Date.now()});
/* Vuelve a anunciar la sala con el mismo código, sin cortar la partida. */
function announce(){
  if(!peer||peer.destroyed){host(false);return}
  if(!peer.disconnected) peer.disconnect();
  peer.reconnect();
}
function netStop(){clearTimeout(retry);if(peer){const p=peer;peer=null;conn=null;try{p.destroy()}catch(e){}}conn=null;linkUp=false}
function setLink(up){
  if(up===linkUp) return;
  linkUp=up;
  if(mode==='host'&&S){up?unpause():pause();sync()}
  else if(V){if(!up)clockEnd=null;render()}
}
function host(isNew){
  netStop();fresh=isNew;if(isNew)room=mkCode();
  const p=peer=mkPeer(PRE+room);
  p.on('open',()=>{if(peer!==p)return;fresh=false;ui.netReady=true;if(!S)saveLobby();render()});
  p.on('connection',c=>{
    c.on('data',m=>{
      if(peer!==p||!m) return;
      if(m.t==='hi'){
        if(guestTok&&m.tok!==guestTok){c.send({t:'full'});setTimeout(()=>c.close(),500);return}
        // las versiones anteriores del juego no tienen teclado de letras
        if(isWord(S?S.cfg:cfg)&&!m.words){
          c.send({t:'err',m:'Tu juego no está actualizado. Ciérralo y vuelve a abrirlo para jugar con palabras.'});
          toast('El otro teléfono tiene una versión anterior. Pídele que cierre el juego y lo vuelva a abrir.');return;
        }
        const old=conn;conn=c;if(old&&old!==c)try{old.close()}catch(e){}
        guestTok=m.tok;lastRx=Date.now();
        const nm=String(m.name||'').trim().slice(0,14)||'Jugador 2';
        if(!S){S=newMatch(matchCfg(),[names[0]||'Jugador 1',nm]);store.set(LOBBY,null)}else S.names[1]=nm;
        linkUp=true;unpause();sync();return;
      }
      if(c!==conn) return;
      lastRx=Date.now();if(!linkUp)setLink(true);
      if(m.t==='act'&&S&&m.a&&m.a.t!=='skip') apply(1,m.a);
      if(m.t==='emo') fly(m.e,1);
      if(m.t==='bye') toast(`${S?S.names[1]:'Tu pareja'} salió de la partida`);
    });
    c.on('close',()=>{if(c===conn){conn=null;setLink(false)}});
  });
  p.on('disconnected',()=>{if(peer===p)setTimeout(()=>{if(peer===p&&p.disconnected&&!p.destroyed)p.reconnect()},1200)});
  p.on('error',e=>{
    if(peer!==p) return;
    if(e.type==='unavailable-id'){if(fresh&&!S)host(true);else{clearTimeout(retry);retry=setTimeout(()=>host(false),4000)}}
    else if(e.type==='browser-incompatible') toast('Este navegador no permite jugar en línea');
    else if(p.destroyed||e.type==='network'||e.type==='server-error'){ui.netReady=false;render();clearTimeout(retry);retry=setTimeout(()=>{if(peer===p&&(p.destroyed||!p.open))host(false)},4000)}
  });
}
function guest(){
  netStop();const p=peer=mkPeer();
  const again=ms=>{clearTimeout(retry);retry=setTimeout(()=>{if(peer===p)guest()},ms)};
  p.on('open',()=>{
    if(peer!==p) return;
    const c=conn=p.connect(PRE+room,{reliable:true});
    c.on('open',()=>{lastRx=Date.now();c.send({t:'hi',tok,name:names[0],words:1})});
    c.on('data',m=>{
      if(peer!==p||!m) return;
      lastRx=Date.now();
      if(m.t==='state'){linkUp=true;joinErr='';persist();if(!V||V.round!==m.v.round)marksBy={};setView(m.v)}
      if(m.t==='err')toast(m.m);if(m.t==='toast')toast(m.m);if(m.t==='emo')fly(m.e,0);
      if(m.t==='bye')toast('Tu pareja salió de la partida');
      if(m.t==='full'){netStop();joinErr='Esa sala ya tiene dos jugadores.';V=null;screen='join';render()}
    });
    c.on('close',()=>{if(peer===p){setLink(false);again(1500)}});
    clearTimeout(retry);retry=setTimeout(()=>{if(peer===p&&!linkUp){if(!V){joinErr='Los teléfonos no logran conectarse. Si alguno usa datos móviles, prueben con otra red. Sigo intentando…';render()}guest()}},12000);
  });
  p.on('error',e=>{
    if(peer!==p) return;
    if(!V){joinErr=e.type==='peer-unavailable'?'No encuentro esa sala. Revisa el código y pídele a tu pareja que vuelva al juego y deje la sala a la vista. Sigo intentando…':'No hay conexión con el servidor. Sigo intentando…';render()}
    setLink(false);again(3000);
  });
}
setInterval(()=>{
  if(mode!=='host'&&mode!=='guest') return;
  send({t:'ping'});
  if(linkUp&&Date.now()-lastRx>10000){setLink(false);if(mode==='guest')guest()}
},2500);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!peer) return;
  // en segundo plano el servidor puede olvidar la sala sin que este teléfono se entere
  if(mode==='host') announce();
  else if(peer.destroyed) guest();
  else if(peer.disconnected) peer.reconnect();
});
addEventListener('online',()=>{if(mode==='host'&&peer)announce()});

/* ============ Pantallas ============ */
const tile=(d,c='')=>`<span class="t ${c}">${d}</span>`;
const seg=(k,opts)=>`<div class="seg" role="group">${opts.map(([v,l])=>`<button data-act="cfg" data-k="${k}" data-v="${v}" aria-pressed="${String(cfg[k])===String(v)}">${l}</button>`).join('')}</div>`;
const sw=(k,t,d)=>`<div class="opt row"><div class="grow"><b>${t}</b><small>${d}</small></div><button class="sw" role="switch" aria-label="${t}" aria-checked="${cfg[k]}" data-act="tog" data-k="${k}"></button></div>`;

/* Iconos dibujados aquí mismo: se ven igual en todos los teléfonos y funcionan sin internet. */
const icon=d=>`<svg class="ico" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const FACE='<circle cx="12" cy="12" r="9.5"/>',SPEAKER='<path fill="currentColor" d="M11 5 6.5 9H3v6h3.5l4.5 4z"/>';
const SOUND_ON=icon(SPEAKER+'<path d="M15 9.2a4 4 0 0 1 0 5.6M18 6.2a8.2 8.2 0 0 1 0 11.6"/>');
const SOUND_OFF=icon(SPEAKER+'<path d="m16 9.5 5 5m0-5-5 5"/>');
/* La clave es lo que viaja entre teléfonos: sigue siendo el emoji para entenderse con versiones anteriores. */
const REACTIONS={
  '❤️':['corazón',icon('<path fill="currentColor" d="M12 20.5S3 15.2 3 8.9a4.9 4.9 0 0 1 9-2.7 4.9 4.9 0 0 1 9 2.7c0 6.3-9 11.6-9 11.6z"/>')],
  '😂':['risa',icon(FACE+'<path d="M6.8 10q1.5-2.2 3 0M14.2 10q1.5-2.2 3 0"/><path fill="currentColor" d="M7.2 13.6h9.6a4.8 4.4 0 0 1-9.6 0z"/>')],
  '😱':['susto',icon(FACE+'<path d="m7 7.6 2-.8M17 7.6l-2-.8M8.6 10.6v.2M15.4 10.6v.2"/><ellipse cx="12" cy="16" rx="1.6" ry="2.2" fill="currentColor"/>')],
  '🔥':['fuego',icon('<path d="M12.5 2.5c.6 3.6 6.5 6 6.5 11.8a7 7 0 0 1-14 0c0-2.5 1.2-4.3 2.6-5.6.2 1.7.9 2.6 1.9 3 .2-3.6.7-6.7 3-9.2z"/><path fill="currentColor" d="M12.2 14c.3 1.4 2 2 2 3.7a2.2 2.2 0 0 1-4.4 0c0-1.6 1.7-2.2 2.4-3.7z"/>')],
  '😏':['picardía',icon(FACE+'<path d="M6.8 8.2h3M14.2 7.2l3-.7M8.6 11v.2M15.6 10.7v.2M9 16.2c2.8.8 5.6.1 7.2-2.4"/>')]
};
const soundBtn=()=>`<button class="snd" data-act="snd" aria-label="Sonido" aria-pressed="${Sonido.on}">${Sonido.on?SOUND_ON:SOUND_OFF}</button>`;

/* Resumen de las reglas elegidas, para no tener que abrir "Personalizar". */
function rulesText(){
  return [by(cfg,`${cfg.digits} dígitos`,`palabras de ${cfg.letters} letras`),cfg.max?`${cfg.max} intentos`:'intentos sin límite',cfg.fb==='count'&&'solo cantidades',cfg.timer&&`${cfg.timer} s por turno`,cfg.wins>1&&`a ${cfg.wins} rondas`].filter(Boolean).join(', ');
}
const kindSeg=()=>seg('kind',[['num','Números'],['word','Palabras']]);
function rulesView(){
  return `<div class="rules">
    ${mode==='solo'?`<div class="opt"><b>Dificultad del bot</b><small>${{easy:'Olvida muchas de sus respuestas.',normal:'A veces se le escapa una respuesta.',hard:'Lo recuerda todo y elige el mejor intento.'}[cfg.level]}</small>${seg('level',[['easy','Fácil'],['normal','Normal'],['hard','Difícil']])}</div>`:''}
    <div class="opt"><b>Se juega con</b>${kindSeg()}</div>
    ${isWord(cfg)?`<div class="opt"><b>Letras de la palabra</b>${seg('letters',[[4,4],[5,5],[6,6]])}</div>`
      :`<div class="opt"><b>Dígitos del número</b>${seg('digits',[[3,3],[4,4],[5,5],[6,6]])}</div>`}
    <div class="opt"><b>Intentos por jugador</b>${seg('max',[[6,6],[8,8],[10,10],[15,15],[0,'Sin límite']])}</div>
    <div class="opt"><b>Respuesta a cada intento</b><small>${cfg.fb==='pos'?by(cfg,'Se ve cuál dígito acertó y cuál está en otra posición.','Se ve cuál letra acertó y cuál está en otra posición.'):'Más difícil: solo se dice cuántos acertaron, no cuáles.'}</small>${seg('fb',[['pos',by(cfg,'Por dígito','Por letra')],['count','Solo cantidades']])}</div>
    <div class="opt"><b>Tiempo por turno</b><small>Si se acaba, se pierde el turno.</small>${seg('timer',[[0,'Libre'],[30,'30 s'],[60,'60 s'],[120,'2 min']])}</div>
    <div class="opt"><b>Rondas para ganar</b><small>Se turnan quién empieza.</small>${seg('wins',[[1,1],[2,2],[3,3]])}</div>
    ${isWord(cfg)?'':sw('repeat','Permitir dígitos repetidos','Por ejemplo, 77012.')}
    ${sw('last','Última oportunidad','Si quien empezó acierta, el otro tiene un intento más para empatar.')}
    ${sw('hint','Una pista por ronda',by(cfg,'Revela un dígito en su posición, pero gasta el turno.','Revela una letra en su posición, pero gasta el turno.'))}
    ${mode==='solo'?'':`<div class="opt"><label for="pz">Apuesta (opcional)</label><input type="text" id="pz" maxlength="70" autocomplete="off" value="${esc(cfg.prize)}" placeholder="Quien pierde…"><button class="link" data-act="prize">Sugerir una</button></div>`}
  </div>`;
}

const screens={
home(){
  const sv=store.get('clave-save');
  return `<div class="row"><span class="grow"></span>${soundBtn()}</div><div class="push"><div class="hero" aria-hidden="true">${[...by(cfg,'40729','CLAVE')].map((d,i)=>tile(d,'gxygx'[i])).join('')}</div>
  <h1>Clave a dos</h1><p class="soft" style="margin-top:10px;font-size:18px">${by(cfg,'Cada quien esconde un número. Gana quien descubra primero el del otro.','Cada quien esconde una palabra. Gana quien descubra primero la del otro.')}</p></div>
  <div class="stack">
    <div class="kind">${kindSeg()}</div>
    ${sv?'<button class="btn" data-act="resume">Continuar partida</button>':''}
    <button class="btn c0" data-act="quick">Partida rápida<small>Contra el bot, ${rulesText()}</small></button>
    <button class="btn c1" data-act="pair">Jugar en pareja</button>
    <button class="btn alt" data-act="daily">${window.dailyLabel?dailyLabel():'Reto diario'}</button>
    <div class="row"><button class="link grow" data-act="setup" data-m="solo" data-open="1">Personalizar</button><button class="link grow" data-act="stats">Estadísticas</button></div>
  </div>
  ${Instalar.view()}
  <details class="push"><summary>Cómo se juega</summary>
    <p>Los dos eligen ${by(cfg,'un número secreto','una palabra secreta')} y se turnan para adivinar. Después de cada intento aparece qué tan cerca estuvo:</p>
    <div class="leg">${tile(by(cfg,4,'C'),'g')}<span>${by(cfg,'El dígito','La letra')} está y en esa posición.</span></div>
    <div class="leg">${tile(by(cfg,7,'A'),'y')}<span>${by(cfg,'El dígito','La letra')} está, pero en otra posición.</span></div>
    <div class="leg">${tile(by(cfg,0,'L'),'x')}<span>${by(cfg,'El dígito','La letra')} no está, o ya no quedan más iguales.</span></div>
    <p>${by(cfg,'El número puede empezar con cero.','Se escribe sin tildes: CAFÉ es CAFE. La Ñ sí cuenta como otra letra. Solo valen palabras de la lista en español del juego.')}</p>
    <button class="btn alt" data-act="tutor">Practicar con una ronda guiada</button>
  </details>`;
},
pair(){
  return `<div class="row"><h2 class="grow">Jugar en pareja</h2><button class="link" data-act="home">Volver</button></div>
  <div class="card stack"><div><b>Cada quien en su teléfono</b><p class="soft">Una persona crea la sala y la otra entra con el código.</p></div>
    <button class="btn c0" data-act="setup" data-m="host">Crear sala</button>
    <button class="btn c1" data-act="join">Unirme con un código</button></div>
  <div class="card stack"><div><b>Los dos en este teléfono</b><p class="soft">Se lo pasan en cada turno. No necesita internet.</p></div>
    <button class="btn alt" data-act="setup" data-m="local">Jugar en este teléfono</button></div>`;
},
setup(){
  return `<div class="row"><h2 class="grow">${{host:'Crear sala',local:'En este teléfono',solo:'Contra el bot'}[mode]}</h2><button class="link" data-act="${mode==='solo'?'home':'pair'}">Volver</button></div>
  <div class="card stack">
    <div><label for="n0">${mode==='local'?'Jugador 1':'Tu nombre'}</label><input type="text" id="n0" maxlength="14" autocomplete="off" value="${esc(names[0])}"></div>
    ${mode==='local'?`<div><label for="n1">Jugador 2</label><input type="text" id="n1" maxlength="14" autocomplete="off" value="${esc(names[1])}"></div>`:''}
  </div>
  <div class="card">
    <button class="more row" data-act="custom" aria-expanded="${!!ui.custom}"><span class="grow"><b>Personalizar</b><small>${rulesText()}${mode!=='solo'&&cfg.prize.trim()?`. Apuesta: ${esc(cfg.prize.trim())}`:''}</small></span>${icon('<path d="m6 9 6 6 6-6"/>')}</button>
    ${ui.custom?rulesView():''}
  </div>
  <button class="btn" data-act="start">${mode==='host'?'Crear sala':'Empezar'}</button>`;
},
lobby(){
  return `<div class="push"><h2>Invita a tu pareja</h2><p class="soft" style="margin-top:8px">Mándale el enlace o díctale el código. La partida empieza sola cuando entre. Después de mandarlo, vuelve aquí y deja esta pantalla abierta.</p></div>
  <div class="card code" aria-label="Código de sala">${room}</div>
  <button class="btn" data-act="share">Enviar enlace</button>
  <p class="soft" role="status" style="text-align:center">${ui.netReady?'Sala abierta. Esperando…':'Abriendo la sala…'}</p>
  <button class="link push" data-act="quit">Cancelar</button>`;
},
join(){
  return `<div class="push"><h2>Entrar a una sala</h2></div>
  <div class="card stack">
    <div><label for="n0">Tu nombre</label><input type="text" id="n0" maxlength="14" autocomplete="off" value="${esc(names[0])}"></div>
    <div><label for="rc">Código de sala</label><input type="text" id="rc" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(room)}" style="text-transform:uppercase;letter-spacing:.2em;font-weight:800"></div>
  </div>
  ${joinErr?`<p class="net" role="status">${joinErr}</p>`:ui.joining?'<p class="soft" role="status">Conectando…</p>':''}
  <button class="btn c1" data-act="dojoin" ${ui.joining&&!joinErr?'disabled':''}>Entrar</button>
  ${ui.joining?'':'<button class="link" data-act="tutor">¿Primera vez? Aprende en un minuto</button>'}
  <button class="link push" data-act="quit">Volver</button>`;
},
game(){
  if(mode==='local'&&cover) return coverView();
  return V.phase==='secret'?secretView():V.phase==='play'?playView():endView();
}};

function coverView(){
  const n=esc(V.names[viewer]),sec=S.phase==='secret';
  return `<div class="cover c${viewer}"><h1>Turno de ${n}</h1><p style="font-size:18px">${sec?by(V.cfg,'Vas a escribir tu número secreto.','Vas a escribir tu palabra secreta.'):'Vas a ver tus intentos.'} Que ${esc(V.names[1-viewer])} no mire la pantalla.</p><button class="btn" data-act="uncover">Soy ${n}</button></div>`;
}
const netBar=()=>!online()?'<div class="net" role="status">Se perdió la conexión con tu pareja. Reconectando…</div>':'';
const KEYS=['QWERTYUIOP','ASDFGHJKLÑ','ZXCVBNM'];
function padView(best={},word=false){
  const key=d=>`<button data-act="key" data-d="${d}" class="${best[d]||''} ${ui.marks[d]?'mark':''}" aria-label="${d}${ui.marks[d]?(word?', descartada':', descartado'):''}">${d}</button>`;
  if(word) return `<div class="pad abc">${KEYS.map(r=>`<div>${[...r].map(key).join('')}</div>`).join('')}</div>`;
  return `<div class="pad">${[1,2,3,4,5,6,7,8,9,0].map(key).join('')}</div>`;
}
function inputView(hide){
  const n=V.cfg.digits;
  return `<div class="in" aria-label="${by(V.cfg,'Número escrito','Palabra escrita')}">${Array.from({length:n},(_,i)=>tile(ui.buf[i]===undefined?'':hide?'•':ui.buf[i],i===ui.buf.length?'cur':'')).join('')}</div>`;
}
function secretView(){
  if(V.mine) return `${netBar()}<div class="push"><h2>${by(V.cfg,'Tu número está guardado','Tu palabra está guardada')}</h2><p class="soft" style="margin-top:8px">Esperando a que ${esc(V.names[1-V.me])} elija ${by(V.cfg,'el suyo','la suya')}.</p></div><div class="in">${[...V.mine].map(d=>tile(d)).join('')}</div><button class="link push" data-act="quit">Salir de la partida</button>`;
  return `${netBar()}<div class="row"><h2 class="grow">${by(V.cfg,'Elige tu número secreto','Elige tu palabra secreta')}</h2>${soundBtn()}<button class="link" data-act="quit">Salir</button></div>
  <p class="soft">${isWord(V.cfg)?`${V.cfg.digits} letras, sin tildes`:`${V.cfg.digits} dígitos${V.cfg.repeat?', se pueden repetir':', sin repetir'}`}. ${esc(V.names[1-V.me])} intentará ${by(V.cfg,'adivinarlo','adivinarla')}${V.cfg.max?` en ${V.cfg.max} intentos`:''}.</p>
  ${V.cfg.prize?`<p class="prize">${esc(V.cfg.prize)}</p>`:''}
  <div class="push">${inputView(ui.hide)}</div>
  <div class="tools"><button data-act="hide" aria-pressed="${!ui.hide}">${ui.hide?by(V.cfg,'Ver número','Ver palabra'):'Ocultar'}</button><button data-act="rand">Al azar</button><button data-act="del">Borrar</button></div>
  ${padView({},isWord(V.cfg))}
  <button class="btn c${V.me}" data-act="ok" ${ui.buf.length<V.cfg.digits?'disabled':''}>${by(V.cfg,'Guardar número','Guardar palabra')}</button>`;
}
function rowView(e,i,isNew){
  if(e.t==='h') return `<div class="h"><i>${i+1}</i><div class="ev">Pista: la posición ${e.i+1} es <b class="num">${e.d}</b></div></div>`;
  if(e.t==='s') return `<div class="h"><i>${i+1}</i><div class="ev">Turno perdido por tiempo</div></div>`;
  const names={g:'correcto',y:'en otra posición',x:'no está'};
  if(e.fb) return `<div class="h ${isNew?'new':''}"><i>${i+1}</i><div class="tiles" role="img" aria-label="${[...e.v].map((d,j)=>d+' '+names[e.fb[j]]).join(', ')}">${[...e.v].map((d,j)=>tile(d,e.fb[j])).join('')}</div></div>`;
  return `<div class="h ${isNew?'new':''}"><i>${i+1}</i><div class="tiles">${[...e.v].map(d=>tile(d)).join('')}</div><div class="cnt num"><span class="cg" aria-label="${e.g} en su posición">${e.g}</span><span class="cy" aria-label="${e.y} en otra posición">${e.y}</span></div></div>`;
}
function scoreView(){
  const c=V.cfg,sub=p=>`${V.log[p].length}${c.max?' de '+c.max:''} ${V.log[p].length===1&&!c.max?'intento':'intentos'}`;
  const pl=p=>`<div class="pl c${p} ${p?'r':''} ${V.phase==='play'&&V.turn===p?'on':''}"><span>${esc(V.names[p])}</span><small>${sub(p)}</small></div>`;
  return `<div class="score">${pl(0)}<div class="pts num">${V.score[0]}–${V.score[1]}<small>Ronda ${V.round}</small></div>${pl(1)}</div>`;
}
function playView(){
  const chat=mode==='host'||mode==='guest';
  const me=V.me,o=1-me,mine=V.turn===me&&!handoff,on=esc(V.names[o]);
  const p=ui.tab==='me'?me:o,log=V.log[p],best={};
  if(V.cfg.fb==='pos') V.log[me].forEach(e=>{if(e.t==='g')[...e.v].forEach((d,i)=>{const c=e.fb[i],r='xyg';if(best[d]===undefined||r.indexOf(c)>r.indexOf(best[d]))best[d]=c})});
  V.log[me].forEach(e=>{if(e.t==='h')best[e.d]='g'});
  const isNew=ui.tab==='me'&&V.log[me].length>ui.seen;ui.seen=V.log[me].length;
  const msg=handoff?'Intento registrado':mine?(V.lastCall?'¡Última oportunidad para empatar!':'Tu turno'):(V.lastCall?`Última oportunidad de ${on}`:mode==='solo'?`${on} está pensando…`:`Turno de ${on}`);
  const empty=ui.tab==='me'?(V.cfg.fb==='count'?'Tus intentos aparecerán aquí. En verde, cuántos van en su posición; en amarillo, cuántos van en otra.':'Tus intentos aparecerán aquí. Verde: en su posición. Amarillo: está en otra. Gris: no está.'):`${on} todavía no ha intentado.`;
  const head=`${netBar()}${scoreView()}
  <div class="turn c${handoff?me:V.turn}" role="status"><span>${msg}</span><span id="clk" class="num"></span></div>
  <div class="row bar"><div class="tabs grow" role="tablist"><button role="tab" data-act="tab" data-v="me" aria-selected="${ui.tab==='me'}">Mis intentos</button><button role="tab" data-act="tab" data-v="op" aria-selected="${ui.tab!=='me'}">Los de ${on}</button></div>${soundBtn()}</div>
  <div class="hist" id="hist">${log.length?log.map((e,i)=>rowView(e,i,isNew&&i===log.length-1)).join(''):`<p class="empty">${empty}</p>`}</div>`;
  if(handoff) return head+`<button class="btn c${o}" data-act="pass">Pasar el teléfono a ${on}</button>`;
  return head+`${inputView(false)}
  <div class="tools"><button data-act="note" aria-pressed="${ui.note}">${ui.note?'Toca para tachar':by(V.cfg,'Tachar dígitos','Tachar letras')}</button>${V.cfg.hint?`<button data-act="hint" ${V.hint?'':'disabled'}>Pedir pista</button>`:''}<button data-act="peek" aria-pressed="${ui.peek}">${ui.peek?`<span class="num">${V.mine}</span>`:by(V.cfg,'Mi número','Mi palabra')}</button></div>
  ${padView(best,isWord(V.cfg))}
  <div class="row"><button class="btn alt" style="flex:1" data-act="del" ${ui.buf?'':'disabled'}>Borrar</button><button class="btn c${me}" style="flex:2" data-act="ok" ${mine&&online()&&ui.buf.length===V.cfg.digits?'':'disabled'}>${mine?'Probar':'Espera tu turno'}</button></div>
  <div class="tools">${!chat?'':Object.entries(REACTIONS).map(([e,[name,svg]])=>`<button data-act="emo" data-e="${e}" aria-label="Enviar ${name}">${svg}</button>`).join('')}<button data-act="quit" style="font-size:14px">Salir</button></div>`;
}
function endView(){
  const w=V.winner,match=V.phase==='match',me=V.me,loc=mode==='local';
  const both=w<0&&[0,1].every(p=>V.log[p].some(e=>e.v===V.secrets[1-p]));
  const title=w<0?(both?'¡Empate! Los dos acertaron':by(V.cfg,'Nadie lo descubrió','Nadie la descubrió')):loc?`¡${esc(V.names[w])} gana${match&&V.cfg.wins>1?' la partida':''}!`:w===me?(match&&V.cfg.wins>1?'¡Ganaste la partida!':'¡Ganaste!'):`${esc(V.names[w])} ganó${match&&V.cfg.wins>1?' la partida':''}`;
  const block=p=>`<div class="card stack"><b style="color:var(--p${p})">${by(V.cfg,'El número','La palabra')} de ${esc(V.names[p])}</b><div class="tiles">${[...V.secrets[p]].map(d=>tile(d)).join('')}</div><small class="soft">${esc(V.names[1-p])}: ${V.log[1-p].some(e=>e.v===V.secrets[p])?by(V.cfg,'lo','la')+' descubrió en '+V.log[1-p].length+(V.log[1-p].length===1?' intento':' intentos'):by(V.cfg,'no lo descubrió','no la descubrió')}</small></div>`;
  const wait=!loc&&V.ready[me];
  return `${netBar()}${scoreView()}<h2 class="push" style="font-size:34px" role="status">${title}</h2>
  ${match&&V.cfg.prize?`<p class="prize"><b>La apuesta:</b> ${esc(V.cfg.prize)}</p>`:''}
  ${block(0)}${block(1)}
  <div class="stack push"><button class="btn ${w>=0?'c'+w:''}" data-act="next" ${wait?'disabled':''}>${wait?`Esperando a ${esc(V.names[1-me])}…`:match?'Jugar la revancha':'Siguiente ronda'}</button>
  ${!loc&&V.ready[1-me]&&!wait?`<p class="soft" style="text-align:center">${esc(V.names[1-me])} quiere seguir jugando.</p>`:''}
  <button class="link" data-act="quit">Salir</button></div>`;
}
let lastScreen='';
function render(){
  const f=document.activeElement,fid=f&&f.id,st=document.getElementById('hist'),keep=st?st.scrollTop:0;
  const typed=fid&&f.tagName==='INPUT'?[f.selectionStart,f.value]:null;
  $.innerHTML=screens[screen]();
  const playing=screen==='game'&&!cover&&V.phase==='play';
  $.className=playing?'fit':'';
  const h=document.getElementById('hist');
  if(h){const k=ui.tab+V.log.map(l=>l.length)+V.me;if(ui.hk!==k){h.scrollTop=h.scrollHeight;ui.hk=k}else h.scrollTop=keep}
  if(typed){const n=document.getElementById(fid);if(n){n.value=typed[1];n.focus();try{n.setSelectionRange(typed[0],typed[0])}catch(e){}}}
  const sc=screen+(V?V.phase+cover:'');if(sc!==lastScreen){scrollTo(0,0);lastScreen=sc}
}
let tt;function toast(m){document.querySelectorAll('.toast').forEach(e=>e.remove());const d=document.createElement('div');d.className='toast';d.textContent=m;document.getElementById('live').append(d);clearTimeout(tt);tt=setTimeout(()=>d.remove(),2600)}
/* p es quien la envía: la reacción sale con su color. */
function fly(e,p){if(!Object.keys(REACTIONS).includes(e))return;Sonido.emo();const d=document.createElement('div');d.className='fly c'+p;d.innerHTML=REACTIONS[e][1];document.body.append(d);setTimeout(()=>d.remove(),1800)}

/* ============ Acciones ============ */
function leave(){if(screen==='lobby')store.set(LOBBY,null);netStop();clearTimeout(botTimer);S=V=null;mode=null;cover=handoff=false;guestTok=null;joinErr='';room='';marksBy={};resetUi();screen='home';render()}
const acts={
  home:leave,
  setup(b){if(b.dataset.m==='host'&&Instalar.blocked())return;mode=b.dataset.m;ui.custom=!!b.dataset.open;screen='setup';render()},
  pair(){mode=null;screen='pair';render()},
  custom(){ui.custom=!ui.custom;render()},
  quick(){
    const s=store.get('clave-save');
    if(s&&!(s.S&&s.S.phase==='match')&&!confirm('Tienes una partida sin terminar. ¿Empezar otra?')) return;
    mode='solo';acts.start();
  },
  join(){if(Instalar.blocked())return;mode='guest';screen='join';joinErr='';render()},
  cfg(b){const v=b.dataset.v;cfg[b.dataset.k]=isNaN(v)?v:+v;savePrefs();render()},
  tog(b){cfg[b.dataset.k]=!cfg[b.dataset.k];savePrefs();render()},
  prize(){let p;do p=PRIZES[Math.floor(Math.random()*PRIZES.length)];while(p===cfg.prize);cfg.prize=p;savePrefs();document.getElementById('pz').value=p},
  start(){
    names=names.map(n=>n.trim());cfg.prize=cfg.prize.trim();savePrefs();
    S=V=null;guestTok=null;marksBy={};resetUi();
    if(mode==='host'){if(Instalar.blocked())return;screen='lobby';host(true);render();return}
    if(mode==='solo'){S=newMatch(Object.assign(matchCfg(),{prize:''}),[names[0]||'Jugador',BOT_NAME]);sync();return}
    S=newMatch(matchCfg(),[names[0]||'Jugador 1',names[1]||'Jugador 2']);viewer=0;cover=true;handoff=false;sync();
  },
  async share(){
    const url=location.href.split('#')[0]+'#'+room,text=`Te reto a Clave a dos. Sala ${room}`;
    if(navigator.share){try{await navigator.share({title:'Clave a dos',text,url});}catch(e){}return}
    try{await navigator.clipboard.writeText(text+': '+url);toast('Enlace copiado')}catch(e){prompt('Copia el enlace:',url)}
  },
  dojoin(){
    if(Instalar.blocked()) return;
    room=room.trim().toUpperCase();names[0]=names[0].trim();savePrefs();
    if(room.length!==5){joinErr='El código tiene 5 letras.';render();return}
    joinErr='';ui.joining=true;V=null;render();guest();
  },
  resume(){
    const s=store.get('clave-save');if(!s) return;
    if((s.mode==='host'||s.mode==='guest')&&Instalar.blocked()) return;
    mode=s.mode;room=s.room||'';resetUi();
    if(mode==='guest'){screen='join';ui.joining=true;render();guest();return}
    S=s.S;guestTok=s.guestTok;S.deadline=null;S.paused=null;
    if(mode==='local'){
      viewer=S.phase==='play'?S.turn:S.phase==='secret'?(S.secrets[0]?1:0):0;cover=S.phase==='play'||S.phase==='secret';handoff=false;sync();
    }else if(mode==='solo'){arm(S);sync()}
    else{if(S.phase==='play'&&S.cfg.timer)S.paused=S.cfg.timer*1000;host(false);sync()}
  },
  quit(){
    const live=V&&(V.phase==='play'||V.phase==='secret');
    if(live&&!confirm('¿Salir de la partida? Podrás continuarla desde el inicio.')) return;
    // salir de «Unirme» o de la sala de espera no borra una partida guardada de otro tipo
    if(!live&&(V||(store.get('clave-save')||{}).mode===mode)) store.set('clave-save',null);
    send({t:'bye'});const p=peer;peer=null;setTimeout(()=>{if(p)try{p.destroy()}catch(e){}},300);
    if(location.hash)history.replaceState(null,'',location.pathname+location.search);
    leave();
  },
  uncover(){cover=false;if(S.phase==='play')arm(S);sync()},
  pass(){handoff=false;marksBy[viewer+'-'+S.round]=ui.marks;viewer=S.turn;cover=true;sync()},
  install(){Instalar.start()},
  snd(){Sonido.toggle();render()},
  key(b){
    const d=b.dataset.d;
    if(ui.note&&V.phase==='play'){ui.marks[d]=!ui.marks[d];Sonido.tap();render();return}
    if(ui.buf.length>=V.cfg.digits) return;
    if(!V.cfg.repeat&&ui.buf.includes(d)){Sonido.no();toast('En esta partida no se repiten dígitos');return}
    ui.buf+=d;Sonido.key(isWord(V.cfg)?d.charCodeAt(0)%10:+d);render();
  },
  del(){if(ui.buf)Sonido.del();ui.buf=ui.buf.slice(0,-1);render()},
  rand(){ui.buf=randomSecret(V.cfg);ui.hide=false;render()},
  hide(){ui.hide=!ui.hide;render()},
  note(){ui.note=!ui.note;render()},
  peek(){ui.peek=!ui.peek;render()},
  tab(b){ui.tab=b.dataset.v;render()},
  ok(){
    const v=ui.buf;if(v.length<V.cfg.digits) return;
    if(V.phase==='play'&&(V.turn!==V.me||handoff||!online())) return;
    if(V.phase==='secret'&&mode==='guest'&&!linkUp){toast('Espera a que vuelva la conexión');return}
    const err=problem(V.cfg,v);if(err){Sonido.no();toast(err);return} // no borra lo escrito
    ui.buf='';ui.tab='me';play({t:V.phase==='play'?'guess':'secret',v});
  },
  hint(){if(confirm(by(V.cfg,'La pista revela un dígito, pero gasta este turno. ¿La pides?','La pista revela una letra, pero gasta este turno. ¿La pides?'))){ui.tab='me';play({t:'hint'})}},
  next(){play({t:'next'})},
  emo(b){send({t:'emo',e:b.dataset.e});fly(b.dataset.e,V.me)}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act;if(!['key','del','ok','emo','snd','hint'].includes(a))Sonido.tap();acts[a](b)});
document.addEventListener('input',e=>{
  const v=e.target.value;
  if(e.target.id==='n0')names[0]=v;if(e.target.id==='n1')names[1]=v;if(e.target.id==='pz')cfg.prize=v;if(e.target.id==='rc')room=v.toUpperCase();
  savePrefs();
});
document.addEventListener('keydown',e=>{
  if(screen!=='game'||cover||handoff||!V||e.ctrlKey||e.metaKey||!(V.phase==='play'||V.phase==='secret'&&!V.mine)) return;
  const d=isWord(V.cfg)?plainLetter(e.key):/^\d$/.test(e.key)?e.key:'';
  if(d)acts.key({dataset:{d}});
  else if(e.key==='Backspace')acts.del();
  else if(e.key==='Enter'&&e.target.tagName!=='BUTTON')acts.ok();
});
const inv=location.hash.slice(1).toUpperCase();
if(/^[A-Z]{5}$/.test(inv)){
  const s=store.get('clave-save');
  if(s&&s.mode==='guest'&&s.room===inv){render();acts.resume()}
  else{room=inv;mode='guest';screen='join';render()}
}else{
  const l=store.get(LOBBY);
  if(!inv&&l&&Date.now()-l.at<LOBBY_TIME&&navigator.onLine&&window.Peer){mode='host';room=l.room;screen='lobby';host(false)}
  render();
}

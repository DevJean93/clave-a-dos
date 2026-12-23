'use strict';
/* ============ Ronda guiada ============
   Enseña a jugar con un número fijo. Tiene su propio estado y no usa S ni V,
   así que no toca la partida guardada ni las estadísticas. Se carga al final. */
const TUTOR_KEY='clave-tutorial';
/* Con los dos intentos guiados solo queda una respuesta posible: 4728. Si cambia un número, revisar los otros y los textos. */
const TUTOR={secret:'4728',first:'4297',second:'4872'};
const TUTOR_CFG={digits:4,repeat:true};
let T=null; // {step: first | explain | second | alone | done, log, misses, back}

const tutorNum=v=>`<b class="num">${v}</b>`;
/* Número que hay que escribir en este paso, o vacío si la persona elige. */
const tutorTarget=()=>T.step==='first'?TUTOR.first:T.step==='second'?TUTOR.second:T.step==='alone'&&T.misses>1?TUTOR.secret:'';
const tutorTyping=()=>['first','second','alone'].includes(T.step);

function tutorText(){
  if(T.step==='first') return ['Descubre el número secreto',`Tiene 4 dígitos. Para empezar, escribe ${tutorNum(TUTOR.first)} y toca Probar.`];
  if(T.step==='second') return ['Usa lo que ya sabes',`Deja el 4 donde está, cambia de lugar el 7 y el 2, y prueba el 8 en vez del 9: ${tutorNum(TUTOR.second)}.`];
  if(!T.misses) return ['¡Tienes los cuatro dígitos! Ahora te toca a ti','El 4 va primero. Ordena el 2, el 7 y el 8 sin repetir un lugar donde ya salieron en amarillo.'];
  if(T.misses===1&&T.log[T.log.length-1][2]==='2') return ['¡Casi! El 2 ya está en su lugar','El 7 salió amarillo en el tercero y en el cuarto, así que va en el segundo.'];
  if(T.misses===1) return ['Todavía no. Mira el 2','Salió amarillo en el segundo y en el cuarto lugar, así que va en el tercero.'];
  return ['Queda una sola opción',`El 2 va tercero, el 7 segundo y el 8 al final. Escribe ${tutorNum(TUTOR.secret)}.`];
}
function tutorPanel(best){
  if(T.step==='explain') return `<div class="card" role="status">
    <div class="leg">${tile(4,'g')}<span><b>Verde:</b> el 4 está y va en ese lugar.</span></div>
    <div class="leg">${tile(2,'y')}${tile(7,'y')}<span><b>Amarillo:</b> el 2 y el 7 están, pero en otro lugar.</span></div>
    <div class="leg">${tile(9,'x')}<span><b>Gris:</b> el 9 no está.</span></div>
  </div><button class="btn c0" data-act="tutorNext">Seguir</button>`;
  if(T.step==='done') return `<h2 role="status">¡Lo descubriste!</h2>
  <p>En una partida se turnan: tú buscas el número de tu rival y tu rival busca el tuyo. Gana quien lo descubra primero.</p>
  ${T.back==='join'?'<button class="btn c1" data-act="tutorExit">Volver a la sala</button>'
    :'<button class="btn c0" data-act="tutorBot">Jugar contra el bot</button><button class="btn alt" data-act="tutorExit">Ir al inicio</button>'}
  <button class="link" data-act="tutor">Repetir la ronda guiada</button>`;
  const [title,text]=tutorText();
  return `<div class="say near" role="status"><b>${title}</b><p>${text}</p></div>
  <div class="in" aria-label="Número escrito">${Array.from({length:TUTOR_CFG.digits},(_,i)=>tile(ui.buf[i]===undefined?'':ui.buf[i],i===ui.buf.length?'cur':'')).join('')}</div>
  ${padView(best)}
  <div class="row"><button class="btn alt" style="flex:1" data-act="del" ${ui.buf?'':'disabled'}>Borrar</button><button class="btn c0" style="flex:2" data-act="ok" ${ui.buf.length===TUTOR_CFG.digits?'':'disabled'}>Probar</button></div>`;
}
let tutorNew=false;
screens.tutor=()=>{
  const best={};
  const rows=T.log.map((v,i)=>{
    const fb=feedback(TUTOR.secret,v);
    [...v].forEach((d,j)=>{if(best[d]===undefined||'xyg'.indexOf(fb[j])>'xyg'.indexOf(best[d]))best[d]=fb[j]});
    return rowView({t:'g',v,fb},i,tutorNew&&i===T.log.length-1);
  });
  return `<div class="tutor"><div class="row"><h2 class="grow">Aprende a jugar</h2>${soundBtn()}${T.step==='done'?'':'<button class="link" data-act="tutorExit">Saltar</button>'}</div>
  <div class="tries">${rows.join('')}</div>
  ${tutorPanel(best)}</div>`;
};

/* En los pasos guiados solo se puede tocar el dígito que sigue. */
const tutorDraw=render;
render=function(){
  tutorDraw();
  if(screen!=='tutor') return;
  const target=tutorTarget(),box=$.querySelector('.tries');
  box.scrollTop=box.scrollHeight;
  if(!target||!tutorTyping()) return;
  $.querySelectorAll('.pad button').forEach(b=>{
    const next=b.dataset.d===target[ui.buf.length];
    b.disabled=!next;b.classList.toggle('next',next);
  });
  if(ui.buf===target) $.querySelector('[data-act=ok]').classList.add('next');
};

const tutorKeys={
  key(b){
    const d=b.dataset.d,target=tutorTarget();
    if(!tutorTyping()||ui.buf.length>=TUTOR_CFG.digits) return;
    if(target&&d!==target[ui.buf.length]){Sonido.no();return}
    ui.buf+=d;Sonido.key(+d);render();
  },
  del(){if(!ui.buf)return;Sonido.del();ui.buf=ui.buf.slice(0,-1);render()},
  ok(){
    const v=ui.buf;
    if(!tutorTyping()||problem(TUTOR_CFG,v)) return;
    ui.buf='';T.log.push(v);
    if(v===TUTOR.secret){T.step='done';tutorDone();Sonido.win();confetti()}
    else{
      if(T.step==='first') T.step='explain';
      else if(T.step==='second') T.step='alone';
      else T.misses++;
      Sonido.reveal({v,fb:feedback(TUTOR.secret,v)});
    }
    tutorNew=true;render();tutorNew=false;
  }
};
for(const k in tutorKeys){const base=acts[k];acts[k]=b=>(screen==='tutor'?tutorKeys[k]:base)(b)}
const tutorDone=()=>store.set(TUTOR_KEY,true);
Object.assign(acts,{
  tutor(){
    const back=screen==='tutor'?T.back:screen;
    T={step:'first',log:[],misses:0,back};resetUi();screen='tutor';render();scrollTo(0,0);
  },
  tutorNext(){T.step='second';render()},
  tutorExit(){
    tutorDone();
    if(T.back==='join'){resetUi();screen='join';render()}else leave();
  },
  tutorBot(){acts.quick()}
});
document.addEventListener('keydown',e=>{
  if(screen!=='tutor'||e.ctrlKey||e.metaKey||e.altKey) return;
  if(/^\d$/.test(e.key))acts.key({dataset:{d:e.key}});
  else if(e.key==='Backspace')acts.del();
  else if(e.key==='Enter'&&e.target.tagName!=='BUTTON')T.step==='explain'?acts.tutorNext():acts.ok();
});

/* Se abre sola la primera vez, pero no a quien ya jugó ni a quien llega con un enlace. */
const tutorKnown=()=>store.get(TUTOR_KEY)||store.get('clave-save')||store.get(DAILY_KEY)||pastRounds().length||names.some(n=>n.trim());
if(screen==='home'&&!location.hash&&!tutorKnown()) acts.tutor();

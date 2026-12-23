'use strict';
/* Explica cada intento con palabras y le pone animación. Se carga después de juego.js. */
const LABEL={g:'Correcto',y:'Otro lugar',x:'No está'};
const plural=(n,uno,varios)=>`${n} ${n===1?uno:varios}`;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const seen={row:'',turn:'',buf:0,end:''};

function countOf(e){
  const g=e.fb?[...e.fb].filter(c=>c==='g').length:e.g;
  const y=e.fb?[...e.fb].filter(c=>c==='y').length:e.y;
  return {g,y,x:e.v.length-g-y,n:e.v.length};
}
function detail({g,y,x},full=true,word=false){
  if(!g&&!y) return word?'ninguna letra está':'ningún dígito está';
  const parts=[];
  if(g) parts.push(word?plural(g,'correcta','correctas'):plural(g,'correcto','correctos'));
  if(y) parts.push(`${y} en otro lugar`);
  if(x&&full) parts.push(plural(x,'no está','no están'));
  return parts.join(', ');
}
function verdict({g,y,n},word=false){
  if(g===n) return ['good',word?'¡La descubriste!':'¡Lo descubriste!'];
  if(g+y===0) return ['',word?'Ninguna de esas letras está':'Ninguno de esos dígitos está'];
  if(g+y===n) return ['near',word?'¡Tienes todas las letras! Falta ordenarlas':'¡Tienes todos los dígitos! Falta ordenarlos'];
  if(g===n-1) return ['good',word?'¡Casi! Te falta una':'¡Casi! Te falta uno'];
  if(g>0) return ['good','¡Vas bien!'];
  return ['near',word?'Hay letras buenas, pero en otro lugar':'Hay dígitos buenos, pero en otro lugar'];
}
function el(cls,html){const d=document.createElement('div');d.className=cls;d.innerHTML=html;return d}

function explainLast(hist){
  const mine=ui.tab==='me',p=mine?V.me:1-V.me,log=V.log[p],e=log[log.length-1];
  if(!e||e.t!=='g') return;
  const id=[V.round,p,log.length].join('-'),anim=mine&&seen.row!==id&&hist.lastElementChild.classList.contains('new')?' anim':'';
  if(mine) seen.row=id;
  if(e.fb) hist.append(el('res'+anim,[...e.fb].map(c=>`<span class="${c}">${c==='g'&&isWord(V.cfg)?'Correcta':LABEL[c]}</span>`).join('')));
  const c=countOf(e),word=isWord(V.cfg),[tone,title]=verdict(c,word);
  hist.append(el('say '+tone+anim,`<b>${mine?title:'Así le fue a '+esc(V.names[p])}</b>${mine&&!c.g&&!c.y?'':`<small>${detail(c,true,word)}</small>`}`));
}
function explainTurn(){
  const bar=$.querySelector('.turn'),o=1-V.me,log=V.log[o],e=log[log.length-1];
  if(!bar||handoff||V.turn!==V.me) return;
  if(e&&e.t==='g') bar.firstElementChild.append(Object.assign(document.createElement('small'),{textContent:`${V.names[o]} probó ${e.v}: ${detail(countOf(e),false,isWord(V.cfg))}`}));
  const id=[V.round,V.me,V.log[V.me].length].join('-');
  if(seen.turn!==id){seen.turn=id;bar.classList.add('pulse')}
}
function popDigit(){
  const n=ui.buf.length;
  if(n>seen.buf){const t=$.querySelectorAll('.in .t')[n-1];if(t)t.classList.add('pop')}
  seen.buf=n;
}
function celebrate(){
  $.querySelectorAll('.card .tiles').forEach((box,p)=>{
    if(V.log[1-p].some(e=>e.v===V.secrets[p])){box.classList.add('new');[...box.children].forEach(t=>t.classList.add('g'))}
  });
  const id=[V.round,V.score,V.log.map(l=>l.length)].join('-');
  if(seen.end===id){$.querySelectorAll('.tiles.new').forEach(b=>b.classList.remove('new'));return}
  seen.end=id;$.querySelector('h2').classList.add('big');
  if(V.winner<0||(mode!=='local'&&V.winner!==V.me)) return;
  confetti();
}
function confetti(){
  if(calm) return;
  for(let i=0;i<50;i++){
    const d=document.createElement('i'),t=1.8+Math.random()*1.6;
    d.className='papel';
    d.style.cssText=`left:${Math.random()*100}vw;background:var(--${['p0','p1','ok','mid'][i%4]});animation-duration:${t}s;animation-delay:${Math.random()*.6}s`;
    document.body.append(d);setTimeout(()=>d.remove(),4200);
  }
}

const drawBase=render;
render=function(){
  const old=document.getElementById('hist'),keep=old?old.scrollTop:0,key=ui.hk;
  drawBase();
  if(screen!=='game'||cover) return;
  if(V.phase==='round'||V.phase==='match'){celebrate();return}
  popDigit();
  if(V.phase!=='play') return;
  explainTurn();
  const h=document.getElementById('hist');
  explainLast(h);
  h.scrollTop=ui.hk===key?keep:h.scrollHeight;
};
render();

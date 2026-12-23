'use strict';
/* ============ Bot para jugar en solitario (no toca la pantalla) ============
   Recibe lo mismo que vería un rival humano (viewOf): sus intentos y las respuestas.
   Nunca recibe el número secreto del jugador. */
const BOT_NAME='Bot';
/* Probabilidad de que recuerde cada respuesta anterior al pensar el siguiente intento. */
const BOT_MEMORY={easy:.25,normal:.75,hard:1};

/* Cuenta dígitos en su posición (g) y en otra (y), igual que feedback() pero sin crear textos. */
const botLeft=new Int8Array(10);
function botCount(secret,guess){
  let g=0,y=0;botLeft.fill(0);
  for(let i=0;i<guess.length;i++) if(guess[i]===secret[i]) g++; else botLeft[secret[i]]++;
  for(let i=0;i<guess.length;i++) if(guess[i]!==secret[i]&&botLeft[guess[i]]>0){y++;botLeft[guess[i]]--}
  return g*10+y;
}
/* Todos los números que siguen siendo posibles según las respuestas dadas. */
function botCandidates(cfg,clues,used){
  const n=cfg.digits,allowed=Array.from({length:n},()=>new Set([0,1,2,3,4,5,6,7,8,9]));
  const checks=clues.map(e=>{
    const v=[...e.v].map(Number);
    if(e.fb) v.forEach((d,i)=>{if(e.fb[i]==='g')allowed[i]=new Set(allowed[i].has(d)?[d]:[]);else allowed[i].delete(d)});
    const n=c=>[...e.fb].filter(x=>x===c).length;
    return {v,fb:e.fb,sum:e.fb?n('g')*10+n('y'):e.g*10+e.y};
  });
  const out=[],cur=Array(n);
  const fits=()=>checks.every(c=>botCount(cur,c.v)===c.sum&&(!c.fb||feedback(cur,c.v)===c.fb));
  (function fill(i){
    if(i===n){if(fits()){const s=cur.join('');if(!used.has(s))out.push(s)}return}
    for(const d of allowed[i]){
      if(!cfg.repeat&&cur.indexOf(d)>=0&&cur.indexOf(d)<i) continue;
      cur[i]=d;fill(i+1);
    }
  })(0);
  return out;
}
/* Con palabras: primero las conocidas que siguen siendo posibles; si no queda ninguna, el resto de la lista. */
function botWords(cfg,clues,used){
  const key=f=>cfg.fb==='count'?[...f].sort().join(''):f;
  const checks=clues.map(e=>({v:e.v,fb:e.fb?key(e.fb):key('g'.repeat(e.g)+'y'.repeat(e.y)+'x'.repeat(e.v.length-e.g-e.y))}));
  const fits=w=>!used.has(w)&&checks.every(c=>key(feedback(w,c.v))===c.fb);
  const known=WORDS_COMMON[cfg.digits].filter(fits);
  return known.length?known:wordList(cfg.digits).filter(fits);
}
const botPick=a=>a[Math.floor(Math.random()*a.length)];
function botSample(a,n){return a.length<=n?a:Array.from({length:n},()=>botPick(a))}
/* De varias opciones posibles, la que deja menos números por descartar. */
function botBest(cfg,all){
  const answers=botSample(all,250);let best=all[0],low=Infinity;
  for(const g of botSample(all,40)){
    const groups={};let cost=0;
    for(const s of answers){const f=feedback(s,g),k=cfg.fb==='count'?[...f].sort().join(''):f;groups[k]=(groups[k]||0)+1}
    for(const k in groups) cost+=groups[k]*groups[k];
    if(cost<low){low=cost;best=g}
  }
  return best;
}
function botGuess(view,level){
  const mine=view.log[view.me].filter(e=>e.t==='g');
  if(!mine.length) return randomSecret(view.cfg);
  const memory=BOT_MEMORY[level]||BOT_MEMORY.normal;
  const clues=mine.filter(()=>Math.random()<memory);
  const used=new Set(mine.map(e=>e.v));
  if(!clues.length){let v;do v=randomSecret(view.cfg);while(used.has(v));return v}
  const all=(isWord(view.cfg)?botWords:botCandidates)(view.cfg,clues,used);
  if(!all.length) return randomSecret(view.cfg);
  return level==='hard'?botBest(view.cfg,all):botPick(all);
}

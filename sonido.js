'use strict';
/* ============ Sonidos, generados con Web Audio (sin archivos) ============ */
const Sonido=(()=>{
  const KEY='clave-sonido';
  let on=true,ctx=null,out=null;
  try{on=localStorage.getItem(KEY)!=='no'}catch(e){}
  // Los navegadores solo dejan sonar después de que la persona toca la pantalla.
  function unlock(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!on||!AC) return;
    if(!ctx){ctx=new AC();out=ctx.createGain();out.gain.value=.5;out.connect(ctx.destination)}
    if(ctx.state!=='running') ctx.resume().catch(()=>{});
  }
  ['pointerdown','pointerup','keydown'].forEach(t=>document.addEventListener(t,unlock,{capture:true,passive:true}));

  function note(freq,at=0,dur=.12,{type='sine',vol=.3,to=0}={}){
    if(!on||!ctx||ctx.state==='closed') return;
    const t=ctx.currentTime+at,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);
    if(to) o.frequency.exponentialRampToValueAtTime(to,t+dur);
    g.gain.setValueAtTime(.0001,t);
    g.gain.exponentialRampToValueAtTime(vol,t+.01);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g).connect(out);o.start(t);o.stop(t+dur+.02);
  }
  const tune=(list,step,dur,o)=>list.forEach((f,i)=>note(f,i*step,dur,o));
  return {
    get on(){return on},
    toggle(){on=!on;try{localStorage.setItem(KEY,on?'si':'no')}catch(e){}if(on){unlock();this.turn()}},
    tap(){note(420,0,.05,{type:'triangle',vol:.15})},
    key(d){note(440+d*35,0,.07,{type:'triangle',vol:.22})},
    del(){note(300,0,.08,{type:'triangle',vol:.2,to:180})},
    no(){note(160,0,.14,{type:'square',vol:.08})},
    /* Una nota por ficha: aguda si acertó, media si va en otro lugar, grave si no está. */
    reveal(e){
      const marks=e.fb||'g'.repeat(e.g)+'y'.repeat(e.y)+'x'.repeat(e.v.length-e.g-e.y);
      let up=0;
      [...marks].forEach((c,i)=>{
        const at=.12+i*.09;
        if(c==='g') note(660*Math.pow(2,2*up++/12),at,.2,{vol:.3});
        else if(c==='y') note(440,at,.14,{type:'triangle',vol:.26});
        else note(170,at,.1,{type:'triangle',vol:.26});
      });
    },
    hint(){tune([880,1175,1568],.07,.2,{vol:.2})},
    lost(){tune([330,247],.14,.2,{type:'triangle',vol:.25})},
    start(){tune([392,523],.12,.18,{vol:.25})},
    turn(){tune([587,784],.1,.18,{vol:.25})},
    tick(){note(1000,0,.04,{type:'square',vol:.08})},
    emo(){note(500,0,.18,{vol:.22,to:1000})},
    win(){tune([523,659,784,1047],.12,.28,{vol:.3});tune([1319,1568],.12,.4,{vol:.12});note(1047,.5,.6,{type:'triangle',vol:.25})},
    lose(){tune([440,392,330,262],.17,.32,{type:'triangle',vol:.28})},
    draw(){tune([523,440,523],.15,.25,{type:'triangle',vol:.26})},
    /* Decide qué suena al pasar de un estado de la partida al siguiente. */
    change(a,b,shared){
      if(!a||a.me!==b.me||a.round!==b.round) return;
      if(b.phase==='round'||b.phase==='match'){
        if(a.phase==='play') b.winner<0?this.draw():shared||b.winner===b.me?this.win():this.lose();
        return;
      }
      if(b.phase!=='play') return;
      if(a.phase==='secret'){this.start();return}
      const mine=b.log[b.me],o=1-b.me;
      if(mine.length>a.log[b.me].length){
        const e=mine[mine.length-1];
        e.t==='g'?this.reveal(e):e.t==='h'?this.hint():this.lost();
      }else if(b.log[o].length>a.log[o].length) this.turn();
    }
  };
})();

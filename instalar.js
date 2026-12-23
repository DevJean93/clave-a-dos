'use strict';
/* ============ Instalar como app y abrir sin internet ============ */
const Instalar=(()=>{
  let ask=null; // aviso de instalación que ofrece el navegador (Android y computador)
  const installed=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const refresh=()=>{if(screen==='home')render()};
  if('serviceWorker' in navigator&&location.protocol!=='file:')
    addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;refresh()});
  addEventListener('appinstalled',()=>{ask=null;refresh()});
  addEventListener('online',refresh);addEventListener('offline',refresh);
  return {
    view(){
      const net=navigator.onLine?'':'<p class="soft" role="status">Sin internet. Puedes jugar en este mismo teléfono.</p>';
      if(installed()) return net;
      if(ask) return net+'<button class="link" data-act="install">Instalar como app</button>';
      if(ios) return net+'<details><summary>Instalar como app</summary><p>Toca Compartir en el navegador y elige «Agregar a inicio».</p></details>';
      return net;
    },
    async start(){
      if(!ask) return;
      const e=ask;ask=null;e.prompt();
      try{await e.userChoice}catch(x){}
      refresh();
    },
    /* true si la acción necesita internet y no hay */
    blocked(){
      if(navigator.onLine&&window.Peer) return false;
      toast(navigator.onLine?'No cargó la conexión entre teléfonos. Vuelve a abrir el juego':'Necesitas internet para jugar en dos teléfonos');
      return true;
    }
  };
})();

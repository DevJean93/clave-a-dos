'use strict';
/* Hace que el juego abra sin internet.
   Al instalarse lee index.html y guarda todo lo que esa página carga, así que
   un .js o .css nuevo queda incluido con solo agregarlo a index.html.
   Con internet siempre se usa la versión más reciente; la copia es el respaldo. */
const CACHE='clave-a-dos-v1';
const WAIT=4000; // con mala señal, cuánto esperar antes de usar la copia
const HOME=new URL('./',self.location).href;
const EXTRA=['manifest.webmanifest','iconos/icono-192.png','iconos/icono-512.png','iconos/icono-apple.png'];

const local=url=>new URL(url).origin===self.location.origin;
/* no-cache: pregunta al servidor si el archivo cambió, para no mezclar versiones. */
const download=url=>fetch(new Request(url,{mode:local(url)?'same-origin':'cors',credentials:'same-origin',cache:local(url)?'no-cache':'default'}));

function filesIn(html){
  html=html.replace(/<!--[\s\S]*?-->/g,'');
  const tags=html.match(/<(?:script|link)\b[^>]*>/gi)||[];
  return tags.filter(t=>/^<script/i.test(t)||/\brel=["']?(?:stylesheet|manifest|icon|apple-touch-icon)/i.test(t))
    .map(t=>(t.match(/\b(?:src|href)\s*=\s*"([^"]+)"/i)||t.match(/\b(?:src|href)\s*=\s*'([^']+)'/i)||[])[1])
    .filter(u=>u&&!u.startsWith('data:')).map(u=>new URL(u,HOME).href);
}
async function saveAll(){
  const cache=await caches.open(CACHE),page=await download(HOME);
  if(!page.ok) throw new Error('No se pudo guardar la página');
  const urls=new Set([...filesIn(await page.clone().text()),...EXTRA.map(u=>new URL(u,HOME).href)]);
  await Promise.all([...urls].map(async u=>{
    try{
      const r=await download(u);
      if(!r.ok) throw new Error(`${r.status} en ${u}`);
      await cache.put(u,r);
    }catch(e){
      // La librería de conexión viene de otro sitio y sin internet no hace falta: no debe impedir la instalación.
      if(local(u)) throw e;
    }
  }));
  await cache.put(HOME,page);
}
self.addEventListener('install',e=>e.waitUntil(saveAll().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith('clave-a-dos-')&&k!==CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function newest(req,key,e){
  const cache=await caches.open(CACHE);
  const net=fetch(req.mode==='navigate'?req:new Request(req,{cache:'no-cache'})).then(async r=>{
    if(r.ok&&!r.redirected) await cache.put(key,r.clone());
    return r;
  });
  e.waitUntil(net.catch(()=>{}));
  const saved=await cache.match(key);
  if(!saved) return net;
  const late=new Promise(ok=>setTimeout(ok,WAIT,saved));
  return Promise.race([net.then(r=>r.status>=500?saved:r,()=>saved),late]);
}
/* Los archivos de otros sitios llevan la versión en la dirección: no cambian. */
async function savedFirst(req){
  const cache=await caches.open(CACHE),saved=await cache.match(req.url);
  if(saved) return saved;
  const r=await fetch(req);
  if(r.ok&&r.type==='cors') await cache.put(req.url,r.clone());
  return r;
}
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  if(!local(req.url)){
    if(req.destination==='script'||req.destination==='style') e.respondWith(savedFirst(req));
    return;
  }
  const u=new URL(req.url);u.hash='';
  if(req.mode==='navigate'){
    const page=u.origin+u.pathname;
    if(page!==HOME&&page!==HOME+'index.html') return;
    e.respondWith(newest(req,HOME,e));
  }else if(u.href.startsWith(HOME)) e.respondWith(newest(req,u.href,e));
});

// Offline-Modus: Die App startet aus dem Speicher des Geräts und wird im Hintergrund erneuert, sobald Internet da ist.
// Gespeicherte Zeiten liegen im localStorage und werden hier nie angefasst.
const CACHE='cube-timer'; // eigener Name: andere Seiten unter derselben Adresse (github.io) teilen sich den Speicher
const PAGE=new URL('./',self.location).href;
const FILES=[PAGE,'archivo.woff2','manifest.webmanifest','icon-192.png','icon-512.png'];

// Speichert nur vollständige Antworten. Bei der Seite muss es wirklich die App sein, keine Fehler- oder Anmeldeseite.
async function store(key,r){
  if(r.status!==200||r.redirected)return false;
  if(key===PAGE&&!/const APP=\{version:'[\d.]+'/.test(await r.clone().text()))return false;
  await (await caches.open(CACHE)).put(key,r.clone());return true;
}
async function load(key,opt){const r=await fetch(key,{cache:'no-cache',...opt});try{await store(key,r)}catch(e){}return r}

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(Promise.all(FILES.map(async f=>{const key=new URL(f,PAGE).href;if(!await store(key,await fetch(key,{cache:'no-cache'})))throw new Error(key)})));
});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);
  if(q.method!=='GET'||!u.href.startsWith(PAGE))return;
  const page=u.pathname===new URL(PAGE).pathname||u.href.split(/[?#]/)[0]===PAGE+'index.html',key=page?PAGE:u.href;
  const saved=async()=>(await caches.open(CACHE)).match(key);
  // Suche nach einer neuen Version: immer vom Server, nie aus dem Speicher
  if(page&&q.mode!=='navigate'){e.respondWith(load(key,{signal:q.signal}));return}
  // Knopf «Aktualisieren» (?v=…): zuerst vom Server
  if(page&&u.searchParams.has('v')){
    e.respondWith((async()=>{try{const r=await load(key,{signal:AbortSignal.timeout(8000)});if(r.ok)return r}catch(e){}return await saved()||fetch(q)})());return;
  }
  // Alles andere: sofort aus dem Speicher, danach im Hintergrund erneuern
  const fresh=load(key);e.waitUntil(fresh.catch(()=>{}));
  e.respondWith(saved().then(r=>r||fresh));
});

/* Keeps the tree working without internet. New names still show at once: the page always comes from the network first.
   Change the number in CACHE when this file changes the way it saves things. New names in index.html need no change here. */
const CACHE='godani-v1',WAIT=4000;
const at=p=>new URL(p,self.registration.scope).href;
const PAGE=at('./'),FILES=['manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png'].map(at);
/* the same address as the stylesheet link in index.html */
const FONTS='https://fonts.googleapis.com/css2?family=Mukta:wght@400;600&family=Rozha+One&display=swap';
const open=()=>caches.open(CACHE);
/* Google's answers name the request headers they depend on (Vary). The saved copy is good for all of them */
const saved=async url=>(await open()).match(url,{ignoreVary:true});

/* fetch by address, not by the page's own request: that gives a readable answer, good for the stylesheet link and for fonts */
async function get(url,how){const r=await fetch(url,how);if(!r.ok)throw new Error(r.status+' '+url);return r}
async function font(url){const old=await saved(url);if(old)return old;const r=await get(url);await (await open()).put(url,r.clone()).catch(()=>{});return r}

/* save the stylesheet only after its English and Hindi fonts, so the saved pair always fits. Then drop fonts it no longer names */
async function styles(url){
  const r=await get(url),css=await r.clone().text(),c=await open();
  await Promise.all([...css.matchAll(/\/\* (?:latin|devanagari) \*\/[^}]*?url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m=>font(m[1])));
  await c.put(url,r.clone());
  if(url===FONTS)for(const q of await c.keys())if(q.url.startsWith('https://fonts.gstatic.com/')&&!css.includes(q.url))await c.delete(q);
  return r}

/* the whole page has to arrive before it is saved, so a dropped connection never leaves half a page */
async function fresh(net){const r=await net;if(r.ok){const copy=r.clone();await r.clone().arrayBuffer();await (await open()).put(PAGE,copy).catch(()=>{})}return r}

/* the network first. The saved page if the network fails, or takes over 4 seconds; the late answer is still saved for next time */
async function page(net,whole){
  const old=await saved(PAGE);if(!old)return net;
  const late=new Promise(done=>setTimeout(done,WAIT));
  const r=await Promise.race([whole,late]).catch(()=>{});
  return r&&r.status<500?r:old}

self.addEventListener('install',e=>{self.skipWaiting();
  e.waitUntil((async()=>{const c=await open();
    await c.put(PAGE,await get(PAGE,{cache:'no-cache'}));
    await Promise.allSettled([styles(FONTS),...FILES.map(async f=>c.put(f,await get(f,{cache:'no-cache'})))])})())});

/* other sites on the same address keep their own caches, so only ours are cleared */
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('godani-')&&k!==CACHE)await caches.delete(k);
  await self.clients.claim()})()));

self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;
  const u=new URL(q.url),bare=u.origin+u.pathname;
  if(q.mode==='navigate'){if(bare!==PAGE&&bare!==PAGE+'index.html')return;
    const net=fetch(q.url,{cache:'no-cache',redirect:'manual'}),whole=fresh(net);
    e.waitUntil(whole.catch(()=>{}));e.respondWith(page(net,whole))}
  else if(FILES.includes(bare))e.respondWith(fetch(q).catch(async()=>await saved(bare)||Response.error()));
  else if(u.origin==='https://fonts.gstatic.com')e.respondWith(font(q.url).catch(()=>Response.error()));
  else if(u.origin==='https://fonts.googleapis.com'){const now=styles(q.url);e.waitUntil(now.catch(()=>{}));
    e.respondWith(saved(q.url).then(old=>old||now).catch(()=>Response.error()))}
  /* everything else, such as sending a correction to Google Forms, goes out as if this file were not here */
});

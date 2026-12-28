// Lets a video player read the numbered pieces in v/ as one ordinary file called film.mp4.
const q=new URL(self.location).searchParams,PART=+q.get('part'),SIZE=+q.get('bytes'),V=q.get('v');
const url=i=>new URL(`v/${String(i).padStart(2,'0')}.mp4?${V}`,self.registration.scope).href,wait=ms=>new Promise(r=>setTimeout(r,ms));
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
let direct=false;self.addEventListener('message',e=>{if(e.data==='direct')direct=true});   // the page could not store pieces, so fetch them here
async function piece(i,off){
  const c=await caches.open('bigbang-'+V);
  for(let n=0;n<60&&!off();n++){const h=await c.match(url(i));if(h)return h.blob();if(direct)break;await wait(150)}   // the page is still fetching it
  const r=await fetch(url(i));if(!r.ok)throw Error(r.status);return r.blob();
}
self.addEventListener('fetch',e=>{
  if(!new URL(e.request.url).pathname.endsWith('/film.mp4'))return;
  const m=/bytes=(\d+)-(\d*)/.exec(e.request.headers.get('range')||''),a=m?+m[1]:0,b=m&&m[2]?Math.min(+m[2],SIZE-1):SIZE-1;
  if(a>=SIZE)return e.respondWith(new Response(null,{status:416,headers:{'Content-Range':`bytes */${SIZE}`}}));
  let pos=a,off=false,cur=-1,blob;
  const body=new ReadableStream({
    async pull(c){try{
      const i=Math.floor(pos/PART),o=pos-i*PART;if(i!==cur){blob=await piece(i,()=>off);cur=i}
      const end=Math.min(blob.size,o+524288,b-i*PART+1),buf=await blob.slice(o,end).arrayBuffer();if(off)return;
      c.enqueue(new Uint8Array(buf));pos+=end-o;if(pos>b)c.close();
    }catch(err){if(!off)c.error(err)}},
    cancel(){off=true}},{highWaterMark:2});
  e.respondWith(new Response(body,{status:m?206:200,headers:{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':String(b-a+1),...(m?{'Content-Range':`bytes ${a}-${b}/${SIZE}`}:{})}}));
});

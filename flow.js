import { createHostAudio } from './audio/host-audio.js?v=2'
import {prepareBridge} from './prepare.js?v=3'
const loading=document.querySelector('#loading'), statusText=document.querySelector('#status')

const stage=document.querySelector('main')
const hostAudio=createHostAudio()
const registry=[
 {id:'one',url:'one/?restart=1',done:'office:enter-investigation'},
 {id:'xinghan',url:'xinghan.html',done:'flow:complete',ready:'flow:ready'},
 {id:'two',url:'two/',done:'bridge02:complete'},
 {id:'school',slot:2,ready:'flow:ready',done:'flow:complete'},
 {id:'three',url:'three/',done:'bridge03:complete'},
 {id:'haizhou',slot:3,ready:'flow:ready',done:'flow:complete'},
 {id:'four',url:'four/',done:'bridge04:complete'},
 {id:'policy',slot:4,ready:'flow:ready',done:'flow:vote'},
 {id:'end',url:'end/WHOSE-AI.html'}
]
const keys={'reviewer-health':'record','pay-slip':'pay','data-rights':'ownership',delivery:'license'}
const ids=Object.fromEntries(Object.entries(keys).map(([k,v])=>['evidence.xinghan.'+k,'xinghan.'+v]))
Object.assign(ids,{'evidence.qingling.education-access':'school.1','evidence.qingling.history-check':'school.2','evidence.qingling.knowledge-coverage':'school.3','evidence.haizhou.compute-gap':'haizhou.1','evidence.haizhou.team-outlook':'haizhou.2'})
const state={phase:'starting',history:[],evidence:[]}
window.flowState=()=>structuredClone(state)
const record=(event)=>{state.history.push({event,ms:Math.round(performance.now())});console.info('Flow012',event,Math.round(performance.now()))}
function fail(e){loading.hidden=true;console.error(e);document.querySelector('#failure').hidden=false;state.phase='failed'}
let preparedFrame,unity
function enter(i,previous=null,hold=false){
 const scene=registry[i], frame=scene.slot?unity:document.createElement('iframe')
 if(scene.ready)unity=frame
 if(!scene.ready){
  frame.flowAudioSession=hostAudio.session(scene.id)
  frame.flowAudioSession.activate()
 }
 frame.title=scene.id
 frame.allow='fullscreen'
 if(hold){
  preparedFrame=frame
  frame.dataset.enter='0'
  frame.inert=true
  record('unity:warmup')
 }
 frame.dataset.cards=JSON.stringify(Object.entries(ids).map(([id,key])=>({id:key,acquired:state.evidence.includes(id)})).filter(c=>scene.id!=='two'||c.acquired))
 frame.style.opacity='0';frame.style.pointerEvents='none'
 if(!hold){state.phase=scene.id+':loading';record(state.phase)}
 let locked=false
 const events=new AbortController()
 const bind=()=>{
  const win=frame.contentWindow
  const on=(name,fn)=>win.addEventListener(name,fn,{signal:events.signal})
  on('flow:error',e=>fail(e.detail))
  if(scene.ready){
   on("flow:policy",e=>{state.policy=JSON.parse(e.detail)})
   on("flow:summit",e=>{state.phase="summit";record(e.detail)})
   for(const step of ['boot','prepared','activate','loaded'])on('flow:'+step,()=>record('unity:'+step))
  }
  if(scene.id==='one'){
   const observe=new MutationObserver(()=>{
    if(!locked&&!preparedFrame&&win.document.querySelector('.departure:not(.intro) section')){
     observe.disconnect()
     enter(i+1,frame,true)
    }
   })
   observe.observe(win.document.body,{subtree:true,childList:true})
   events.signal.addEventListener('abort',()=>observe.disconnect())
  }
  async function show(){
   if(locked||state.phase==='failed')return
   if(previous){
    record('unity:first-frame')
    // Departure has already faded to black before its completion event.
    frame.inert=false
    preparedFrame=null
    previous.remove()
    previous=null
   }
   loading.hidden=true
   state.phase=scene.id;record(scene.id)

   if(scene.id==='end'){
    const final=new MutationObserver(()=>{
     if(win.document.querySelector('.signature')){final.disconnect();record('signature');window.dispatchEvent(new CustomEvent('flow:finished',{detail:window.flowState()}))}
    })
    final.observe(win.document.body,{childList:true,subtree:true})
   }
   if(scene.ready)releaseWarmup()
   if(scene.ready){
    frame.style.transition='opacity .36s ease'
    frame.addEventListener('transitionend',()=>{frame.style.transition='';record('unity:visible')},{once:true})
   }
   frame.style.opacity='1';frame.style.pointerEvents='auto'
   win.focus();if(scene.ready)win.document.querySelector('canvas').focus()
  }
  if(scene.done)on(scene.done,async e=>{
   if(locked||(state.phase!==scene.id&&!(scene.id==='policy'&&state.phase==='summit')))return
   if(i===0&&e.detail?.location!=='xinghan')return
   locked=true;events.abort();frame.flowAudioSession?.close();record(state.phase+':done')
   state.phase='switching';frame.style.pointerEvents='none';frame.blur()
   frame.inert=true
   if(i===0){state.destination=e.detail;setTimeout(showUnityProgress,450)}
   try{
    if(scene.id==='policy'){
     const value=Number(e.detail)
     if(!e.detail||!Number.isInteger(value)||value<0||value>100)throw Error('Invalid vote')
     state.support=value
     await (await win.engine).Quit()
     frame.remove()
     unity=null
    }else if(scene.ready){
     const evidence=[...new Set(e.detail.split(','))]
     const required=Object.keys(ids).slice(0,({xinghan:4,school:7,haizhou:9})[scene.id])
     if(evidence.length!==required.length||required.some(id=>!evidence.includes(id)))throw Error('Evidence mismatch: '+e.detail)
     state.evidence=evidence
     try{sessionStorage.setItem('flow012.archive',JSON.stringify(evidence))}catch{}
     frame.dataset.enter='0'
     frame.style.opacity='0'
    }else{
     if(scene.id==='three')await frame.animate([{opacity:1},{opacity:0}],{duration:340,fill:'forwards'}).finished
     if(preparedFrame){
      state.phase='xinghan:loading';record(state.phase)
      preparedFrame.dataset.enter='1'
     }else enter(i+1,frame)
     return
    }
    enter(i+1)
   }catch(err){fail(err)}
  })
  if(scene.ready)on(scene.ready,show);else show()
 }
 if(scene.slot){
  bind()
  frame.inert=false
  frame.contentWindow.focus()
  frame.dataset.enter=String(scene.slot)
  return
 }
 if(scene.ready&&!hold)frame.dataset.enter='1'
 frame.onload=bind
 const url=new URL(scene.url,location.href)
 if(scene.id==='end')url.searchParams.set('support',state.support)
 if(!scene.ready&&new URLSearchParams(location.search).has('audioDebug'))url.searchParams.set('audioDebug','1')
 const mount=()=>{frame.src=url.href;stage.append(frame)}
 if(['one','two','three','four'].includes(scene.id)){
  prepareBridge(scene.id,frame.flowAudioSession,warmUnity).then(mount).catch(fail)
 }else mount()
}
enter(0)
// Warm static assets first. Gameplay stays gated until office:enter-investigation.
const warm=new Map()
function releaseWarmup(){
 for(const pending of warm.values())pending.then(url=>{if(url.startsWith('blob:'))URL.revokeObjectURL(url)},()=>{})
 warm.clear()
}
const pieces=[["Build/part-00-d9e10f8ee6eaf93e.bin", 16777216], ["Build/part-01-d948f1ea1fe668ee.bin", 16777216], ["Build/part-02-737fa602a25995ca.bin", 16777216], ["Build/part-03-00327995ce6dbb74.bin", 16777216], ["Build/part-04-3742e78bae19db61.bin", 16777216], ["Build/part-05-744499d97c8b4e6b.bin", 16777216], ["Build/part-06-081a5f8857e87f07.bin", 16777216], ["Build/part-07-36c9a5d7640f0713.bin", 16777216], ["Build/part-08-42533c91d341d2ac.bin", 16777216], ["Build/part-09-0025efc564b8b97d.bin", 16777216], ["Build/part-10-087b6b92ba718575.bin", 16777216], ["Build/part-11-a2a1043c75769068.bin", 16777216], ["Build/part-12-b28cf2eb10591c66.bin", 16777216], ["Build/part-13-cfa7bd0f57ab6f12.bin", 16777216], ["Build/part-14-32292918a6a78c9e.bin", 16777216], ["Build/part-15-898658977224f9c2.bin", 16777216], ["Build/part-16-033c621e4d43c4cb.bin", 16777216], ["Build/part-17-512e99bf5442476e.bin", 15432703]]
const sizes=new Map(pieces)
sizes.set('Build/Xinghan.wasm',24128637)
const total=[...sizes.values()].reduce((a,b)=>a+b,0)
const received=new Map()
let lastUpdate=0
function showUnityProgress(){
 if(state.phase!=='xinghan:loading')return
 const bytes=[...received.values()].reduce((a,b)=>a+b,0)
 if(!loading.hidden&&performance.now()-lastUpdate<150&&bytes<total)return
 lastUpdate=performance.now()
 loading.hidden=false
 statusText.textContent=bytes===total?'正在启动调查场景…':
  '正在下载调查场景　'+(bytes/1e6).toFixed(1)+' / '+Math.ceil(total/1e6)+' MB'
}
// Only content-addressed data parts can be reused across deployments.
// Keep executable JS on Pages. Only the production origin uses the paid mirror.
const mirror='https://whose-ai-game-1588836624.cos.ap-chongqing.myqcloud.com/'
const wasmHash='0883f2fcf4828508ccf9b30eff4aa49d95880319015c2a7d4974cd47af9fcac3'
let useMirror=location.origin==='https://erin9-better.github.io' && !!globalThis.crypto?.subtle
let mirrorFailures=0
async function verifyMirror(path,blob){
 const expected=path.endsWith('.wasm')?wasmHash:path.slice(-20,-4)
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
 const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
 if(!hex.startsWith(expected))throw Error('Unexpected COS content: '+path)
}
let cachePromise
async function download(path,signal){
 const size=sizes.get(path)
 const part=path.endsWith('.bin')
 const cache=part&&await (cachePromise??=Promise.resolve().then(()=>caches.open('whose-ai-parts-v1')).catch(()=>null))
 if(cache){
  const hit=await cache.match(path).then(r=>r?.blob()).catch(()=>null)
  if(hit?.size===size){received.set(path,size);showUnityProgress();return hit}
 }
 const tryMirror=useMirror
 for(let attempt=tryMirror?-1:0;;attempt++){
  const remote=attempt===-1
  const controller=new AbortController()
  const abort=()=>controller.abort()
  signal?.addEventListener('abort',abort,{once:true})
  let timeout
  const reset=()=>{clearTimeout(timeout);timeout=setTimeout(abort,remote?10000:30000)}
  try{
   signal?.throwIfAborted()
   reset()
   const r=await fetch(remote?mirror+path:path,{priority:'low',signal:controller.signal,cache:attempt>0?'reload':'default'})
   if(!r.ok)throw Error(path+' HTTP '+r.status)
   const reader=r.body.getReader(), blocks=[]
   let count=0
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    reset()
    blocks.push(value)
    count+=value.length
    received.set(path,count)
    showUnityProgress()
   }
   if(count!==size)throw Error(path+' incomplete')
   const blob=new Blob(blocks,{type:part?'application/octet-stream':'application/wasm'})
   clearTimeout(timeout)
   if(remote)await verifyMirror(path,blob)
   if(cache)cache.put(path,new Response(blob)).catch(()=>{})
   return blob
  }catch(e){
   abort()
   received.delete(path)
   if(signal?.aborted||attempt>=2)throw e
   if(remote){
    if(++mirrorFailures>=2)useMirror=false
    console.warn('Falling back to Pages',path,e)
    continue
   }
   await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))
  }finally{
   clearTimeout(timeout)
   signal?.removeEventListener('abort',abort)
  }
 }
}
async function loadData(){
 const blobs=[],group=new AbortController()
 let next=0
 async function worker(){
  while(next<pieces.length){
   const i=next++
   blobs[i]=await download(pieces[i][0],group.signal)
  }
 }
 try{await Promise.all(Array.from({length:4},worker))}
 catch(e){group.abort();throw e}
 return URL.createObjectURL(new Blob(blobs,{type:'application/octet-stream'}))
}
window.flowResource=url=>{
 if(warm.has(url))return warm.get(url)
 if(url!=='Build/Xinghan.data'&&url!=='Build/Xinghan.wasm')return url
 const job=url.endsWith('.data')?loadData():download(url).then(blob=>URL.createObjectURL(blob))
 const pending=job.catch(e=>{warm.delete(url);throw e})
 warm.set(url,pending)
 return pending
}
function warmUnity(){
 for(const suffix of ['wasm','data']){
  window.flowResource('Build/Xinghan.'+suffix).catch(console.warn)
 }
}

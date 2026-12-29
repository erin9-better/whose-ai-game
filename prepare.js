import './audio/defaults.js'
const loading=document.querySelector('#loading')
const statusText=document.querySelector('#status')
const startButton=loading.querySelector('button')
const chapterSounds={
 one:{ "office.map.lift": { file: "../two/assets/map-paper.mp3", gain: 0.28 }, "office.search.key": { file: "../one/assets/search-key.wav", gain: 0.42 }, "office.search.key2": { file: "../one/assets/search-key-2.wav", gain: 0.42 }, "office.search.key3": { file: "../one/assets/search-key-3.wav", gain: 0.42 }, "office.search.delete": { file: "../one/assets/search-delete.wav", gain: 0.40 }, "office.mouse": { file: "../one/assets/office-mouse.mp3", gain: 0.30, instantClick: true }, "office.push": { file: "../one/assets/office-push.mp3", gain: 0.30 }, "office.search.submit": { file: "../one/assets/office-search-submit.mp3", gain: 0.30, instantClick: true } },
 two:{ "bridge02.map.lift": { file: "../two/assets/map-paper.mp3", gain: 0.28 }, "bridge02.route.draw": { file: "../two/assets/route-pencil.wav", gain: 0.26 } },
 three:{ "bridge02.route.draw": { file: "../two/assets/route-pencil.wav", gain: 0.26 } },
 four:{ "bridge04.evidence.open": { file: "../four/evidence-paper.mp3", gain: 0.25 } }
}
const names={one:'工作室',two:'调查档案',three:'调查档案',four:'调查档案'}
const common='ui.words.appear board.zoom ui.click ui.confirm ui.notice ui.select ui.dialogue.advance ui.cancel site.click location.unlock labels.appear investigation.complete'.split(' ')
const cardNames='record ownership license pay survey history missing compute team'.split(' ')
function artwork(id){
 const files=['union/office-v3.woff2','union/cue.png']
 if(id==='one')return files.concat([
  'union/detail-atlas.png','union/cork.png','union/survey.png','union/map-investigation.webp',
  'union/map-world.webp','union/bg-reporter-office.webp','union/prop-summit-pass.png',
  'union/prop-appointment-envelope.png'])
 const count={two:4,three:7,four:9}[id]
 return files.concat(id+'/union/survey.png',
   ['detail-atlas','cork',...cardNames.slice(0,count)].map(n=>id+'/media/'+n+'.png'))
}
async function warmFile(path){
 // Fill the normal HTTP cache without starting a bridge's script or timeline.
 for(let attempt=0;;attempt++){
  try{
   const r=await fetch(path,{signal:AbortSignal.timeout(120000),credentials:path.endsWith('.woff2')?'omit':'same-origin',cache:attempt?'reload':'default'})
   if(!r.ok)throw Error(path+' HTTP '+r.status)
   const bytes=await r.blob()
   if(!bytes.size)throw Error('Empty '+path)
   if(path.endsWith('.png')||path.endsWith('.webp')){
    const bitmap=await createImageBitmap(bytes)
    bitmap.close()
   }
   return
  }catch(e){
   if(attempt>=2)throw e
   await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)))
  }
 }
}
export async function prepareBridge(id,session,onReady){
 loading.hidden=false
 startButton.hidden=true
 const sounds={...Object.fromEntries(common.map(key=>[key,window.gameAudioDefaults[key]])),...chapterSounds[id]}
 const tasks=Object.values(sounds).filter(a=>a?.file&&!a.disabled).map(a=>async()=>{
  const url=new URL('audio/'+a.file,location.href).href
  const asset=session.preload(url,!!a.instantClick,!!a.preservePitch)
  if(asset.ready && !await asset.ready) console.warn('Sound unavailable',url)
 })
 // Start large textures alongside short sounds, without executing office scripts.
 const images=artwork(id)
 if(id==='one')images.push('assets/reporter-office-DAA3mO1H.js','assets/index-lhi7VOZv.js')
 const visual=images.map(path=>()=>warmFile(path))
 tasks.unshift(...visual.splice(0,4))
 tasks.push(...visual)
 let next=0,done=0
 function progress(){statusText.textContent='正在准备'+names[id]+'　'+done+' / '+tasks.length}
 progress()
 async function worker(){
  while(next<tasks.length){
   await tasks[next++]()
   done++
   progress()
  }
 }
 await Promise.all(Array.from({length:6},worker))
 if(id==='one'){
  statusText.textContent='谁的智能'
  startButton.hidden=false
  // These images first appear in the computer search results.
  for(const file of ['union/park.png','union/rescue.png'])warmFile(file).catch(console.warn)
  onReady?.()
  await new Promise(resolve=>startButton.onclick=e=>{
   session.unlock(e)
   startButton.onclick=null
   startButton.hidden=true
   resolve()
  })
 }
 statusText.textContent='正在进入'+names[id]+'…'
}

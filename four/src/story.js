const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function fade(node,from,to,ms){
  node.hidden=false
  const a=node.animate([{opacity:from},{opacity:to}],{duration:ms,fill:'both'})
  await a.finished
  node.hidden=to===0
  a.cancel()
}
function confirmSound(){
  const host=window.frameElement?.flowAudioSession
  if(host){
    host.tones([[587.33,0],[880,.105]])
    return
  }
  if(!window.AudioContext)return
  const audio=new AudioContext()
  audio.resume()
  for(const [f,delay] of [[587.33,0],[880,.105]]){
    const osc=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime+delay
    osc.frequency.value=f
    vol.gain.setValueAtTime(0,t)
    vol.gain.linearRampToValueAtTime(.066,t+.015)
    vol.gain.exponentialRampToValueAtTime(.0001,t+.58)
    osc.connect(vol).connect(audio.destination)
    osc.start(t)
    osc.stop(t+.6)
    if(delay)osc.onended=()=>audio.close()
  }
}
import {narrate} from '../vendor/ui.js'
import {room} from './room.js'
import {locations} from './props.js'
import {labels} from './labels.js'
const $=s=>document.querySelector(s)
const canvas=$('canvas'),reader=$('#reader'),black=$('#black'),thought=$('#thought')
const state={bridge:4,date:'2026.06.16',period:'晚',locations,completed:locations.map(l=>l.id),
  appointmentAccepted:true,mapUnlocked:true,submitted:false,policyStarted:false,
  phase:'opening',reading:null,topics:[],destination:null}
function phase(name){state.phase=name;$('main').dataset.phase=name}
async function start(){
  const rig=await room(canvas)
  await document.fonts.load("500 24px Haizhou","劳动")
  const groups=labels(rig.archive)
  const snapshot=()=>structuredClone({...state,cards:rig.cards,evidenceIds:rig.cards.filter(c=>c.acquired).map(c=>c.id)})
  const save=()=>{try{localStorage.setItem('whose-ai.bridge04',JSON.stringify(snapshot()))}catch{}}
  window.bridge04={getState:snapshot,restart:()=>location.reload()}
  let hover=null,elapsed=0,last=0
  const soundedLabels=new Set()
  const labelPitches=[2**(-.5/12),1,2**(.5/12)]
  const inspectable=()=>!state.reading&&['cards','topics','ready'].includes(state.phase)
  function highlight(mesh){
    if(mesh===hover)return
    if(hover)hover.material.emissive.set(0)
    hover=mesh
    if(hover)hover.material.emissive.set(0x39260d)
    canvas.style.cursor=hover?'zoom-in':'default'
    rig.draw()
  }
  canvas.onpointermove=e=>{if(inspectable())highlight(rig.hit(e))}
  canvas.onpointerleave=()=>highlight(null)
  canvas.onclick=e=>{
    if(!inspectable())return
    const card=rig.hit(e)?.userData.card
    if(!card)return
    state.reading=card.id
    window.GameAudio?.play("bridge04.evidence.open",{trigger:"查看调查证据"})
    highlight(null)
    $('#reader img').src=card.path
    $('#reader img').alt=card.name
    reader.hidden=false
    thought.hidden=true
    $('#publish').hidden=true
    $('#reader button').focus()
  }
  function close(){
    if(!state.reading)return
    reader.hidden=true
    window.GameAudio?.play("ui.cancel",{trigger:"关闭调查证据"})
    state.reading=null
    last=performance.now()

    $('#publish').hidden=state.phase!=='ready'
  }
  reader.onclick=e=>{if(e.target.tagName!=='IMG')close()}
  let unmount
  async function advance(){
    if(state.phase!=='awaitContinue')return
    phase('continuing')
    window.GameAudio?.play("ui.dialogue.advance",{trigger:"继续调查总结"})
    await fade(thought,1,0,330)
    unmount()
    phase('ready')
    $('#publish').hidden=false
    $('#publish').animate([{opacity:0},{opacity:1}],420)
  }
  window.addEventListener('click',advance)
  window.onkeydown=e=>{
    if(e.key==='Escape')close()
    if(e.key==='Enter'||e.code==='Space'){
      if(e.repeat){e.preventDefault();return}
      if(state.phase==='awaitContinue'){e.preventDefault();advance()}
    }
  }
  const clamp=v=>Math.max(0,Math.min(1,v))
  function tick(now){
    const dt=Math.max(0,Math.min(200,now-last))
    last=now
    if(!document.hidden&&!state.reading){
      elapsed+=dt
      if(elapsed>=800&&state.phase==='cards')phase('topics')
      if(state.phase==='topics'){
        let dirty=false
        for(const [i,g] of groups.entries()){
          const t=elapsed-800-i*1100
          if(t<0||g.done)continue
          const k=clamp(t/900)
          g.label.material.opacity=clamp((t-90)/770)
          if(g.label.material.opacity>0&&!soundedLabels.has(g.source)){
            soundedLabels.add(g.source)
            window.GameAudio?.play("labels.appear",{automatic:true,pitch:labelPitches[i],trigger:g.source})
          }
          if(!state.topics.includes(g.source))state.topics.push(g.source)
          for(const m of g.members)if(m!==hover)m.material.emissive.set(0x513916).multiplyScalar(Math.sin(k*Math.PI))
          g.done=k===1
          dirty=true
        }
        if(dirty)rig.draw()
        if(elapsed>=4900){
          phase('thought')
          highlight(null)
          thought.hidden=false
          window.GameAudio?.play("ui.words.appear",{automatic:true,trigger:"Thought bubble"})
          unmount=narrate(thought,'我们为AI提供数据，也尝试用它改变生活、发展自己的技术。\n但劳动保障、文化表达与研发能力仍面临挑战。\n现在，该试着寻找答案了。',()=>phase('awaitContinue'))
          return
        }
      }
    }
    requestAnimationFrame(tick)
  }
  $('#publish').onclick=async e=>{
    if(state.phase!=='ready'||state.reading)return
    phase('submitted')
    state.submitted=true
    e.currentTarget.disabled=true
    highlight(null)
    save()
    try{confirmSound()}catch{}
    await wait(200)
    await fade($('#publish'),1,0,220)
    await wait(300)
    phase('reply')
    window.GameAudio?.play("investigation.complete",{trigger:"委员会回复出现"})
    $('#confirm').disabled=true
    await fade($('#brief'),0,1,550)
    await fade($('#confirm'),0,1,320)
    $('#confirm').disabled=false
    if(state.phase==='reply')phase('confirmed')
  }
  $('#confirm').onclick=async e=>{
    if(state.phase!=='confirmed')return
    e.currentTarget.disabled=true
    phase('leaving')
    await fade($('#brief'),1,0,450)
    await fade(black,0,1,1050)
    phase('end')
    state.destination={kind:'policy',scene:'PolicySandbox'}
    save()
    const event=new CustomEvent('bridge04:complete',{detail:snapshot()})
    window.dispatchEvent(event)
  }
  await fade(black,1,0,1350)
  await wait(1200)
  phase('zoom')
  $('#date').hidden=true
  let approachSoundPlayed=false
  await rig.zoom(progress=>{
    if(approachSoundPlayed||progress<.02)return
    approachSoundPlayed=true
    if(progress<.95)window.GameAudio?.play("board.zoom",{automatic:true,pitch:1.25,trigger:"Board approach"})
  })
  phase('cards')
  last=performance.now()
  requestAnimationFrame(tick)
}
start().catch(err=>{black.textContent='无法载入工作室，请检查素材与 WebGL 2 支持。';console.error(err)})


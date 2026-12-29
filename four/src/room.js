import {props} from './props.js'
import * as T from 'three'
import {daylight,wide} from './daylight.js'
import {buildOffice,boardSize as board} from './office.js'
import {catalogue,cardMesh} from './evidence.js'

export async function room(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const {scene,camera}=daylight(renderer)
  const manager=new T.LoadingManager(), loader=new T.TextureLoader(manager)
  const ready=new Promise((resolve,reject)=>{manager.onLoad=resolve;manager.onError=reject})
  const {archive}=buildOffice(scene,url=>loader.load(url))
  props(scene,loader)
  const pose={...wide}
  let frame=0
  const close={...wide,x:board.x,y:board.y-.175,z:board.z+board.width/(16/9)*.566/Math.tan(22*Math.PI/180),
    tx:board.x,ty:board.y-.175,tz:board.z}
  function draw(){
    camera.position.set(pose.x,pose.y,pose.z)
    camera.fov=pose.fov
    camera.lookAt(pose.tx,pose.ty,pose.tz)
    camera.rotateZ(pose.roll)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)

  }
  function move(goal,ms,step){
    cancelAnimationFrame(frame)
    const from={...pose},start=performance.now()
    return new Promise(resolve=>{
      function tick(now){
        const t=T.MathUtils.clamp((now-start)/ms,0,1)
        for(const k in pose)pose[k]=T.MathUtils.lerp(from[k],goal[k],t*t*(3-2*t))
        step?.(t*t*(3-2*t))
        draw()
        if(t<1)frame=requestAnimationFrame(tick)
        else resolve()
      }
      frame=requestAnimationFrame(tick)
    })
  }
  const cards=catalogue(), textures=new T.TextureLoader()
  let revision=0
  async function sync(patches){
    const token=++revision
    const next=cards.map(c=>({...c,...patches.find(p=>p.id===c.id)}))
    const groups=await Promise.all(next.filter(c=>c.acquired&&c.path).map(async c=>{
      const tex=await textures.loadAsync(c.path)
      tex.colorSpace=T.SRGBColorSpace
      tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
      return cardMesh(c,tex)
    }))
    const dispose=g=>g.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()})
    if(token!==revision)return groups.forEach(dispose)
    cards.splice(0,cards.length,...next)
    archive.children.forEach(dispose)
    archive.clear()
    groups.forEach(g=>archive.add(g))
    renderer.shadowMap.needsUpdate=true
    draw()
    if(groups.length===9)window.dispatchEvent(new CustomEvent('bridge04:topics-ready',{
      detail:{cards:structuredClone(cards),archive,draw}
    }))
  }
  await ready
  const resize=new ResizeObserver(()=>{

    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    draw()
  })
  resize.observe(canvas)
  await sync(JSON.parse(window.frameElement?.dataset.cards||'[]'))
  const ray=new T.Raycaster()
  function hit(e){
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera)
    return ray.intersectObjects(archive.children,true).find(x=>x.object.userData.card)?.object
  }
  return {cards,archive,scene,hit,draw,zoom:step=>move(close,2300,step)}
}

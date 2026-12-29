import * as T from 'three'
import {layout} from './evidence.js'

// Each label is its own object in the archive coordinate system.
export function labels(archive){
  const cards=archive.children.map(g=>g.children[0])
  return Object.entries(layout).map(([source,{topic:name,title,x}],i)=>{
    const members=cards.filter(m=>m.userData.card.source===source)
    const canvas=document.createElement('canvas')
    canvas.width=1200;canvas.height=272
    const ctx=canvas.getContext('2d')
    ctx.shadowColor='#311a0fb0';ctx.shadowBlur=12;ctx.shadowOffsetY=9
    ctx.fillStyle='#203340';ctx.fillRect(14,8,1172,239)
    ctx.shadowColor='transparent'
    ctx.fillStyle='#ceb17c';ctx.fillRect(14,8,13,239)
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='500 59px Haizhou, sans-serif';ctx.fillStyle='#e3c996'
    ctx.fillText(title,600,73)
    ctx.font='bold 88px Haizhou, sans-serif';ctx.fillStyle='#fff4dc'
    ctx.fillText(name,600,172,1110)
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
    const label=new T.Mesh(new T.PlaneGeometry(1.35,.306),new T.MeshBasicMaterial({
      map:tex,transparent:true,opacity:0,depthWrite:false,toneMapped:false}))
    label.name=name
    label.position.set(x,.813,0)
    label.rotation.z=[.008,-.012,-.006][i]
    archive.add(label)
    return {source,label,members}
  })
}

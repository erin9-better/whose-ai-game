import * as T from 'three'

// Board coordinates in metres. Each row gives image, title, x, y, tilt.
export const layout={
  xinghan:{title:'星瀚数据标注中心',topic:'劳动与数据权益',x:-1.485,cards:[
    ['record','审核员精神崩溃记录',-1.81,.247,3],
    ['ownership','星瀚条款：成果归属',-1.16,.267,-2],
    ['license','星瀚条款：永久境外授权',-1.785,-.55,-2],
    ['pay','星瀚条款：计件与返工不计费',-1.17,-.53,3]]},
  school:{title:'青岭社区学校',topic:'AI知识真实性与包容度',x:.055,cards:[
    ['survey','教育AI工具使用情况调查',-.268,.25,-2],
    ['history','AI历史知识回答异常记录',.383,.23,3],
    ['missing','未被收录的世界',.05,-.55,-2]]},
  haizhou:{title:'海州国家AI研究中心',topic:'自主研发能力',x:1.545,cards:[
    ['compute','海州计算设备缺口与外部限制记录',1.25,-.065,3],
    ['team','海州核心团队动向与多任务评估',1.84,-.21,-3]]}
}
export function catalogue(){
  return Object.entries(layout).flatMap(([source,g])=>g.cards.map(([key,name,x,y,rotation],i)=>({
    id:source+'.'+(source==='xinghan'?key:i+1),source,name,topic:g.topic,x,y,rotation,
    path:'./media/'+key+'.png',acquired:true
  })))
}

export function cardMesh(data,map){
  const group=new T.Group()
  group.position.set(data.x,data.y,0)
  group.rotation.z=T.MathUtils.degToRad(data.rotation)
  const h=.708,w=h*map.image.width/map.image.height
  const plane=new T.PlaneGeometry(w,h)
  const face=new T.Mesh(plane,new T.MeshStandardMaterial({map,roughness:.94,alphaTest:.2}))
  face.receiveShadow=true
  face.userData.card=data
  group.add(face)
  // Using the original alpha for the paper edge and the soft contact shadow.
  for(let i=1;i<=5;i++){
    const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({map,color:i===1?0x562413:0x291508,
      transparent:true,opacity:i===1?.88:.115,depthWrite:false}))
    shadow.position.set(.002*i,-.004*i,-.0018*i)
    shadow.scale.setScalar(1+i*.004)
    shadow.renderOrder=6-i
    group.add(shadow)
  }
  const pin=new T.Mesh(new T.SphereGeometry(.022,24,16),new T.MeshStandardMaterial({
    color:0xa3311b,roughness:.27,metalness:.21}))
  pin.position.set(0,h/2-.018,.019)
  pin.castShadow=true
  group.add(pin)
  const base=new T.Mesh(new T.CylinderGeometry(.013,.021,.014,24),new T.MeshStandardMaterial({color:0x693021}))
  base.rotation.x=Math.PI/2
  base.position.set(0,pin.position.y,.008)
  group.add(base)
  return group
}

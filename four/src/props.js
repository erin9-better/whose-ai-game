import * as T from 'three'
import {surveySites,attachSurvey} from '../vendor/ui.js'
export const locations=surveySites({xinghan:'completed',qingling:'completed',haizhou:'completed'}).map(site=>({...site,done:true}))
export function props(scene,loader){
  const texture=loader.load('./union/survey.png')
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=8
  const sheet=new T.Mesh(new T.PlaneGeometry(1,1))
  attachSurvey(sheet,texture).update(locations)
  scene.add(sheet)
  const shade=new T.Mesh(new T.PlaneGeometry(1.032,.588),new T.MeshBasicMaterial({color:0x201000,transparent:true,opacity:.32,depthWrite:false}))
  shade.rotation.x=-Math.PI/2
  shade.position.set(.707,.853,.6)
  scene.add(shade)
}

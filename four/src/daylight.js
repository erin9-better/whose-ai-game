import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
const mediumFov = 44, frame = { width: 16, height: 9 };
export function daylight(renderer) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.13;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    const studioLights = new RoomEnvironment();
    const generator = new THREE.PMREMGenerator(renderer);
    const reflections = generator.fromScene(studioLights, 0.035);
    scene.environment = reflections.texture;
    scene.environmentIntensity = 0.34;
    generator.dispose();
    studioLights.dispose();
    scene.background = new THREE.Color(0x141a18);
    scene.fog = new THREE.FogExp2(0x192525, 0.027);
    const camera = new THREE.PerspectiveCamera(mediumFov, frame.width / frame.height, 0.052, 25);
    scene.environmentIntensity=.26
    scene.add(new THREE.HemisphereLight(0xb8d2ff,0x604640,.95))
    const fill=new THREE.DirectionalLight(0xbacaff,.49)
    fill.position.set(-3,2,2)
    scene.add(fill)
    function spot(color, intensity, position, subject, angle) {
        const light = new THREE.SpotLight(color, intensity, 9, angle, 0.62, 2);
        light.position.set(...position);
        light.target.position.set(...subject);
        scene.add(light, light.target);
        return light;
    }
    const deskLight = spot(0xffb979, 2.1, [1.37, 1.374, 0.07], [0.56, 0.86, 0.52], 0.91);
    deskLight.castShadow = true;
    deskLight.shadow.mapSize.set(1024, 1024);
    deskLight.shadow.camera.near = 0.08;
    deskLight.shadow.camera.far = 4;
    deskLight.shadow.normalBias = 0.008;
    deskLight.shadow.bias = -0.0001;
    deskLight.shadow.radius = 3;
    spot(0xffd6a2,10,[.93,3.65,-.6],[.92,2.15,-2.98],1.13)
    spot(0xffd1a1,3,[-1.93,3.3,-1.7],[-1.92,1.98,-2.65],1)
    for(const [x,y,z,color,power,range] of [[1.32,1.36,.04,0xffb261,1.8,4.8],[-.23,1.14,.37,0x92c9ff,.15,1.45]]){
      const light=new THREE.PointLight(color,power,range)
      light.position.set(x,y,z)
      scene.add(light)
    }
    return { scene, camera };
}
const wide = {
    x: 0,
    y: 1.72,
    z: 2.84,
    tx: 0,
    ty: 1.48,
    tz: -2.16,
    fov: mediumFov,
    roll: 0,
    paperLight: 0.16,
};
export { wide };

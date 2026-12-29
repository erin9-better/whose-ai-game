import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
const paintSize = 512;
function grainTexture(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = paintSize;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(paintSize, paintSize);
    let seed = 38507;
    for (let y = 0; y < paintSize; y++) {
        for (let x = 0; x < paintSize; x++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const noise = seed / 4294967296 - 0.5;
            const grain = kind === 'cloth'
                ? 12 * Math.cos((x * Math.PI) / 2) * Math.cos((y * Math.PI) / 2) + Math.sin((x + y) * 0.19) * 4
                : kind === 'wood'
                    ? 14 * Math.sin(y * 0.19 + Math.sin(x * 0.018 + y * 0.047) * 2) +
                        11 * Math.sin(y * 0.76 + Math.sin(x * 0.024 + y * 0.12) * 4) +
                        8 * Math.cos(y * 2.8 + x * 0.04 + Math.sin(y * 0.13) * 5)
                    : 2 * Math.sin(x * 0.04 + y * 0.03) + 2 * Math.sin(y * 0.085 - x * 0.02);
            const index = (y * paintSize + x) * 4;
            const tone = (kind === 'wood' ? 164 : 189) + noise * (kind === 'wood' ? 22 : 14) + grain;
            pixels.data.set([tone, tone, tone, 255], index);
        }
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}
function paperTexture(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = kind === 'screen' ? 320 : 512;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, kind === 'screen' ? '#264244' : kind === 'blueprint' ? '#829394' : '#e4d6b8');
    gradient.addColorStop(1, kind === 'screen' ? '#101e24' : kind === 'blueprint' ? '#465e62' : '#a9916f');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    if (kind === 'screen') {
        ctx.fillStyle = '#d2c3a3';
        ctx.textAlign = 'center';
        ctx.font = '32px Georgia, serif';
        ctx.fillText('WHOSE AI?', 256, 145);
        ctx.fillStyle = '#8caba5';
        ctx.fillRect(232, 183, 48, 2);
        for (let i = 0; i < 38; i++) {
            const height = 14 + ((i * 31) % 49);
            ctx.fillStyle = i % 2 ? '#1a2b31' : '#20383b';
            ctx.fillRect(i * 14, h - height, 9 + (i % 5), height);
        }
    }
    else if (kind === 'landscape') {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#283e45');
        sky.addColorStop(0.75, '#a18966');
        sky.addColorStop(1, '#b6a47e');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ddcba1';
        ctx.beginPath();
        ctx.arc(330, 153, 40, 0, 2 * Math.PI);
        ctx.fill();
        for (let layer = 0; layer < 5; layer++) {
            ctx.fillStyle = ['#706f61', '#575d55', '#435651', '#354946', '#2a3d37'][layer];
            ctx.beginPath();
            ctx.moveTo(0, h);
            for (let x = 0; x <= w; x += 4) {
                ctx.lineTo(x, 209 + layer * 47 + Math.sin(x / 67 + layer) * (24 + layer * 7) + Math.sin(x / 31 + layer * 1.6) * 13);
            }
            ctx.lineTo(w, h);
            ctx.fill();
        }
    }
    else if (kind === 'blueprint') {
        ctx.strokeStyle = '#c3d2c4';
        ctx.lineWidth = 1;
        for (let i = 20; i < w; i += 24) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, h);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(w, i);
            ctx.stroke();
        }
        ctx.lineWidth = 5;
        ctx.strokeRect(64, 119, 158, 218);
        ctx.strokeRect(224, 169, 188, 168);
        ctx.strokeRect(145, 337, 122, 104);
    }
    else {
        ctx.strokeStyle = '#645340';
        ctx.fillStyle = '#6d3529';
        ctx.font = '31px serif';
        ctx.fillText(kind === 'calendar' ? '06 / 2026' : '林序 · 调查笔记', 42, 67);
        for (let i = 0; i < 15; i++) {
            const y = 120 + i * 24;
            ctx.globalAlpha = 0.37;
            ctx.beginPath();
            ctx.moveTo(42, y);
            ctx.lineTo(460 - (i % 5) * 21, y);
            ctx.stroke();
            if (i % 3 === 0)
                ctx.fillRect(47 + i * 7, y - 6, 85 + i * 8, 2);
        }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}
export const boardSize = { x: 0.92, y: 2.3, z: -2.98, width: 4.58, height: 2.09 };
export function buildOffice(scene, load = (url) => new THREE.TextureLoader().load(url)) {
    const woodMap = grainTexture('wood');
    const wallMap = grainTexture('wall');
    wallMap.wrapS = THREE.RepeatWrapping;
    wallMap.repeat.set(3, 1);
    const wall = new THREE.MeshStandardMaterial({
        color: 0x62737a,
        map: wallMap,
        bumpMap: wallMap,
        bumpScale: 0.001,
        roughness: 0.95,
    });
    const timber = new THREE.MeshStandardMaterial({ color: 0xaf714b, map: woodMap, roughness: 0.67 });
    timber.bumpMap = woodMap;
    timber.bumpScale = 0.01;
    const edge = new THREE.MeshStandardMaterial({ color: 0x614035, map: woodMap, roughness: 0.77 });
    const make = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const soot = make(0x192020, 0.46, 0.4);
    const brass = make(0xa67f4a, 0.38, 0.62);
    const steel = make(0xb4b1a6, 0.44, 0.66);
    const olive = make(0x35423a);
    const linen = make(0xd0bc99);
    const leather = make(0x452e27, 0.56);
    const block = new THREE.BoxGeometry(1, 1, 1);
    const quad = new THREE.PlaneGeometry(1, 1);
    const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24);
    const bulb = new THREE.SphereGeometry(1, 16, 12);
    const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffedb2, toneMapped: false });
    const coolGlow = new THREE.MeshBasicMaterial({ color: 0x33555d });
    const paper = (kind) => new THREE.MeshStandardMaterial({
        map: paperTexture(kind),
        roughness: 0.89,
    });
    const notes = paper('notes');
    const monitor = new THREE.MeshBasicMaterial({ color: 0x090f16 });
    function mesh(geometry, material, size, at, parent = scene, castShadow = true) {
        const object = new THREE.Mesh(geometry, material);
        object.scale.set(...size);
        object.position.set(...at);
        object.castShadow = castShadow;
        object.receiveShadow = true;
        parent.add(object);
        return object;
    }
    const box = (size, at, material, parent, cast = true) => mesh(block, material, size, at, parent, cast);
    const rounded = (size, at, radius, material, parent) => mesh(new RoundedBoxGeometry(...size, 2, radius), material, [1, 1, 1], at, parent);
    const plane = (width, height, at, material, parent) => mesh(quad, material, [width, height, 1], at, parent, false);
    const flat = (width, depth, at, material, parent) => {
        const object = plane(width, depth, at, material, parent);
        object.rotation.x = -Math.PI / 2;
        return object;
    };
    function bar(start, end, radius, material) {
        const a = new THREE.Vector3(...start);
        const axis = new THREE.Vector3(...end).sub(a);
        const midpoint = a.addScaledVector(axis, 0.5);
        const body = mesh(cylinder, material, [radius, axis.length(), radius], [midpoint.x, midpoint.y, midpoint.z]);
        body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
    }
    // Room shell, floorboards, trim and a recessed window with a cool exterior.
    box([9.8, 4.2, 0.13], [0, 2.1, -3.16], wall, scene, false);
    box([9.8, 4.2, 0.13], [0, 2.1, 5.2], wall, scene, false);
    for (const x of [-4.38, 4.38]) {
        box([0.15, 4.2, 8.9], [x, 2.1, 0.96], wall, scene, false);
        box([0.09, 0.16, 8.5], [x * 0.985, 0.09, 0.98], edge);
    }
    box([9.0, 0.17, 0.1], [0, 0.09, -3.06], edge);
    box([9.0, 0.17, 0.1], [0, 0.09, 5.085], edge);
    for (let i = 0; i < 12; i++) {
        const x = -4.03 + i * 0.73;
        box([0.7, 0.82, 0.054], [x, 0.52, 5.093], timber, scene, false);
        box([0.61, 0.69, 0.026], [x, 0.52, 5.055], edge, scene, false);
    }
    box([8.78, 0.05, 0.12], [0, 0.95, 5.053], timber);
    box([9, 0.12, 8.9], [0, 4.2, 1], edge, scene, false);
    box([9.8, 0.12, 9.1], [0, -0.08, 1], edge, scene, false);
    for (let i = 0; i < 24; i++) {
        const plank = box([0.356, 0.023, 8.7], [-4.16 + i * 0.36, -0.015, 1.05], i % 4 ? timber : edge, scene, false);
        plank.rotation.y = ((i % 3) - 1) * 0.0007;
    }
    const atlas = './media/';
    function detail(left, top, w, h) {
        const tex = load(atlas + 'detail-atlas.png');
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.offset.set(left / 1672, 1 - (top + h) / 941);
        tex.repeat.set(w / 1672, h / 941);
        return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    }
    // The window recess, sill, slats and cords sit in front of a narrow exterior view.
    const windowView=plane(1.66, 2.98, [-3.46, 2.32, -3.07], detail(0, 274, 103, 330));
    windowView.material.color.set(0x20355a);
    for (const x of [-4.22, -2.73, -3.65])
        box([0.064, 3, 0.1], [x, 2.32, -2.99], edge);
    for (let i = 0; i < 12; i++) {
        box([1.53, 0.043, 0.125], [-3.47, 2.53 + i * 0.114, -2.9], timber).rotation.x = 0.44;
    }
    for (const x of [-3.95, -2.95])
        bar([x, 2.5, -2.84], [x, 3.92, -2.84], 0.006, linen);
    box([1.63, 0.08, 0.36], [-3.48, 0.94, -2.92], linen);
    const { x, y, z, width, height } = boardSize;
    const cork = load(atlas + 'cork.png');
    cork.colorSpace = THREE.SRGBColorSpace;
    cork.offset.set(0.098, 0.118);
    cork.repeat.set(0.804, 0.77);
    const boardFrame = rounded([width + 0.11, height + 0.11, 0.108], [x, y, z - 0.055], 0.022, edge);
    const boardFace = plane(width, height, [x, y, z + 0.002], new THREE.MeshStandardMaterial({ map: cork, roughness: 0.98 }));
    for (const side of [-1, 1]) {
        box([width + 0.08, 0.014, 0.018], [x, y + side * (height / 2 + 0.028), z + 0.01], timber);
        box([0.014, height + 0.064, 0.018], [x + side * (width / 2 + 0.028), y, z + 0.01], timber);
        for (const end of [-1, 1])
            mesh(bulb, brass, [0.023, 0.023, 0.014], [x + side * (width / 2 - 0.036), y + end * (height / 2 - 0.036), z + 0.014]);
    }
    const archive = new THREE.Group();
    archive.position.set(x, y, z + 0.014);
    scene.add(archive);
    const painting = paper('landscape');
    function framedPicture(at, width, height, rear = false) {
        const picture = new THREE.Group();
        picture.position.set(...at);
        picture.rotation.y = rear ? Math.PI : 0;
        scene.add(picture);
        box([width + 0.15, height + 0.15, 0.048], [0, 0, 0], edge, picture);
        box([width + 0.08, height + 0.08, 0.025], [0, 0, 0.025], brass, picture);
        box([width + 0.045, height + 0.045, 0.02], [0, 0, 0.037], linen, picture);
        plane(width, height, [0, 0, 0.048], painting, picture);
    }
    framedPicture([3.91, 2.38, -3.04], 0.66, 0.42);
    framedPicture([-0.48, 1.97, 5.08], 0.95, 0.56, true);
    framedPicture([-1.42, 1.91, 5.08], 0.44, 0.46, true);
    // Seating area opposite the desk.
    const upholstery = make(0x555d47, 0.98);
    const piping = make(0x7b795e, 0.9);
    const cloth = grainTexture('cloth');
    for (const material of [upholstery, piping]) {
        material.map = cloth;
        material.bumpMap = cloth;
        material.bumpScale = 0.004;
    }
    const sofaX = -0.57;
    const sofaZ = 4.53;
    rounded([2.28, 0.32, 0.83], [sofaX, 0.35, sofaZ], 0.088, upholstery);
    rounded([2.2, 0.59, 0.25], [sofaX, 0.71, sofaZ + 0.32], 0.1, upholstery);
    for (const side of [-1, 1]) {
        rounded([0.24, 0.52, 0.84], [sofaX + 1.06 * side, 0.53, sofaZ], 0.105, upholstery);
        rounded([0.88, 0.145, 0.59], [sofaX + side * 0.46, 0.558, sofaZ - 0.06], 0.056, piping);
        rounded([0.81, 0.012, 0.016], [sofaX + side * 0.46, 0.561, sofaZ - 0.35], 0.005, upholstery);
        rounded([0.86, 0.41, 0.17], [sofaX + side * 0.46, 0.78, sofaZ + 0.21], 0.07, upholstery);
        for (const z of [-0.29, 0.3])
            box([0.075, 0.16, 0.075], [sofaX + side * 0.89, 0.14, sofaZ + z], edge);
    }
    const pillow = rounded([0.36, 0.34, 0.14], [-1.27, 0.777, 4.6], 0.061, leather);
    pillow.rotation.z = 0.29;
    box([3.08, 0.018, 1.31], [-0.53, 0.009, 4.02], make(0x675448));
    for (const x of [-1.99, 0.94])
        box([0.028, 0.004, 1.25], [x, 0.021, 4.02], piping);
    rounded([0.51, 0.055, 0.5], [0.91, 0.61, 4.54], 0.023, timber);
    for (const x of [0.72, 1.1]) {
        for (const z of [4.37, 4.72])
            box([0.035, 0.59, 0.035], [x, 0.3, z], edge);
    }
    const pot = mesh(new THREE.CylinderGeometry(0.112, 0.078, 0.19, 22), leather, [1, 1, 1], [0.89, 0.73, 4.54]);
    pot.castShadow = true;
    for (let i = 0; i < 8; i++) {
        const angle = i * 2.4;
        const x = 0.89 + Math.sin(angle) * 0.17;
        const z = 4.54 + Math.cos(angle) * 0.14;
        const y = 0.9 + (i % 4) * 0.07;
        bar([0.89, 0.81, 4.54], [x, y, z], 0.008, olive);
        mesh(bulb, i % 2 ? olive : upholstery, [0.1, 0.028, 0.055], [x, y, z]).rotation.y = angle;
    }
    const casing = make(0xd0cbb9, 0.58);
    rounded([1.38, 0.34, 0.24], [-0.48, 2.92, 5.016], 0.078, casing);
    rounded([1.2, 0.083, 0.018], [-0.48, 2.83, 4.892], 0.007, soot);
    for (let i = 0; i < 4; i++)
        box([1.16, 0.01, 0.008], [-0.48, 2.8 + i * 0.019, 4.879], steel);
    box([0.043, 0.009, 0.009], [-0.01, 2.99, 4.888], coolGlow);
    // Deep shelving with separate inset bays for the camera, binders and book spines.
    const sx = -2.035;
    box([1.22, 3.75, 0.08], [sx, 1.89, -2.99], edge);
    for (const side of [-1, 1])
        box([0.058, 3.76, 0.55], [sx + side * 0.61, 1.89, -2.74], soot);
    const bays = [
        [504, 164],
        [318, 150],
        [143, 154],
        [0, 127],
    ];
    for (const [i, [top, h]] of bays.entries()) {
        const base = 0.77 + i * 0.685;
        box([1.22, 0.058, 0.55], [sx, base, -2.74], timber);
        box([1.14, 0.627, 0.32], [sx, base + 0.343, -2.77], edge);
        plane(1.144, 0.63, [sx, base + 0.344, -2.606], detail(178, top, 270, h));
        for (const side of [-1, 1])
            mesh(bulb, brass, [0.012, 0.012, 0.01], [sx + side * 0.61, base, -2.455]);
    }
    function vine(cx, cy, cz, length) {
        const leafColors = [make(0x688022), make(0x94a937), make(0x39582a)];
        for (let k = 0; k < 5; k++) {
            let prev = [cx, cy, cz];
            for (let j = 0; j < length - k; j++) {
                const a = k * 3.1 + j * 1.9;
                const pt = [cx + 0.072 * k + 0.04 * Math.sin(a), cy - j * 0.1, cz + 0.06 * Math.cos(a)];
                bar(prev, pt, 0.005, olive);
                const leaf = mesh(bulb, leafColors[(k + j) % 3], [0.054, 0.103, 0.016], [pt[0] + 0.04 * Math.cos(a), pt[1], pt[2] + 0.025]);
                leaf.rotation.set(0.25 * Math.sin(a), a * 0.4, Math.sin(a) * 0.88);
                prev = pt;
            }
        }
    }
    vine(-2.59, 3.5, -2.36, 14);
    vine(-3.38, 1.72, -2.67, 8);
    box([1.12, 1.36, 0.53], [3.88, 0.7, -2.48], olive);
    for (let i = 0; i < 4; i++) {
        const height = 0.265 + i * 0.31;
        box([1.04, 0.28, 0.055], [3.88, height, -2.195], steel);
        box([0.22, 0.063, 0.015], [3.88, height + 0.055, -2.16], linen);
        box([0.16, 0.023, 0.035], [3.88, height - 0.034, -2.156], soot);
    }
    // Desk, front apron, chair and fitted tabletop objects.
    const deskWood = grainTexture('wood');
    deskWood.wrapT = THREE.RepeatWrapping;
    deskWood.repeat.y = 1;
    const deskFinish = new THREE.MeshStandardMaterial({
        color: 0x854b32,
        map: deskWood,
        bumpMap: deskWood,
        bumpScale: 0.002,
        roughness: 0.49,
    });
    rounded([4.23, 0.094, 1.45], [0, 0.805, 0.3], 0.026, deskFinish);
    box([3.55, 0.028, 0.039], [0.26, 0.77, 1.028], brass);
    box([3.3, 0.19, 0.115], [0.26, 0.68, 0.93], edge);
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1])
            box([0.1, 0.76, 0.1], [0.26 + sx * 1.59, 0.38, 0.3 + sz * 0.6], edge);
    }
    const chair = new THREE.Group();
    chair.position.set(-1.28, 0, 1.77);
    chair.rotation.y = 0.27;
    scene.add(chair);
    box([0.7, 0.1, 0.65], [0, 0.47, 0], leather, chair);
    box([0.71, 0.5, 0.095], [0, 0.83, 0.29], leather, chair);
    for (const side of [-1, 1])
        box([0.047, 0.74, 0.056], [side * 0.28, 0.48, 0.28], steel, chair);
    // Laptop, keyboard, trackpad and dark leather blotter.
    const computer = new THREE.Group();
    computer.position.set(-0.23, 0.853, 0.3);
    computer.rotation.y = 0.035;
    computer.scale.setScalar(0.73);
    scene.add(computer);
    box([1.018, 0.012, 0.67], [0, 0.013, 0.06], soot, computer);
    rounded([1.02, 0.045, 0.64], [0, 0.036, 0.06], 0.018, steel, computer);
    box([0.86, 0.006, 0.27], [0, 0.061, 0.002], soot, computer);
    const makeKey = make(0x454448, 0.54);
    for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 14; col++) {
            box([0.052, 0.011, 0.04], [(col - 6.5) * 0.057, 0.067, (row - 2) * 0.046], makeKey, computer);
        }
    }
    box([0.31, 0.004, 0.115], [0, 0.063, 0.252], make(0x686b64), computer);
    const screen = new THREE.Group();
    screen.position.set(0, 0.064, -0.24);
    screen.rotation.x = -0.18;
    computer.add(screen);
    rounded([1.01, 0.64, 0.038], [0, 0.32, 0], 0.018, soot, screen);
    const glass = plane(0.927, 0.553, [0, 0.33, 0.021], monitor, screen);
    for (let i = 0; i < 3; i++) {
        const cover = i === 2 ? leather : i === 1 ? make(0x294458) : olive;
        const group = new THREE.Group();
        scene.add(group);
        group.position.set(i === 2 ? -1.02 : -1.44, i === 2 ? 0.856 : 0.856 + i * 0.087, i === 2 ? 0.68 : 0.25);
        group.rotation.y = i === 2 ? 0.31 : -0.26 + i * 0.12;
        rounded([0.44, 0.067, 0.29], [0, 0.04, 0], 0.01, linen, group);
        for (const height of [0.006, 0.078])
            rounded([0.461, 0.012, 0.31], [0, height, 0], 0.005, cover, group);
        rounded([0.032, 0.08, 0.31], [-0.22, 0.042, 0], 0.014, cover, group);
        box([0.018, 0.004, 0.31], [0.105, 0.086, 0], brass, group);
    }
    bar([-0.68, 0.865, 0.724], [-0.38, 0.865, 0.752], 0.012, soot);
    bar([-0.42, 0.865, 0.748], [-0.36, 0.865, 0.754], 0.009, brass);
    mesh(cylinder, steel, [0.078, 0.19, 0.078], [-0.776, 0.95, 0.012]);
    for (let i = 0; i < 7; i++)
        bar([-0.776, 0.94, 0.01], [-0.88 + i * 0.035, 1.14 + 0.05 * Math.sin(i), 0.05 * Math.cos(i)], 0.01, i % 2 ? brass : soot);
    for (let i = 0; i < 2; i++) {
        rounded([0.44, 0.144, 0.32], [0.86, 0.926 + i * 0.15, -0.175], 0.01, i ? olive : leather);
        box([0.45, 0.022, 0.33], [0.86, 0.99 + i * 0.15, -0.175], edge);
        box([0.17, 0.07, 0.012], [0.86, 0.922 + i * 0.15, -0.009], brass);
        box([0.147, 0.05, 0.014], [0.86, 0.922 + i * 0.15, -0.005], linen);
    }
    const cupRim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.066, 0.115, 30, 1, true), make(0xc4b99b));
    cupRim.material.side = THREE.DoubleSide;
    cupRim.position.set(-0.99, 0.91, -0.19);
    cupRim.castShadow = true;
    scene.add(cupRim);
    mesh(cylinder, make(0x302424), [0.075, 0.008, 0.075], [-0.99, 0.93, -0.19]);
    mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 20), linen, [1, 1, 1], [-0.905, 0.909, -0.19]);
    const folder = new THREE.Group();
    folder.position.set(0.43, 0.849, -0.2);
    folder.rotation.y = -0.16;
    scene.add(folder);
    rounded([0.37, 0.021, 0.28], [0, 0.015, 0], 0.009, olive, folder);
    box([0.11, 0.009, 0.04], [0.1, 0.018, -0.153], olive, folder);
    for (let i = 0; i < 4; i++) {
        const sheet = box([0.29, 0.002, 0.2], [-0.012 + i * 0.002, 0.024 + i * 0.002, 0.017], linen, folder);
        sheet.rotation.y = (i - 1.5) * 0.047;
    }
    flat(0.29, 0.21, [-0.017, 0.034, 0.017], notes, folder);
    for (let i = 0; i < 7; i++) {
        const sheet = box([0.38, 0.003, 0.24], [0.34, 0.9 + i * 0.004, -0.19], i % 2 ? linen : make(0xe9decd));
        sheet.rotation.y = 0.04 * i - 0.16;
    }
    const ceramic = make(0xf8e8d7, 0.33);
    mesh(new THREE.CylinderGeometry(0.114, 0.081, 0.186, 32), ceramic, [1, 1, 1], [1.78, 0.947, 0.42]);
    for (let i = 0; i < 16; i++) {
        const a = i * 2.4;
        const point = [1.78 + Math.sin(a) * 0.14, 1.14 + 0.16 * Math.sin(i * 0.64), 0.42 + 0.1 * Math.cos(a)];
        bar([1.78, 1.027, 0.42], point, 0.003, olive);
        const blade = mesh(bulb, make(i % 2 ? 0x718329 : 0x405c2b), [0.047, 0.097, 0.012], point);
        blade.rotation.set(0.44, a, 0.82);
    }
    // Desk lamp, articulated arms and bronze shade.
    mesh(cylinder, soot, [0.2, 0.037, 0.2], [1.63, 0.87, -0.11]);
    mesh(cylinder, brass, [0.173, 0.013, 0.173], [1.63, 0.892, -0.11]);
    bar([1.63, 0.89, -0.11], [1.89, 1.36, -0.08], 0.029, soot);
    bar([1.89, 1.36, -0.08], [1.44, 1.56, -0.08], 0.025, soot);
    bar([1.68, 0.92, -0.15], [1.935, 1.34, -0.105], 0.012, steel);
    bar([1.935, 1.34, -0.105], [1.47, 1.58, -0.12], 0.013, steel);
    mesh(bulb, brass, [0.055, 0.055, 0.054], [1.89, 1.36, -0.08]);
    mesh(bulb, brass, [0.043, 0.043, 0.036], [1.46, 1.57, -0.085]);
    bar([1.375, 1.58, -0.028], [1.4, 1.7, -0.071], 0.069, soot);
    bar([1.375, 1.58, -0.028], [1.4, 1.695, -0.071], 0.061, brass);
    bar([1.88, 1.36, -0.09], [1.89, 1.36, -0.015], 0.032, soot);
    bar([1.38, 1.646, -0.06], [1.46, 1.57, -0.085], 0.023, brass);
    const enamel = make(0x293230, 0.28, 0.56);
    enamel.side = THREE.DoubleSide;
    const shade = mesh(new THREE.CylinderGeometry(0.095, 0.237, 0.235, 44, 1, true), enamel, [1, 1, 1], [1.35, 1.49, 0.002]);
    shade.rotation.set(-0.32, 0, -0.25);
    soot.side = THREE.DoubleSide;
    const rim = mesh(new THREE.TorusGeometry(0.228, 0.012, 10, 40), brass, [1, 1, 1], [1.322, 1.382, 0.038]);
    rim.quaternion.copy(shade.quaternion);
    rim.rotateX(Math.PI / 2);
    mesh(bulb, lampGlow, [0.06, 0.071, 0.06], [1.36, 1.409, 0.029]);
    const reflector = mesh(new THREE.CircleGeometry(0.227, 48), lampGlow, [1, 1, 1], [1.322, 1.381, 0.038]);
    reflector.quaternion.copy(rim.quaternion);
    lampGlow.side = THREE.DoubleSide;
    return { computer,glass,boardFrame, boardFace, archive };
}

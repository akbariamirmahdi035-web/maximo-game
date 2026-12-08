import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

export const RIVER_Z = -180;
export const AZADI_X = -195, AZADI_Z = 40;
export const MILAD_X = 185, MILAD_Z = -240;

export function buildWorld(scene, renderer) {
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const fbxLoader = new FBXLoader();

  const managedTextures = [];
  const colliders = [];
  const mapBuildings = [];
  const highDetailProps = [];

  // گنبد آسمان
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16; skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d');
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(780, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(skyDome);

  function paintSky(topCol, midCol, botCol) {
    const g = skyCtx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, topCol); g.addColorStop(0.48, midCol); g.addColorStop(1, botCol);
    skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, 16, 256);
    skyTex.needsUpdate = true;
  }
  paintSky('#1d4ed8', '#60a5fa', '#e0f2fe');

  // لود بافت‌های آماده کاربر از پوشه ./textures/ (با Fallback خودکار)
  function makeFallbackTex(color, rx, ry) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    return t;
  }

  function loadUserTexture(paths, rx, ry, fallbackColor, roughness = 0.82) {
    const mat = new THREE.MeshStandardMaterial({ map: makeFallbackTex(fallbackColor, rx, ry), roughness, metalness: 0.06 });
    let i = 0;
    function tryLoad() {
      if (i >= paths.length) return;
      texLoader.load(paths[i++], (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(rx, ry);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        managedTextures.push(tex);
        mat.map = tex;
        mat.needsUpdate = true;
      }, undefined, tryLoad);
    }
    tryLoad();
    return mat;
  }

  const paverMat = loadUserTexture(['./textures/concrete_pavers_02_diff_4k.jpg', './textures/paver.jpg'], 95, 95, '#b6afa3', 0.88);
  const asphaltNS = loadUserTexture(['./textures/asphalt_07_diff_4k.jpg', './textures/asphalt.jpg'], 5, 95, '#262930', 0.76);
  const asphaltEW = loadUserTexture(['./textures/asphalt_07_diff_4k.jpg', './textures/asphalt.jpg'], 95, 5, '#262930', 0.76);

  // زمین ۸۰۰ در ۸۰۰ متر و خیابان‌ها
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), paverMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(24, 800), asphaltNS);
  mainRoad.rotation.x = -Math.PI / 2; mainRoad.position.y = 0.05; mainRoad.receiveShadow = true; scene.add(mainRoad);

  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(800, 24), asphaltEW);
  crossRoad.rotation.x = -Math.PI / 2; crossRoad.position.set(0, 0.06, 40); crossRoad.receiveShadow = true; scene.add(crossRoad);

  // آب موج‌دار زاینده‌رود زیر و کنار سی‌وسه‌پل
  const waterGeo = new THREE.PlaneGeometry(800, 78, 72, 18);
  const waterBasePos = waterGeo.attributes.position.array.slice();
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.07, metalness: 0.85, transparent: true, opacity: 0.9 });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.set(0, 0.22, RIVER_Z); waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // عرشه عبوری روی رودخانه (برای حرکت نرم ماشین روی سی‌وسه‌پل)
  const deckFallback = new THREE.Mesh(new THREE.BoxGeometry(24, 0.7, 86), new THREE.MeshStandardMaterial({ color: 0xc5955d, roughness: 0.85 }));
  deckFallback.position.set(0, 0.35, RIVER_Z); deckFallback.receiveShadow = true;
  scene.add(deckFallback);

  // تیرهای چراغ برق
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0 });
  for (let z = -300; z <= 280; z += 56) {
    if (Math.abs(z - 40) < 26 || Math.abs(z + 180) < 46) continue;
    [-14.5, 14.5].forEach((x) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 8.6, 7), poleMat);
      pole.position.set(x, 4.3, z); pole.castShadow = true; scene.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), bulbMat);
      bulb.position.set(x > 0 ? x - 1.1 : x + 1.1, 8.4, z); scene.add(bulb);
      highDetailProps.push(pole, bulb);
    });
  }

  // تابع لود مدل‌های سه‌بعدی خود کاربر از پوشه ./models/
  function normalizeAndPlace(obj, targetSize, pos, rotY) {
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3(); box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    obj.scale.multiplyScalar(targetSize / maxDim);
    const sBox = new THREE.Box3().setFromObject(obj);
    const center = new THREE.Vector3(); sBox.getCenter(center);
    obj.position.set(pos.x - center.x, pos.y - sBox.min.y, pos.z - center.z);
    obj.rotation.y = rotY;
    obj.traverse((ch) => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; } });
    return obj;
  }

  function loadModel(paths, targetSize, pos, rotY, onLoaded) {
    let i = 0;
    function attempt() {
      if (i >= paths.length) return;
      const url = paths[i++];
      const isFbx = url.toLowerCase().endsWith('.fbx');
      (isFbx ? fbxLoader : gltfLoader).load(url, (res) => {
        const m = normalizeAndPlace(isFbx ? res : res.scene, targetSize, pos, rotY);
        scene.add(m);
        if (onLoaded) onLoaded(m);
      }, undefined, attempt);
    }
    attempt();
  }

  function loadAllUserModels() {
    // سی‌وسه‌پل
    loadModel(['./models/33(2)2(1).glb', './models/siosepol.glb'], 92, { x: 0, y: 0, z: RIVER_Z }, Math.PI / 2, () => {
      deckFallback.visible = false;
    });
    // برج آزادی
    loadModel(['./models/Azadi_Tower5_2.glb', './models/azadi.glb'], 54, { x: AZADI_X, y: 0, z: AZADI_Z }, Math.PI / 2);
    colliders.push({ minX: AZADI_X - 13, maxX: AZADI_X + 13, minZ: AZADI_Z - 14, maxZ: AZADI_Z + 14 });
    // برج میلاد
    loadModel(['./models/milad.glb', './models/Milad_Tower.glb'], 190, { x: MILAD_X, y: 0, z: MILAD_Z }, 0);
    // فلکه، ایستگاه اتوبوس و ساختمان‌های ایرانی
    loadModel(['./models/round+about.glb', './models/roundabout.glb'], 24, { x: 0, y: 0, z: 40 }, 0);
    colliders.push({ minX: -10.5, maxX: 10.5, minZ: 29.5, maxZ: 50.5 });
    loadModel(['./models/bus+stop.glb', './models/busstop.glb'], 8, { x: 15, y: 0, z: -8 }, -Math.PI / 2);
    loadModel(['./models/Proposed2.glb'], 24, { x: -28, y: 0, z: -26 }, 0);
    loadModel(['./models/Untitled.glb'], 18, { x: 28, y: 0, z: -48 }, Math.PI);
    // اگر مدل درخت آماده در پوشه models گذاشتی خودکار در حاشیه بلوار می‌چیند
    loadModel(['./models/tree.glb', './models/Tree.glb'], 9, { x: -17, y: 0, z: 20 }, 0, (baseTree) => {
      [[-17,-15],[17,20],[17,-25],[-17,-65],[17,-70],[-17,75],[17,75]].forEach(([tx, tz]) => {
        const cl = baseTree.clone();
        cl.position.set(tx, 0, tz);
        scene.add(cl);
        highDetailProps.push(cl);
      });
    });
  }

  function isBlocked(x, z, r = 0.45) {
    if (Math.abs(x) > 388 || Math.abs(z) > 388) return true;
    if (z < RIVER_Z + 38.5 && z > RIVER_Z - 38.5 && Math.abs(x) > 10.6) return true;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  function updateWater(elapsed, quality) {
    if (quality === 'low') return;
    const posAttr = waterGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = waterBasePos[i * 3], by = waterBasePos[i * 3 + 1];
      posAttr.setZ(i, Math.sin(bx * 0.08 + elapsed * 2.2) * 0.14 + Math.cos(by * 0.14 + elapsed * 1.7) * 0.08);
    }
    posAttr.needsUpdate = true;
  }

  return { managedTextures, highDetailProps, mapBuildings, waterMat, bulbMat, paintSky, loadAllUserModels, isBlocked, updateWater };
}

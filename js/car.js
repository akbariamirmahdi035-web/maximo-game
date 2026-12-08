import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

export function createPeugeotCar(scene) {
  const carPivot = new THREE.Group();
  carPivot.position.set(5.2, 0, 12);
  scene.add(carPivot);

  const carBodyTilt = new THREE.Group();
  carPivot.add(carBodyTilt);

  const fallbackCarGroup = new THREE.Group();
  carBodyTilt.add(fallbackCarGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, transmission: 0.55, transparent: true, opacity: 0.62 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfffbeb, emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xef4444, emissiveIntensity: 0.4 });

  // بدنه جایگزین تا زمان لود شدن RD.FBX یا 405.glb خود کاربر
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 4.42), paintMat);
  body.position.set(0, 0.62, 0); body.castShadow = true; fallbackCarGroup.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 1.85), paintMat);
  roof.position.set(0, 1.18, 0.12); roof.castShadow = true; fallbackCarGroup.add(roof);

  // درِ راننده متحرک (باز و بسته شدن موقع سوار شدن)
  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.89, 0.68, -0.68);
  carBodyTilt.add(doorHinge);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 1.12), paintMat);
  doorPanel.position.set(0, 0, 0.56); doorPanel.castShadow = true; doorHinge.add(doorPanel);

  // فرمان و دست‌های گرد ۵ انگشتی (دقیق روی لبه فرمان بدون فرو رفتن)
  const steerMount = new THREE.Group();
  steerMount.position.set(-0.38, 1.03, -0.34);
  steerMount.rotation.x = 0.38;
  carBodyTilt.add(steerMount);

  const steerWheel = new THREE.Group();
  steerMount.add(steerWheel);
  steerWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.024, 14, 32), darkTrimMat));
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.032, 0.02), darkTrimMat);
  steerWheel.add(spokeH);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b58f, roughness: 0.65 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });

  function makeHand(side) {
    const root = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), skinMat);
    palm.scale.set(0.82, 1.15, 0.72); root.add(palm);
    for (let f = 0; f < 4; f++) {
      const fg = new THREE.Group();
      fg.position.set(0, 0.03 - f * 0.021, -0.024);
      const s1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.024, 6, 10), skinMat);
      s1.rotation.x = Math.PI / 2; s1.position.z = -0.015; fg.add(s1);
      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.022, 6, 10), skinMat);
      tip.rotation.z = side * 0.65; tip.position.set(-side * 0.014, 0, -0.032); fg.add(tip);
      root.add(fg);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 6, 10), skinMat);
    thumb.position.set(-side * 0.024, 0.038, 0.016); thumb.rotation.set(0.35, 0, side * 0.45); root.add(thumb);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.24, 8, 12), sleeveMat);
    arm.rotation.set(Math.PI / 2 + 0.15, 0, -side * 0.22); arm.position.set(side * 0.06, -0.08, 0.23); root.add(arm);
    return root;
  }

  const driverHandsGroup = new THREE.Group();
  driverHandsGroup.visible = false;
  const lh = makeHand(-1); lh.position.set(-0.188, 0.01, 0.028);
  const rh = makeHand(1);  rh.position.set(0.188, 0.01, 0.028);
  driverHandsGroup.add(lh, rh);
  steerWheel.add(driverHandsGroup);

  // چراغ‌های جلو
  const headLightL = new THREE.SpotLight(0xfffbeb, 0, 75, Math.PI / 4.5, 0.45);
  headLightL.position.set(-0.65, 0.8, -2.1); headLightL.target.position.set(-0.65, 0.1, -24);
  carPivot.add(headLightL, headLightL.target);
  const headLightR = new THREE.SpotLight(0xfffbeb, 0, 75, Math.PI / 4.5, 0.45);
  headLightR.position.set(0.65, 0.8, -2.1); headLightR.target.position.set(0.65, 0.1, -24);
  carPivot.add(headLightR, headLightR.target);

  // لود مدل پژو ۴۰۵ / RD خود کاربر از پوشه ./models/
  function loadUserCar() {
    const paths = ['./models/RD.FBX', './models/rd.fbx', './models/405.glb', './models/peugeot405.glb'];
    const gltf = new GLTFLoader(), fbx = new FBXLoader();
    let i = 0;
    function attempt() {
      if (i >= paths.length) return;
      const url = paths[i++], isFbx = url.toLowerCase().endsWith('.fbx');
      (isFbx ? fbx : gltf).load(url, (res) => {
        const obj = isFbx ? res : res.scene;
        const box = new THREE.Box3().setFromObject(obj);
        const sz = new THREE.Vector3(); box.getSize(sz);
        obj.scale.multiplyScalar(4.5 / (Math.max(sz.x, sz.y, sz.z) || 1));
        const sb = new THREE.Box3().setFromObject(obj);
        const c = new THREE.Vector3(); sb.getCenter(c);
        obj.position.set(-c.x, -sb.min.y, -c.z);
        obj.traverse((ch) => {
          if (ch.isMesh) {
            ch.castShadow = true; ch.receiveShadow = true;
            if (ch.material) { ch.material.envMapIntensity = 1.4; if (ch.material.roughness !== undefined) ch.material.roughness = Math.min(ch.material.roughness, 0.3); }
          }
        });
        fallbackCarGroup.visible = false;
        carBodyTilt.add(obj);
      }, undefined, attempt);
    }
    attempt();
  }

  return { carPivot, carBodyTilt, doorHinge, steerWheel, driverHandsGroup, headLightL, headLightR, headMat, tailMat, loadUserCar };
}

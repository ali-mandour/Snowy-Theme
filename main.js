// Snowy park scene — Step 1 (new concept): winter atmosphere.
// Snow ground, fog, cold light, and falling snow. Bench & snowman come later.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';



// --- Renderer ---
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

// --- Scene & Camera ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfeaf5); // pale winter sky
scene.fog = new THREE.Fog(0xe6eef7, 25, 75);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(10, 6, 13);

// --- Controls (drag to orbit, scroll to zoom) ---
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.8, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2; // don't go under the ground
controls.update();

// --- Lights ---
const hemisphereLight = new THREE.HemisphereLight(0xeaf4ff, 0xb8c7dd, 1.0);
scene.add(hemisphereLight);

const sun = new THREE.DirectionalLight(0xfff2dd, 1.8);
sun.position.set(-12, 18, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -20;
sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20;
sun.shadow.camera.bottom = -20;
scene.add(sun);

// --- Snow ground ---
const snowMaterial = new THREE.MeshStandardMaterial({
  color: 0xf4f8fc,
  roughness: 1,
});

const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), snowMaterial);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Gentle snow drifts around the edges (flattened spheres, half-buried)
const moundGeometry = new THREE.SphereGeometry(1, 24, 16);
const mounds = [
  [-10, -8, 3.2], [11, -5, 2.6], [-13, 4, 3.8], [9, 9, 2.8],
  [-6, -13, 3.0], [14, -13, 3.6], [-16, -2, 2.4], [5, -11, 2.2],
  [-4, 12, 3.0], [17, 5, 2.6],
];
for (const [x, z, s] of mounds) {
  const mound = new THREE.Mesh(moundGeometry, snowMaterial);
  mound.position.set(x, -0.15, z);
  mound.scale.set(s, s * 0.28, s * 0.7);
  mound.castShadow = true;
  mound.receiveShadow = true;
  scene.add(mound);
}

// --- Models ---
let bench;
let snowman;
let tree;

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://unpkg.com/three@0.160.0/examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);
loader.load('models/bench.glb', (gltf) => {
  bench = gltf.scene;
  bench.position.set(-2, 0.459, 0);
  scene.add(bench);
});
loader.load('models/snowman.glb', (gltf) => {
  snowman = gltf.scene;
  snowman.position.set(3, 0.805, 0);
  scene.add(snowman);
});
loader.load('models/tree.glb', (gltf) => {
  tree = gltf.scene;
  tree.position.set(-5, 2.975, -3);
  scene.add(tree);
});

// --- Falling snow ---
const SNOW_COUNT = 1800;
const snowPositions = new Float32Array(SNOW_COUNT * 3);
const snowSpeeds = new Float32Array(SNOW_COUNT);

for (let i = 0; i < SNOW_COUNT; i++) {
  snowPositions[i * 3] = (Math.random() - 0.5) * 70;
  snowPositions[i * 3 + 1] = Math.random() * 30;
  snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 70;
  snowSpeeds[i] = 1.2 + Math.random() * 1.8;
}

const snowGeometry = new THREE.BufferGeometry();
snowGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(snowPositions, 3)
);

const snowPoints = new THREE.Points(
  snowGeometry,
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.14,
    opacity: 1,
    depthWrite: false,
  })
);
snowPoints.frustumCulled = false;
scene.add(snowPoints);

// --- Resize ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Animation loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;

  // Update falling snow: fall, sway slightly, respawn at the top
  for (let i = 0; i < SNOW_COUNT; i++) {
    const idx = i * 3;
    snowPositions[idx + 1] -= snowSpeeds[i] * delta;
    snowPositions[idx] += Math.sin(elapsed * 0.7 + i * 0.37) * delta * 0.35;

    if (snowPositions[idx + 1] < 0) {
      snowPositions[idx] = (Math.random() - 0.5) * 70;
      snowPositions[idx + 1] = 22 + Math.random() * 8;
      snowPositions[idx + 2] = (Math.random() - 0.5) * 70;
    }
  }
  snowGeometry.attributes.position.needsUpdate = true;

  controls.update();
  renderer.render(scene, camera);
}
animate();

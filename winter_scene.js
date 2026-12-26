import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { loadCampfire, updateFire, updateSmoke, makeGlowTexture } from './fire.js';
import {
    loadHouse,
    updateRoofLights,
    loadStools,
    loadSnowman,
    loadWoodPile,
    loadStones,
} from './house.js';
import { loadSounds } from './sounds.js';
import { loadReindeer, updateReindeer } from './reindeer.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x071426);
const textureLoader = new THREE.TextureLoader();

const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);

camera.position.set(10, 5, 17);
camera.lookAt(0, 5, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

document.body.appendChild(renderer.domElement);

// Camera controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 5, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2; // don't go under the ground
controls.update();

// Ambient Light
const ambientLight = new THREE.AmbientLight(0x8299c2, 3.5);
scene.add(ambientLight);

// Moon Light
const moonLight = new THREE.DirectionalLight(0xc4d7ff, 1.5);
moonLight.position.set(-60, 42, -40);

moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.radius = 7;
moonLight.shadow.intensity = 0.65;

const shadowCamera = moonLight.shadow.camera;
shadowCamera.left = -30;
shadowCamera.right = 30;
shadowCamera.top = 30;
shadowCamera.bottom = -30;
shadowCamera.updateProjectionMatrix();

scene.add(moonLight);

scene.fog = new THREE.FogExp2(0x1D1D3B, 0.018);

// Snowy Ground
const groundGeometry = new THREE.PlaneGeometry(150, 150);
const snowTexture = textureLoader.load('./textures/snow.png');
const groundMaterial = new THREE.MeshStandardMaterial({
    map: snowTexture,
    roughness: 0.95,
    metalness: 0
});

const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;            //planes are created vertically so we rotate
ground.position.y = 0;
ground.receiveShadow = true;
scene.add(ground);

// ---------- FROZEN LAKE ----------

// Builds an irregular, organic outline by distorting a circle with a few sine waves
function createLakePoints(radiusX, radiusZ, scale = 1, segments = 80) {
    const points = [];
    for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;

        // layered waves at different frequencies = natural-looking wobble
        const wobble =
            1 +
            0.12 * Math.sin(3 * a + 1.3) +
            0.08 * Math.sin(5 * a + 0.4) +
            0.05 * Math.sin(7 * a + 2.1);

        points.push(new THREE.Vector2(
            Math.cos(a) * radiusX * wobble * scale,
            Math.sin(a) * radiusZ * wobble * scale
        ));
    }
    return points;
}

const lakeGroup = new THREE.Group();
lakeGroup.position.set(-8, 0.0001, 1);   // left side of the scene
scene.add(lakeGroup);

// Snowy shore: slightly larger outline so a rim of snow/frost surrounds the ice
const shoreGeometry = new THREE.ShapeGeometry(new THREE.Shape(createLakePoints(12, 10, 1.12)));
const shoreMaterial = new THREE.MeshStandardMaterial({
    map: snowTexture,
    roughness: 0.9,
    metalness: 0,
    polygonOffset: true,       // prevents z-fighting with the ground
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
});
const shore = new THREE.Mesh(shoreGeometry, shoreMaterial);
shore.rotation.x = -Math.PI / 2;
shore.position.y = 0.01;
shore.receiveShadow = true;
lakeGroup.add(shore);

// Ice surface: glossy, slightly blue, with the frozen-lake texture
const frozenLakeTexture = textureLoader.load('./textures/frozen_lake.jpg');
const iceGeometry = new THREE.ShapeGeometry(new THREE.Shape(createLakePoints(12, 10, 1)));

// ShapeGeometry UVs use the shape's raw X/Y values. Remap them to 0..1
// so the frozen-lake picture covers the whole ice surface, not just the center.
{
    const uv = iceGeometry.attributes.uv;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < uv.count; i++) {
        const x = uv.getX(i);
        const y = uv.getY(i);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    }

    for (let i = 0; i < uv.count; i++) {
        const u = (uv.getX(i) - minX) / (maxX - minX);
        const v = (uv.getY(i) - minY) / (maxY - minY);
        uv.setXY(i, Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)));
    }
    uv.needsUpdate = true;
}
const iceMaterial = new THREE.MeshPhysicalMaterial({
    map: frozenLakeTexture,
    transparent: true,
    opacity: 0.9,
    roughness: 0.5,
    metalness: 0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.5,
    specularIntensity: 1,
    envMapIntensity: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
});
const lakeMirror = new Reflector(iceGeometry, {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x889999,
});
lakeMirror.rotation.x = -Math.PI / 2;
lakeMirror.position.y = 0.02;

lakeMirror.material.polygonOffset = true;
lakeMirror.material.polygonOffsetFactor = -2;
lakeMirror.material.polygonOffsetUnits = -2;
lakeMirror.frustumCulled = false;
lakeGroup.add(lakeMirror);

const ice = new THREE.Mesh(iceGeometry, iceMaterial);
ice.rotation.x = -Math.PI / 2;
ice.position.y = 0.03;
ice.castShadow = true;
ice.receiveShadow = true;
lakeGroup.add(ice);

// Moon
const moonGeometry = new THREE.SphereGeometry(5, 48, 48);
const moonTexture = textureLoader.load('./textures/moon_texture.jpg');
const moonMaterial = new THREE.MeshStandardMaterial({
    map: moonTexture,
    emissive: 0xffffff,
    emissiveMap: moonTexture,
    emissiveIntensity: 0.65,
    roughness: 1,
    metalness: 0,
    fog: false
});

const moon = new THREE.Mesh(moonGeometry, moonMaterial);
moon.position.set(-60, 42, -40);
scene.add(moon);


// Skybox with stars 
function makeStarTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#071426';
    ctx.fillRect(0, 0, 1024, 1024);

    for (let i = 0; i < 200; i++) {
        const x = Math.random() * 1024;
        const y = Math.random() * 1024;
        const r = Math.random() * 1.5 + 0.3;
        const brightness = 0.4 + Math.random() * 0.6;
        ctx.fillStyle = `rgba(255, 230, 150, ${brightness})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

const skyTexture = makeStarTexture();
const skybox = new THREE.Mesh(
    new THREE.BoxGeometry(400, 400, 400),
    new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide })
);
skybox.position.set(0, 0, 0);
scene.add(skybox);




// ---------- TREES ----------
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

// Loads a model, resizes it to a target height, and puts its base at y = 0
function loadTree(path, targetHeight) {
    return new Promise((resolve, reject) => {
        loader.load(path, (gltf) => {
            const model = gltf.scene;

            // 1. Scale to the target height as downloaded models come in random sizes
            const box = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            box.getSize(size);
            model.scale.setScalar(targetHeight / size.y);

            // 2. Re-measure, then center on x/z and sit the base on the ground
            box.setFromObject(model);
            const center = new THREE.Vector3();
            box.getCenter(center);
            model.position.x -= center.x;
            model.position.z -= center.z;
            model.position.y -= box.min.y;

            // 3. Wrap in a group so later position/rotation/scale don't undo the fixes above
            const wrapper = new THREE.Group();
            wrapper.add(model);

            wrapper.traverse((obj) => {
                if (obj.isMesh) {
                    obj.castShadow = true;
                    obj.receiveShadow = true;
                }
            });

            resolve(wrapper);
        }, undefined, reject);
    });
}

// Seeded random: same forest every reload
function mulberry32(seed) {
    return function () {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const rand = mulberry32(42);

// Areas where trees are not allowed
function isBlocked(x, z) {
    // lake plus a margin
    const lx = (x + 8) / 14;
    const lz = (z - 1) / 11;
    if (lx * lx + lz * lz < 1) return true;

    // cabin zone
    if (x > 0 && x < 20 && z > -12 && z < 14) return true;

    return false;
}

// Areas where trees are allowed
function isForestArea(x, z) {
    return z < -8 || x < -8;
}

Promise.all([
    loadTree('./models/snowy-tree.glb', 9),   // 9 = approximate tree height in scene units
    loadTree('./models/snowy-pineTree.glb', 11)
]).then(([tree1, tree2]) => {
    const templates = [tree1, tree2];
    const CELL = 6;      // distance between grid points (smaller = denser forest)
    const JITTER = 2;    // max random offset from the grid point (keep below CELL / 2)
    let count = 0;

    for (let gx = -45; gx <= 45; gx += CELL) {
        for (let gz = -40; gz <= 14; gz += CELL) {
            const x = gx + (rand() - 0.5) * 2 * JITTER;
            const z = gz + (rand() - 0.5) * 2 * JITTER;

            if (!isForestArea(x, z) || isBlocked(x, z)) continue;

            const tree = templates[Math.floor(rand() * templates.length)].clone(true);
            tree.position.set(x, 0, z);
            tree.rotation.y = rand() * Math.PI * 2;
            tree.scale.setScalar(0.8 + rand() * 0.5);

            scene.add(tree);
            count++;
        }
    }
    console.log(`Placed ${count} trees`);

}).catch((err) => console.error('Tree loading failed:', err));


loadHouse(scene, loader);
loadCampfire(scene, loader);
loadStools(scene, loader);
loadSnowman(scene, loader);
loadWoodPile(scene, loader);
loadStones(scene, loader);
loadReindeer(scene, loader);

// CLOUDS
const clouds = [];
const CLOUD_SPEED = 0.7;
const CLOUD_LEFT_LIMIT = -55;
const CLOUD_RIGHT_LIMIT = 55;

// Get the camera's horizontal direction (screen right)
camera.updateMatrixWorld(true);

const CLOUD_DIRECTION = new THREE.Vector3();
CLOUD_DIRECTION.setFromMatrixColumn(camera.matrixWorld, 0);
CLOUD_DIRECTION.y = 0;
CLOUD_DIRECTION.normalize();

loader.load('./models/cloud_set.glb', (gltf) => {

    const cloudModel = gltf.scene;

    // Calculate original model dimensions
    const box = new THREE.Box3().setFromObject(cloudModel);
    const size = new THREE.Vector3();
    box.getSize(size);

    // Scaling
    const targetWidth = 65;
    cloudModel.scale.setScalar(targetWidth / size.x);

    cloudModel.traverse((obj) => {
        if (obj.isMesh) {
            obj.castShadow = false;
            obj.receiveShadow = false;
        }
    });

    // Create first cloud
    const cloud1 = cloudModel.clone(true);
    cloud1.position.set(-55, 29, -28);
    scene.add(cloud1);
    clouds.push(cloud1);

    // Create second cloud
    const cloud2 = cloudModel.clone(true);
    cloud2.position.set(12, 27, -50);
    cloud2.rotation.y = Math.PI;
    cloud2.scale.multiplyScalar(0.8);
    scene.add(cloud2);
    clouds.push(cloud2);

    // Create third cloud
    const cloud3 = cloudModel.clone(true);
    cloud3.position.set(-20, 40, -60);
    cloud3.scale.multiplyScalar(0.7);
    scene.add(cloud3);
    clouds.push(cloud3);

    // Create fourth cloud 
    const cloud4 = cloudModel.clone(true);
    cloud4.position.set(-109, 37, -19);
    cloud4.scale.multiplyScalar(0.9);
    scene.add(cloud4);
    clouds.push(cloud4);

    // Calculate each cloud's approximate radius for wrapping
    clouds.forEach((cloud) => {
        const cloudBox = new THREE.Box3().setFromObject(cloud);
        const sphere = new THREE.Sphere();
        cloudBox.getBoundingSphere(sphere);

        cloud.userData.cloudRadius = sphere.radius;
    });

});

// rocks
let rock;
loader.load('./models/rock.glb', (gltf) => {
    const rockTemplate = gltf.scene;
    rockTemplate.traverse((obj) => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    const rockPlaces = [
        { x: -4, z: -8 },
        { x: -18, z: -8 },
        { x: -20, z: 4 },
    ];

    for (const place of rockPlaces) {
        const rock = rockTemplate.clone(true);
        rock.position.set(place.x, 0.2, place.z);
        scene.add(rock);
    }
});

// Falling Snow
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

const flakeTexture = makeGlowTexture();

const snowPoints = new THREE.Points(
    snowGeometry,
    new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.28,
        map: flakeTexture,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        alphaTest: 0.01,
    })
);
snowPoints.frustumCulled = false;
scene.add(snowPoints);

// Hide falling snow only while the lake mirror renders its reflection pass,
// then show it again — all within the same frame.
const originalMirrorRender = lakeMirror.onBeforeRender;
lakeMirror.onBeforeRender = function (renderer, scene, camera) {
    snowPoints.visible = false;
    originalMirrorRender.call(this, renderer, scene, camera);
    snowPoints.visible = true;
};

// Animation loop
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const elapsed = clock.elapsedTime;

    // Move clouds along the camera's horizontal direction
    clouds.forEach((cloud) => {

        // Move in the camera's screen-right direction
        cloud.position.addScaledVector(
            CLOUD_DIRECTION,
            CLOUD_SPEED * delta
        );

        // Get cloud position along the movement direction
        const cloudPosition = cloud.position.dot(CLOUD_DIRECTION);

        // Account for the cloud's width when checking its position
        const radius = cloud.userData.cloudRadius;

        // If the entire cloud passes the right boundary, respawn it
        if (cloudPosition - radius > CLOUD_RIGHT_LIMIT) {

            const wrapDistance =
                CLOUD_RIGHT_LIMIT - CLOUD_LEFT_LIMIT + radius * 2;

            cloud.position.addScaledVector(
                CLOUD_DIRECTION,
                -wrapDistance
            );
        }

    });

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

    updateRoofLights(elapsed);
    updateFire(delta, elapsed);
    updateSmoke(delta, elapsed);
    updateReindeer(delta);

    controls.update();
    renderer.render(scene, camera);
}

// Sounds (wind + campfire, code lives in sounds.js)
loadSounds(scene, camera);

animate();

// Handle window resizing
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
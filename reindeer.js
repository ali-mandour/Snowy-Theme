import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const REINDEER_HEIGHT = 5;

const PLACES = [
    { x: -1, z: 15, rotationY: 2, scale: 1, timeOffset: 0 },
    { x: 0, z: -8, rotationY: -1.8, scale: 0.85, timeOffset: 7 },
];

const mixers = [];

export function loadReindeer(scene, loader) {
    loader.load('./models/reindeer.glb', (gltf) => {
        const template = gltf.scene;

        const box = new THREE.Box3().setFromObject(template);
        template.scale.setScalar(REINDEER_HEIGHT / (box.max.y - box.min.y));
        box.setFromObject(template);
        const center = box.getCenter(new THREE.Vector3());
        template.position.x -= center.x;
        template.position.z -= center.z;
        template.position.y -= box.min.y;

        template.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
                obj.frustumCulled = false;
            }
        });

        for (const place of PLACES) {

            const model = clone(template);

            const reindeer = new THREE.Group();
            reindeer.add(model);
            reindeer.position.set(place.x, box.min.y, place.z);
            reindeer.rotation.y = place.rotationY;
            reindeer.scale.setScalar(place.scale);
            scene.add(reindeer);

            const mixer = new THREE.AnimationMixer(model);
            mixer.clipAction(gltf.animations[0]).play();
            mixer.setTime(place.timeOffset);
            mixers.push(mixer);
        }
    }, undefined, (err) => console.error('Reindeer loading failed:', err));
}

export function updateReindeer(delta) {
    for (const mixer of mixers) mixer.update(delta);
}
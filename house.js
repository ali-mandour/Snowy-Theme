// House model + snow roof + string lights + chimney smoke
// (split out of winter_scene.js).
// Exports: loadHouse(scene, loader), updateRoofLights(elapsed).
import * as THREE from 'three';
import { createSmoke } from './fire.js';

let roofLights = null;

export function loadHouse(scene, loader) {
    loader.load('./models/house.glb', (gltf) => {
        const house = gltf.scene;
        house.position.set(6, 2.47, -9);
        house.scale.setScalar(1.4);

        // Snow roof: two slanted slabs using the snow texture
        const snowTexture = new THREE.TextureLoader().load('./textures/snow.png');

        const snowRoofMaterial = new THREE.MeshStandardMaterial({
            map: snowTexture,
            roughness: 1,
        });
        const snowRoof = new THREE.Group();
        const slabGeometry = new THREE.BoxGeometry(3.0, 0.1, 2);
        const roofAngle = THREE.MathUtils.degToRad(35);

        const frontSlab = new THREE.Mesh(slabGeometry, snowRoofMaterial);
        frontSlab.position.set(0, 0.93, 1);
        frontSlab.rotation.x = roofAngle;
        frontSlab.castShadow = true;
        frontSlab.receiveShadow = true;
        snowRoof.add(frontSlab);

        const backSlab = new THREE.Mesh(slabGeometry, snowRoofMaterial);
        backSlab.position.set(0, 0.88, -0.8);
        backSlab.rotation.x = -roofAngle;
        backSlab.castShadow = true;
        backSlab.receiveShadow = true;
        snowRoof.add(backSlab);

        snowRoof.rotation.y = Math.PI / 2;
        house.add(snowRoof);

        // Warm windows: 
        let houseMesh = null;
        house.traverse((obj) => {
            if (!houseMesh && obj.isMesh) houseMesh = obj;
        });

        house.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });

        if (houseMesh) {
            const windowMaterial = houseMesh.material.clone();
            windowMaterial.vertexColors = true;
            windowMaterial.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <emissivemap_fragment>',
                    `#include <emissivemap_fragment>
                float windowMask = smoothstep(
                    0.02,
                    0.12,
                    vColor.b - max(vColor.r, vColor.g)
                );
                totalEmissiveRadiance += vec3(1.0, 0.58, 0.18) * windowMask * 1.5;
                diffuseColor.rgb = mix(
                    diffuseColor.rgb,
                    vec3(1.0, 0.72, 0.32),
                    windowMask
                );`
                );
            };
            windowMaterial.customProgramCacheKey = () => 'warm-windows';
            houseMesh.material = windowMaterial;
        }

        const windowLight = new THREE.PointLight(0xffb45e, 5, 9, 1.8);
        windowLight.castShadow = false;
        windowLight.position.set(0, 1.2, 2.4);
        house.add(windowLight);

        // Chimney smoke (best-guess chimney spot in house-local coords)
        createSmoke(house, new THREE.Vector3(-1.65, 2, -0.4), { count: 45, riseSpeed: 0.55, size: 0.55 });

        scene.add(house);
    });

    // String lights (scene-level group at the front roof edge)
    roofLights = new THREE.Group();
    roofLights.position.set(6.12, 4.48, -6.6); // pivot at the roof peak, front edge
    roofLights.scale.setScalar(1.4);
    scene.add(roofLights);

    const bulbColors = [0xff4444, 0xffcc33, 0x44aaff, 0x55dd77];
    const bulbMaterials = bulbColors.map((color) =>
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6 })
    );
    const bulbGeometry = new THREE.SphereGeometry(0.06, 12, 10);
    const wireMaterial = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 1 });

    for (const side of [-1, 1]) {
        const end = new THREE.Vector3(side * 1.97, -1.08, 0);
        const curvePoints = [];
        for (let i = 0; i <= 12; i++) {
            const t = i / 12;
            const point = end.clone().multiplyScalar(t);
            point.y -= Math.sin(t * Math.PI) * 0.07; // small sag in the middle
            curvePoints.push(point);
        }
        const wire = new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePoints), 24, 0.015, 6),
            wireMaterial
        );
        roofLights.add(wire);

        for (let i = 1; i <= 6; i++) {
            const t = i / 7;
            const bulb = new THREE.Mesh(bulbGeometry, bulbMaterials[i % bulbMaterials.length]);
            bulb.position.copy(end.clone().multiplyScalar(t));
            bulb.position.y -= Math.sin(t * Math.PI) * 0.07 + 0.09; // bulb hangs just below wire
            bulb.scale.set(1, 1.35, 1);
            roofLights.add(bulb);
        }
    }
}

export function loadStools(scene, loader) {
    loader.load('./models/stool.glb', (gltf) => {
        const stoolTemplate = gltf.scene;
        stoolTemplate.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });

        const stoolPlaces = [
            { x: 9.5, z: -7.8 },
            { x: 10.5, z: -7.8 },
            { x: 11, z: -6.8 },
        ];

        const stoolSnowTexture = new THREE.TextureLoader().load('./textures/snow.png');

        for (const place of stoolPlaces) {
            const stool = stoolTemplate.clone(true);
            stool.position.set(place.x, 0.225, place.z);

            const snowCap = new THREE.Mesh(
                new THREE.CylinderGeometry(0.08, 0.15, 0.03, 16),
                new THREE.MeshStandardMaterial({ map: stoolSnowTexture, roughness: 1 })
            );
            snowCap.position.set(0, 0.21, 0);
            snowCap.rotation.z = Math.PI;
            snowCap.castShadow = true;
            snowCap.receiveShadow = true;
            stool.add(snowCap);

            scene.add(stool);
        }
    });
}

export function loadSnowman(scene, loader) {
    loader.load('./models/snowman.glb', (gltf) => {
        const snowman = gltf.scene;
        snowman.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        snowman.position.set(4, 0.805, -5);
        snowman.rotation.y = 0.5;
        scene.add(snowman);
    });
}

export function loadWoodPile(scene, loader) {
    loader.load('./models/wood-pile.glb', (gltf) => {
        const woodPile = gltf.scene;
        woodPile.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        woodPile.position.set(2, 0.681, -9.5);
        scene.add(woodPile);
    });
}

export function loadStones(scene, loader) {
    loader.load('./models/stones.glb', (gltf) => {
        const stones = gltf.scene;
        stones.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });

        const stonesCount = 11;
        let x1 = 5.6;
        let x2 = 5.2;
        let zi = -6.2;
        let xi = true;

        for (let i = 0; i < stonesCount; i++) {
            const stone = stones.clone(true);
            if (xi) {
                stone.position.set(x1, 0.02, zi);
                xi = false;
            } else {
                stone.position.set(x2, 0.02, zi);
                xi = true;
            }
            zi += 0.4;
            stone.scale.setScalar(0.5);
            scene.add(stone);
        }
    });
}

export function updateRoofLights(elapsed) {
    if (!roofLights) return;
    roofLights.rotation.z = Math.sin(elapsed * 1.3) * 0.025;
    roofLights.rotation.x = Math.sin(elapsed * 0.9 + 1.7) * 0.018;
}

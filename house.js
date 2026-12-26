// House model + snow roof + string lights + chimney smoke
// (split out of winter_scene.js).
// Exports: loadHouse(scene, loader), updateRoofLights(elapsed).
import * as THREE from 'three';
import { createSmoke } from './fire.js';

let roofLights = null;

export function loadHouse(scene, loader) {
    loader.load('./models/house.glb', (gltf) => {
        const house = gltf.scene;
        house.scale.setScalar(2.8);
        house.rotation.y = -0.5;
        const houseBox = new THREE.Box3().setFromObject(house);
        house.position.set(10, -houseBox.min.y, -10);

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
        createSmoke(house, new THREE.Vector3(-1.65, 2, -0.4), { count: 45, riseSpeed: 0.28, size: 1.1 });

        scene.add(house);
    });

    // String lights (scene-level group at the front roof edge)
    roofLights = new THREE.Group();
    roofLights.position.set(8, 8.9, -5.8); // pivot at the roof peak, front edge
    roofLights.scale.setScalar(2.5);
    roofLights.rotation.y = -0.5;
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
            { x: 16, z: -1.8 },
            { x: 13, z: -2.5 },
            { x: 15, z: -3 },
        ];

        const stoolSnowTexture = new THREE.TextureLoader().load('./textures/snow.png');

        for (const place of stoolPlaces) {
            const stool = stoolTemplate.clone(true);
            stool.scale.setScalar(2);
            const stoolBox = new THREE.Box3().setFromObject(stool);
            stool.position.set(place.x, -stoolBox.min.y, place.z);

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
        snowman.scale.setScalar(2);
        snowman.rotation.y = -0.3;
        const snowmanBox = new THREE.Box3().setFromObject(snowman);
        snowman.position.set(10.5, -snowmanBox.min.y, -3.5);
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
        woodPile.scale.setScalar(2);
        const woodPileBox = new THREE.Box3().setFromObject(woodPile);
        woodPile.position.set(3, -woodPileBox.min.y, -10.5);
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

        // One trunk from the door toward the camera, then a fork:
        // one branch to the campfire, one branch to the dock.
        const pathRoutes = [
            [[7, -5], [9, -1], [10, 2]],
            [[10, 2], [11.5, 1], [12, 1]],
            [[10, 2], [6, 6], [2.5, 7]],
        ];

        let stepSide = 1;
        pathRoutes.forEach((route, routeIndex) => {
            for (let s = 0; s < route.length - 1; s++) {
                const [x1, z1] = route[s];
                const [x2, z2] = route[s + 1];
                const dx = x2 - x1;
                const dz = z2 - z1;
                const length = Math.hypot(dx, dz);
                const steps = Math.max(1, Math.floor(length / 0.9));
                // Skip the first stone of every stretch except the very
                // first, so joints and the fork don't get double stones.
                const start = (s === 0 && routeIndex === 0) ? 0 : 1;

                for (let i = start; i <= steps; i++) {
                    const t = i / steps;
                    // Small sideways zigzag, alternating sides
                    const px = x1 + dx * t + (-dz / length) * 0.18 * stepSide;
                    const pz = z1 + dz * t + (dx / length) * 0.18 * stepSide;

                    const stone = stones.clone(true);
                    stone.position.set(px, 0, pz);
                    stone.rotation.y = Math.random() * Math.PI * 2;
                    stone.scale.setScalar(1);
                    scene.add(stone);
                    stepSide *= -1;
                }
            }
        });
    });
}

export function loadDock(scene, loader) {
    loader.load('./models/dock.glb', (gltf) => {
        const dock = gltf.scene;
        dock.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });

        // Lift by the measured bottom offset so the dock rests on the ice
        const dockBox = new THREE.Box3().setFromObject(dock);
        dock.position.set(-1.5, -dockBox.min.y * 1.8, 5);
        dock.rotation.y = 4.2;
        dock.scale.setScalar(1.8);

        // Snowy slab on the dock
        const snowTexture = new THREE.TextureLoader().load('./textures/snow.png');
        const dockSize = dockBox.getSize(new THREE.Vector3());
        const dockCenter = dockBox.getCenter(new THREE.Vector3());
        const snowSlab = new THREE.Mesh(
            new THREE.BoxGeometry(dockSize.x * 0.85, 0.15, dockSize.z * 0.85),
            new THREE.MeshStandardMaterial({ map: snowTexture, roughness: 1 })
        );
        snowSlab.position.set(dockCenter.x, -0.3, dockCenter.z);
        snowSlab.castShadow = true;
        snowSlab.receiveShadow = true;
        dock.add(snowSlab);

        scene.add(dock);
    });
}

export function updateRoofLights(elapsed) {
    if (!roofLights) return;
    roofLights.rotation.z = Math.sin(elapsed * 1.3) * 0.025;
    roofLights.rotation.x = Math.sin(elapsed * 0.9 + 1.7) * 0.018;
}

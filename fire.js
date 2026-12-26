// Campfire fire + smoke particles (split out of winter_scene.js).
// Exports: loadCampfire(scene, loader), createSmoke(...), updateFire, updateSmoke.
import * as THREE from 'three';

let campfireLight = null;
const fireLayers = [];
const smokeEmitters = [];

// Soft round glow picture (drawn in code) used for smoke puffs.
export function makeGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
}
const smokeTexture = makeGlowTexture();

function randomParticle(baseRadius) {
    return {
        angle: Math.random() * Math.PI * 2,
        radius: Math.random() * baseRadius,
        speed: 0.35 + Math.random() * 0.45,
        life: Math.random(),
        wobble: Math.random() * Math.PI * 2,
    };
}

function createFireLayer(parent, texture, config) {
    const particles = Array.from(
        { length: config.count },
        () => randomParticle(config.baseRadius)
    );

    const positions = new Float32Array(config.count * 3);
    const colors = new Float32Array(config.count * 3);
    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
            size: config.size,
            map: texture,
            vertexColors: true,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        })
    );

    points.frustumCulled = false;
    parent.add(points);

    return {
        points,
        particles,
        count: config.count,
        height: config.height,
        baseRadius: config.baseRadius,
        colorStart: config.colorStart,
        colorEnd: config.colorEnd,
    };
}

export function createSmoke(parent, localPosition, options = {}) {
    const count = options.count ?? 40;
    const riseSpeed = options.riseSpeed ?? 0.5;
    const size = options.size ?? 0.5;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const particles = Array.from({ length: count }, () => ({
        life: Math.random(),
        speed: riseSpeed * (0.7 + Math.random() * 0.6),
        drift: Math.random() * Math.PI * 2,
        offset: (Math.random() - 0.5) * 0.12,
    }));

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
        size,
        map: smokeTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
    }));
    points.frustumCulled = false;
    points.position.copy(localPosition);
    parent.add(points);

    smokeEmitters.push({ points, particles, count });
    return points;
}

export function updateSmoke(delta, elapsed) {
    for (const emitter of smokeEmitters) {
        const pos = emitter.points.geometry.attributes.position;
        const col = emitter.points.geometry.attributes.color;

        for (let i = 0; i < emitter.count; i++) {
            const p = emitter.particles[i];
            p.life += delta * p.speed;
            if (p.life > 1) p.life = 0;

            const t = p.life;
            const spread = t * 0.5;
            pos.setXYZ(
                i,
                p.offset + Math.sin(elapsed * 0.8 + p.drift) * spread,
                t * 1.6,
                p.offset * 0.5
            );

            // light gray at birth -> darker gray, fading out at the top
            const shade = 0.75 * (1 - t * 0.4) * (1 - t);
            col.setXYZ(i, shade, shade, shade * 1.02);
        }
        pos.needsUpdate = true;
        col.needsUpdate = true;
    }
}

export function updateFire(delta, elapsed) {
    // Flickering light
    if (campfireLight) {
        campfireLight.intensity = 8 + Math.sin(elapsed * 9.3) * 0.5 + Math.sin(elapsed * 17.7 + 1.2) * 0.4 + Math.sin(elapsed * 27.1) * 0.2;
    }

    // Flame puffs: rise, taper, cool from colorStart to colorEnd, fade out
    for (const layer of fireLayers) {
        const pos = layer.points.geometry.attributes.position;
        const col = layer.points.geometry.attributes.color;
        const [sr, sg, sb] = layer.colorStart;
        const [er, eg, eb] = layer.colorEnd;

        for (let i = 0; i < layer.particles.length; i++) {
            const p = layer.particles[i];
            p.life += delta * p.speed;
            if (p.life > 1) {
                Object.assign(p, randomParticle(layer.baseRadius), { life: 0 });
            }

            const t = p.life;
            const taper = 1 - t * 0.8;
            const sway = Math.sin(elapsed * 3 + p.wobble) * 0.05 * t;
            pos.setXYZ(
                i,
                Math.cos(p.angle) * p.radius * taper + sway,
                -0.2 + t * layer.height,
                Math.sin(p.angle) * p.radius * taper
            );

            const fade = 1 - t;
            col.setXYZ(
                i,
                (sr + (er - sr) * t) * fade,
                (sg + (eg - sg) * t) * fade,
                (sb + (eb - sb) * t) * fade
            );
        }
        pos.needsUpdate = true;
        col.needsUpdate = true;
    }
}

export function loadCampfire(scene, loader) {
    loader.load('./models/campfire.glb', (gltf) => {
        const campfire = gltf.scene;
        campfire.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        campfire.scale.setScalar(2);
        const campfireBox = new THREE.Box3().setFromObject(campfire);

        // Warm flickering light
        campfireLight = new THREE.PointLight(0xff7a22, 4, 30, 0.8);
        campfireLight.castShadow = true;
        campfireLight.position.set(0, 0.6, 0);
        campfire.add(campfireLight);

        // Soft round glow picture (drawn in code) used for every flame puff
        const glowCanvas = document.createElement('canvas');
        glowCanvas.width = glowCanvas.height = 64;
        const glowContext = glowCanvas.getContext('2d');
        const glowGradient = glowContext.createRadialGradient(32, 32, 0, 32, 32, 32);
        glowGradient.addColorStop(0, 'rgba(255,255,255,1)');
        glowGradient.addColorStop(0.35, 'rgba(255,255,255,0.85)');
        glowGradient.addColorStop(1, 'rgba(255,255,255,0)');
        glowContext.fillStyle = glowGradient;
        glowContext.fillRect(0, 0, 64, 64);
        const glowTexture = new THREE.CanvasTexture(glowCanvas);

        // Hot inner core (yellow-white) and bigger outer flames (orange-red)
        fireLayers.push(
            createFireLayer(campfire, glowTexture, {
                count: 50, size: 0.6, height: 0.55, baseRadius: 0.13,
                colorStart: [1, 0.95, 0.6], colorEnd: [1, 0.4, 0],
            }),
            createFireLayer(campfire, glowTexture, {
                count: 70, size: 1.0, height: 0.95, baseRadius: 0.24,
                colorStart: [1, 0.55, 0.12], colorEnd: [0.65, 0.05, 0],
            })
        );

        // Campfire smoke: thinner and slower than the chimney
        createSmoke(campfire, new THREE.Vector3(0, 0.4, 0), { count: 25, riseSpeed: 0.18, size: 0.7 });

        campfire.position.set(14, -campfireBox.min.y, -1);
        scene.add(campfire);
    });
}

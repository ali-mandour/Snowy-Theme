import * as THREE from 'three';

export function loadSounds(scene, camera) {
    // Ears for the sound, attached to the camera
    const listener = new THREE.AudioListener();
    camera.add(listener);
    scene.add(camera); // camera must be in the scene for its ears to update

    let soundStarted = false;
    let windSound = null;
    let fireSound = null;

    const audioLoader = new THREE.AudioLoader();

    // wind sound
    audioLoader.load('./sounds/wind-sound.mp3', (buffer) => {
        windSound = new THREE.Audio(listener);
        windSound.setBuffer(buffer);
        windSound.setLoop(true);
        windSound.setVolume(0.05);
        if (soundStarted) windSound.play();
    });

    // fire sound
    audioLoader.load('./sounds/campfire-sound.mp3', (buffer) => {
        fireSound = new THREE.PositionalAudio(listener);
        fireSound.setBuffer(buffer);
        fireSound.setLoop(true);
        fireSound.setVolume(1);
        fireSound.setRefDistance(4);
        fireSound.position.set(10, 1, -7);
        scene.add(fireSound);
        if (soundStarted) fireSound.play();
    });

    function startSounds() {
        if (soundStarted) return;
        soundStarted = true;
        listener.context.resume();
        if (windSound) windSound.play();
        if (fireSound) fireSound.play();
    }
    window.addEventListener('pointerdown', startSounds);
    window.addEventListener('keydown', startSounds);
}

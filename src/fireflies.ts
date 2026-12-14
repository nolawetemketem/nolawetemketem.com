import * as THREE from 'three';

// Drifting Fireflies
// wanders on its own path, 
// glows on and off at its own pace with soft flashes.
// moves on the GPU: CPU advances one time value per frame.

const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uPixelRatio;
    uniform vec2 uSpread;
    attribute vec3 aSeed;     // random 0..1 values that give each firefly its own path
    attribute vec4 aBlink;    // x: speed, y: phase, z: sharpness, w: size
    varying float vGlow;

    void main() {
        vec3 base = vec3((aSeed.xy * 2.0 - 1.0) * uSpread, aSeed.z * 6.0 - 4.0);
        float t = uTime;
        vec3 drift = vec3(
            sin(t * (0.11 + aSeed.x * 0.09) + aSeed.y * 6.28) * 1.4 + sin(t * 0.37 + aSeed.z * 9.0) * 0.25,
            cos(t * (0.09 + aSeed.y * 0.08) + aSeed.z * 6.28) * 1.0 + sin(t * 0.29 + aSeed.x * 7.0) * 0.2,
            sin(t * (0.07 + aSeed.z * 0.05) + aSeed.x * 6.28) * 0.8
        );
        vec4 viewPosition = modelViewMatrix * vec4(base + drift, 1.0);
        gl_Position = projectionMatrix * viewPosition;

        // A slow wave, gentle swell and fade.
        float wave = 0.5 + 0.5 * sin(t * aBlink.x + aBlink.y);
        vGlow = pow(wave, aBlink.z);

        gl_PointSize = aBlink.w * uPixelRatio * (12.0 / -viewPosition.z) * (0.6 + 0.4 * vGlow);
    }
`;

const fragmentShader = /* glsl */ `
    uniform vec3 uColor;
    uniform vec3 uCore;
    uniform float uOpacity;
    varying float vGlow;

    void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float halo = pow(1.0 - d, 2.6);
        float core = smoothstep(0.22, 0.0, d);
        vec3 color = mix(uColor, uCore, core * 0.8);
        float alpha = (halo * 0.8 + core * 0.9) * vGlow * uOpacity;
        gl_FragColor = vec4(color * alpha, alpha);
    }
`;

export function startFireflies(canvas: HTMLCanvasElement) {
    let renderer: THREE.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch {
        return; // No WebGL
    }
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
    camera.position.z = 10;

    const count = Math.round(Math.min(90, Math.max(30, (innerWidth * innerHeight) / 18000)));
    const seeds = new Float32Array(count * 3);
    const blinks = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
        seeds.set([
            Math.random(), 
            Math.random(), 
            Math.random()
        ], i * 3);

        blinks.set([
            0.35 + Math.random() * 0.9,     // speed: how often?
            Math.random() * Math.PI * 2,    // phase: timing (avoids pulsing together)
            4 + Math.random() * 6,          // sharpness: speed of flash
            22 + Math.random() * 26,        // size: glow diameter
        ], i * 4);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    geometry.setAttribute('aBlink', new THREE.BufferAttribute(blinks, 4));

    const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
        uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: 1 },
            uSpread: { value: new THREE.Vector2(1, 1) },
            uColor: { value: new THREE.Color() },
            uCore: { value: new THREE.Color() },
            uOpacity: { value: 1 },
        },
    });

    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false; // Positions are computed in the shader, so bounds are unknown.
    scene.add(points);

    // color of flies
    const darkScheme = matchMedia('(prefers-color-scheme: dark)');
    const applyScheme = () => {
        const dark = darkScheme.matches;
        material.uniforms.uColor!.value.set(dark ? '#c6f25a' : '#b98a12');
        material.uniforms.uCore!.value.set(dark ? '#fffbd0' : '#f2c94c');
        material.uniforms.uOpacity!.value = dark ? 1 : 0.85;
        material.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
        material.needsUpdate = true;
    };
    applyScheme();
    darkScheme.addEventListener('change', applyScheme);
            
    // sized from the canvas (100lvh), which keeps its size while a phone's address bar slides in and out
    let size = '';
    const resize = () => {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const pixelRatio = Math.min(devicePixelRatio, 2);
        if (`${width}x${height}@${pixelRatio}` === size) return;
        size = `${width}x${height}@${pixelRatio}`;
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        // update to fill new viewport with fireflies
        const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
        material.uniforms.uSpread!.value.set(halfHeight * camera.aspect * 1.1, halfHeight * 1.1);
        material.uniforms.uPixelRatio!.value = pixelRatio;
    };
    resize();
    addEventListener('resize', resize);

    // reduced motion:  still frame 
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now() - Math.random() * 60000;
    const render = () => {
        material.uniforms.uTime!.value = (performance.now() - start) / 1000;
        renderer.render(scene, camera);
    };
    const applyMotion = () => {
        if (reduceMotion.matches) {
            renderer.setAnimationLoop(null);
            render();
        } else {
            renderer.setAnimationLoop(render);
        }
    };
    applyMotion();
    reduceMotion.addEventListener('change', applyMotion);
    addEventListener('resize', () => { if (reduceMotion.matches) render(); });
}

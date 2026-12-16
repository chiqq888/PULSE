import * as THREE from 'three';
import { addHall } from './hall.js';
import { STAGE_FOCUS } from './layout.js';
import { addStage } from './stage.js';

const { clamp, degToRad } = THREE.MathUtils;

function disposeScene(scene) {
  const resources = new Set();
  scene.traverse((object) => {
    if (object.isInstancedMesh) resources.add(object);
    if (object.geometry) resources.add(object.geometry);
    if (object.material) {
      resources.add(object.material);
      if (object.material.map) resources.add(object.material.map);
    }
  });
  resources.forEach((resource) => resource.dispose());
}

export function createViewer(canvas, onLost) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!context) throw new Error('WebGL 2 unavailable');

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.05, 180);
  const house = new THREE.HemisphereLight(0xdde5ff, 0x433450);
  const key = new THREE.DirectionalLight(0xffebed);
  key.position.set(12, 35, -12);
  const red = new THREE.PointLight(0xff103e, 430, 52, 1.6);
  const blue = new THREE.PointLight(0x4854ff, 400, 64, 1.6);
  red.position.set(-8, 7, -20);
  blue.position.set(12, 9, -10);
  scene.add(house, key, red, blue);
  scene.fog = new THREE.Fog(0x111126, 18, 155);

  const effects = new THREE.Group();
  scene.add(effects);
  try {
    addHall(scene, effects);
    addStage(scene, effects);
  } catch (error) {
    disposeScene(scene);
    renderer.dispose();
    throw error;
  }

  // Only render when the view changes. Refreshing availability must not
  // animate, reload geometry, or move the camera away from the user's view.
  let frame;
  let yaw = 0;
  let pitch = 0;
  let zoom = 1;
  function invalidate() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3000000 / (width * height)));
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
      camera.aspect = width / height;
      const vertical = clamp(86 / camera.aspect, 61, 97);
      camera.fov = clamp(vertical / zoom, 18, 108);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    });
  }

  function reset() {
    const { x, y, z } = camera.position;
    const dx = x - STAGE_FOCUS.x;
    const dz = z - STAGE_FOCUS.z;
    yaw = Math.atan2(dx, dz);
    pitch = Math.atan2(STAGE_FOCUS.y - y, Math.hypot(dx, dz)) - (y > 8 ? 0.07 : 0);
    zoom = 1;
    invalidate();
  }

  function rotate(dx, dy) {
    yaw += dx;
    pitch = clamp(pitch + dy, -1.42, 1.42);
    invalidate();
  }

  function magnify(scale) {
    zoom = clamp(zoom * scale, 0.72, 3);
    invalidate();
  }

  const pointers = new Map();
  function separation() {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }

  const events = new AbortController();
  const listen = (type, fn, options) => canvas.addEventListener(type, fn, { ...options, signal: events.signal });
  listen('webglcontextlost', onLost);
  listen('pointerdown', (event) => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
  });
  listen('lostpointercapture', (event) => pointers.delete(event.pointerId));
  listen('pointermove', (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const distance = pointers.size === 2 ? separation() : 0;
    pointers.set(event.pointerId, event);
    if (pointers.size === 1) {
      const rate = degToRad(camera.fov) / canvas.clientHeight;
      rotate((event.clientX - last.clientX) * rate, (event.clientY - last.clientY) * rate);
    } else if (distance > 1) {
      magnify(separation() / distance);
    }
  });
  listen('wheel', (event) => {
    if (document.activeElement !== canvas && !canvas.closest(':modal')) return;
    event.preventDefault();
    magnify(Math.exp(-clamp(event.deltaY, -120, 120) * 0.0017));
  }, { passive: false });
  listen('keydown', (event) => {
    const step = 0.13 / zoom;
    switch (event.key) {
      case 'ArrowLeft': rotate(step, 0); break;
      case 'ArrowRight': rotate(-step, 0); break;
      case 'ArrowUp': rotate(0, step); break;
      case 'ArrowDown': rotate(0, -step); break;
      case '=': case '+': magnify(1.2); break;
      case '-': magnify(1 / 1.2); break;
      case 'Home': case '0': reset(); break;
      default: return;
    }
    event.preventDefault();
  });

  const observer = new ResizeObserver(invalidate);
  observer.observe(canvas);
  return {
    moveTo({ x, y, z }) {
      camera.position.set(x, y, z);
      reset();
    },
    setHouseLights(enabled) {
      house.intensity = enabled ? 2.15 : 0.42;
      key.intensity = enabled ? 2.4 : 0.47;
      blue.visible = red.visible = effects.visible = !enabled;
      invalidate();
    },
    reset,
    magnify,
    dispose() {
      observer.disconnect();
      events.abort();
      cancelAnimationFrame(frame);
      disposeScene(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

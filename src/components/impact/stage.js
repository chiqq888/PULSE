import * as THREE from 'three';

const PINK = 0xff1858;
const BLUE = 0x565aff;
const STEEL = 0x27273b;

// Draw each LED artwork once. Mipmaps keep the fine lines stable from distant rows.
function screenTexture(wing) {
  const canvas = document.createElement('canvas');
  canvas.width = wing ? 512 : 1536;
  canvas.height = 768;
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d');
  ctx.translate(w / 2, h / 2);
  const backdrop = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.54);
  backdrop.addColorStop(0, '#110522');
  backdrop.addColorStop(0.55, '#26034d');
  backdrop.addColorStop(1, '#bd0029');
  ctx.fillStyle = backdrop;
  ctx.fillRect(-w / 2, -h / 2, w, h);

  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const t = i / 70;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * (0.39 + t * 0.28), h * (0.27 + t * 0.4),
      (t - 0.5) * 0.78, 0, Math.PI * 2);
    ctx.strokeStyle = i % 9 === 0 ? '#ff275a' : t < 0.5 ? '#2415ae' : '#a60726';
    ctx.lineWidth = i % 9 === 0 ? 4 : 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.shadowColor = '#ff316a';
  ctx.shadowBlur = 24;
  if (wing) {
    // The five slashes of the PULSE mark.
    ctx.transform(1, 0, -0.2, 1, 0, 0);
    for (let i = -2; i <= 2; i++) {
      const y = Math.abs(i) === 2 ? -i * 30 : 0;
      ctx.fillRect(i * 60 - 12, y - 128, 24, 256);
      if (y) ctx.fillRect(i * 60 - 24, y + Math.sign(y) * 116 - 12, 48, 24);
    }
  } else {
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 244px Arial, sans-serif';
    ctx.fillText('PULSE', 0, 84);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function batch(scene, items, geometry, material) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach(({ matrix, color }, i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new THREE.Color(color));
  });
  scene.add(mesh);
}

// Each beam is a soft ribbon. Its axis stays fixed in the venue, while its
// cross-section faces the camera, even when viewed from the sides of the arena.
function addBeams(scene, beams) {
  batch(scene, beams, new THREE.PlaneGeometry(2, 1), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 lightColor;
      varying vec2 beam;
      void main() {
        lightColor = instanceColor;
        beam = vec2(position.x, uv.y);
        mat4 rig = modelViewMatrix * instanceMatrix;
        vec3 side = normalize(cross(rig[1].xyz, rig[3].xyz));
        vec3 center = rig[3].xyz + uv.y * rig[1].xyz;
        float radius = 0.14 + uv.y * length(rig[0].xyz);
        gl_Position = projectionMatrix * vec4(center + side * position.x * radius, 1.);
      }`,
    fragmentShader: `
      varying vec3 lightColor;
      varying vec2 beam;
      void main() {
        float r = beam.x * beam.x;
        float intensity = (0.41 * exp(-4. * r) + 0.48 * exp(-55. * r)) * pow(1. - beam.y, 1.35);
        gl_FragColor = vec4(lightColor, intensity);
        #include <colorspace_fragment>
      }`,
  }));
}

function addGlows(scene, lights) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.08, '#fffd');
  glow.addColorStop(0.28, '#fff4');
  glow.addColorStop(1, '#fff0');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const geometry = new THREE.BufferGeometry().setFromPoints(lights.map(({ position }) => position));
  const colors = lights.flatMap(({ color }) => new THREE.Color(color).toArray());
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(canvas),
    size: 4.5,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })));
}

export function addStage(scene, effects) {
  const solids = [];
  const leds = [];
  const lights = [];
  const beams = [];
  const unit = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  function box(batch, color, x, y, z, w, h, d, yaw = 0, tilt = 0) {
    unit.position.set(x, y, z);
    unit.rotation.set(0, yaw, tilt);
    unit.scale.set(w, h, d);
    unit.updateMatrix();
    batch.push({ matrix: unit.matrix.clone(), color });
  }

  function spotlight(color, x, y, z, endX, endY, endZ, spread) {
    const position = new THREE.Vector3(x, y, z);
    const axis = new THREE.Vector3(endX, endY, endZ).sub(position);
    unit.position.copy(position);
    unit.scale.set(spread, axis.length(), 1);
    unit.quaternion.setFromUnitVectors(up, axis.normalize());
    unit.updateMatrix();
    beams.push({ matrix: unit.matrix.clone(), color });
    position.z += 0.16;
    lights.push({ position, color });
    box(solids, STEEL, x, y, z - 0.27, 0.45, 0.45, 0.46);
    box(leds, 0xffebff, x, y, z, 0.22, 0.22, 0.08);
  }

  function screen(texture, x, z, width, height, yaw) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, fog: false })
    );
    mesh.position.set(x, 7.6, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    box(solids, STEEL, x - Math.sin(yaw) * 0.24, 7.6, z - Math.cos(yaw) * 0.24,
      width + 0.24, height + 0.24, 0.42, yaw);
  }

  screen(screenTexture(false), 0, -33, 20, 10, 0);
  const wing = screenTexture(true);
  box(solids, 0x25142f, 0, 0.725, -30.5, 40, 1.45, 9);
  box(solids, 0x2a1a33, 0, 0.55, -15.5, 3, 1.1, 21);
  box(solids, 0x302042, 0, 0.55, -2, 8.2, 1.1, 6);
  box(solids, STEEL, 0, 1.18, -25.78, 3, 0.17, 0.44);
  box(leds, PINK, 0, 1.06, 1, 8.2, 0.1, 0.06);

  for (const side of [-1, 1]) {
    screen(wing, side * 16, -33, 6.4, 9.6, side * 0.3);
    const color = side > 0 ? BLUE : PINK;
    box(leds, PINK, side * 10.75, 1.4, -26, 18.5, 0.12, 0.06);
    box(leds, color, side * 1.5, 1.06, -15.5, 0.08, 0.1, 21);
    box(leds, PINK, side * 4.1, 1.06, -2, 0.08, 0.1, 6);
    box(leds, color, side * 2.8, 1.06, -5, 2.6, 0.1, 0.08);
    for (let i = 0; i < 10; i++) {
      box(leds, 0xff94d4, side * 1.51, 0.72, -6 - i * 2, 0.05, 0.05, 0.6);
    }

    // Flown line-array speakers and upright light towers.
    box(solids, STEEL, side * 11.35, 13.1, -31.6, 0.09, 2.6, 0.09);
    for (let i = 0; i < 11; i++) {
      box(solids, 0x080914, side * 11.35, 11.9 - i * 0.5, -31.6 + i * i * 0.004, 1.38, 0.46, 0.84);
    }
    for (const x of [10.28, 12.35, 19.7]) {
      box(solids, STEEL, side * x, 8, -32, 0.35, 13, 0.4);
      box(leds, color, side * x, 7.8, -31.77, 0.11, 11, 0.06);
    }
    for (let i = 0; i < 6; i++) {
      spotlight(i % 2 ? PINK : color, side * (2 + 3.3 * i), 13.93, -31.65,
        side * (i * 7 - 16), 1, -8, 3.3);
      spotlight(i % 2 ? BLUE : PINK, side * (3 + 3 * i), 1.83, -27,
        side * (28 - i * 5), 20, -14, 2.2);
    }
    for (let i = 0; i < 4; i++) {
      spotlight(PINK, side * (4 + i * 4), 16.26, -24.85,
        side * (24 - i * 7), 3, 12, 4.5);
    }
  }

  for (const [y, z] of [[14.5, -32], [16.83, -25.2]]) {
    for (const dy of [-0.32, 0.32]) box(solids, STEEL, 0, y + dy, z, 41, 0.11, 0.3);
    for (let x = -20; x <= 20; x++) {
      box(solids, STEEL, x, y, z, 1.19, 0.08, 0.14, 0, x % 2 ? 0.57 : -0.57);
      if (x % 8 === 0) box(solids, STEEL, x, (y + 21) / 2, z, 0.06, 21 - y, 0.06);
    }
  }

  batch(scene, solids, new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
  batch(scene, leds, new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ fog: false }));
  addBeams(effects, beams);
  addGlows(effects, lights);
}

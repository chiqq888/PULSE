import * as THREE from 'three';
import { IMPACT_ARENA_ZONES } from '../../utils/seatTemplates.js';
import { chairPosition, rowLayout, sectionFrame, TIERS } from '../../utils/impactRows.js';

// Batch the repeated architecture and chairs by geometry, not by zone.
function instances(scene, geometry, material) {
  const transforms = [];
  const colors = [];
  const part = new THREE.Object3D();
  return {
    add(frame, x, y, z, w, h, d, color, tilt = 0) {
      const { x: cx = 0, z: cz = 0, yaw = 0 } = frame;
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      part.position.set(cx + x * cos + z * sin, y, cz - x * sin + z * cos);
      part.rotation.set(0, yaw, tilt, 'YXZ');
      part.scale.set(w, h, d);
      part.updateMatrix();
      transforms.push(part.matrix.clone());
      colors.push(new THREE.Color(color));
    },
    finish() {
      const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
      transforms.forEach((matrix, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, colors[i]);
      });
      scene.add(mesh);
    },
  };
}

// A slightly reclined upholstered back, with a curved top, rolled edges and a
// darker seam below the cushion. Shared indexed geometry keeps the bowl light.
function chairBack() {
  const shape = [
    [-0.22, 0.43], [0.22, 0.43], [0.247, 0.84], [0.236, 0.899],
    [0.188, 0.924], [0, 0.936], [-0.188, 0.924], [-0.236, 0.899], [-0.247, 0.84],
  ];
  const vertices = [];
  const colors = [];
  const indices = [];
  const n = shape.length;
  const rings = [[0.1, 0.89], [0.126, 1], [0.198, 1], [0.22, 0.9]];
  rings.forEach(([z, scale], ring) => {
    shape.forEach(([px, py], index) => {
      const y = (py - 0.68) * scale + 0.68;
      vertices.push(px * scale, y, z + (y - 0.42) * 0.15);
      const shade = py < 0.5 ? 0.18 : ring === 3 ? 0.7 : 1;
      colors.push(shade, shade, shade);
      const a = ring * n + index;
      const b = ring * n + (index + 1) % n;
      if (ring) indices.push(a - n, b - n, b, a - n, b, a);
    });
  });
  const end = 3 * n;
  for (let i = 1; i < n - 1; i++) {
    indices.push(0, i + 1, i, end, end + i, end + i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Distant concert lights share a single draw call. Fade them out around the
// viewer so they never obscure the near chairs or the stage.
function addConcertLights(effects, positions) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { viewport: { value: new THREE.Vector2() } },
    vertexShader: `
      uniform vec2 viewport;
      varying vec3 tint;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * view;
        float seed = fract(sin(dot(position.xz, vec2(32.71, 17.21))) * 817.37);
        tint = seed > .65 ? vec3(1., .04, .13) : seed > .27 ? vec3(.31, .39, 1.) : vec3(1., .91, .9);
        tint *= smoothstep(12., 24., -view.z);
        gl_PointSize = clamp((.11 + .16 * fract(seed * 8.)) * projectionMatrix[1][1] * viewport.y / -view.z, 2., 24.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main() {
        vec2 d = gl_PointCoord - .5;
        float radius = dot(d,d);
        float brightness = 1.4 * exp(-98. * radius) + .22 * exp(-16. * radius);
        gl_FragColor = vec4(tint * brightness, 1.);
      }`,
  });
  const lights = new THREE.Points(geometry, material);
  lights.onBeforeRender = (renderer) => renderer.getDrawingBufferSize(material.uniforms.viewport.value);
  effects.add(lights);
}

function addSeating(meta, box, light, back, concertLights) {
  const tier = TIERS[meta.tier];
  const stand = meta.tier !== 'floor';
  if (!stand) {
    const first = rowLayout(meta, 0);
    const length = tier.pitch * tier.rows;
    for (const side of [-1, 1]) {
      box(first, side * 4.27, 0, length / 2 - tier.pitch / 2, 7.2, 0.015, length, 0x16141e);
    }
  }
  for (let r = 0; r < tier.rows; r++) {
    const row = rowLayout(meta, r);
    const { y, width, count } = row;
    if (stand) {
      // Tiered concrete, with half steps and inset aisle lights at each end.
      box(row, 0, y / 2, 0, width + 0.12, y, 0.88, 0x525365);
      for (const side of [-1, 1]) {
        const x = side * (width / 2 - 0.3);
        box(row, x, y + tier.rise / 4, 0.21, 0.61, tier.rise / 2, 0.42, 0x999097);
        light(row, x, y + 0.08, -0.01, 0.4, 0.026, 0.025, 0xffcf91);
      }
    }
    for (let i = 0; i < count; i++) {
      const chair = { ...chairPosition(row, i), yaw: row.yaw };
      const color = [0xa81b39, 0xb3203e, 0x921331, 0xa41b37][(i * 13 + r * 3) % 4];
      // Deterministic jitter keeps the light pattern stable across seat changes.
      const seed = Math.sin(chair.x * 43.2 + chair.z * 17.3) * 8234.6;
      const offset = seed % 1;
      if (offset > -0.65) {
        concertLights.push(chair.x + 0.19 * offset, y + 1.09 + 0.17 * ((seed * 7) % 1), chair.z);
      }
      back(chair, 0, y, 0, 1, 1, 1, color);
      box(chair, 0, y + 0.42, -0.045, 0.464, 0.105, 0.415, color);
      box(chair, 0, y + 0.2, 0.04, 0.095, 0.4, 0.22, 0x25232c);
      box(chair, 0.263, y + 0.56, 0.015, 0.055, 0.065, 0.36, 0x26222b);
      box(chair, 0.245, y + 0.46, 0.14, 0.05, 0.19, 0.065, 0x26222b);
    }
  }
}

function addConcourse(zone, box, light) {
  const suite = sectionFrame(zone, 9.2);
  box(suite, 0, 3.9, 0, suite.width + 0.3, 7.8, 2.1, 0x242531);
  box(suite, 0, 6.52, -1.07, suite.width - 1.1, 1.76, 0.12, 0x212138);
  const panels = Math.floor(suite.width / 1.3);
  for (let i = 0; i < panels; i++) {
    const size = (suite.width - 1.2) / panels;
    const x = (i + 0.5 - panels / 2) * size;
    box(suite, x, 6.4, -1.18, size - 0.08, 1.62, 0.12, 0x46435d);
    light(suite, x, 7.03, -1.25, size - 0.15, 0.06, 0.03, 0xffdca5);
  }
  const balcony = sectionFrame(zone, 8.3);
  box(balcony, 0, 7.87, 0, balcony.width + 0.2, 0.8, 1.4, 0x282838);
  light(balcony, 0, 7.6, -0.72, balcony.width, 0.055, 0.04, 0x9181ff);
  light(balcony, 0, 8.18, -0.72, balcony.width, 0.04, 0.04, 0xff5063);

  // Guard rails stay below the sightline of the first selectable row.
  for (const [depth, level] of [[0, TIERS.level2.base], [8.4, TIERS.level3.base]]) {
    const rail = sectionFrame(zone, depth);
    box(rail, 0, level - 0.1, 0, rail.width + 0.15, 0.2, 0.9, 0x33313d);
    for (const h of [0.4, 0.67, 0.91]) {
      box(rail, 0, level + h, -0.36, rail.width, 0.038, 0.042, 0xc7c7d2);
    }
    const posts = Math.ceil(rail.width / 1.6);
    for (let i = 0; i < posts; i++) {
      box(rail, (i / posts - 0.5) * rail.width, level + 0.46, -0.36, 0.044, 0.92, 0.044, 0xa8a7b7);
    }
  }

  const wall = sectionFrame(zone, 27.6);
  box(wall, 0, 12, 0, wall.width + 0.7, 24, 1.4, 0x202130);
  box(wall, 0, 16.95, -0.74, 2.4, 2.48, 0.24, 0x0b0b17);
  box(wall, 0, 16.95, -0.92, 0.06, 2.48, 0.08, 0x61616f);
  light(wall, 0, 18.36, -0.91, 0.65, 0.22, 0.08, 0x60eec6);
  for (const side of [-1, 1]) {
    box(wall, 1.25 * side, 16.95, -0.81, 0.1, 2.56, 0.32, 0x878692);
    box(wall, 0.6 * side, 16.8, -0.92, 1.16, 0.08, 0.08, 0x80808e);
  }
}

function addBuilding(box, light) {
  const room = {};
  box(room, 0, -0.15, 12, 109, 0.3, 106, 0x292737);
  box(room, 0, 24.4, 12, 109, 0.8, 106, 0x161726);
  box(room, 0, 12, -37, 109, 24, 1, 0x151522);
  for (const side of [-1, 1]) {
    box(room, 53 * side, 12, 12, 1, 24, 106, 0x141525);
    // Keep the curtains behind the LED wings, clear of the B/T sightlines.
    for (let x = 20; x < 53; x += 0.7) {
      box(room, x * side, 10.8, -36.35, 0.4, 21.6, 0.4, 0x242335);
    }
  }

  // Cross-braced roof trusses, rails and recessed house lights.
  for (let z = -32; z < 63; z += 8) {
    for (const y of [21.3, 23.3]) {
      box(room, 0, y, z, 106, 0.22, 0.3, 0x414052);
    }
    for (let x = -51; x < 53; x += 2) {
      box(room, x, 22.3, z, 0.13, 2.85, 0.14, 0x414053, Math.sign((x + 52) % 4 - 2) * Math.PI / 4);
      if (Math.abs(x) % 8 === 3) {
        box(room, x, 21, z, 0.54, 0.6, 0.54, 0x15151c);
        light(room, x, 20.68, z, 0.37, 0.055, 0.37, 0xffe8da);
      }
    }
  }
  for (let x = -52; x <= 52; x += 4) {
    box(room, x, 23.68, 12, 0.18, 0.5, 106, 0x393745);
  }

  // Front-of-house console behind A3/A4, outside the sightline from the stands.
  box(room, 0, 0.45, 20, 11, 0.9, 4.8, 0x151521);
  for (const side of [-1, 1]) {
    box(room, side * 5.4, 0.7, 20, 0.18, 1.4, 4.8, 0x1f1e2c);
    for (let i = 0; i < 7; i++) {
      box(room, side * (i * 0.8 + 0.4), 0.5, 22.44, 0.05, 1, 0.08, 0x56546a);
    }
  }
  for (let i = -4; i <= 4; i++) {
    box(room, i, 1.2, 19.6, 0.85, 0.62, 0.22, 0x080918);
    box(room, i, 1.21, 19.72, 0.74, 0.46, 0.03, 0x413473);
    for (let j = 0; j < 8; j++) {
      const x = i + (j - 3.5) * 0.085;
      const level = 0.05 + 0.27 * Math.abs(Math.sin(i * 0.7 + j * 1.3));
      light(room, x, 1.05 + level / 2, 19.74, 0.053, level, 0.018, i % 2 ? 0x749fff : 0xb18aff);
      light(room, x, 0.91, 20.2, 0.05, 0.04, 0.09, j % 3 ? 0x53dded : 0xfe6e45);
    }
  }
}

export function addHall(scene, effects) {
  const cube = new THREE.BoxGeometry();
  const boxes = instances(scene, cube, new THREE.MeshLambertMaterial());
  const lights = instances(scene, cube, new THREE.MeshBasicMaterial());
  const chairs = instances(scene, chairBack(), new THREE.MeshPhongMaterial({
    vertexColors: true, shininess: 23, specular: 0x3e3044,
  }));
  const concertLights = [];
  addBuilding(boxes.add, lights.add);
  for (const meta of IMPACT_ARENA_ZONES) {
    addSeating(meta, boxes.add, lights.add, chairs.add, concertLights);
    if (meta.tier === 'level2') addConcourse(meta.zone, boxes.add, lights.add);
  }
  boxes.finish();
  lights.finish();
  chairs.finish();
  addConcertLights(effects, concertLights);
}

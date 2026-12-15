import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Raycaster, Scene, Vector3 } from 'three';
import { addHall } from '../src/components/impact/hall.js';
import { getSeatView, STAGE_FOCUS } from '../src/components/impact/layout.js';
import { cloneSeatsFromTemplate, IMPACT_ARENA_ZONES } from '../src/utils/seatTemplates.js';

const seats = cloneSeatsFromTemplate('impact-arena');
const view = (zone, row, number) => getSeatView({ zone, row, number });

test('all 528 IMPACT seats have distinct finite camera positions', () => {
  const positions = new Set();
  for (const seat of seats) {
    const { x, y, z } = getSeatView(seat);
    assert.ok([x, y, z].every(Number.isFinite), seat.id);
    positions.add([x, y, z].join(','));
  }
  assert.equal(seats.length, 528);
  assert.equal(positions.size, seats.length);
});

test('the hall does not block the line from any seat to the stage focus', () => {
  const scene = new Scene();
  addHall(scene, new Group());
  scene.updateMatrixWorld(true);
  for (const seat of seats) {
    const eye = new Vector3().copy(getSeatView(seat));
    const direction = new Vector3().subVectors(STAGE_FOCUS, eye);
    const distance = direction.length();
    const ray = new Raycaster(eye, direction.normalize(), 0.05, distance);
    assert.equal(ray.intersectObjects(scene.children).length, 0, seat.id);
  }
});

test('opposite sections mirror each other with reversed seat numbers', () => {
  const pairs = [['A1', 'A2'], ['A3', 'A4']];
  for (const prefix of ['', 'S']) {
    const sections = 'BCDEFGHIJKLMNOPQRST';
    for (let i = 0; i <= 9; i++) {
      pairs.push([prefix + sections[i], prefix + sections.at(-i - 1)]);
    }
  }
  for (const [left, right] of pairs) {
    for (const seat of seats.filter((s) => s.zone === left)) {
      const a = getSeatView(seat);
      const b = view(right, seat.row, 7 - seat.number);
      assert.ok(Math.hypot(a.x + b.x, a.y - b.y, a.z - b.z) < 1e-6, seat.id);
    }
  }
});

test('rows recede from the floor and rise in the stands', () => {
  for (const { zone, tier, facing } of IMPACT_ARENA_ZONES) {
    const a = view(zone, 'A', 3);
    const b = view(zone, 'B', 3);
    if (tier === 'floor') {
      assert.ok(a.z < b.z && b.z < view(zone, 'C', 3).z, zone);
      continue;
    }
    assert.ok(b.y > a.y, zone);
    if (facing.includes('up')) assert.ok(b.z > a.z, zone);
    if (facing.includes('right')) assert.ok(b.x < a.x, zone);
    if (facing.includes('left')) assert.ok(b.x > a.x, zone);
  }
});

test('numbers increase from left to right as seen by the seated audience', () => {
  for (const { zone, facing } of IMPACT_ARENA_ZONES) {
    const first = view(zone, 'A', 1);
    const last = view(zone, 'A', 6);
    if (facing.includes('up')) assert.ok(first.x < last.x, zone);
    if (facing.includes('right')) assert.ok(first.z < last.z, zone);
    if (facing.includes('left')) assert.ok(first.z > last.z, zone);
  }
});

test('legacy seat IDs supply missing numbers and unsupported seats have no view', () => {
  assert.deepEqual(getSeatView({ id: 'SK-B-05', zone: 'SK', row: 'B' }), view('SK', 'B', 5));
  assert.equal(view('unknown', 'A', 1), null);
  assert.equal(view('SK', 'C', 1), null);
  assert.equal(view('A1', 'D', 1), null);
  for (const number of [0, 7, 1.5, undefined]) {
    assert.equal(view('A1', 'A', number), null);
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, InstancedMesh, Raycaster, Scene, Vector3 } from 'three';
import { addHall } from '../src/components/impact/hall.js';
import { getSeatPlacement, getSeatView, STAGE_FOCUS } from '../src/components/impact/layout.js';
import { rowLayout, TIERS } from '../src/utils/impactRows.js';
import {
  applyDevImpactArenaMock,
  cloneSeatsFromTemplate,
  getDraftSeats,
  getImpactZoneMeta,
  IMPACT_ARENA_ZONES,
  isDevImpactArenaEvent,
} from '../src/utils/seatTemplates.js';
import { getEventTicketStats } from '../src/utils/capacityUtils.js';

const seats = cloneSeatsFromTemplate('impact-arena');
const view = (zone, row, number) => getSeatView({ zone, row, number });

test('all 12,000 IMPACT seats have distinct IDs, labels and camera positions', () => {
  const positions = new Set();
  for (const seat of seats) {
    const { x, y, z } = getSeatView(seat);
    assert.ok([x, y, z].every(Number.isFinite), seat.id);
    positions.add([x, y, z].join(','));
  }
  assert.equal(seats.length, 12000);
  assert.equal(new Set(seats.map((seat) => seat.id)).size, seats.length);
  assert.equal(new Set(seats.map((seat) => seat.label)).size, seats.length);
  assert.equal(new Set(seats.map((seat) => seat.zone)).size, 42);
  assert.equal(positions.size, seats.length);
});

test('zone totals match generated rows, including widening corners and rear floor seats', () => {
  const totals = { floor: 0, level2: 0, level3: 0 };
  for (const meta of IMPACT_ARENA_ZONES) {
    const block = seats.filter((s) => s.zone === meta.zone);
    const { rows } = TIERS[meta.tier];
    assert.equal(new Set(block.map((s) => s.row)).size, rows);
    for (let i = 0; i < rows; i++) {
      const row = block.filter((s) => s.y === i + 1);
      assert.equal(row.length, rowLayout(meta, i).count);
      assert.ok(row.every((s, index) => s.number === index + 1 && s.x === s.number));
    }
    totals[meta.tier] += block.length;
  }
  assert.deepEqual(totals, { floor: 2304, level2: 2708, level3: 6988 });
  assert.ok(view('G', 'T', 45));
  assert.ok(view('A4', 'X', 24));
});

test('the hall does not block the line from any seat to the stage focus', () => {
  const scene = new Scene();
  addHall(scene, new Group());
  scene.updateMatrixWorld(true);
  const chairs = scene.children.find((child) => child.geometry.attributes.color);
  assert.equal(chairs.count, seats.length);
  // Nearby chairs are consecutive instances. Reject entire groups outside
  // each ray's path before running the per-triangle intersections.
  const groups = [];
  for (const mesh of scene.children) {
    for (let start = 0; start < mesh.count; start += 32) {
      const count = Math.min(32, mesh.count - start);
      const part = new InstancedMesh(mesh.geometry, mesh.material, count);
      part.instanceMatrix.array.set(mesh.instanceMatrix.array.subarray(start * 16, (start + count) * 16));
      part.matrixWorld.copy(mesh.matrixWorld);
      part.computeBoundingBox();
      part.boundingBox.applyMatrix4(mesh.matrixWorld);
      groups.push(part);
    }
  }
  for (const seat of seats) {
    const eye = new Vector3().copy(getSeatView(seat));
    const direction = new Vector3().subVectors(STAGE_FOCUS, eye);
    const distance = direction.length();
    const ray = new Raycaster(eye, direction.normalize(), 0.05, distance);
    const nearby = groups.filter((group) => ray.ray.intersectsBox(group.boundingBox));
    assert.equal(ray.intersectObjects(nearby).length, 0, seat.id);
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
      const { count } = rowLayout(getImpactZoneMeta(left), seat.y - 1);
      const b = view(right, seat.row, count + 1 - seat.number);
      assert.ok(Math.hypot(a.x + b.x, a.y - b.y, a.z - b.z) < 1e-6, seat.id);
    }
  }
});

test('rows recede from the floor and rise in the stands', () => {
  for (const meta of IMPACT_ARENA_ZONES) {
    const { zone, tier, facing } = meta;
    // Compare row centres because the corners gain seats as they fan out.
    const centre = (i) => {
      const letter = String.fromCharCode(65 + i);
      const first = view(zone, letter, 1);
      const last = view(zone, letter, rowLayout(meta, i).count);
      return new Vector3().addVectors(first, last).multiplyScalar(0.5);
    };
    for (let i = 1; i < TIERS[tier].rows; i++) {
      const a = centre(i - 1);
      const b = centre(i);
      if (tier === 'floor') assert.equal(a.y, b.y);
      else assert.ok(b.y > a.y, zone);
      if (facing.includes('up')) assert.ok(b.z > a.z, zone);
      if (facing.includes('right')) assert.ok(b.x < a.x, zone);
      if (facing.includes('left')) assert.ok(b.x > a.x, zone);
    }
  }
});

test('numbers increase from left to right as seen by the seated audience', () => {
  for (const { zone, facing } of IMPACT_ARENA_ZONES) {
    const first = view(zone, 'A', 1);
    const last = view(zone, 'A', rowLayout(getImpactZoneMeta(zone), 0).count);
    if (facing.includes('up')) assert.ok(first.x < last.x, zone);
    if (facing.includes('right')) assert.ok(first.z < last.z, zone);
    if (facing.includes('left')) assert.ok(first.z > last.z, zone);
  }
});

test('legacy seat IDs supply missing numbers and unsupported seats have no view', () => {
  assert.deepEqual(getSeatView({ id: 'SK-B-05', zone: 'SK', row: 'B' }), view('SK', 'B', 5));
  assert.equal(view('unknown', 'A', 1), null);
  assert.ok(getSeatView({ zone: 'SK', row: 'B', number: 6, y: 228 }));
  assert.equal(view('SK', 'K', 1), null);
  assert.equal(view('A1', 'Y', 1), null);
  for (const number of [0, 25, 1.5, undefined]) {
    assert.equal(view('A1', 'A', number), null);
  }
});

test('only the original draft template expands, leaving published and custom maps intact', () => {
  const old = seats.filter((s) => s.number <= 6 && s.y <= (s.zone.startsWith('A') ? 3 : 2))
    .map((s) => ({ ...s, x: [171, 245, 319, 441, 515, 589][s.number - 1],
      y: (s.zone.startsWith('A') ? [146, 206, 266] : [164, 228])[s.y - 1] }));
  assert.equal(old.length, 528);
  const draft = { status: 'draft', seatTemplateId: 'impact-arena', seats: old };
  assert.deepEqual(getDraftSeats(draft), seats);
  assert.equal(getDraftSeats({ ...draft, seats }), seats);
  assert.equal(getDraftSeats({ ...draft, status: 'published' }), old);
  assert.equal(getDraftSeats({ ...draft, status: 'closed' }), old);
  old[0].x++;
  assert.equal(getDraftSeats(draft), old);
  old[0].x--;
  old[0].label = 'CUSTOM';
  assert.equal(getDraftSeats(draft), old);
});

test('availability uses the actual snapshot and counts only active seats', () => {
  const stats = getEventTicketStats({ registrationMode: 'seated', seats }, [
    { status: 'used', seatId: 'G-T-45' }, { status: 'valid', seatId: 'A4-X-24' },
    { status: 'cancelled', seatId: 'SK-B-03' },
  ]);
  assert.equal(stats.remainingLabel, '11,998 / 12,000');
  assert.equal(stats.occupiedSeatIds.size, 2);
});

test('localhost dev mock upgrades 528-seat IMPACT ARENA events to 12,000 seats without affecting production or other layouts', () => {
  const legacyImpactSeats = seats.filter((s) => s.number <= 6 && s.y <= (s.zone.startsWith('A') ? 3 : 2));
  assert.equal(legacyImpactSeats.length, 528);

  const atlClub = {
    id: 'EV-8a33522c-c849-4825-b3a3-81424ba2d146',
    title: 'ATL CLUB: HOUSE MUSIC — NOVA EDIÇÃO',
    description: 'Real description from Supabase',
    venue: 'IMPACT Arena, เมืองทองธานี, นนทบุรี',
    posterUrl: 'https://example.com/poster.jpg',
    startsAt: '2027-06-20T12:00:00+00:00',
    endsAt: '2027-06-20T22:00:00+00:00',
    status: 'published',
    registrationMode: 'seated',
    seatTemplateId: 'impact-arena',
    seats: legacyImpactSeats,
  };

  // In DEV mode, upgrades to 12,000 seats across 42 zones while preserving Supabase metadata
  assert.equal(isDevImpactArenaEvent(atlClub, true), true);
  const upgraded = applyDevImpactArenaMock(atlClub, true);
  assert.equal(upgraded.isDevImpactMock, true);
  assert.equal(upgraded.seats.length, 12000);
  assert.equal(new Set(upgraded.seats.map((s) => s.zone)).size, 42);
  assert.equal(upgraded.id, atlClub.id);
  assert.equal(upgraded.title, atlClub.title);
  assert.equal(upgraded.description, atlClub.description);
  assert.equal(upgraded.venue, atlClub.venue);
  assert.equal(upgraded.posterUrl, atlClub.posterUrl);
  assert.equal(upgraded.startsAt, atlClub.startsAt);
  assert.equal(upgraded.endsAt, atlClub.endsAt);
  // Idempotent on already-upgraded mock event
  assert.equal(applyDevImpactArenaMock(upgraded, true), upgraded);

  // In Production mode (isDev = false), leaves event untouched
  assert.equal(isDevImpactArenaEvent(atlClub, false), false);
  const prodEvent = applyDevImpactArenaMock(atlClub, false);
  assert.equal(prodEvent, atlClub);
  assert.equal(prodEvent.seats.length, 528);

  // Other templates and registration modes are never touched in DEV mode
  const grandArena = {
    id: 'EV-GRAND',
    registrationMode: 'seated',
    seatTemplateId: 'grand-arena',
    seats: cloneSeatsFromTemplate('grand-arena'),
  };
  const curvedHall = {
    id: 'EV-CURVED',
    registrationMode: 'seated',
    seatTemplateId: 'curved-hall',
    seats: cloneSeatsFromTemplate('curved-hall'),
  };
  const limitedEvent = { id: 'EV-LIM', registrationMode: 'limited', capacity: 100, seats: [] };
  const unlimitedEvent = { id: 'EV-UNL', registrationMode: 'unlimited', seats: [] };

  for (const other of [grandArena, curvedHall, limitedEvent, unlimitedEvent]) {
    assert.equal(isDevImpactArenaEvent(other, true), false);
    assert.equal(applyDevImpactArenaMock(other, true), other);
  }
});

test('getSeatPlacement provides exact spatial layout coordinates and orientation for all 12,000 seats', () => {
  for (const seat of seats) {
    const placed = getSeatPlacement(seat);
    assert.ok(placed, seat.id);
    assert.ok([placed.x, placed.y, placed.z, placed.yaw].every(Number.isFinite), seat.id);
  }

  // Corner wedge Zone O widens from 24 seats in Row A to 45 seats in Row T at ~67.5 deg
  const oRowA = seats.filter((s) => s.zone === 'O' && s.row === 'A');
  const oRowT = seats.filter((s) => s.zone === 'O' && s.row === 'T');
  assert.equal(oRowA.length, 24);
  assert.equal(oRowT.length, 45);
  const oFirstA = getSeatPlacement(oRowA[0]);
  const oLastA = getSeatPlacement(oRowA.at(-1));
  const oFirstT = getSeatPlacement(oRowT[0]);
  const oLastT = getSeatPlacement(oRowT.at(-1));
  assert.ok(Math.abs((oFirstA.yaw * 180) / Math.PI - 67.5) < 1);
  assert.ok(Math.hypot(oLastT.x - oFirstT.x, oLastT.z - oFirstT.z) > Math.hypot(oLastA.x - oFirstA.x, oLastA.z - oFirstA.z));

  // Floor Zone A1 preserves the center walkway aisle (> 1.4m gap between seats 12 and 13)
  const a1Seat12 = getSeatPlacement(seats.find((s) => s.id === 'A1-A-12'));
  const a1Seat13 = getSeatPlacement(seats.find((s) => s.id === 'A1-A-13'));
  assert.ok(a1Seat13.x - a1Seat12.x > 1.8);

  // Opposite side stands B and T face ±90° toward the center arena
  const bSeat = getSeatPlacement(seats.find((s) => s.id === 'B-A-01'));
  const tSeat = getSeatPlacement(seats.find((s) => s.id === 'T-A-01'));
  assert.ok(Math.abs((bSeat.yaw * 180) / Math.PI + 90) < 0.1);
  assert.ok(Math.abs((tSeat.yaw * 180) / Math.PI - 90) < 0.1);
});

import { getImpactZoneMeta } from '../../utils/seatTemplates.js';

// Metres, Y up. Looking from the rear towards the main stage means looking along -Z.
// The PULSE template samples 2 or 3 rows of six positions in each physical block.
export const TIERS = {
  floor:  { rows: 18, pitch: 0.87, base: 0,   rise: 0,     depth: 0,    sample: [2, 8, 15] },
  level2: { rows: 10, pitch: 0.83, base: 1.6, rise: 0.34,  depth: 0,    sample: [2, 7] },
  level3: { rows: 19, pitch: 0.83, base: 8.3, rise: 0.425, depth: 10.5, sample: [4, 14] },
};

const BANKS = 'BCDEFGHIJKLMNOPQRST';
const EYE_HEIGHT = 1.27;
export const STAGE_FOCUS = { x: 0, y: 5, z: -29 };

// Section boundaries follow the same U as the SVG map. The corners fan out
// with depth, so each row has its own width, aisle ends and chair count.
function boundary(index, depth) {
  if (index >= 10) {
    const [x, z] = boundary(19 - index, depth);
    return [-x, z];
  }
  if (index <= 5) return [-25 - depth, -25 + 10.3 * index];
  if (index === 6) {
    const offset = (9 + depth) * Math.SQRT1_2;
    return [-16 - offset, 26.5 + offset];
  }
  return [-16 + 6.4 * (index - 7), 35.5 + depth];
}

export function sectionFrame(zone, depth) {
  const index = BANKS.indexOf(zone.at(-1));
  const [x1, z1] = boundary(index, depth);
  const [x2, z2] = boundary(index + 1, depth);
  return {
    x: (x1 + x2) / 2,
    z: (z1 + z2) / 2,
    width: Math.hypot(x2 - x1, z2 - z1),
    yaw: Math.atan2(z1 - z2, x2 - x1),
  };
}

export function rowLayout(meta, row) {
  const tier = TIERS[meta.tier];
  if (meta.tier === 'floor') {
    return {
      x: meta.labelX < 450 ? -13.4 : 13.4,
      y: 0,
      z: (meta.labelY < 230 ? -22 : -3) + row * tier.pitch,
      yaw: 0, width: 15.6, count: 24, spacing: 0.59, aisle: 1.44,
    };
  }
  const frame = sectionFrame(meta.zone, tier.depth + (row + 0.5) * tier.pitch);
  const count = Math.floor((frame.width - 1.25) / 0.57);
  return { ...frame, y: tier.base + row * tier.rise, count, spacing: 0.57, aisle: 0 };
}

export function chairPosition(row, index) {
  const across = (index - (row.count - 1) / 2) * row.spacing;
  const offset = across + Math.sign(across) * row.aisle / 2;
  return {
    x: row.x + Math.cos(row.yaw) * offset,
    y: row.y,
    z: row.z - Math.sin(row.yaw) * offset,
  };
}

export function getSeatNumber(seat) {
  return Number(seat.number ?? seat.id?.split('-').at(-1));
}

export function getSeatView(seat) {
  const meta = getImpactZoneMeta(seat?.zone);
  if (!meta) return null;
  const rowIndex = TIERS[meta.tier].sample[['A', 'B', 'C'].indexOf(seat.row)];
  const number = getSeatNumber(seat);
  if (rowIndex == null || !Number.isInteger(number) || number < 1 || number > 6) return null;
  const row = rowLayout(meta, rowIndex);
  const column = Math.round(((number - 1) / 5) * (row.count - 1));
  const eye = chairPosition(row, column);
  eye.y += EYE_HEIGHT;
  return eye;
}

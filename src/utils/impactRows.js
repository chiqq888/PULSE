// Metres, Y up. Looking from the rear towards the main stage means looking along -Z.
// One row definition drives the bookable template, rendered chairs and POV.
export const TIERS = {
  floor:  { rows: 24, pitch: 0.8,  base: 0,   rise: 0,    depth: 0 },
  level2: { rows: 10, pitch: 0.83, base: 1.6, rise: 0.34, depth: 0 },
  level3: { rows: 20, pitch: 0.8,  base: 8.3, rise: 0.4,  depth: 10.5 },
};

const BANKS = 'BCDEFGHIJKLMNOPQRST';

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
      x: meta.zone === 'A1' || meta.zone === 'A3' ? -13.4 : 13.4,
      y: 0,
      z: (meta.zone === 'A1' || meta.zone === 'A2' ? -23.3 : -2.4) + row * tier.pitch,
      yaw: 0, width: 15.6, count: 24, spacing: 0.59, aisle: 1.44,
    };
  }
  const frame = sectionFrame(meta.zone, tier.depth + (row + 0.5) * tier.pitch);
  // Straight banks have fixed widths. Corner rows widen towards the back.
  const count = meta.facing === 'up' ? 10 : Math.floor((frame.width - 1.25) / 0.56);
  return { ...frame, y: tier.base + row * tier.rise, count, spacing: 0.56, aisle: 0 };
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

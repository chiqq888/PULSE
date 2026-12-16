import { getImpactZoneMeta } from '../../utils/seatTemplates.js';
import { TIERS, rowLayout, chairPosition } from '../../utils/impactRows.js';

const EYE_HEIGHT = 1.34;
export const STAGE_FOCUS = { x: 0, y: 5, z: -29 };

export function getSeatNumber(seat) {
  return Number(seat.number ?? seat.id?.split('-').at(-1));
}

export function getSeatPlacement(seat) {
  const meta = getImpactZoneMeta(seat?.zone);
  if (!meta) return null;
  if (!/^[A-Z]$/.test(seat.row)) return null;
  const number = getSeatNumber(seat);
  if (!Number.isInteger(number) || number < 1) return null;

  // The original sparse layout stored SVG pixel coordinates. Preserve its
  // spread across each block until the event is upgraded to the full grid.
  const legacy = seat.y >= 100;
  let rowIndex = seat.row.charCodeAt(0) - 65;
  if (legacy) {
    rowIndex = { floor: [3, 11, 20], level2: [2, 7], level3: [4, 14] }[meta.tier][rowIndex];
  }
  if (rowIndex == null || rowIndex >= TIERS[meta.tier].rows) return null;
  const row = rowLayout(meta, rowIndex);
  if (number > (legacy ? 6 : row.count)) return null;
  const column = legacy ? Math.round((number - 1) * (row.count - 1) / 5) : number - 1;
  const pos = chairPosition(row, column);
  return { ...pos, yaw: row.yaw, rowIndex, number };
}

export function getSeatView(seat) {
  const placed = getSeatPlacement(seat);
  if (!placed) return null;
  return { x: placed.x, y: placed.y + EYE_HEIGHT, z: placed.z };
}

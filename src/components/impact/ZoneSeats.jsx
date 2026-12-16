import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rowLayout, sectionFrame, TIERS } from '../../utils/impactRows';
import { IMPACT_ARENA_ZONES } from '../../utils/seatTemplates';
import { Icon } from '../Icon';
import { getSeatPlacement } from './layout';

const SCALE = 50; // 50 SVG user units per metre for crisp vector strokes & text at every zoom level.
const ARENA_ASPECT = 1.24;
const MIN_CAMERA_WIDTH = 340; // ~6.8m wide at maximum zoom-in.

const OVERVIEW_BOX = {
  cx: 0,
  cy: 13.5 * SCALE,
  width: 104 * SCALE * ARENA_ASPECT,
  height: 104 * SCALE,
};

// Sharp-edged T-shaped Main Stage + Catwalk + B-Stage silhouette matching the MiniMap & 3D stage.
const STAGE_PATH = [
  `M ${-20 * SCALE} ${-35 * SCALE}`,
  `H ${20 * SCALE}`,
  `V ${-26 * SCALE}`,
  `H ${1.6 * SCALE}`,
  `V ${-5 * SCALE}`,
  `H ${4.2 * SCALE}`,
  `V ${1 * SCALE}`,
  `H ${-4.2 * SCALE}`,
  `V ${-5 * SCALE}`,
  `H ${-1.6 * SCALE}`,
  `V ${-26 * SCALE}`,
  `H ${-20 * SCALE}`,
  'Z',
].join(' ');

function frameEndpoints(frame) {
  const rx = Math.cos(frame.yaw) * (frame.width / 2);
  const rz = -Math.sin(frame.yaw) * (frame.width / 2);
  return [
    [(frame.x - rx) * SCALE, (frame.z - rz) * SCALE],
    [(frame.x + rx) * SCALE, (frame.z + rz) * SCALE],
  ];
}

function fitCameraBox(points, padMetres = 1.4) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [px, pz] of points) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const pad = padMetres * SCALE;
  const spanX = (maxX - minX) + pad * 2;
  const spanZ = (maxZ - minZ) + pad * 2;
  const width = Math.max(spanX, spanZ * ARENA_ASPECT);
  const height = Math.max(spanZ, spanX / ARENA_ASPECT);
  return {
    cx: (minX + maxX) / 2,
    cy: (minZ + maxZ) / 2,
    width,
    height,
  };
}

function buildArenaShapes() {
  return IMPACT_ARENA_ZONES.map((meta) => {
    const tier = TIERS[meta.tier];

    if (meta.tier === 'floor') {
      const r0 = rowLayout(meta, 0);
      const rLast = rowLayout(meta, tier.rows - 1);
      const xMin = (r0.x - 8.35) * SCALE;
      const xMax = (r0.x + 8.35) * SCALE;
      const zMin = (r0.z - 0.68) * SCALE;
      const zMax = (rLast.z + 0.68) * SCALE;
      const pts = [[xMin, zMin], [xMax, zMin], [xMax, zMax], [xMin, zMax]];
      return {
        meta,
        shape: 'rect',
        rect: { x: xMin, y: zMin, width: xMax - xMin, height: zMax - zMin },
        aisleRect: {
          x: (r0.x - 0.44) * SCALE,
          y: (r0.z - 0.44) * SCALE,
          width: 0.88 * SCALE,
          height: ((rLast.z - r0.z) + 0.88) * SCALE,
        },
        frontEdge: { x1: xMin, y1: zMin, x2: xMax, y2: zMin },
        labelX: r0.x * SCALE,
        labelY: ((r0.z + rLast.z) / 2) * SCALE,
        labelSize: 168,
        cameraBox: fitCameraBox(pts, 1.45),
      };
    }

    const front = sectionFrame(meta.zone, tier.depth - 0.16);
    const back = sectionFrame(meta.zone, tier.depth + tier.rows * tier.pitch + 0.16);
    const mid = sectionFrame(meta.zone, tier.depth + (tier.rows * tier.pitch) / 2);
    const [fl, fr] = frameEndpoints(front);
    const [bl, br] = frameEndpoints(back);
    const pts = [fl, fr, br, bl];

    return {
      meta,
      shape: 'poly',
      points: `${fl[0]},${fl[1]} ${fr[0]},${fr[1]} ${br[0]},${br[1]} ${bl[0]},${bl[1]}`,
      frontEdge: { x1: fl[0], y1: fl[1], x2: fr[0], y2: fr[1] },
      labelX: mid.x * SCALE,
      labelY: mid.z * SCALE,
      labelSize: meta.tier === 'level2' ? 115 : 136,
      cameraBox: fitCameraBox(pts, 1.35),
    };
  });
}

const ARENA_SHAPES = buildArenaShapes();
const ARENA_SHAPE_MAP = new Map(ARENA_SHAPES.map((item) => [item.meta.zone, item]));

function buildActiveZoneSeats(meta, seats) {
  if (!meta || !seats.length) return null;
  const placedSeats = [];
  const rowMap = new Map();

  for (const seat of seats) {
    const placed = getSeatPlacement(seat);
    if (!placed) continue;
    const item = {
      seat,
      x: placed.x * SCALE,
      z: placed.z * SCALE,
      yaw: placed.yaw,
      deg: -(placed.yaw * 180) / Math.PI,
      rowIndex: placed.rowIndex,
      number: placed.number,
      padded: String(placed.number).padStart(2, '0'),
    };
    placedSeats.push(item);
    if (!rowMap.has(seat.row)) {
      rowMap.set(seat.row, { name: seat.row, rowIndex: placed.rowIndex, seats: [] });
    }
    rowMap.get(seat.row).seats.push(item);
  }

  const rows = [...rowMap.values()]
    .sort((a, b) => a.rowIndex - b.rowIndex)
    .map((row) => {
      row.seats.sort((a, b) => a.number - b.number);
      const first = row.seats[0];
      const last = row.seats[row.seats.length - 1];
      const rightX = Math.cos(first.yaw);
      const rightZ = -Math.sin(first.yaw);
      const cx = (first.x + last.x) / 2;
      const cz = (first.z + last.z) / 2;
      return {
        ...row,
        cx,
        cz,
        leftLabel: { x: first.x - rightX * 0.56 * SCALE, z: first.z - rightZ * 0.56 * SCALE },
        rightLabel: { x: last.x + rightX * 0.56 * SCALE, z: last.z + rightZ * 0.56 * SCALE },
        centerLabel: meta.tier === 'floor' ? { x: cx, z: cz } : null,
      };
    });

  return { placedSeats, rows };
}

function clampCamera(box) {
  const width = Math.min(OVERVIEW_BOX.width, Math.max(MIN_CAMERA_WIDTH, box.width));
  const height = width / ARENA_ASPECT;
  if (width >= OVERVIEW_BOX.width - 1) return { ...OVERVIEW_BOX };

  const maxOffsetX = Math.max(0, (OVERVIEW_BOX.width - width) / 2 + 120);
  const maxOffsetY = Math.max(0, (OVERVIEW_BOX.height - height) / 2 + 120);
  return {
    cx: Math.min(OVERVIEW_BOX.cx + maxOffsetX, Math.max(OVERVIEW_BOX.cx - maxOffsetX, box.cx)),
    cy: Math.min(OVERVIEW_BOX.cy + maxOffsetY, Math.max(OVERVIEW_BOX.cy - maxOffsetY, box.cy)),
    width,
    height,
  };
}

export function ImpactArenaMap({
  activeZone = null,
  onActiveZoneChange,
  zoneByCode,
  activeZoneSeats = [],
  selectedSeat = null,
  previewSeat = null,
  occupiedSeatIds = new Set(),
  readOnly = false,
  disabled = false,
  onSelectSeat,
}) {
  const [camera, setCamera] = useState(OVERVIEW_BOX);
  const [hoveredZone, setHoveredZone] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef(null);
  const cameraRef = useRef(camera);
  const animFrameRef = useRef(null);
  const pointersRef = useRef(new Map());
  const dragStartRef = useRef(null);
  const draggedRef = useRef(false);
  const pinchStartRef = useRef(null);

  cameraRef.current = camera;

  const stopAnimation = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const animateCameraTo = useCallback((target, duration = 320) => {
    stopAnimation();
    const goal = clampCamera(target);
    const start = { ...cameraRef.current };
    const unchanged =
      Math.abs(start.cx - goal.cx) < 0.5 &&
      Math.abs(start.cy - goal.cy) < 0.5 &&
      Math.abs(start.width - goal.width) < 0.5;
    if (unchanged || duration <= 0) {
      setCamera(goal);
      return;
    }

    const t0 = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCamera({
        cx: start.cx + (goal.cx - start.cx) * ease,
        cy: start.cy + (goal.cy - start.cy) * ease,
        width: start.width + (goal.width - start.width) * ease,
        height: start.height + (goal.height - start.height) * ease,
      });
      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        animFrameRef.current = null;
      }
    };
    animFrameRef.current = requestAnimationFrame(step);
  }, [stopAnimation]);

  useEffect(() => () => stopAnimation(), [stopAnimation]);

  // Smoothly zoom into activeZone or back out to OVERVIEW_BOX whenever activeZone changes.
  useEffect(() => {
    if (activeZone && ARENA_SHAPE_MAP.has(activeZone)) {
      animateCameraTo(ARENA_SHAPE_MAP.get(activeZone).cameraBox, 320);
    } else {
      animateCameraTo(OVERVIEW_BOX, 300);
    }
  }, [activeZone, animateCameraTo]);

  const activeShape = activeZone ? ARENA_SHAPE_MAP.get(activeZone) || null : null;
  const activeZoneGeo = useMemo(
    () => (activeShape ? buildActiveZoneSeats(activeShape.meta, activeZoneSeats) : null),
    [activeShape, activeZoneSeats]
  );

  const selectedOverviewMarker = useMemo(() => {
    if (!selectedSeat || selectedSeat.zone === activeZone) return null;
    const placed = getSeatPlacement(selectedSeat);
    return placed ? { x: placed.x * SCALE, z: placed.z * SCALE } : null;
  }, [selectedSeat, activeZone]);

  const isZoomed = Boolean(activeZone) || camera.width < OVERVIEW_BOX.width * 0.96;

  const zoomBy = useCallback((factor, focusWorld = null) => {
    stopAnimation();
    if (!activeZone && factor > 1) {
      onActiveZoneChange?.(selectedSeat?.zone || 'SK');
      return;
    }

    const cur = cameraRef.current;
    const nextWidth = cur.width / factor;
    if (nextWidth >= OVERVIEW_BOX.width * 0.84) {
      if (activeZone) {
        onActiveZoneChange?.(null);
      } else {
        animateCameraTo(OVERVIEW_BOX, 240);
      }
      return;
    }

    const clampedWidth = Math.min(OVERVIEW_BOX.width, Math.max(MIN_CAMERA_WIDTH, nextWidth));
    const nextHeight = clampedWidth / ARENA_ASPECT;
    const target = focusWorld
      ? { cx: focusWorld.x, cy: focusWorld.y, width: clampedWidth, height: nextHeight }
      : { cx: cur.cx, cy: cur.cy, width: clampedWidth, height: nextHeight };
    animateCameraTo(target, 180);
  }, [activeZone, animateCameraTo, onActiveZoneChange, selectedSeat?.zone, stopAnimation]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;

    const handleWheel = (event) => {
      const zoomedNow = cameraRef.current.width < OVERVIEW_BOX.width * 0.96;
      if (!event.ctrlKey && !event.metaKey && !zoomedNow) return;
      event.preventDefault();
      stopAnimation();

      const factor = Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * 0.0022);
      const cur = cameraRef.current;
      const nextWidth = cur.width / factor;

      if (nextWidth >= OVERVIEW_BOX.width * 0.9) {
        if (activeZone) {
          onActiveZoneChange?.(null);
        } else {
          setCamera({ ...OVERVIEW_BOX });
        }
        return;
      }

      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const clampedW = Math.min(OVERVIEW_BOX.width, Math.max(MIN_CAMERA_WIDTH, nextWidth));
      const clampedH = clampedW / ARENA_ASPECT;
      const normX = (event.clientX - rect.left) / rect.width - 0.5;
      const normY = (event.clientY - rect.top) / rect.height - 0.5;
      const worldX = cur.cx + normX * cur.width;
      const worldY = cur.cy + normY * cur.height;

      setCamera(
        clampCamera({
          cx: worldX - normX * clampedW,
          cy: worldY - normY * clampedH,
          width: clampedW,
          height: clampedH,
        })
      );
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [activeZone, onActiveZoneChange, stopAnimation]);

  function handlePointerDown(event) {
    if (event.button !== 0) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2) {
      stopAnimation();
      const [a, b] = [...pointersRef.current.values()];
      pinchStartRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        camera: { ...cameraRef.current },
      };
      draggedRef.current = true;
      setIsDragging(true);
      return;
    }

    if (cameraRef.current.width < OVERVIEW_BOX.width * 0.96) {
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        cx: cameraRef.current.cx,
        cy: cameraRef.current.cy,
      };
      draggedRef.current = false;
    }
  }

  function handlePointerMove(event) {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStartRef.current.dist > 1) {
        const scale = dist / pinchStartRef.current.dist;
        const startCam = pinchStartRef.current.camera;
        const nextWidth = startCam.width / scale;
        if (nextWidth >= OVERVIEW_BOX.width * 0.94 && activeZone) {
          onActiveZoneChange?.(null);
        } else {
          setCamera(
            clampCamera({
              cx: startCam.cx,
              cy: startCam.cy,
              width: nextWidth,
              height: nextWidth / ARENA_ASPECT,
            })
          );
        }
      }
      return;
    }

    if (!dragStartRef.current) return;
    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    if (!draggedRef.current && Math.hypot(dx, dy) < 6) return;

    stopAnimation();
    draggedRef.current = true;
    setIsDragging(true);
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;

    const cur = cameraRef.current;
    setCamera(
      clampCamera({
        cx: dragStartRef.current.cx - (dx / rect.width) * cur.width,
        cy: dragStartRef.current.cy - (dy / rect.height) * cur.height,
        width: cur.width,
        height: cur.height,
      })
    );
  }

  function handlePointerEnd(event) {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  }

  function handleZoneActivate(zone) {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    setHoveredZone(null);
    if (activeZone === zone && activeShape) {
      animateCameraTo(activeShape.cameraBox, 260);
    } else {
      onActiveZoneChange?.(zone);
    }
  }

  function handleSeatActivate(seat) {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    if (disabled || readOnly || occupiedSeatIds.has(seat.id)) return;
    onSelectSeat?.(selectedSeat?.id === seat.id ? null : seat.id);
  }

  function handleSeatKeyDown(event, seat, rowIndex, colIndex) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onActiveZoneChange?.(null);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleSeatActivate(seat);
      return;
    }
    if (!activeZoneGeo) return;
    const rowDelta = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const colDelta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!rowDelta && !colDelta) return;

    event.preventDefault();
    const targetRow = activeZoneGeo.rows[rowIndex + rowDelta];
    if (!targetRow) return;
    const targetCol = Math.min(targetRow.seats.length - 1, Math.max(0, colIndex + colDelta));
    const targetSeat = targetRow.seats[targetCol]?.seat;
    if (!targetSeat) return;

    viewportRef.current?.querySelector(`[data-seat-id="${targetSeat.id}"]`)?.focus();
  }

  const vx = camera.cx - camera.width / 2;
  const vy = camera.cy - camera.height / 2;
  const activeSeatFocusId = selectedSeat?.zone === activeZone
    ? selectedSeat.id
    : activeZoneGeo?.placedSeats[0]?.seat.id;

  return (
    <div className="impact-map-stage">
      <div
        ref={viewportRef}
        className={`impact-map-viewport${isZoomed ? ' impact-map-viewport--zoomed' : ''}${isDragging ? ' impact-map-viewport--dragging' : ''}`}
        style={{
          aspectRatio: `${ARENA_ASPECT}`,
          touchAction: isZoomed ? 'none' : 'pan-y pinch-zoom',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && activeZone) {
            e.preventDefault();
            onActiveZoneChange?.(null);
          }
        }}
      >
        <svg
          viewBox={`${vx} ${vy} ${camera.width} ${camera.height}`}
          className="impact-map-svg"
          role="group"
          aria-label={
            activeShape
              ? `ผังที่นั่งโซน ${activeShape.meta.zone} อิมแพ็ค อารีน่า`
              : 'ผังรวมอิมแพ็ค อารีน่า เมืองทองธานี ทั้งหมด 42 โซน'
          }
        >
          {/* Sharp-Edged T-Stage + Catwalk + B-Stage (MiniMap Architectural Style) */}
          <g className="impact-stage-group" aria-hidden="true">
            <path d={STAGE_PATH} className="impact-stage-shape" />
            <text
              x="0"
              y={-30.5 * SCALE}
              textAnchor="middle"
              dominantBaseline="central"
              className="impact-stage-label"
            >
              STAGE
            </text>
          </g>

          {/* All 42 Sharp-Edged Tessellated Zones */}
          {ARENA_SHAPES.map((item) => {
            const { meta } = item;
            const stats = zoneByCode.get(meta.zone);
            const total = stats?.total || 0;
            const available = stats?.available || 0;
            const isFull = total > 0 && available === 0;
            const isActive = activeZone === meta.zone;
            const hasSelectedSeat = selectedSeat?.zone === meta.zone;
            const isHovered = hoveredZone === meta.zone && !isActive;
            const isDimmed = Boolean(activeZone) && !isActive;

            const groupClasses = [
              'impact-zone-group',
              `impact-zone-group--${meta.tier}`,
              isFull ? 'impact-zone-group--full' : '',
              isActive ? 'impact-zone-group--expanded' : '',
              !isActive && hasSelectedSeat ? 'impact-zone-group--selected' : '',
              isHovered ? 'impact-zone-group--hovered' : '',
              isDimmed ? 'impact-zone-group--dimmed' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <g
                key={meta.zone}
                data-zone={meta.zone}
                role={isActive ? undefined : 'button'}
                tabIndex={isActive ? undefined : 0}
                aria-label={
                  isActive
                    ? undefined
                    : `โซน ${meta.zone} (${meta.tierLabel}) ว่าง ${available.toLocaleString('en-US')} จาก ${total.toLocaleString('en-US')} ที่นั่ง`
                }
                className={groupClasses}
                onMouseEnter={isActive ? undefined : () => setHoveredZone(meta.zone)}
                onMouseLeave={isActive ? undefined : () => setHoveredZone((prev) => (prev === meta.zone ? null : prev))}
                onFocus={isActive ? undefined : () => setHoveredZone(meta.zone)}
                onBlur={isActive ? undefined : () => setHoveredZone((prev) => (prev === meta.zone ? null : prev))}
                onClick={isActive ? undefined : (e) => {
                  e.stopPropagation();
                  handleZoneActivate(meta.zone);
                }}
                onKeyDown={isActive ? undefined : (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleZoneActivate(meta.zone);
                  }
                }}
              >
                {!isActive && (
                  <title>{`Zone ${meta.zone} · ${meta.tierLabel} (${isFull ? 'เต็มแล้ว' : `ว่าง ${available.toLocaleString('en-US')}/${total.toLocaleString('en-US')}`})`}</title>
                )}

                {item.shape === 'rect' ? (
                  <rect
                    x={item.rect.x}
                    y={item.rect.y}
                    width={item.rect.width}
                    height={item.rect.height}
                    className="impact-zone-shape"
                  />
                ) : (
                  <polygon
                    points={item.points}
                    className="impact-zone-shape"
                  />
                )}

                {!isActive && (
                  <text
                    x={item.labelX}
                    y={item.labelY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="impact-zone-code"
                    fontSize={item.labelSize}
                  >
                    {meta.zone}
                  </text>
                )}
              </g>
            );
          })}

          {/* Selected Seat Pin at Overview when zoomed out */}
          {selectedOverviewMarker && (
            <rect
              x={selectedOverviewMarker.x - 42}
              y={selectedOverviewMarker.z - 42}
              width="84"
              height="84"
              className="impact-overview-pin"
              aria-hidden="true"
            />
          )}

          {/* In-Place Zoomed Zone Seats (Sharp Square Tiles inside the Active Zone Polygon) */}
          {activeShape && activeZoneGeo && (
            <g className={`impact-active-zone impact-picker--${activeShape.meta.tier}`}>
              {activeShape.aisleRect && (
                <rect
                  x={activeShape.aisleRect.x}
                  y={activeShape.aisleRect.y}
                  width={activeShape.aisleRect.width}
                  height={activeShape.aisleRect.height}
                  className="impact-spatial-aisle"
                  aria-hidden="true"
                />
              )}

              {/* Crisp stage-facing front accent line along Row A */}
              <line
                x1={activeShape.frontEdge.x1}
                y1={activeShape.frontEdge.y1}
                x2={activeShape.frontEdge.x2}
                y2={activeShape.frontEdge.y2}
                className="impact-front-edge"
                aria-hidden="true"
              />

              {/* Row Labels along both sides (and center aisle on Floor) — click to zoom onto row */}
              {activeZoneGeo.rows.map((row) => (
                <g key={row.name} className="impact-row-marker-group">
                  {[row.leftLabel, row.rightLabel, row.centerLabel]
                    .filter(Boolean)
                    .map((pt, idx) => (
                      <g
                        key={idx}
                        transform={`translate(${pt.x} ${pt.z})`}
                        className="impact-row-marker"
                        onClick={(e) => {
                          e.stopPropagation();
                          const nextW = Math.max(MIN_CAMERA_WIDTH, activeShape.cameraBox.width * 0.44);
                          animateCameraTo(
                            { cx: row.cx, cy: row.cz, width: nextW, height: nextW / ARENA_ASPECT },
                            260
                          );
                        }}
                      >
                        <title>{`ซูมไปที่แถว ${row.name}`}</title>
                        <rect x="-13" y="-13" width="26" height="26" className="impact-row-marker__hit" />
                        <text
                          x="0"
                          y="0"
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="impact-row-marker__text"
                        >
                          {row.name}
                        </text>
                      </g>
                    ))}
                </g>
              ))}

              {/* Sharp Geometric Square Seats */}
              {activeZoneGeo.rows.map((row, rowIdx) =>
                row.seats.map((item, colIdx) => {
                  const { seat, x, z, deg, padded } = item;
                  const isTaken = occupiedSeatIds.has(seat.id);
                  const isSelected = !isTaken && selectedSeat?.id === seat.id;
                  const isPreview = !isTaken && !isSelected && previewSeat?.id === seat.id;
                  const isInteractive = !isTaken && !disabled && !readOnly;
                  const statusText = isTaken ? 'ถูกลงทะเบียนแล้ว' : isSelected ? 'กำลังเลือก' : 'ว่าง';

                  const classes = [
                    'impact-chair',
                    isTaken
                      ? 'impact-chair--taken'
                      : isSelected
                        ? 'impact-chair--selected'
                        : 'impact-chair--available',
                    isPreview ? 'impact-chair--preview' : '',
                    !isInteractive ? 'impact-chair--disabled' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <g
                      key={seat.id}
                      data-seat-id={seat.id}
                      transform={`translate(${x} ${z}) rotate(${deg})`}
                      role="button"
                      tabIndex={isInteractive && seat.id === activeSeatFocusId ? 0 : -1}
                      aria-pressed={isSelected}
                      aria-disabled={!isInteractive}
                      aria-label={`ที่นั่ง ${seat.label} โซน ${seat.zone} แถว ${seat.row} สถานะ ${statusText}`}
                      className={classes}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSeatActivate(seat);
                      }}
                      onKeyDown={(e) => handleSeatKeyDown(e, seat, rowIdx, colIdx)}
                    >
                      <title>{`${seat.label} (Zone ${seat.zone} • แถว ${seat.row}) - ${statusText}`}</title>
                      {isSelected && (
                        <rect
                          x="-13.5"
                          y="-12.5"
                          width="27"
                          height="25"
                          className="impact-chair__halo"
                        />
                      )}
                      {isPreview && (
                        <rect
                          x="-13"
                          y="-12"
                          width="26"
                          height="24"
                          className="impact-chair__preview-ring"
                        />
                      )}
                      <rect
                        x="-10.5"
                        y="-9.5"
                        width="21"
                        height="19"
                        className="impact-chair__body"
                      />
                      <text
                        x="0"
                        y="0.4"
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="impact-chair__num"
                      >
                        {isTaken ? '✕' : padded}
                      </text>
                    </g>
                  );
                })
              )}
            </g>
          )}
        </svg>

        {/* Minimal Floating Zoom Controls */}
        <div className="impact-spatial-controls" aria-label="ควบคุมการซูมผังที่นั่ง">
          {activeShape && (
            <span className="impact-map-zone-tag">Zone {activeShape.meta.zone}</span>
          )}
          <button
            type="button"
            className="impact-spatial-btn"
            title="ซูมเข้า"
            aria-label="ซูมเข้าผังที่นั่ง"
            disabled={camera.width <= MIN_CAMERA_WIDTH + 2}
            onClick={() => zoomBy(1.45)}
          >
            <Icon name="plus" size={16} />
          </button>
          <button
            type="button"
            className="impact-spatial-btn"
            title="ซูมออก"
            aria-label="ซูมออกผังที่นั่ง"
            disabled={!isZoomed}
            onClick={() => zoomBy(1 / 1.45)}
          >
            <Icon name="minus" size={16} />
          </button>
          {isZoomed && (
            <button
              type="button"
              className="impact-spatial-btn impact-spatial-btn--reset"
              title="ซูมออกดูผังรวม 42 โซน"
              aria-label="กลับไปดูผังรวม"
              onClick={() => {
                if (activeZone) {
                  onActiveZoneChange?.(null);
                } else {
                  animateCameraTo(OVERVIEW_BOX, 280);
                }
              }}
            >
              ผังรวม
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

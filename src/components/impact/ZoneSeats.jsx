import { useMemo, useState } from 'react';
import { SeatButton } from '../SeatButton';
import { SeatView } from './SeatView';
import { getSeatNumber, getSeatView } from './layout';

const DIRECTIONS = {
  up: '▲ เวทีอยู่ด้านหน้า',
  right: '◀ เวทีอยู่ทางซ้าย',
  left: 'เวทีอยู่ทางขวา ▶',
  'up-right': '↖ เวทีอยู่ด้านหน้าซ้าย',
  'up-left': 'เวทีอยู่ด้านหน้าขวา ↗',
};

export function ZoneSeats({ meta, seats, selected, occupied, disabled, readOnly, onSelect, onMap }) {
  const rows = useMemo(() => {
    const byRow = new Map();
    for (const seat of seats) {
      if (!byRow.has(seat.row)) byRow.set(seat.row, { name: seat.row, seats: [], free: 0 });
      const row = byRow.get(seat.row);
      row.seats.push(seat);
      if (!occupied.has(seat.id)) row.free++;
    }
    return [...byRow.values()];
  }, [seats, occupied]);

  const [browsing, setBrowsing] = useState(null);
  const current = rows.find((row) => row.name === (browsing ?? selected?.row))
    ?? rows.find((row) => row.free) ?? rows[0];
  const compact = rows.length <= 3;
  const showView = selected && (compact || selected.row === current.name);
  const eye = showView && !readOnly && !occupied.has(selected.id) && getSeatView(selected);

  function select(id) {
    if (disabled || readOnly || occupied.has(id)) return;
    setBrowsing(id ? null : current.name);
    onSelect?.(id);
  }

  return (
    <>
      <div className={`impact-picker impact-picker--${meta.tier}`} data-compact={compact}>
        <div className="impact-direction">{DIRECTIONS[meta.facing]}</div>
        {!compact && (
          <>
            <div className="impact-picker-label">
              <strong>เลือกแถว</strong>
              <span>แถว A อยู่ด้านหน้าสุดของโซน</span>
            </div>
            <div className="impact-rows" role="group" aria-label="เลือกแถว">
              {rows.map((row) => (
                <button
                  key={row.name}
                  type="button"
                  className="impact-row"
                  aria-pressed={current === row}
                  aria-label={`แถว ${row.name} ว่าง ${row.free} จาก ${row.seats.length} ที่นั่ง`}
                  title={`แถว ${row.name} · ว่าง ${row.free}/${row.seats.length}`}
                  data-full={row.free === 0}
                  data-selected={selected?.row === row.name}
                  onClick={() => setBrowsing(row.name)}
                >
                  {row.name}
                </button>
              ))}
            </div>
          </>
        )}
        {(compact ? rows : [current]).map((row) => (
          <div key={row.name}>
            <div className="impact-picker-label">
              <strong>แถว {row.name}</strong>
              <span>ว่าง {row.free} / {row.seats.length} ที่นั่ง</span>
            </div>
            <div className="impact-numbers" role="group" aria-label={`ที่นั่งโซน ${meta.zone} แถว ${row.name}`}>
              {row.seats.map((seat) => {
                const status = occupied.has(seat.id) ? 'taken' : seat.id === selected?.id ? 'selected' : 'available';
                return (
                  <SeatButton
                    key={seat.id}
                    seat={seat}
                    status={status}
                    displayLabel={String(getSeatNumber(seat)).padStart(2, '0')}
                    disabled={disabled || readOnly}
                    onSelect={() => select(status === 'selected' ? null : seat.id)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {eye && (
        <SeatView
          eye={eye}
          seat={selected}
          zoneSeats={seats}
          occupiedSeatIds={occupied}
          disabled={disabled}
          onSelectSeat={select}
          onMap={onMap}
        />
      )}
    </>
  );
}

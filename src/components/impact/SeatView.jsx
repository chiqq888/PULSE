import { useEffect, useRef, useState } from 'react';
import { IMPACT_ARENA_ZONES } from '../../utils/seatTemplates';
import { Icon } from '../Icon';
import { getSeatNumber, getSeatView } from './layout';
import './seatView.css';

function Control({ label, icon, ...props }) {
  return (
    <button type="button" className="pov-control" title={label} aria-label={label} {...props}>
      <Icon name={icon} size={19} />
    </button>
  );
}

function MiniMap({ zone }) {
  return (
    <svg viewBox="0 0 900 720" className="pov-map" aria-hidden="true">
      <path d="M255 15h390v65H467v175h28v50h-90v-50h28V80H255Z" fill="white" />
      {IMPACT_ARENA_ZONES.map((meta) => (
        <g key={meta.zone} className={`impact-zone-group--${meta.tier}`} fill="var(--tier-fill)" stroke="#181b27" strokeWidth="8">
          {meta.shape === 'poly'
            ? <polygon points={meta.points} />
            : <rect x={meta.x} y={meta.y} width={meta.width} height={meta.height} />}
          {zone === meta.zone && (
            <circle cx={meta.labelX} cy={meta.labelY} r="48" stroke="white" strokeWidth="18" fill="#063568" />
          )}
        </g>
      ))}
    </svg>
  );
}

export function SeatView({
  eye,
  seat,
  isPreview = false,
  isOverview = false,
  zoneSeats,
  occupiedSeatIds,
  disabled,
  onSelectSeat,
  onMap,
  onOpenZone,
}) {
  const dialog = useRef(null);
  const canvas = useRef(null);
  const expandButton = useRef(null);
  const [viewer, setViewer] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [houseLights, setHouseLights] = useState(false);
  const { x, y, z } = eye;
  const available = zoneSeats.filter((s) => !occupiedSeatIds.has(s.id) && getSeatView(s));
  const index = available.findIndex((s) => s.id === seat.id);

  useEffect(() => {
    let disposed = false;
    let instance;
    const fail = () => {
      if (!disposed) setFailed(true);
    };
    import('./viewer.js').then(({ createViewer }) => {
      if (disposed) return;
      instance = createViewer(canvas.current, fail);
      setViewer(instance);
    }).catch(fail);
    return () => {
      disposed = true;
      instance?.dispose();
    };
  }, [retry]);

  useEffect(() => {
    viewer?.moveTo({ x, y, z });
  }, [viewer, x, y, z]);

  useEffect(() => {
    viewer?.setHouseLights(houseLights);
  }, [viewer, houseLights]);

  // Promote the same canvas to the top layer, retaining the camera and GPU
  // resources. A modal dialog handles focus trapping and Escape on mobile too.
  function toggleSize() {
    const el = dialog.current;
    el.close();
    if (expanded) {
      el.show();
      expandButton.current.focus({ preventScroll: true });
    } else {
      el.showModal();
      canvas.current?.focus({ preventScroll: true });
    }
    setExpanded(!expanded);
  }

  return (
    <div className="pov">
      <p className="pov-intro">ตัวอย่างนั่งสำหรับทดลองดูมุมมอง 360°</p>
      <dialog
        open
        ref={dialog}
        className="pov-window"
        aria-label={`มุมมอง 3D จากที่นั่ง ${seat.label} ที่ IMPACT ARENA`}
        onCancel={(event) => {
          event.preventDefault();
          if (expanded) toggleSize();
        }}
      >
        <canvas
          key={retry}
          ref={canvas}
          tabIndex={viewer && !failed ? 0 : -1}
          aria-label="ภาพจำลอง 360 องศา ลากหรือใช้ปุ่มลูกศรเพื่อมองรอบตัว กดบวกหรือลบเพื่อซูม กด Home เพื่อหันกลับไปที่เวที"
        />
        {failed ? (
          <div className="pov-status" role="status">
            <span>เปิดภาพ 3D ไม่ได้ กรุณาใช้เบราว์เซอร์ที่รองรับ WebGL 2</span>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => {
              setViewer(null);
              setFailed(false);
              setRetry((n) => n + 1);
            }}>ลองอีกครั้ง</button>
          </div>
        ) : !viewer && <div className="pov-status" role="status">กำลังโหลดมุมมอง 3D…</div>}

        <div className="pov-heading">
          <img src="/images/pulse-icon.svg" alt="" width="34" height="34" />
          <div>
            <strong>IMPACT ARENA</strong>
            <span>ภาพจำลอง 360°</span>
          </div>
        </div>
        <div className="pov-actions">
          {viewer && !failed && (
            <Control
              label="เปิดไฟในฮอลล์"
              icon="sun"
              aria-pressed={houseLights}
              onClick={() => setHouseLights(!houseLights)}
            />
          )}
          <Control
            ref={expandButton}
            label={expanded ? 'กลับไปเลือกที่นั่ง' : 'ดูเต็มจอ'}
            icon={expanded ? 'close' : 'expand'}
            onClick={toggleSize}
          />
        </div>
        {viewer && !failed && (
          <>
            <div className="pov-look">
              <Control label="หันกลับไปที่เวที" icon="target" onClick={viewer.reset} />
              <div className="pov-zoom">
                <Control label="ซูมเข้า" icon="plus" onClick={() => viewer.magnify(1.2)} />
                <Control label="ซูมออก" icon="minus" onClick={() => viewer.magnify(1 / 1.2)} />
              </div>
            </div>
            <div className="pov-location">
              <button
                type="button"
                className="pov-overview"
                onClick={() => (isOverview ? onOpenZone?.(seat.zone) : onMap?.())}
                title={isOverview ? `ดูผังที่นั่งโซน ${seat.zone}` : 'กลับไปผังรวม'}
                aria-label={isOverview ? `ดูผังที่นั่งโซน ${seat.zone}` : 'กลับไปผังรวม'}
              >
                <MiniMap zone={seat.zone} />
              </button>
              <div className="pov-seat" data-preview={isPreview || undefined} aria-live="polite">
                <span>โซน<strong>{seat.zone}</strong></span>
                <span>แถว<strong>{seat.row}</strong></span>
                <span>ที่นั่ง<strong>{String(getSeatNumber(seat)).padStart(2, '0')}</strong></span>
              </div>
              <Control
                label="เลือกที่นั่งว่างก่อนหน้า"
                icon="chevronLeft"
                disabled={disabled || index <= 0}
                onClick={() => onSelectSeat(available[index - 1].id)}
              />
              <Control
                label="เลือกที่นั่งว่างถัดไป"
                icon="chevronLeft"
                disabled={disabled || index < 0 || index === available.length - 1}
                onClick={() => onSelectSeat(available[index + 1].id)}
              />
            </div>
          </>
        )}
      </dialog>
      <p className="pov-hint">
        ลากเพื่อมองรอบตัว หรือกดปุ่มขวาบนเพื่อดูแบบเต็มจอ
      </p>
    </div>
  );
}

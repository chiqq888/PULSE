import { useCallback, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Reveal } from '../../hooks/useReveal';
import { Icon } from '../Icon';

const ROWS = ['A', 'B', 'C'];
const TAKEN_SEATS = new Set(['A02', 'A07', 'A08', 'B01', 'B04', 'B09', 'C03', 'C06', 'C08']);

const BENTO_SEATS = Array.from({ length: 30 }, (_, idx) => {
  const row = Math.floor(idx / 10);
  const col = idx % 10;
  const zone = ROWS[row];
  const id = `${zone}${String(col + 1).padStart(2, '0')}`;
  const x = col < 5 ? 48 + col * 34 : 256 + (col - 5) * 34;
  const distFromCenter = col - 4.5;
  const y = 58 + row * 28 - Math.round(distFromCenter * distFromCenter * 0.42);
  return { id, zone, row, x, y, taken: TAKEN_SEATS.has(id) };
});

const SYNC_CHECKS = [
  {
    icon: 'shieldCheck',
    tone: 'blue',
    label: 'ตรวจสิทธิ์ระดับฐานข้อมูล (RLS)',
    tag: 'Verified',
  },
  {
    icon: 'ticket',
    tone: 'green',
    label: 'จำกัด 1 บัญชี / 1 บัตรต่องาน',
    tag: 'Atomic Lock',
  },
  {
    icon: 'refresh',
    tone: 'org',
    label: 'คืนที่นั่งทันทีเมื่อยกเลิก',
    tag: 'Auto Release',
  },
];

const PASS_STATES = {
  valid: { tab: 'Valid', label: '✓ Valid', hint: 'พร้อมแสดงสแกนเข้างาน' },
  used: { tab: 'Used', label: '★ Used', hint: 'เช็กอินเข้างานแล้ว · 18:42' },
  cancelled: { tab: 'Cancelled', label: '✕ Cancelled', hint: 'ยกเลิกสิทธิ์และคืนที่นั่งแล้ว' },
};

const PASS_KEYS = ['valid', 'used', 'cancelled'];

const CAPACITY_MODES = {
  seated: {
    tab: 'เลือกที่นั่ง',
    title: 'ผังที่นั่ง 3 โซน',
    pill: 'ว่าง 4 ที่นั่ง',
    pillTone: 'info',
    value: '32 / 36',
    percent: '89%',
    foot: 'ล็อกที่นั่งแบบเรียลไทม์',
  },
  limited: {
    tab: 'จำกัดจำนวน',
    title: 'โควตาจำกัดจำนวน',
    pill: 'เหลือ 18 สิทธิ์',
    pillTone: 'org',
    value: '82 / 100',
    percent: '82%',
    foot: 'ปิดรับอัตโนมัติเมื่อเต็มโควตา',
  },
  unlimited: {
    tab: 'ไม่จำกัด',
    title: 'เปิดรับไม่จำกัด',
    pill: 'เปิดลงทะเบียน',
    pillTone: 'success',
    value: '248 คน',
    percent: 'ไม่จำกัด',
    foot: 'รองรับผู้เข้าร่วมไม่จำกัดจำนวน',
  },
};

const MODE_KEYS = ['seated', 'limited', 'unlimited'];
const SEAT_DOTS = Array.from({ length: 12 }, (_, idx) => idx < 10);

function BentoCard({ className = '', delay = 0, children }) {
  const handleMouseMove = useCallback((event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`);
  }, []);

  return (
    <Reveal delay={delay} className={`lp-bento-card card ${className}`} onMouseMove={handleMouseMove}>
      {children}
    </Reveal>
  );
}

export function FeatureBento() {
  const [selectedSeatId, setSelectedSeatId] = useState('A04');
  const [passStatus, setPassStatus] = useState('valid');
  const [capacityMode, setCapacityMode] = useState('seated');

  const selectedSeat = BENTO_SEATS.find((seat) => seat.id === selectedSeatId) || BENTO_SEATS[3];
  const activePass = PASS_STATES[passStatus];
  const activeMode = CAPACITY_MODES[capacityMode];

  return (
    <section id="features" className="lp-section">
      <div className="container">
        <Reveal className="lp-section-header">
          <span className="lp-eyebrow icon-text">
            <Icon name="sparkles" size={14} />
            <span>ความสามารถหลักของ PULSE</span>
          </span>
          <h2 className="lp-section-title">ออกแบบมาเพื่อให้ทุกงานราบรื่นตั้งแต่หน้าแรก</h2>
          <p className="lp-section-subtitle">
            ผสานระบบค้นหางาน ผังที่นั่งคอนเสิร์ต บัตร QR และเครื่องมือหน้างานไว้ในประสบการณ์เดียวที่สะอาดตาและรวดเร็ว
          </p>
        </Reveal>

        <div className="lp-bento-grid">
          {/* Row 1 Card 1: Half — Interactive Curved Concert Hall Seat Map */}
          <BentoCard className="lp-bento-card--half lp-bento-card--tablet-wide" delay={0}>
            <div className="lp-bento-card__copy">
              <span className="lp-bento-pill">
                <Icon name="armchair" size={14} />
                <span>Curved Seat Map</span>
              </span>
              <h3>ผังที่นั่งทรงโค้งเลือกได้จริง</h3>
              <p>
                เลือกที่นั่งแบบเรียลไทม์พร้อมแยกรายโซน Zone A, B, C รองรับทั้งเทมเพลตฮอลล์คอนเสิร์ต เวทีใกล้ชิด และอารีนาขนาดใหญ่
              </p>
            </div>

            <div className="lp-bento-visual lp-bento-visual--seatmap" aria-label="ตัวอย่างผังที่นั่งแบบโต้ตอบ">
              <div className="lp-bento-seat-window">
                <div className="lp-bento-seat-bar">
                  <div className="lp-bento-seat-legend">
                    <span>
                      <i className="lp-bento-swatch lp-bento-swatch--avail" aria-hidden="true" />
                      ว่าง
                    </span>
                    <span>
                      <i className="lp-bento-swatch lp-bento-swatch--taken" aria-hidden="true" />
                      ถูกจอง
                    </span>
                    <span>
                      <i className="lp-bento-swatch lp-bento-swatch--selected" aria-hidden="true" />
                      เลือกอยู่
                    </span>
                  </div>
                  <span key={selectedSeat.id} className="lp-bento-seat-chip lp-seat-pop">
                    ที่นั่ง <strong>{selectedSeat.id}</strong> · Zone {selectedSeat.zone}
                  </span>
                </div>

                <svg viewBox="0 0 440 132" className="lp-bento-svg">
                  <defs>
                    <radialGradient id="lpBentoStageGlow" cx="50%" cy="20%" r="70%">
                      <stop offset="0%" stopColor="rgba(0, 113, 227, 0.18)" />
                      <stop offset="100%" stopColor="rgba(0, 113, 227, 0)" />
                    </radialGradient>
                    <linearGradient id="lpBentoStageFill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#2c2c2e" />
                      <stop offset="100%" stopColor="#161618" />
                    </linearGradient>
                    <linearGradient id="lpBentoStageEdge" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                      <stop offset="50%" stopColor="#0071e3" stopOpacity="1" />
                      <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.45" />
                    </linearGradient>
                  </defs>

                  <ellipse cx="220" cy="36" rx="142" ry="20" fill="url(#lpBentoStageGlow)" />

                  <path
                    d="M 130 6 H 310 Q 316 6 315 12 L 308 24 Q 307 28 302 29 Q 220 38 138 29 Q 133 28 132 24 L 125 12 Q 124 6 130 6 Z"
                    fill="url(#lpBentoStageFill)"
                  />
                  <line
                    x1="133"
                    y1="7"
                    x2="307"
                    y2="7"
                    stroke="rgba(255, 255, 255, 0.16)"
                    strokeWidth="1"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 138 29 Q 220 38 302 29"
                    fill="none"
                    stroke="url(#lpBentoStageEdge)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <text
                    x="220"
                    y="22"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontFamily="var(--font-sans)"
                    fontSize="8.5"
                    fontWeight="700"
                    letterSpacing="2.8"
                  >
                    STAGE
                  </text>

                  <path
                    d="M 42 69 Q 220 82 398 69"
                    fill="none"
                    stroke="rgba(0, 0, 0, 0.08)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />

                  <text x="18" y="52" textAnchor="middle" fill="#86868b" fontSize="8" fontWeight="700">A</text>
                  <text x="18" y="80" textAnchor="middle" fill="#86868b" fontSize="8" fontWeight="700">B</text>
                  <text x="18" y="108" textAnchor="middle" fill="#86868b" fontSize="8" fontWeight="700">C</text>
                  <text x="422" y="52" textAnchor="middle" fill="#86868b" fontSize="8" fontWeight="700">A</text>
                  <text x="422" y="80" textAnchor="middle" fill="#86868b" fontSize="8" fontWeight="700">B</text>
                  <text x="422" y="108" textAnchor="middle" fill="#86868b" fontSize="8" fontWeight="700">C</text>

                  {BENTO_SEATS.map((seat) => {
                    if (seat.taken) {
                      return (
                        <g key={seat.id}>
                          <rect
                            x={seat.x - 13}
                            y={seat.y - 9.5}
                            width="26"
                            height="19"
                            rx="5"
                            className="lp-svg-seat lp-svg-seat--taken"
                          />
                        </g>
                      );
                    }

                    const isSelected = seat.id === selectedSeat.id;
                    return (
                      <g
                        key={seat.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`เลือกที่นั่ง ${seat.id} โซน ${seat.zone}`}
                        aria-pressed={isSelected}
                        className="lp-svg-seat-hit"
                        onClick={() => setSelectedSeatId(seat.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedSeatId(seat.id);
                          }
                        }}
                      >
                        {isSelected && (
                          <rect
                            x={seat.x - 16}
                            y={seat.y - 12.5}
                            width="32"
                            height="25"
                            rx="7"
                            className="lp-svg-seat-halo"
                          />
                        )}
                        <rect
                          x={seat.x - 13}
                          y={seat.y - 9.5}
                          width="26"
                          height="19"
                          rx="5"
                          className={
                            isSelected
                              ? 'lp-svg-seat lp-svg-seat--selected'
                              : 'lp-svg-seat lp-svg-seat--avail'
                          }
                        />
                        {isSelected && (
                          <text
                            x={seat.x}
                            y={seat.y + 2.5}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontFamily="var(--font-sans)"
                            fontSize="7"
                            fontWeight="700"
                            pointerEvents="none"
                          >
                            {seat.id}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </BentoCard>

          {/* Row 1 Card 2: Half — Real-time Sync & Security */}
          <BentoCard className="lp-bento-card--half" delay={80}>
            <div className="lp-bento-card__copy">
              <span className="lp-bento-pill">
                <Icon name="shieldCheck" size={14} />
                <span>Real-time &amp; Transactional</span>
              </span>
              <h3>อัปเดตเรียลไทม์ &amp; ป้องกันจองซ้ำอัตโนมัติ</h3>
              <p>
                ฐานข้อมูลตรวจโควตา ที่นั่งซ้ำ และสิทธิ์บัญชีในธุรกรรมเดียวกัน รีเฟรชข้อมูลผังที่นั่งและ Dashboard อัตโนมัติทุก 5 วินาที
              </p>
            </div>

            <div className="lp-bento-visual lp-bento-visual--sync" aria-hidden="true">
              <div className="lp-bento-sync-window">
                <div className="lp-bento-sync-head">
                  <div className="lp-bento-sync-title">
                    <strong>Live Sync</strong>
                    <span className="lp-bento-sync-interval">ทุก 5 วิ</span>
                  </div>
                  <span className="lp-bento-sync-live">เชื่อมต่อแล้ว</span>
                  <span className="lp-bento-sync-bar">
                    <span className="lp-bento-sync-bar__fill" />
                  </span>
                </div>

                <div className="lp-bento-sync-list">
                  {SYNC_CHECKS.map((item) => (
                    <div key={item.tag} className="lp-bento-sync-row">
                      <span className={`lp-bento-sync-icon lp-bento-sync-icon--${item.tone}`}>
                        <Icon name={item.icon} size={14} />
                      </span>
                      <span className="lp-bento-sync-label">{item.label}</span>
                      <span className={`lp-bento-sync-tag lp-bento-sync-tag--${item.tone}`}>
                        {item.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Row 2 Card 3: Third — Apple Wallet Digital QR Pass */}
          <BentoCard className="lp-bento-card--third" delay={140}>
            <div className="lp-bento-card__copy">
              <span className="lp-bento-pill">
                <Icon name="qrCode" size={14} />
                <span>Instant QR Pass</span>
              </span>
              <h3>บัตร QR ดิจิทัลพร้อมใช้ทันที</h3>
              <p>
                ออกบัตรอัตโนมัติหลังยืนยันสิทธิ์ แสดงสถานะชัดเจนทั้ง Valid, Used และ Cancelled ในสไตล์ Apple Wallet
              </p>
            </div>

            <div className="lp-bento-visual lp-bento-visual--pass" aria-label="ตัวอย่างบัตร QR ดิจิทัล">
              <div className="lp-bento-pass-wrap">
                <div className={`lp-bento-pass lp-bento-pass--${passStatus}`}>
                  <div className="lp-bento-pass__head">
                    <div className="lp-bento-pass__sheen" aria-hidden="true" />
                    <span className="lp-bento-pass__brand">
                      <span className="lp-bento-pass__dot" aria-hidden="true" />
                      <span>PULSE PASS</span>
                    </span>
                    <span className={`lp-bento-pass__status lp-bento-pass__status--${passStatus}`}>
                      {activePass.label}
                    </span>
                  </div>

                  <div className="lp-bento-pass__tear" aria-hidden="true" />

                  <div className="lp-bento-pass__body">
                    <div className="lp-bento-pass__meta">
                      <strong>Soundwave Night</strong>
                      <span className="lp-bento-pass__seat">Seat A04 · Zone A</span>
                      <span className="lp-bento-pass__hint">{activePass.hint}</span>
                      <code className="lp-bento-pass__code">TKT-8924A</code>
                    </div>
                    <div className="lp-bento-pass__qr">
                      <QRCodeSVG
                        value="PULSE-TKT-8924A"
                        size={50}
                        level="M"
                        fgColor="#1d1d1f"
                        bgColor="#ffffff"
                      />
                    </div>
                  </div>
                </div>

                <div className="lp-bento-pass-switch" role="tablist" aria-label="สถานะตัวอย่างของบัตร">
                  {PASS_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={passStatus === key}
                      className={`lp-bento-pass-btn ${passStatus === key ? 'lp-bento-pass-btn--active' : ''}`}
                      onClick={() => setPassStatus(key)}
                    >
                      {PASS_STATES[key].tab}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Row 2 Card 4: Third — Staff Scanner */}
          <BentoCard className="lp-bento-card--third" delay={200}>
            <div className="lp-bento-card__copy">
              <span className="lp-bento-pill lp-bento-pill--staff">
                <Icon name="camera" size={14} />
                <span>Staff Check-In</span>
              </span>
              <h3>สแกนเช็กอินไวในเสี้ยววินาที</h3>
              <p>
                เปิดกล้องสแกน QR ผ่านเบราว์เซอร์หรือกรอกรหัสบัตรด้วยตนเอง พร้อมหยุดกล้องอัตโนมัติเมื่อออกจากหน้า
              </p>
            </div>

            <div className="lp-bento-visual lp-bento-visual--scanner" aria-hidden="true">
              <div className="lp-bento-scanner">
                <div className="lp-bento-scanner__hud">
                  <span className="lp-bento-scanner__rec-wrap">
                    <span>LIVE CAMERA</span>
                  </span>
                  <span className="lp-bento-scanner__gate">GATE A</span>
                </div>

                <div className="lp-bento-scanner__stage">
                  <div className="lp-bento-reticle">
                    <span className="lp-bento-reticle__c lp-bento-reticle__c--tl" />
                    <span className="lp-bento-reticle__c lp-bento-reticle__c--tr" />
                    <span className="lp-bento-reticle__c lp-bento-reticle__c--bl" />
                    <span className="lp-bento-reticle__c lp-bento-reticle__c--br" />
                    <div className="lp-bento-reticle__qr">
                      <QRCodeSVG
                        value="PULSE-TKT-8924A"
                        size={54}
                        level="M"
                        fgColor="#1d1d1f"
                        bgColor="#ffffff"
                      />
                    </div>
                    <span className="lp-bento-reticle__laser" />
                  </div>
                </div>

                <div className="lp-bento-scanner__toast">
                  <span className="lp-bento-scanner__toast-left">
                    <span className="lp-bento-scanner__ok">
                      <Icon name="check" size={11} />
                    </span>
                    <strong>พร้อมเช็กอิน</strong>
                  </span>
                  <code>TKT-8924A</code>
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Row 2 Card 5: Third — 3 Registration Modes */}
          <BentoCard className="lp-bento-card--third" delay={260}>
            <div className="lp-bento-card__copy">
              <span className="lp-bento-pill lp-bento-pill--org">
                <Icon name="layers" size={14} />
                <span>Flexible Capacity</span>
              </span>
              <h3>3 รูปแบบการรับสมัคร ยืดหยุ่นทุกงาน</h3>
              <p>
                รองรับทั้งงานเปิดไม่จำกัดจำนวน งานจำกัดโควตา และคอนเสิร์ตเลือกที่นั่ง พร้อมระบบนับที่ว่างแม่นยำ
              </p>
            </div>

            <div className="lp-bento-visual lp-bento-visual--modes" aria-label="ตัวอย่างโหมดการรับสมัคร">
              <div className="lp-bento-modes-window">
                <div className="lp-bento-seg" role="tablist" aria-label="เลือกรูปแบบการรับสมัคร">
                  {MODE_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={capacityMode === key}
                      className={`lp-bento-seg__btn ${capacityMode === key ? 'lp-bento-seg__btn--active' : ''}`}
                      onClick={() => setCapacityMode(key)}
                    >
                      {CAPACITY_MODES[key].tab}
                    </button>
                  ))}
                </div>

                <div key={capacityMode} className="lp-bento-modes-body lp-role-enter">
                  <div className="lp-bento-modes-top">
                    <span>{activeMode.title}</span>
                    <span className={`lp-bento-modes-pill lp-bento-modes-pill--${activeMode.pillTone}`}>
                      {activeMode.pill}
                    </span>
                  </div>

                  <div className="lp-bento-modes-count">
                    <strong>{activeMode.value}</strong>
                    <span>{activeMode.percent}</span>
                  </div>

                  <div className="progress-bar">
                    <div className={`progress-bar__fill lp-bento-fill--${capacityMode}`} />
                  </div>

                  {capacityMode === 'seated' && (
                    <div className="lp-bento-seat-dots" aria-hidden="true">
                      {SEAT_DOTS.map((taken, idx) => (
                        <span
                          key={idx}
                          className={`lp-bento-seat-dot ${taken ? 'lp-bento-seat-dot--taken' : 'lp-bento-seat-dot--avail'}`}
                        />
                      ))}
                    </div>
                  )}

                  <span className="lp-bento-modes-foot">{activeMode.foot}</span>
                </div>
              </div>
            </div>
          </BentoCard>
        </div>
      </div>
    </section>
  );
}

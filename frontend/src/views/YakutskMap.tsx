import { FeedOrder } from '../models/order.model';

export function UserAvatarSvg() {
  return (
    <svg width="50" height="50" viewBox="0 0 100 100" fill="none">
      {/* Гладкий голубой круг без рамок */}
      <circle cx="50" cy="50" r="50" fill="#4BA8DC" />

      {/* Единый белый силуэт: овальная голова + шея + плечи с вогнутым нижним краем */}
      <path
        d="
          M 50 20
          C 61 20, 68 29, 68 41
          C 68 49, 64 55.5, 59 58.5
          C 58.5 61.5, 59 63.5, 62 65
          C 72 69.5, 81 74.5, 84 81.5
          C 74 87.5, 62.5 91, 50 91
          C 37.5 91, 26 87.5, 16 81.5
          C 19 74.5, 28 69.5, 38 65
          C 41 63.5, 41.5 61.5, 41 58.5
          C 36 55.5, 32 49, 32 41
          C 32 29, 39 20, 50 20 Z
        "
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function YakutskMap({ mode, order }: { mode: 'offer' | 'new_order' | 'trip'; order: FeedOrder }) {
  return (
    <div style={{ position: 'relative', width: '100%', flex: 1, background: '#f3efe6', overflow: 'hidden' }}>
      {mode === 'offer' && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 76,
              left: '56%',
              transform: 'translateX(-50%)',
              background: '#2589e8',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.pickupTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{String(order.pickupDistKm).replace('.', ',')} км</div>
          </div>
          <div
            style={{
              position: 'absolute',
              top: 136,
              left: '46%',
              transform: 'translateX(-50%)',
              background: '#16a34a',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.tripTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{String(order.distanceKm).replace('.', ',')} км</div>
          </div>
        </>
      )}

      {mode === 'new_order' && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 76,
              left: '64%',
              transform: 'translateX(-50%)',
              background: '#2589e8',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.pickupTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{Math.round(order.pickupDistKm * 1000)} м</div>
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: 64,
              left: '34%',
              transform: 'translateX(-50%)',
              background: '#16a34a',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.tripTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{String(order.distanceKm).replace('.', ',')} км</div>
          </div>
        </>
      )}

            <svg viewBox="0 0 390 520" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', objectFit: 'cover' }}>
        <path d="M0,40 L110,60 L90,150 L0,140 Z" fill="#D5E8C4" />
        <path d="M290,180 L390,170 L390,260 L300,250 Z" fill="#D5E8C4" />
        <path d="M120,0 L240,0 L220,70 L110,50 Z" fill="#D5E8C4" />
        <path d="M135,125 Q175,110 185,155 Q180,210 140,235 Q115,215 135,125 Z" fill="#A3D5F7" />
        <path d="M185,140 Q260,120 390,115 L390,130 Q260,135 185,155 Z" fill="#A3D5F7" />
        <rect x="40" y="180" width="65" height="45" rx="6" fill="#E6E1D6" />
        <rect x="210" y="180" width="70" height="50" rx="6" fill="#E6E1D6" />
        <rect x="220" y="270" width="80" height="60" rx="6" fill="#E6E1D6" />
        <rect x="50" y="290" width="85" height="70" rx="6" fill="#E6E1D6" />
        <path d="M0,245 L390,235" stroke="#FFFFFF" strokeWidth="7" fill="none" />
        <path d="M110,0 L95,520" stroke="#FFFFFF" strokeWidth="8" fill="none" />
        <path d="M255,0 L245,520" stroke="#FFFFFF" strokeWidth="7" fill="none" />
        <path d="M0,380 L390,360" stroke="#FFFFFF" strokeWidth="8" fill="none" />
        <path d="M150,0 L165,115 L235,175 L215,520" stroke="#F6A83B" strokeWidth="9" fill="none" />
        <path d="M0,155 L165,115 L390,95" stroke="#F6A83B" strokeWidth="7" fill="none" />
        <text x="25" y="110" fill="#5A8C49" fontSize="11" fontWeight="600">сквер им.</text>
        <text x="25" y="123" fill="#5A8C49" fontSize="11" fontWeight="600">Лонгинова</text>
        <text x="115" y="175" fill="#2E7AB8" fontSize="11" fontStyle="italic">набережная озера</text>
        <text x="132" y="188" fill="#2E7AB8" fontSize="11" fontStyle="italic">Сайсары</text>
        <text x="285" y="220" fill="#5A8C49" fontSize="11" fontWeight="600">сквер Ямщиков</text>
        <text x="295" y="160" fill="#4B5563" fontSize="18" fontWeight="500">Якутск</text>
        <text x="145" y="145" fill="#78716C" fontSize="10" transform="rotate(-10 145,145)">Каландаришвили</text>
        <text x="258" y="310" fill="#78716C" fontSize="10" transform="rotate(90 258,310)">Тимирязева</text>

        {mode === 'offer' && (
          <>
            <path d="M150,340 L175,260 L235,175 L235,120" stroke="#2589e8" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M235,120 L195,125 L195,185" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="235" cy="120" r="10" fill="#2589e8" />
            <text x="231" y="124" fill="#fff" fontSize="11" fontWeight="800">A</text>
            <circle cx="195" cy="185" r="10" fill="#16a34a" />
            <text x="191" y="189" fill="#fff" fontSize="11" fontWeight="800">B</text>
            <circle cx="150" cy="340" r="14" fill="#fff" stroke="#16a34a" strokeWidth="3" />
            <text x="143" y="345" fontSize="13">🚘</text>
          </>
        )}
        {mode === 'new_order' && (
          <>
            <path d="M245,130 L215,180 L150,210 L125,310 L140,360" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="140" cy="360" r="10" fill="#16a34a" />
            <text x="136" y="364" fill="#fff" fontSize="11" fontWeight="800">B</text>
            <circle cx="245" cy="130" r="14" fill="#fff" stroke="#16a34a" strokeWidth="3" />
            <text x="238" y="135" fontSize="13">🚘</text>
          </>
        )}
        {mode === 'trip' && (
          <>
            <path d="M125,250 L195,195 L275,135" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="125" cy="250" r="10" fill="#2589e8" />
            <text x="121" y="254" fill="#fff" fontSize="11" fontWeight="800">A</text>
            <circle cx="275" cy="135" r="10" fill="#16a34a" />
            <text x="271" y="139" fill="#fff" fontSize="11" fontWeight="800">B</text>
            <circle cx="125" cy="272" r="14" fill="#fff" stroke="#16a34a" strokeWidth="3" />
            <text x="118" y="277" fontSize="13">🚘</text>
          </>
        )}
      </svg>
    </div>
  );
}

// components/BikeArt.jsx — 🏍️ scooter और motorcycle की अपनी बनाई सादी तस्वीर, जिस पर हिस्से के नंबर दबते हैं 🆕   (components/PartFinder.jsx)
// यह किसी एक मॉडल की फ़ोटो नहीं, हर scooter / motorcycle के लिए एक ही ख़ाका है. असली गाड़ी की फ़ोटो PartFinder में "अपनी फ़ोटो" से जुड़ती है.
const L = '#334155', F = '#e2e8f0', D = '#94a3b8', B = '#cbd5e1', T = '#1e293b';
/** हिस्सा → तस्वीर पर जगह (viewBox 360 × 236) */
export const SPOT = {
  s: { handle: [236, 34], light: [279, 58], front: [292, 100], fork: [262, 142], fwheel: [300, 196], wire: [214, 88], step: [202, 198], seat: [128, 74], air: [58, 152], drive: [92, 172], engine: [136, 172], oil: [164, 200], spark: [166, 146], exhaust: [30, 192], rwheel: [78, 214], tail: [26, 112] },
  b: { handle: [232, 34], light: [286, 74], front: [326, 118], fork: [262, 128], fwheel: [306, 184], wire: [136, 122], step: [142, 204], seat: [112, 74], air: [168, 112], drive: [118, 168], engine: [196, 128], oil: [212, 172], spark: [238, 146], exhaust: [28, 198], rwheel: [66, 160], tail: [24, 84] },
};
const Wheel = ({ x, y, r, hub = 10, spokes = 5 }) => <g><circle cx={x} cy={y} r={r} fill="#fff" stroke={T} strokeWidth={r > 36 ? 9 : 11} /><circle cx={x} cy={y} r={r - 8} fill="none" stroke={D} strokeWidth="2" />{Array.from({ length: spokes }, (_, i) => { const a = (i / spokes) * Math.PI * 2 - Math.PI / 2; return <line key={i} x1={x} y1={y} x2={x + Math.cos(a) * (r - 8)} y2={y + Math.sin(a) * (r - 8)} stroke={D} strokeWidth="4" strokeLinecap="round" />; })}<circle cx={x} cy={y} r={hub} fill={B} stroke={L} strokeWidth="2" /></g>;

const Scooter = () => <g strokeLinejoin="round" strokeLinecap="round">
  <Wheel x={284} y={190} r={28} /><Wheel x={84} y={190} r={28} />
  <path d="M250 66 L284 190" stroke={L} strokeWidth="7" fill="none" />
  <path d="M252 182 C256 152 300 146 316 178 L306 184 C296 164 270 166 262 186 Z" fill={F} stroke={L} strokeWidth="2.5" />
  <path d="M40 178 L112 184 L112 196 L46 194 C36 193 34 180 40 178 Z" fill={B} stroke={L} strokeWidth="2.5" />
  <path d="M74 160 L172 156 C184 158 186 178 176 184 L104 190 C84 188 70 178 74 160 Z" fill={D} stroke={L} strokeWidth="2.5" /><circle cx="98" cy="174" r="9" fill={B} stroke={L} strokeWidth="2" /><path d="M124 162 V184 M136 161 V183 M148 160 V182" stroke={L} strokeWidth="2" />
  <path d="M36 108 C60 92 120 92 182 94 C196 96 200 108 200 124 L204 168 C176 164 164 154 150 150 C118 142 74 148 54 146 C40 142 34 122 36 108 Z" fill={F} stroke={L} strokeWidth="2.5" /><path d="M66 112 C100 104 150 106 184 120" stroke={D} strokeWidth="2" fill="none" />
  <path d="M46 98 C44 86 62 82 84 84 C104 86 114 78 140 78 C166 78 190 84 192 94 C160 100 90 98 46 98 Z" fill={T} />
  <path d="M34 110 L46 104 L44 124 L36 126 Z" fill="#ef4444" stroke={L} strokeWidth="1.5" /><path d="M30 90 L66 88" stroke={L} strokeWidth="4" />
  <path d="M200 160 L246 160 L250 174 L204 176 Z" fill={B} stroke={L} strokeWidth="2.5" />
  <path d="M232 62 C250 54 268 62 274 84 C280 112 268 142 250 172 L236 170 C240 140 236 96 232 62 Z" fill={F} stroke={L} strokeWidth="2.5" /><path d="M258 78 C264 100 260 124 250 146" stroke={D} strokeWidth="2" fill="none" />
  <path d="M222 44 C236 36 258 38 268 50 C272 60 262 68 248 66 L230 62 Z" fill={F} stroke={L} strokeWidth="2.5" /><path d="M256 46 C268 46 274 56 268 64 L256 62 Z" fill="#fef9c3" stroke={L} strokeWidth="2" />
  <path d="M232 48 L210 42" stroke={T} strokeWidth="6" /><path d="M232 44 L226 20" stroke={L} strokeWidth="2.5" /><ellipse cx="222" cy="16" rx="13" ry="7" fill={B} stroke={L} strokeWidth="2" />
  <path d="M186 176 L176 214 L190 214" stroke={L} strokeWidth="4" fill="none" />
</g>;
const Motorcycle = () => <g strokeLinejoin="round" strokeLinecap="round">
  <Wheel x={78} y={176} r={40} hub={12} spokes={6} /><Wheel x={292} y={176} r={40} hub={11} spokes={6} />
  <path d="M78 176 L172 160" stroke={L} strokeWidth="7" /><path d="M104 102 L84 168" stroke={D} strokeWidth="8" /><path d="M104 102 L84 168" stroke={L} strokeWidth="8" strokeDasharray="2 5" />
  <path d="M244 58 L292 176" stroke={L} strokeWidth="8" /><path d="M262 104 L292 176" stroke={B} strokeWidth="4" />
  <path d="M256 142 C270 124 312 122 332 148" stroke={L} strokeWidth="6" fill="none" />
  <path d="M98 100 L236 96 L226 132 L214 158 M140 100 L176 172" stroke={T} strokeWidth="6" fill="none" />
  <path d="M170 116 L214 112 L222 134 L216 176 C196 186 172 184 160 174 L160 150 Z" fill={D} stroke={L} strokeWidth="2.5" /><circle cx="180" cy="162" r="13" fill={B} stroke={L} strokeWidth="2.5" /><path d="M176 122 L216 118 M174 130 L219 126 M172 138 L221 134" stroke={L} strokeWidth="2" />
  <path d="M220 140 C236 150 232 178 210 188 L120 194 L46 192 C36 190 36 178 48 178 L120 182 L196 178" fill="none" stroke={L} strokeWidth="6" /><path d="M36 184 L112 187" stroke={B} strokeWidth="11" /><path d="M36 184 L112 187" stroke={L} strokeWidth="1.5" transform="translate(0 6)" />
  <path d="M112 104 L164 104 L158 138 L124 140 Z" fill={F} stroke={L} strokeWidth="2.5" />
  <path d="M158 98 C160 70 196 60 232 66 C244 70 246 86 240 100 C214 106 184 106 158 98 Z" fill={F} stroke={L} strokeWidth="2.5" /><path d="M172 90 C190 76 214 74 236 82" stroke={D} strokeWidth="2" fill="none" /><circle cx="204" cy="66" r="5" fill={B} stroke={L} strokeWidth="1.5" />
  <path d="M46 88 C70 80 88 88 112 88 C130 90 146 90 160 94 L156 104 C120 102 80 104 50 96 Z" fill={T} /><path d="M38 78 L74 82" stroke={L} strokeWidth="4" />
  <path d="M34 88 L48 86 L52 98 L40 102 Z" fill="#ef4444" stroke={L} strokeWidth="1.5" /><path d="M52 98 L38 128" stroke={L} strokeWidth="4" />
  <path d="M248 66 C268 58 286 70 282 92 C272 104 256 102 248 94 Z" fill={F} stroke={L} strokeWidth="2.5" /><path d="M272 70 C284 76 284 88 278 96 L268 92 Z" fill="#fef9c3" stroke={L} strokeWidth="2" /><circle cx="292" cy="100" r="5" fill="#fdba74" stroke={L} strokeWidth="1.5" />
  <path d="M246 60 L216 50" stroke={T} strokeWidth="6" /><path d="M236 54 L228 26" stroke={L} strokeWidth="2.5" /><ellipse cx="224" cy="20" rx="13" ry="7" fill={B} stroke={L} strokeWidth="2" />
  <path d="M150 178 L162 196" stroke={L} strokeWidth="4" /><path d="M134 196 L166 196" stroke={T} strokeWidth="5" />
</g>;

/** zones: [चाबी…] क्रम = नंबर · n: चाबी → कितने parts · on: चुना हुआ */
export default function BikeArt({ kind, zones, n, on, pick, names }) {
  const S = SPOT[kind] || SPOT.b;
  return <svg viewBox="0 0 360 236" role="group" aria-label={kind === 's' ? 'scooter की तस्वीर, हिस्से पर दबाएँ' : 'motorcycle की तस्वीर, हिस्से पर दबाएँ'} style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'manipulation' }}>
    <line x1="8" y1="222" x2="352" y2="222" stroke={F} strokeWidth="3" strokeLinecap="round" />{kind === 's' ? <Scooter /> : <Motorcycle />}
    {zones.filter(z => S[z]).map((z, i) => { const [x, y] = S[z], sel = on === z, has = n[z] > 0; return <g key={z} role="button" tabIndex={0} aria-pressed={sel} aria-label={`${i + 1}. ${names[z]}, ${n[z] || 0} parts`} onClick={() => pick(z)} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick(z))} style={{ cursor: 'pointer', outline: 'none' }}>
      <circle cx={x} cy={y} r="18" fill="transparent" />{sel && <circle cx={x} cy={y} r="16" fill="none" stroke="#0f172a" strokeWidth="2.5" />}
      <circle cx={x} cy={y} r="11.5" fill={sel ? '#0f172a' : has ? '#c8102e' : '#fff'} stroke={has || sel ? '#fff' : D} strokeWidth="1.8" /><text x={x} y={y + 4.3} textAnchor="middle" fontSize="12" fontWeight="800" fill={has || sel ? '#fff' : '#64748b'} style={{ pointerEvents: 'none' }}>{i + 1}</text></g>; })}
  </svg>;
}

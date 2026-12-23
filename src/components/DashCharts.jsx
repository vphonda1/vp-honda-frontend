// ════════════════════════════════════════════════════════════════════════════
// DashCharts.jsx — 🆕 📊 Dashboard खुलते ही दिखने वाले graph (pages/Dashboard.jsx) और ग्राहक पेज के chart
// ════════════════════════════════════════════════════════════════════════════
// सब सादे SVG / HTML से, कोई भारी library नहीं. आँकड़े वही एक request (GET /api/home) वाले, अलग से कुछ नहीं आता.
// रंग: एक चीज़ का रंग हर जगह एक ही. हर रंग के साथ नाम और संख्या लिखी रहती है.
// ════════════════════════════════════════════════════════════════════════════
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { C, chip, BLUE, ORANGE, GOOD, BAD, small, n0, money, monL, Months, None, Strip, GREY } from './DashKit';

export const SLOT = [BLUE, ORANGE, '#00b894', '#f2a600', '#ee7fac'], AMBER = '#d97706';
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);

export const Legend = ({ rows, val = n0, share = true }) => { const t = rows.reduce((s, r) => s + r.v, 0); return (
  <div style={{ marginTop: 8 }}>{rows.map(r => <div key={r.l} style={{ display: 'flex', gap: 6, alignItems: 'baseline', fontSize: 12.5, padding: '2px 0', lineHeight: 1.3 }}><i style={{ width: 9, height: 9, borderRadius: 3, background: r.c, flexShrink: 0, alignSelf: 'center' }} /><span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{r.l}</span><b style={{ whiteSpace: 'nowrap' }}>{val(r.v)}{share && t > 0 && <span style={{ color: C.sub, fontWeight: 600 }}> {pct(r.v, t)}%</span>}</b></div>)}</div>); };

/** गोला. हिस्सों के बीच सफ़ेद फाँक, बीच में कुल */
export function Donut({ rows, mid, sub, size = 104 }) {
  const l = rows.filter(r => r.v > 0), t = l.reduce((s, r) => s + r.v, 0), R = 42, L = 2 * Math.PI * R, gap = l.length > 1 ? 2.4 : 0; let at = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, margin: '2px auto 0' }}>
      <svg viewBox="0 0 104 104" role="img" aria-label={l.map(r => `${r.l} ${pct(r.v, t)}%`).join(', ')} style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)', display: 'block' }}>
        <circle cx="52" cy="52" r={R} fill="none" stroke={C.bg} strokeWidth="13" />
        {l.map(r => { const len = r.v / t * L, s = at; at += len; return <circle key={r.l} cx="52" cy="52" r={R} fill="none" stroke={r.c} strokeWidth="13" strokeDasharray={`${Math.max(1, len - gap)} ${L}`} strokeDashoffset={-s - gap / 2} />; })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', lineHeight: 1.15, padding: '0 20px' }}><b style={{ fontSize: String(mid).length > 6 ? 13 : 20 }}>{mid}</b>{sub && <span style={{ fontSize: 11, color: C.sub }}>{sub}</span>}</div>
    </div>
  );
}
/** 🎯 आधा गोला: कितना हुआ; काली लकीर = आज तक कितना होना चाहिए */
export function Gauge({ v, max, pace, mid, sub }) {
  const f = Math.min(1, max ? v / max : 0), p = Math.min(1, max ? pace / max : 0), xy = (t, r) => [60 - r * Math.cos(Math.PI * t), 58 - r * Math.sin(Math.PI * t)], arc = (t, c) => { const [x, y] = xy(t, 46); return <path d={`M14 58 A46 46 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} fill="none" stroke={c} strokeWidth="13" />; }, [a, b] = xy(p, 37), [c, d] = xy(p, 55);
  return (
    <div style={{ position: 'relative', maxWidth: 150, margin: '4px auto 0' }}>
      <svg viewBox="0 0 120 64" role="img" aria-label={`${v} में से ${max}`} style={{ width: '100%', display: 'block' }}>{arc(1, C.line)}{f > 0 && arc(f, v >= pace ? GOOD : AMBER)}{p > 0 && p < 1 && <line x1={a} y1={b} x2={c} y2={d} stroke={C.ink} strokeWidth="2" />}</svg>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, textAlign: 'center', lineHeight: 1.1 }}><b style={{ fontSize: 21 }}>{mid}</b>{sub && <span style={{ display: 'block', fontSize: 11.5, color: C.sub }}>{sub}</span>}</div>
    </div>
  );
}

/** एक chart का डिब्बा. wide = फ़ोन पर पूरी चौड़ाई, नहीं तो एक पंक्ति में दो */
export function Box({ t, r, wide, open, children }) {
  return (
    <section style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 14, padding: '10px 11px 11px', minWidth: 0, gridColumn: wide ? 'span 2' : undefined, display: 'flex', flexDirection: 'column' }}>
      <button type="button" onClick={open} disabled={!open} style={{ display: 'flex', gap: 6, alignItems: 'baseline', width: '100%', background: 'none', border: 'none', padding: 0, margin: '0 0 6px', textAlign: 'left', color: C.ink, cursor: open ? 'pointer' : 'default', font: 'inherit' }}><b style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.3 }}>{t}</b>{r && <span style={{ ...small, fontSize: 12, textAlign: 'right' }}>{r}</span>}{open && <span aria-hidden="true" style={{ color: C.blue, fontWeight: 900 }}>›</span>}</button>
      {children}
    </section>
  );
}
export const Wall = ({ children }) => <div className="vp-wall" style={{ display: 'grid', gap: 8, marginBottom: 10 }}><style>{'.vp-wall{grid-template-columns:repeat(2,minmax(0,1fr))}@media(min-width:760px){.vp-wall{grid-template-columns:repeat(4,minmax(0,1fr))}}'}</style>{children}</div>;

/** सबसे बड़े 4 अपने रंग में, बाक़ी सब एक साथ स्लेटी */
export const top5 = (rows, keep = 4) => { const l = [...rows].filter(r => r.v > 0).sort((a, b) => b.v - a.v), rest = l.slice(keep), out = l.slice(0, keep).map((r, i) => ({ ...r, c: SLOT[i] })); return rest.length ? [...out, { l: `बाक़ी ${rest.length}`, v: rest.reduce((s, r) => s + r.v, 0), c: GREY }] : out; };
const car = m => String(m || '').replace(/[-\s]*OBD\s*2B?/i, '').trim() || 'लिखा नहीं';

/** आगे क्या आ रहा है: निकल चुके / आज / 7 दिन. रंग सिर्फ़ यह बताता है कि कितनी जल्दी है */
function Coming({ s }) {
  const nav = useNavigate(), due = s.service?.due, ins = s.legal?.ins, rto = s.legal?.rto, pay = s.money?.soon, fol = s.cust?.follow, task = s.work?.tasks;
  const rows = [due && ['🔧 सर्विस', due.overdue, due.today, due.week, '/reminders?type=service'], ins && ['🛡️ बीमा', ins.overdue, ins.today ?? null, ins.week, '/reminders?type=insurance-renewal'], rto?.has && ['🚗 RTO', rto.penalty, rto.today, rto.last - (rto.today || 0), '/rto'], pay && ['💳 पैसे', pay.overdue, pay.today, pay.week, '/reminders?type=payment'], fol && ['📞 इंक्वायरी', null, fol.n, null, '/visitors'], task && ['📌 काम', task.late, task.today, task.week, '/reminders?type=call']].filter(Boolean);
  if (!rows.length) return null;
  const cell = (v, bg, fg) => <span style={{ background: v ? bg : C.soft, color: v ? fg : C.sub, borderRadius: 8, textAlign: 'center', padding: '6px 2px', fontWeight: v ? 900 : 600, fontSize: v ? 16 : 13 }}>{v === null || v === undefined ? '—' : n0(v)}</span>, g = { display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) repeat(3,minmax(0,1fr))', gap: 5, alignItems: 'center' };
  return (
    <div>
      <div style={{ ...g, ...small, fontSize: 12, fontWeight: 800, textAlign: 'center' }}><span /><span>निकल चुके</span><span>आज</span><span>7 दिन में</span></div>
      {rows.map(([l, a, b, c, to]) => <button key={l} type="button" onClick={() => nav(to)} aria-label={`${l}: निकल चुके ${a ?? 0}, आज ${b ?? 0}, 7 दिन में ${c ?? 0}`} style={{ ...g, width: '100%', background: 'none', border: 'none', padding: '3px 0', cursor: 'pointer', color: C.ink, font: 'inherit' }}><b style={{ textAlign: 'left', fontSize: 13.5 }}>{l}</b>{cell(a, '#fee2e2', '#991b1b')}{cell(b, '#ffedd5', '#9a3412')}{cell(c, '#dbeafe', '#1e40af')}</button>)}
    </div>
  );
}
function Money2({ d }) {
  const [m, setM] = useState('v');
  return <>
    <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>{[['v', 'मुनाफ़ा / घाटा'], ['b', 'कमाई और ख़र्च']].map(([k, l]) => <button key={k} type="button" aria-pressed={m === k} onClick={() => setM(k)} style={{ ...chip(m === k), padding: '5px 10px', fontSize: 12.5 }}>{l}</button>)}</div>
    {m === 'v' ? <Months data={d.months} sign h={112} series={[{ k: 'v', l: 'मुनाफ़ा', cash: true }]} on={d.label?.slice(-7)} /> : <Months data={d.months} h={104} series={[{ k: 'inc', l: 'कमाई', c: BLUE, cash: true }, { k: 'exp', l: 'ख़र्च', c: ORANGE, cash: true }]} on={d.label?.slice(-7)} />}
  </>;
}

/** 📊 पूरा ऐप एक नज़र में. s = जवाब के वे हिस्से जो इस login को दिख सकते हैं */
export default function DashCharts({ x, open }) {
  const s = x.s, { sales, service, profit, parts, money: cash, staff, cust } = s, go = k => (s[k] ? () => open(k) : null);
  const both = sales && service ? sales.months.map((m, i) => ({ k: m.k, a: m.n, b: service.months.find(z => z.k === m.k)?.n ?? service.months[i]?.n ?? 0 })) : null;
  const g = sales?.goal, goal = g ? (g.n || Math.round(g.avg)) : 0, when = profit && !profit.none ? (profit.label.includes('|') ? `${profit.count} महीने` : monL(profit.label)) : '';
  const models = sales ? top5(sales.models.map(m => ({ l: car(m.m), v: m.n }))) : [], fit = parts ? parts.total - parts.out - parts.low : 0, team = staff?.rows.filter(r => r.m) || [];
  return (
    <>
      <h2 style={{ margin: '12px 2px 8px', fontSize: 16.5, fontWeight: 900 }}>📊 पूरा ऐप एक नज़र में</h2>
      <Wall>
        {both && <Box t="🏍️ बिक्री और 🔧 सर्विस, महीने-वार" wide open={go('sales')}><Months data={both} series={[{ k: 'a', l: 'गाड़ियाँ बिकीं', c: BLUE }, { k: 'b', l: 'सर्विस हुईं', c: ORANGE }]} on={x.from?.slice(0, 7)} h={118} /></Box>}
        {!both && sales && <Box t="🏍️ बिक्री, महीने-वार" wide open={go('sales')}><Months data={sales.months} series={[{ k: 'n', l: 'गाड़ियाँ', u: 'गाड़ियाँ', c: BLUE }]} h={118} /></Box>}
        {!both && service && <Box t="🔧 सर्विस, महीने-वार" wide open={go('service')}><Months data={service.months} series={[{ k: 'n', l: 'सर्विस', u: 'सर्विस', c: BLUE }]} h={118} /></Box>}
        {profit && !profit.none && <Box t="💹 मुनाफ़ा, महीने-वार" wide open={go('profit')}><Money2 d={profit} /></Box>}
        <Box t="🔔 आगे क्या आ रहा है" r="दबाएँ, सूची खुलेगी" wide><Coming s={s} /></Box>
        {g && goal > 0 && <Box t={g.n ? '🎯 महीने का लक्ष्य' : '🎯 इस महीने'} open={go('sales')}><Gauge v={g.done} max={goal} pace={Math.round(goal / g.days * g.day)} mid={`${g.done} / ${goal}`} sub={g.n ? 'गाड़ियाँ' : 'औसत महीना'} /><div style={{ ...small, textAlign: 'center', marginTop: 8 }}>इस रफ़्तार से क़रीब <b style={{ color: C.ink }}>{g.guess}</b> बिकेंगी{g.n ? '' : '। लक्ष्य अभी नहीं लिखा'}</div></Box>}
        {models.length > 0 && <Box t="🏷️ कौन-सी गाड़ी" r={x.label} open={go('sales')}><Donut rows={models} mid={sales.n} sub="बिकीं" /><Legend rows={models} share={false} /></Box>}
        {profit && !profit.none && profit.income.length > 0 && <Box t="💰 कमाई कहाँ से" r={when} wide open={go('profit')}>{(rows => <><Strip rows={rows} h={16} /><Legend rows={rows} val={money} /></>)(top5(profit.income.map(z => ({ l: z.l, v: z.v })), 5))}<div style={{ ...small, marginTop: 6 }}>कुल {money(profit.inc)}</div></Box>}
        {profit && !profit.none && profit.spend.length > 0 && <Box t="💸 ख़र्च कहाँ" r={when} wide open={go('profit')}>{(rows => <><Strip rows={rows} h={16} /><Legend rows={rows} val={money} /></>)(top5(profit.spend.map(z => ({ l: z.l, v: z.v })), 5))}<div style={{ ...small, marginTop: 6 }}>कुल {money(profit.exp)}</div></Box>}
        {parts && parts.total > 0 && <Box t="🔩 Parts की हालत" open={go('parts')}>{(rows => <><Donut rows={rows} mid={n0(parts.total)} sub="तरह के" /><Legend rows={rows} share={false} /></>)([{ l: '✔ ठीक', v: fit, c: GOOD }, { l: '⚠ कम', v: parts.low, c: AMBER }, { l: '✖ ख़त्म', v: parts.out, c: BAD }])}</Box>}
        {cash && <Box t="💵 पैसा कैसे आया" r={x.label} open={go('money')}>{cash.in.modes.length ? (rows => <><Donut rows={rows} mid={money(rows.reduce((t, r) => t + r.v, 0))} /><Legend rows={rows} share /></>)(top5(cash.in.modes.map(z => ({ l: z.k, v: z.v })))) : <None>इस समय कोई रसीद नहीं।</None>}{cash.due.amt > 0 && <div style={{ ...small, marginTop: 8 }}>अभी लेना है <b style={{ color: '#b45309' }}>{money(cash.due.amt)}</b></div>}</Box>}
        {cust && cust.cars > 0 && <Box t="🔁 सर्विस पर लौटे?" open={go('cust')}>{(rows => <><Donut rows={rows} mid={`${pct(cust.six, cust.cars)}%`} sub="6 महीने में" /><Legend rows={rows} share={false} /></>)([{ l: '6 महीने में आए', v: cust.six, c: GOOD }, { l: 'नहीं आए', v: cust.cars - cust.six, c: GREY }])}</Box>}
        {sales?.stock && sales.stock.n > 0 && <Box t="🚚 खड़ी गाड़ियाँ" open={go('sales')}>{(rows => <><Donut rows={rows} mid={sales.stock.n} sub="स्टॉक में" /><Legend rows={rows} share={false} /></>)([{ l: '60 दिन तक', v: sales.stock.n - sales.stock.aged, c: BLUE }, { l: '60 दिन से पुरानी', v: sales.stock.aged, c: AMBER }])}</Box>}
        {team.length > 0 && <Box t="👔 कौन कितने दिन आया" r={monL(staff.key)} wide open={go('staff')}>{team.map(r => <div key={r.id} style={{ padding: '4px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}><i title={r.st === 'in' ? 'काम पर' : 'अभी नहीं'} style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 9, background: r.st === 'in' ? GOOD : GREY, marginRight: 6 }} />{r.name}</span><b>{r.m.came} / {r.m.of}</b></div><div style={{ height: 8, background: C.bg, borderRadius: 4, marginTop: 3 }}><div style={{ height: 8, borderRadius: 4, background: BLUE, width: `${Math.min(100, pct(r.m.came, r.m.of))}%` }} /></div></div>)}<div style={{ ...small, fontSize: 12, marginTop: 4 }}><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 9, background: GOOD, marginRight: 5 }} />अभी काम पर</div></Box>}
        {parts?.months.some(m => m.in || m.out) && <Box t="📦 Parts आए और लगे" r="नग में" wide open={go('parts')}><Months data={parts.months} series={[{ k: 'in', l: 'आए', c: BLUE }, { k: 'out', l: 'लगे', c: ORANGE }]} h={96} on={x.from?.slice(0, 7)} /></Box>}
      </Wall>
    </>
  );
}

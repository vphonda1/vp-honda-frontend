// ════════════════════════════════════════════════════════════════════════════
// components/Comp.jsx — 📑 "Computation of Total Income" CA के ही रूप में: हमारा हिसाब, CA ने क्या भरा, और जो नहीं दिखा 🆕   (pages/ItrPage.jsx)
// ════════════════════════════════════════════════════════════════════════════
// हिसाब utils/comp.js में. D = पढ़ी हुई ITR / Computation (utils/itrFiled.js): D.F आँकड़े, D.det किसने कितना दिया, TDS, खाते
// ════════════════════════════════════════════════════════════════════════════
import { C } from './EntryKit';
import { BAD, GOOD, Head, small } from './DashKit';
import { compOf, gap, rs } from '../utils/comp';

const th = { padding: '6px 5px', fontSize: 12, color: C.sub, textAlign: 'right', borderBottom: `2px solid ${C.line}`, whiteSpace: 'nowrap' }, td = { padding: '8px 5px', fontSize: 13.5, textAlign: 'right', borderBottom: `1px solid ${C.line}`, whiteSpace: 'nowrap', verticalAlign: 'top' }, LT = { textAlign: 'left', whiteSpace: 'normal' };
const LV = { red: ['🔴', '#b91c1c', '#fef2f2', '#fecaca'], amber: ['🟡', '#b45309', '#fffbeb', '#fde68a'], info: ['ℹ️', '#1e40af', '#eff6ff', '#bfdbfe'] };
const Row = ({ a, b, s }) => <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13.5 }}><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{a}{s && <span style={{ ...small, display: 'block', lineHeight: 1.35 }}>{s}</span>}</span><b style={{ whiteSpace: 'nowrap' }}>{b}</b></div>;

/** पाँचों हिस्से. D हो तो CA वाली रक़म सामने */
export default function Comp({ X, D }) {
  const o = compOf(X), F = D?.F, cell = v => (v === null || v === undefined ? '—' : rs(v)), sale = X.accs.length && o.once > 0;
  return <div style={{ border: `1.5px solid ${C.line}`, borderRadius: 13, padding: '11px 12px', marginTop: 10, background: '#fff' }}><b style={{ fontSize: 15.5 }}>📑 Computation: CA इसी रूप में बनाता है</b><p style={{ ...small, margin: '3px 0 6px', lineHeight: 1.5 }}>{X.y.l} की आमदनी के पाँच हिस्से। CA को जाने वाली PDF और Excel का पहला पन्ना यही है।</p>
    <table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr><th style={{ ...th, ...LT }}>आमदनी</th><th style={th}>हमारा हिसाब</th>{F && <th style={th}>CA ने भरा</th>}</tr></thead><tbody>{o.heads.map(x => <tr key={x.k}><td style={{ ...td, ...LT }}><b>{x.h}</b><span style={{ ...small, display: 'block' }}>{x.e.replace(/^Income from /i, '')}</span></td><td style={td}>{x.v === null ? <span style={{ color: '#92400e', fontWeight: 700, fontSize: 12.5 }}>{x.k === 'sal' ? 'Form 16 डालें' : 'broker से'}</span> : rs(x.v)}</td>{F && <td style={{ ...td, fontWeight: 900 }}>{cell(F[x.k])}</td>}</tr>)}
      <tr style={{ background: '#f0fdfa' }}><td style={{ ...td, ...LT, fontWeight: 900 }}>कुल आमदनी</td><td style={{ ...td, fontWeight: 900 }}>{rs(o.gti)}</td>{F && <td style={{ ...td, fontWeight: 900 }}>{cell(F.gti)}</td>}</tr></tbody></table>
    {sale && <p style={{ ...small, margin: '8px 0 0', lineHeight: 1.5 }}>बैंक में {rs(o.once)} एकमुश्त भी आए (शेयर बेचे, बीमा, सेवानिवृत्ति, refund)। ये धंधे की कमाई में नहीं गिने।</p>}
    <details style={{ marginTop: 8 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5, color: C.blue }}>धंधे, खाते और ज़मीन का ब्योरा</summary><Head>🏪 धंधे (44AD वाली table)</Head>{o.biz.map(a => <Row key={a.l} a={a.l} s={`बिक्री ${rs(a.t)}${a.t ? ` का ${a.r.toFixed(1)}%` : ''}`} b={rs(a.p)} />)}<Head right={`${o.acs.length}`}>🏦 ITR में लिखे जाने वाले खाते</Head>{o.acs.map((a, i) => <Row key={i} a={a.n} s={a.ifsc ? `${a.ifsc}${a.br ? `, ${a.br}` : ''}` : 'IFSC नहीं भरा'} b={a.no ? `…${String(a.no).slice(-4)}` : 'नंबर नहीं'} />)}{o.lands.length > 0 && <><Head>🏡 ज़मीन, मकान ख़रीदा</Head>{o.lands.map(l => <Row key={l.k} a={`रजिस्ट्री ${l.d.split('-').reverse().join('-')}`} s={`सरकारी क़ीमत ${rs(l.val)}, stamp और fee ${rs(l.duty + l.fee)}`} b={rs(l.price)} />)}</>}</details></div>;
}

/** CA की Computation में छपा ब्योरा */
export function CaDetail({ D }) {
  const d = D?.det; if (!d) return null;
  return <div style={{ border: `1px solid ${C.line}`, borderRadius: 13, padding: '10px 12px', marginTop: 10, background: '#fff' }}><b style={{ fontSize: 15 }}>📑 CA की Computation में यह लिखा है</b>{d.nat && <p style={{ ...small, margin: '3px 0 0' }}>काम: {d.nat}{d.ad ? ' · धारा 44AD (बिना खाता-बही)' : ''}</p>}
    {d.emp?.length > 0 && <><Head>🎖️ वेतन, पेंशन किसने दी</Head>{d.emp.map((e, i) => <Row key={i} a={e.n} s={e.x ? `इसमें से ${rs(e.x)} टैक्स से बाहर` : ''} b={rs(e.t)} />)}</>}
    {d.tds?.length > 0 && <><Head right={rs(d.tds.reduce((s, t) => s + t.v, 0))}>✂️ TDS किसने काटा</Head>{d.tds.map((t, i) => <Row key={i} a={t.n} s={`धारा ${t.sec}, ${t.k} बार, कुल ${rs(t.p)} पर`} b={rs(t.v)} />)}</>}
    {d.cap && <><Head>📈 शेयर बेचे</Head><Row a={`${d.cap.n || ''} सौदे`} s={`ख़रीद ${rs(d.cap.cost)}`} b={rs(d.cap.sale)} /></>}
    {d.bn > 0 && <><Head right={`${d.bn}`}>🏦 बैंक खाते जो ITR में लिखे</Head>{(d.banks || []).map((b, i) => <Row key={i} a={`${b.k || 'खाता'} …${b.l4}`} s={b.ifsc} b="✅" />)}</>}</div>;
}
/** जो CA की file में नहीं दिखा */
export function Gaps({ X, D }) {
  const N = gap(X, D); if (!N.length) return null;
  return <><Head right={`${N.length} बातें`}>🔎 ITR में क्या देखना है</Head>{N.map(n => { const [i, c, bg, bd] = LV[n.lv]; return <div key={n.t} style={{ background: bg, border: `1px solid ${bd}`, borderRadius: 11, padding: '9px 11px', marginTop: 8 }}><b style={{ color: c, fontSize: 14 }}>{i} {n.t}</b><div style={{ fontSize: 13, lineHeight: 1.55, marginTop: 2, overflowWrap: 'anywhere' }}>{n.x}</div></div>; })}<p style={{ ...small, color: N.some(n => n.lv === 'red') ? BAD : GOOD, fontWeight: 700, margin: '8px 0 0' }}>{N.some(n => n.lv === 'red') ? 'लाल वाली बातें CA से ज़रूर पूछें।' : 'कोई बड़ी कमी नहीं दिखी।'}</p></>;
}

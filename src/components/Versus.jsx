// components/Versus.jsx — 📊 हमारा हिसाब और CA का, दो पट्टियों में एक ही नाप पर 🆕   (GstCheck.jsx, pages/ItrPage.jsx)
import { C, small } from './DashKit';

const rs = n => `₹${Math.abs(Math.round(Number(n) || 0)).toLocaleString('en-IN')}`;
/** a = हमारे हिस्से [{ l: नाम, v: रक़म, c: रंग }], b = CA ने जो दिखाया, say = [रंग, वाक्य] देना हो तो */
export default function Versus({ a, b, la = 'हमारा हिसाब', lb = 'CA ने दिखाया', say }) {
  const L = a.filter(x => x.v > 0), sum = L.reduce((s, x) => s + x.v, 0), max = Math.max(sum, b, 1), d = b - sum, same = Math.abs(d) <= Math.max(5, sum * 0.0005);
  const row = (t, v, kids) => <div style={{ marginTop: 9 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5, fontWeight: 800 }}><span>{t}</span><span>{rs(v)}</span></div><div aria-hidden="true" style={{ display: 'flex', height: 22, borderRadius: 7, overflow: 'hidden', background: '#eef2f7', marginTop: 3 }}>{kids}</div></div>;
  return <div style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 13, padding: '4px 13px 12px', marginBottom: 10 }}>{row(la, sum, L.map(x => <i key={x.l} style={{ width: `${x.v / max * 100}%`, background: x.c, borderRight: '2px solid #fff' }} />))}{row(lb, b, <i style={{ width: `${b / max * 100}%`, background: '#1e1b4b' }} />)}
    {L.length > 1 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 14px', marginTop: 9 }}>{L.map(x => <span key={x.l} style={{ ...small, fontWeight: 700 }}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: x.c, marginRight: 5 }} />{x.l} {rs(x.v)}</span>)}</div>}
    <div style={{ fontSize: 13.5, fontWeight: 800, marginTop: 8, color: say ? say[0] : same ? '#166534' : d < 0 ? '#b91c1c' : '#b45309' }}>{say ? say[1] : same ? '✅ दोनों बराबर हैं' : d < 0 ? `🔴 CA ने ${rs(d)} कम दिखाया` : `🟡 CA ने ${rs(d)} ज़्यादा दिखाया`}</div></div>;
}

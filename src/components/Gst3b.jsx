// ════════════════════════════════════════════════════════════════════════════
// components/Gst3b.jsx — 📋 GSTR-3B उसी रूप में जिसमें CA भरता है: हमारा हिसाब, CA ने क्या भरा, और challan जमा हुई या नहीं 🆕   (pages/GstPage.jsx)
// ════════════════════════════════════════════════════════════════════════════
// हिसाब utils/gst3b.js में. MD = MD Automobile की file से उसकी बिक्री (utils/gstMatch.js), वही GSTIN होने से CA की 3B में दोनों साथ होते हैं.
// ════════════════════════════════════════════════════════════════════════════
import { C } from './EntryKit';
import { BAD, GOOD, Head, small } from './DashKit';
import Versus from './Versus';
import { all, chals, ofCa, own, rows } from '../utils/gst3b';
import { dmy } from '../utils/gstBase';

const n0 = v => (Number(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 }), rs = v => `${v < 0 ? '−' : ''}₹${n0(Math.abs(v))}`, th = { padding: '6px 5px', fontSize: 12, color: C.sub, textAlign: 'right', borderBottom: `2px solid ${C.line}`, whiteSpace: 'nowrap' }, td = { padding: '7px 5px', fontSize: 13, textAlign: 'right', borderBottom: `1px solid ${C.line}`, whiteSpace: 'nowrap' }, left = { textAlign: 'left', whiteSpace: 'normal', minWidth: 118 };
const T = ({ t, head, list, min = 118 }) => <><b style={{ fontSize: 13.5, display: 'block', marginTop: 12 }}>{t}</b><div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr>{head.map((x, i) => <th key={i} style={{ ...th, ...(i ? {} : left), ...(i ? {} : { minWidth: min }) }}>{x}</th>)}</tr></thead><tbody>{list.map((r, k) => <tr key={k} style={r.big ? { background: '#f0fdfa', fontWeight: 900 } : null}>{r.map((v, i) => <td key={i} style={{ ...td, ...(i ? {} : left), ...(i ? {} : { minWidth: min }) }}>{v}</td>)}</tr>)}</tbody></table></div></>, big = a => Object.assign(a, { big: 1 });
const name = (e, h) => <><b>{e}</b><span style={{ ...small, display: 'block', lineHeight: 1.3 }}>{h}</span></>;

/** हमारा हिसाब, form की tables में */
export function Form3B({ X }) {
  const o = own(X), R = rows(o), p = o.pay, tx = v => (v ? [n0(v.i), n0(v.c), n0(v.s)] : ['—', '—', '—']), short = e => /^\((.)\)|^([A-D]\(?\d?\)?)/.exec(e)?.slice(1).find(Boolean) || '';
  return <details style={{ marginTop: 14, border: `1.5px solid ${C.line}`, borderRadius: 12, padding: '10px 12px' }} open><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 15 }}>📋 GSTR-3B में यह ऐसे भरेगा</summary><p style={{ ...small, margin: '4px 0 0', lineHeight: 1.5 }}>CA जिस form में भरता है, वही tables। इसमें सिर्फ़ VP Honda के parts, सर्विस और पक्के बिल हैं, MD Automobile का इसमें जुड़ेगा।</p>
    <T t="3.1 बिक्री" head={['', 'बिना GST', 'IGST', 'CGST', 'SGST']} list={R.r31.filter(([, , t], i) => t || i === 0 || i === 2).map(([e, h, t, v]) => [name(`3.1(${short(e)})`, h), n0(t), ...tx(v)])} />
    <T t="4. ख़रीद के GST की छूट (ITC)" head={['', 'IGST', 'CGST', 'SGST']} list={R.r4.filter(([e, , v]) => !/^Not/.test(e) || all(v)).map(([e, h, v]) => (/^C/.test(e) ? big : x => x)([name(/^Not/.test(e) ? 'छूट नहीं ली' : `4 ${short(e)}`, h), ...tx(v)]))} />
    {o.no.length > 0 && <p style={{ ...small, color: '#92400e', fontWeight: 700, margin: '6px 0 0', lineHeight: 1.5 }}>⚠️ {o.no.length} बिल की छूट नहीं गिनी: {o.no.slice(0, 3).map(b => `${b.sup} ${b.no || ''}`).join(', ')}{o.no.length > 3 ? ` और ${o.no.length - 3}` : ''}। वजह "📸 पक्के बिल" में हर बिल पर लिखी है।</p>}
    <T min={44} t="6.1 भरना कितना" head={['', 'बना', 'छूट से', 'नक़द', 'छूट बची']} list={[['i', 'IGST'], ['c', 'CGST'], ['s', 'SGST']].filter(([k]) => o.a[k] || p.left[k] || k !== 'i').map(([k, l]) => [<b key="l">{l}</b>, n0(o.a[k]), n0(o.a[k] - p.cash[k]), n0(p.cash[k]), n0(p.left[k])]).concat([big(['कुल', n0(all(o.a)), n0(all(o.a) - all(p.cash)), n0(all(p.cash)), n0(all(p.left))])])} />
    <p style={{ ...small, margin: '6px 0 0', lineHeight: 1.5 }}>पिछली तिमाही की बची छूट इसमें नहीं जुड़ी, वह portal के credit ledger में दिखती है।</p></details>;
}

/** CA ने जो 3B भरी, हमारे हिसाब के सामने; और challan */
export function Check3B({ X, files, R }) {
  const ca = ofCa(files), K = chals(files, ca), o = own(X), md = R?.hasB ? { t: R.b.taxed.t, g: all(R.b.taxed), z: R.b.zero } : null; if (!ca && !K.l.length) return null;
  const line = (l, h, a, b, c) => { const d = c - a - (b || 0), no = b === undefined; return [name(l, h), n0(a), ...(md ? [no ? '—' : n0(b)] : []), n0(c), <b key="d" style={{ color: Math.abs(d) <= 2 ? GOOD : d < 0 ? BAD : '#92400e' }}>{Math.abs(d) <= 2 ? '✅' : `${d > 0 ? '+' : '−'}${n0(Math.abs(d))}`}</b>]; };
  return <div style={{ border: `1.5px solid ${C.line}`, borderRadius: 12, padding: '10px 12px', marginBottom: 10, background: '#fff' }}>
    {ca && <><b style={{ fontSize: 15 }}>📋 GSTR-3B: CA का form, table से table</b><T t="" head={['', 'VP Honda', ...(md ? ['MD'] : []), 'CA ने भरा', 'फ़र्क़']} list={[line('3.1(a) बिक्री', 'बिना GST', o.a.t, md && md.t, ca.a.t), line('उस पर GST', 'IGST + CGST + SGST', all(o.a), md && md.g, all(ca.a)), ...(o.c || ca.c || md?.z ? [line('3.1(c)', '0% वाली बिक्री', o.c, md && md.z, ca.c)] : []), line('4(C) छूट', 'पक्के बिलों का GST', all(o.itc), md ? undefined : 0, all(ca.net)), [name('6.1 नक़द', 'CA के मुताबिक़ जमा होना था'), '—', ...(md ? ['—'] : []), n0(all(ca.pay.cash)), ca.late ? `late fee ${n0(ca.late)}` : '']]} />
      {!md && <p style={{ ...small, margin: '6px 0 0', lineHeight: 1.5 }}>फ़र्क़ में MD Automobile का हिस्सा भी है। उसकी file डालते ही अलग दिखेगा।</p>}
      {all(ca.net) > 0 && !X.P.list.length && <p style={{ ...small, color: '#92400e', fontWeight: 700, margin: '6px 0 0', lineHeight: 1.5 }}>⚠️ CA ने {rs(all(ca.net))} की छूट ली है, पर इस तिमाही का एक भी पक्का बिल यहाँ नहीं है। CA से पूछें कि छूट किन बिलों पर ली।</p>}</>}
    {(K.l.length > 0 || K.need > 0) && <><Head right={K.need !== null ? `चाहिए ${rs(K.need)}` : ''}>💳 GST जमा हुआ या नहीं</Head>{K.l.map(x => <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13.5 }}><span style={{ minWidth: 0 }}><b>{dmy(x.d)} की challan</b><span style={{ ...small, display: 'block' }}>CPIN …{String(x.cpin).slice(-6)} · CGST {rs(x.c)} + SGST {rs(x.s)}{x.i ? ` + IGST ${rs(x.i)}` : ''}</span></span><span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{rs(x.tot)}</b><span style={{ display: 'block', fontSize: 12.5, fontWeight: 800, color: x.paid ? GOOD : BAD }}>{x.paid ? `✅ जमा${x.on ? ` ${dmy(x.on)}` : ''}` : '⚠️ जमा का सबूत नहीं'}</span></span></div>)}
      {K.need !== null && K.l.length > 0 && <Versus a={[{ l: 'जमा हुई', v: K.paid, c: '#15803d' }, { l: 'बनी, सबूत नहीं', v: K.made - K.paid, c: '#f59e0b' }]} b={K.need} la="challan" lb="3B के मुताबिक़" say={K.paid + 1 >= K.need ? [GOOD, `✅ जितना चाहिए उतना जमा${K.paid - K.need > 1 ? `, ${rs(K.paid - K.need)} portal के cash ledger में बचेगा` : ''}`] : [BAD, `⚠️ ${rs(K.need - K.paid)} जमा होने का सबूत नहीं है`]} />}
      {K.l.some(x => !x.paid) && <p style={{ ...small, color: '#92400e', fontWeight: 700, margin: '6px 0 0', lineHeight: 1.5 }}>यह file सिर्फ़ बनी हुई challan की है ("Paid Challan Information" ख़ाली है)। पैसा भरने के बाद portal से वही challan दोबारा उतारें, उस पर CIN और BRN आ जाता है।</p>}
      {!K.l.length && <p style={{ ...small, margin: '4px 0 0' }}>CA के मुताबिक़ {rs(K.need)} नक़द जमा होना था। ऊपर "GST जमा की challan" में उसकी PDF डालें।</p>}</>}</div>;
}

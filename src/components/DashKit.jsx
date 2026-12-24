// ════════════════════════════════════════════════════════════════════════════
// DashKit.jsx — 🆕 एक ही Dashboard के छोटे हिस्से (pages/Dashboard.jsx, components/PnlBook.jsx)
// ग्राफ़ सादे HTML से बनते हैं (कोई भारी library नहीं) — पन्ना फ़ोन पर तुरंत खुले.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { C, btn, card, chip, fld, fmt } from './EntryKit';

export const BLUE = '#2a78d6', ORANGE = '#eb6834', GOOD = '#15803d', BAD = '#c62828';
export const small = { fontSize: 12.5, color: C.sub };
export const n0 = v => Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 });
/** ₹1.24 लाख — बड़ी रक़म छोटी जगह में; पूरी रक़म title में */
export const money = v => {
  const a = Math.abs(Number(v) || 0), s = v < 0 ? '−' : '', f = (x, u) => `${s}₹${x.toFixed(2).replace(/\.?0+$/, '')} ${u}`;
  return a >= 1e7 ? f(a / 1e7, 'करोड़') : a >= 1e5 ? f(a / 1e5, 'लाख') : `${s}₹${Math.round(a).toLocaleString('en-IN')}`;
};
const MS = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
const ML = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
export const monS = k => MS[+k.slice(5, 7) - 1];
export const monL = k => (/^\d{4}-\d\d/.test(k || '') ? `${ML[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}` : '');
export const tel = p => { const d = String(p || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d : ''; };

/** ▲ 3 / ▼ 2 — पिछली अवधि से */
export function Delta({ now, prev, cash, was }) {
  if (prev === null || prev === undefined || (!now && !prev)) return null;
  const d = (now || 0) - prev;
  if (!d) return <span style={{ ...small, fontWeight: 700 }}>बराबर</span>;
  return <span style={{ fontSize: 12.5, fontWeight: 800, color: d > 0 ? GOOD : BAD }}>{d > 0 ? '▲' : '▼'} {cash ? money(Math.abs(d)) : n0(Math.abs(d))} {d > 0 ? 'ज़्यादा' : 'कम'}{was && <span style={{ ...small, fontWeight: 600 }}> (तब {cash ? money(prev) : n0(prev)})</span>}</span>;
}

export const Grid = ({ min = 104, children }) => <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(${min}px,1fr))`, gap: 8, marginBottom: 12 }}>{children}</div>;
export function Stat({ l, v, sub, to, tone, onClick }) {
  const nav = useNavigate(), go = onClick || (to ? () => nav(to) : null), T = go ? 'button' : 'div';
  return (
    <T {...(go ? { type: 'button', onClick: go } : {})} style={{ background: C.soft, border: `1px solid ${C.line}`, borderLeft: tone ? `4px solid ${tone}` : `1px solid ${C.line}`, borderRadius: 11, padding: '8px 10px', textAlign: 'left', color: C.ink, cursor: go ? 'pointer' : 'default', minWidth: 0, font: 'inherit', display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, color: C.sub, lineHeight: 1.3 }}>{l}</div>
      <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{v}</div>
      {sub && <div style={{ fontSize: 12, color: C.sub, lineHeight: 1.35 }}>{sub}</div>}
    </T>
  );
}
export const Head = ({ children, right }) => <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, margin: '14px 0 6px' }}><h3 style={{ margin: 0, fontSize: 15, fontWeight: 900 }}>{children}</h3>{right && <span style={{ ...small, textAlign: 'right' }}>{right}</span>}</div>;
export const None = ({ children }) => <p style={{ ...small, margin: '6px 0' }}>{children}</p>;

/**
 * महीने-वार खंभे. series: [{ k:'n', l:'गाड़ियाँ', c, cash }] — एक या दो (एक ही पैमाना).
 * sign = true → शून्य से ऊपर मुनाफ़ा, नीचे घाटा. महीने पर दबाने से नीचे पूरा आँकड़ा.
 */
export function Months({ data, series, on: want, sign, note, h = 104, onPick }) {
  const last = data.at(-1)?.k, [on, setOn] = useState(null), cur = data.find(d => d.k === (on || want)) || data.at(-1);
  if (!data.length || !data.some(d => series.some(s => d[s.k]))) return <None>अभी इसका कोई महीना दर्ज नहीं।</None>;
  const all = data.flatMap(d => series.map(s => d[s.k] || 0)), max = Math.max(1, ...all), min = sign ? Math.min(0, ...all) : 0, span = max - min, up = max / span * h, one = series.length === 1, S = one ? series[0] : null;
  const show = (s, v) => (s.cash ? money(v) : n0(v)), tip = d => `${monL(d.k)}: ${series.map(s => `${one ? '' : `${s.l} `}${show(s, d[s.k] || 0)}${one && s.u ? ` ${s.u}` : ''}`).join(' · ')}`;
  const label = d => one && !S.cash && (data.length <= 12);
  return (
    <div>
      <div style={{ display: 'flex', gap: '2px 12px', alignItems: 'center', flexWrap: 'wrap', fontSize: 13, fontWeight: 700, marginBottom: 4, position: 'sticky', left: 0, width: 'fit-content', maxWidth: 'min(100%, 76vw, 340px)' }}>
        {!one && series.map(s => <span key={s.k}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: s.c, marginRight: 5 }} />{s.l}</span>)}
        <span aria-live="polite">{tip(cur)}{note ? note(cur) : ''}</span>
      </div>
      <div style={{ display: 'flex', gap: 3, alignItems: 'stretch', borderBottom: sign ? 'none' : `1px solid ${C.line}` }}>
        {data.map(d => { const act = d.k === cur.k; return (
          <button key={d.k} type="button" aria-label={tip(d)} aria-pressed={act} onClick={() => { setOn(d.k); onPick?.(d.k); }} onMouseEnter={() => setOn(d.k)}
            style={{ flex: 1, minWidth: 0, height: h + (label(d) ? 16 : 4), padding: 0, border: 'none', background: act ? C.bg : 'none', borderRadius: '6px 6px 0 0', cursor: 'pointer', position: 'relative', font: 'inherit' }}>
            {sign && <i style={{ position: 'absolute', left: 0, right: 0, bottom: h - up, height: 1, background: '#94a3b8' }} />}
            <span style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'center', gap: 2, alignItems: 'flex-end' }}>
              {series.map(s => { const v = d[s.k] || 0, px = v ? Math.max(2, Math.abs(v) / span * h) : 0, neg = v < 0; return (
                <span key={s.k} style={{ width: one ? '72%' : '42%', maxWidth: 26, position: 'relative', height: '100%' }}>
                  <span style={{ position: 'absolute', left: 0, right: 0, height: px, ...(neg ? { bottom: h - up - px, borderRadius: '0 0 4px 4px' } : { bottom: sign ? h - up : 0, borderRadius: '4px 4px 0 0' }), background: sign ? (neg ? BAD : GOOD) : s.c, opacity: act || !one ? 1 : .72 }} />
                  {label(d) && v > 0 && <span style={{ position: 'absolute', left: -6, right: -6, bottom: px + 1, fontSize: 11, color: C.sub, fontWeight: act ? 900 : 600, textAlign: 'center' }}>{n0(v)}</span>}
                </span>); })}
            </span>
          </button>); })}
      </div>
      <div style={{ display: 'flex', gap: 3 }}>{data.map((d, i) => <span key={d.k} style={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 10.5, color: d.k === cur.k ? C.ink : C.sub, fontWeight: d.k === cur.k ? 900 : 600, overflow: 'hidden' }}>{data.length > 12 && i % 2 ? '' : monS(d.k)}{(i === 0 || d.k.endsWith('-01')) && <span style={{ display: 'block', fontSize: 10 }}>{d.k.slice(0, 4)}</span>}</span>)}</div>
      {last && null}
    </div>
  );
}
/** नाम + लंबाई. एक ही रंग; रक़म/गिनती हमेशा लिखी हुई */
export function Bars({ rows, color = BLUE, val = n0 }) {
  const max = Math.max(1, ...rows.map(r => Math.abs(r.v)));
  return <div>{rows.map((r, i) => (
    <div key={r.l + i} style={{ padding: '5px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5 }}><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{r.l}{r.s && <span style={small}> · {r.s}</span>}</span><b style={{ whiteSpace: 'nowrap' }}>{val(r.v)}</b></div>
      <div style={{ height: 8, background: C.bg, borderRadius: 4, marginTop: 3 }}><div style={{ height: 8, borderRadius: 4, background: r.c || color, width: `${Math.max(1.5, Math.abs(r.v) / max * 100)}%` }} /></div>
    </div>))}</div>;
}

export const GREY = '#94a3b8';
/** बटन के अंदर का छोटा graph: 12 महीने, आख़िरी गहरा */
export function Spark({ data, sign, color = BLUE, h = 30 }) {
  const v = data.map(x => Number(x) || 0); if (!v.some(Boolean)) return null;
  const max = Math.max(0, ...v), min = sign ? Math.min(0, ...v) : 0, span = max - min || 1, w = 100 / v.length, y0 = max / span * h;
  return (
    <svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', width: '100%', height: h, marginTop: 6 }}>
      {v.map((x, i) => { const t = Math.max(x ? 1.5 : .8, Math.abs(x) / span * h); return <rect key={i} x={i * w + w * .14} width={w * .72} y={x < 0 ? y0 : y0 - t} height={t} rx=".8" fill={sign ? (x < 0 ? BAD : GOOD) : x ? color : C.line} opacity={i === v.length - 1 ? 1 : .55} />; })}
    </svg>
  );
}
/** एक पट्टी में हिस्से (पूरा = सब जोड़कर) */
export function Strip({ rows, h = 10 }) {
  const t = rows.reduce((s, r) => s + r.v, 0); if (!t) return null;
  return <div aria-hidden="true" style={{ display: 'flex', gap: 2, height: h, marginTop: 8 }}>{rows.filter(r => r.v > 0).map(r => <span key={r.l} style={{ flex: `${r.v} 0 0`, minWidth: 3, background: r.c, borderRadius: 3 }} />)}</div>;
}

/** एक पंक्ति: नाम, नीचे ब्योरा, दाईं तरफ़ आँकड़ा, 📞 */
export function Line({ name, sub, right, tone, phone, to, onClick }) {
  const nav = useNavigate(), go = onClick || (to ? () => nav(to) : null), p = tel(phone);
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '8px 0', fontSize: 14 }}>
      <div onClick={go || undefined} role={go ? 'button' : undefined} tabIndex={go ? 0 : undefined} onKeyDown={go ? e => { if (e.key === 'Enter') go(); } : undefined} style={{ flex: 1, minWidth: 0, cursor: go ? 'pointer' : 'default' }}>
        <div style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{name}</div>{sub && <div style={{ ...small, overflowWrap: 'anywhere' }}>{sub}</div>}
      </div>
      {right !== undefined && right !== '' && <div style={{ fontWeight: 800, textAlign: 'right', fontSize: 13.5, color: tone || C.ink, maxWidth: '44%' }}>{right}</div>}
      {p && <a href={`tel:${p}`} aria-label={`${name} को फ़ोन करें`} style={{ ...btn('#fff', GOOD, '#bbf7d0'), padding: '6px 9px', textDecoration: 'none', flexShrink: 0 }}>📞</a>}
    </div>
  );
}
export const leftText = n => (n === null || n === undefined ? '' : n === 0 ? 'आज' : n === 1 ? 'कल' : n > 0 ? `${n} दिन बाद` : `${-n} दिन निकले`);

/** 📋 पूरी सूची — उसी जगह खुलती है (सहायक वाली ही रिपोर्ट) */
export function FullList({ type, range, status = '', label = '📋 पूरी सूची' }) {
  const [on, setOn] = useState(false), [d, setD] = useState(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [n, setN] = useState(20);
  useEffect(() => { setD(null); setN(20); }, [range]);
  useEffect(() => {
    if (!on || d) return undefined;
    let live = true; setErr('');
    apiFetch(`/api/home/list?type=${type}&range=${range}&status=${status}`).then(x => live && setD(x)).catch(e => live && setErr(e.message));
    return () => { live = false; };
  }, [on, d, type, range, status]);
  const rows = (d?.rows || []).filter(r => !q || `${r.name} ${r.sub} ${r.phone || ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <button type="button" aria-expanded={on} onClick={() => setOn(!on)} style={chip(on)}>{label}</button>
      {on && <div style={{ order: 9, flexBasis: '100%', border: `1px solid ${C.line}`, borderRadius: 11, padding: 10, background: '#fff' }}>
        {err && <None>⚠️ {err}</None>}{!d && !err && <None>सूची आ रही है…</None>}
        {d && <>
          <div style={{ fontWeight: 900, fontSize: 14.5 }}>{d.title}</div><div style={small}>{d.say}</div>{d.note && <div style={{ ...small, marginTop: 2 }}>{d.note}</div>}
          {d.rows.length > 8 && <input value={q} onChange={e => { setQ(e.target.value); setN(20); }} placeholder="🔎 नाम, गाड़ी या फ़ोन" aria-label="सूची में खोजें" style={{ ...fld, margin: '8px 0 4px' }} />}
          {rows.slice(0, n).map((r, i) => <Line key={i} name={r.name} sub={r.sub} right={r.right} phone={r.phone} to={r.link} />)}
          {!rows.length && <None>इसमें अभी कोई नाम नहीं।</None>}
          {rows.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 6 }}>और {rows.length - n} दिखाएँ</button>}
          {d.total > d.rows.length && <None>यहाँ पहले {d.rows.length} हैं, कुल {n0(d.total)}। पूरी सूची के लिए ⬇️ Excel।</None>}
        </>}
      </div>}
    </>
  );
}
/** ⬇️ Excel में खुलने वाली CSV */
export function Sheet({ what, range, name, label = 'Excel' }) {
  const [st, setSt] = useState('');
  const go = async () => {
    setSt('…');
    try {
      const { rows } = await apiFetch(`/api/home/sheet?what=${what}&range=${range}`);
      if (!rows.length) { setSt('इस समय में कुछ नहीं'); setTimeout(() => setSt(''), 2500); return; }
      const keys = Object.keys(rows[0]), q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : /^[=+@]/.test(s) ? `'${s}` : s; };
      const url = URL.createObjectURL(new Blob([`\ufeff${[keys.join(','), ...rows.map(r => keys.map(k => q(r[k])).join(','))].join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = `VPHonda_${name || what}_${range}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      setSt('✅ उतर गई'); setTimeout(() => setSt(''), 2500);
    } catch (e) { setSt(`⚠️ ${e.message}`); setTimeout(() => setSt(''), 4000); }
  };
  return <button type="button" onClick={go} disabled={st === '…'} style={chip(false)}>{st && st !== '…' ? st : `⬇️ ${label}${st}`}</button>;
}
export const Acts = ({ children }) => <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 12 }}>{children}</div>;
export function Go({ to, children }) { const nav = useNavigate(); return <button type="button" onClick={() => nav(to)} style={{ ...btn(C.navy), padding: '8px 12px', fontSize: 13 }}>{children}</button>; }

/** 🗓️ महीने का हर दिन एक ख़ाना — रंग और अक्षर दोनों से पहचान (हाज़िरी डैशबोर्ड वाले ही रंग) */
export const DAYS = { p: ['आए', '✓', '#dcfce7', '#166534'], l: ['देर से', 'L', '#ffedd5', '#c2410c'], h: ['आधा दिन', '½', '#fef9c3', '#854d0e'], v: ['मंज़ूर छुट्टी', 'छु', '#fce7f3', '#9d174d'], a: ['नहीं आए', '✕', '#fee2e2', '#b91c1c'], s: ['रविवार', 'र', '#e0e7ff', '#3730a3'], '.': ['अभी नहीं आए', '…', '#f1f5f9', '#475569'] };
export function DayStrip({ m }) {
  if (!m) return <None>इस महीने की हाज़िरी दर्ज नहीं।</None>;
  return <div role="img" aria-label={`${m.came} दिन आए, ${m.off} छुट्टी, ${m.late} बार देर से`} style={{ display: 'grid', gridTemplateColumns: 'repeat(16,1fr)', gap: 2, marginTop: 5 }}>
    {[...m.days].map((c, i) => { const [t, s, bg, fg] = DAYS[c] || DAYS['.']; return <span key={i} title={`${m.from + i} तारीख़: ${t}`} style={{ background: bg, color: fg, borderRadius: 4, fontSize: 10.5, fontWeight: 800, textAlign: 'center', lineHeight: '14px', padding: '1px 0 2px', minWidth: 0 }}><span style={{ display: 'block', fontSize: 9, opacity: .75, lineHeight: '10px' }}>{m.from + i}</span>{s}</span>; })}
  </div>;
}
export const DayKey = () => <div style={{ display: 'flex', gap: '3px 10px', flexWrap: 'wrap', marginTop: 6 }}>{Object.entries(DAYS).filter(([k]) => k !== '.').map(([k, [t, s, bg, fg]]) => <span key={k} style={{ fontSize: 12, color: C.sub }}><b style={{ background: bg, color: fg, borderRadius: 4, padding: '0 5px', marginRight: 4 }}>{s}</b>{t}</span>)}</div>;
export { C, btn, card, chip, fld, fmt };

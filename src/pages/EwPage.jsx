// ════════════════════════════════════════════════════════════════════════════
// pages/EwPage.jsx — 🛡️ EW (Extended Warranty) 🆕   route: /ew   ?tab=fill|wait|twin|cmp|all   ?q=नाम
// ════════════════════════════════════════════════════════════════════════════
// Excel की "EW 25" sheet, सुराना का Statement और जिन ग्राहकों से EW का पैसा लिया: तीनों एक जगह मिलाकर.
//   '' हर महीने कितनी आईं · fill जिस policy पर नाम नहीं · wait पैसा लिया पर policy नहीं आई · twin एक ग्राहक पर दो · cmp सुराना से फ़र्क़ · all हर policy
// स्टाफ़ ख़ाली नाम भर सकता है; भरा हुआ नाम, रक़म और सुराना का मिलान सिर्फ़ मालिक. हिसाब: backend utils/ewBook.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { Page, topBtn, Err, CopyBtn } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, n0, Stat, Months, None, monL, BLUE, ORANGE, GOOD, BAD } from '../components/DashKit';
import { Donut, Legend, SLOT, AMBER } from '../components/DashCharts';
import BottomSheet from '../components/BottomSheet';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const H = { fontSize: 16, fontWeight: 900, margin: '0 0 8px' }, act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5, textDecoration: 'none' }, inr = v => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, sum = (l, f) => l.reduce((t, x) => t + (f(x) || 0), 0), dd = d => (d ? d.split('-').reverse().join('-') : ''), dn = d => Date.parse(d) / 864e5;
const PLAN = p => (p === 3 ? '3 साल वाली' : '1 साल वाली'), ST = { hand: ['✅ नाम पक्का', GOOD], name: ['✅ नाम मिला', GOOD], sug: ['📝 सुझाव है', AMBER], none: ['❓ ग्राहक नहीं मिला', BAD], twin: ['👯 दोहरी', BAD], zero: ['रक़म शून्य', C.sub] };
/** policy नंबर: आख़िरी 5 अंक मोटे, काग़ज़ से मिलाने में आसान */
const No = ({ v }) => <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}><span style={{ color: C.sub, fontWeight: 500 }}>{String(v || '').slice(0, -5)}</span><b>{String(v || '').slice(-5)}</b></span>;
const Sec = ({ t, r, tone, children }) => <section style={{ ...card, minWidth: 0, ...(tone ? { borderLeft: `4px solid ${tone}` } : {}) }}>{t && <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}><h2 style={H}>{t}</h2>{r && <span style={{ ...small, textAlign: 'right' }}>{r}</span>}</div>}{children}</section>;
const carT = c => [c.m, c.ch && `chassis ${c.ch}`, c.d && `बिकी ${fmt(c.d)}`].filter(Boolean).join(' · ');

export default function EwPage() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [sync, setSync] = useState(false), [one, setOne] = useState(null), [say, setSay] = useState(null), [f, setF] = useState({ q: sp.get('q') || '', st: '', m: '' }), tried = useRef(false), bar = useRef(null);
  const load = useCallback(() => apiFetch('/api/ew').then(x => { setD(x); setErr(''); return x; }).catch(e => { setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); return null; }), []);
  useEffect(() => { load(); }, [load]);
  useFresh(load);
  // सुराना का नया Statement आया हो तो उसकी policies एक बार यहाँ भी ले आओ (मालिक)
  useEffect(() => { if (!d?.stale || tried.current) return; tried.current = true; setSync(true); import('../utils/suranaStore').then(async S => { if (await S.pushEw(await S.open())) await load(); }).catch(() => {}).finally(() => setSync(false)); }, [d, load]);
  const by = useMemo(() => new Map((d?.list || []).map(p => [p.id, p])), [d]), real = useMemo(() => (d?.list || []).filter(p => p.st !== 'zero'), [d]);
  if (!d) return <Page icon="🛡️" title="EW (Extended Warranty)" color="#1d4ed8"><Err>{err}</Err>{!err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ EW का हिसाब आ रहा है…</section>}</Page>;

  const own = d.owner, fill = real.filter(p => p.st === 'sug' || p.st === 'none'), odd = own ? issues(d, real, by) : [], TABS = [['', '🏠 सब एक जगह'], ['fill', '📝 नाम भरना है', fill.length], ['wait', '⏳ policy आनी है', d.wait.length], ...(own ? [['twin', '👯 दोहरी', d.twins.length], ['cmp', '⚖️ सुराना से मिलान', odd.length]] : []), ['all', '📋 हर policy']], want = sp.get('tab') || (sp.get('q') ? 'all' : ''), tab = TABS.some(t => t[0] === want) ? want : '';
  const go = (t, o = {}) => { setSp(t ? { tab: t } : {}, { replace: true }); setF({ q: '', st: '', m: '', ...o }); setMsg(''); requestAnimationFrame(() => bar.current?.scrollIntoView({ block: 'start' })); };
  const save = async (list, ok) => { setErr(''); try { await apiPost('/api/ew/allot', { list }); setOne(null); await load(); setMsg(ok); return true; } catch (e) { setErr(e.message); return false; } };
  const P = { d, own, real, by, go, save, setOne, setSay, nav, load, setErr, setMsg, fill, odd };
  return (<>
    <Page icon="🛡️" title="EW (Extended Warranty)" color="#1d4ed8" max={1080} sub={d.has ? `${n0(real.length)} policy · Excel ${d.xlAt ? fmt(d.xlAt) : 'नहीं आई'}${own ? ` · सुराना का Statement ${d.to ? `${fmt(d.to)} तक` : 'नहीं आया'}` : ''}` : 'Excel की "EW 25" sheet से'}
      right={d.has && <>{own && <button type="button" onClick={() => nav('/data-import')} style={{ ...topBtn, background: '#16a34a' }}>📥 Excel डालें</button>}<button type="button" onClick={() => excel(d, real, own).then(setMsg).catch(e => setErr(e.message))} style={topBtn}>⬇️ Excel</button>{own && <button type="button" onClick={() => nav('/surana?tab=ew')} style={topBtn}>🤝 सुराना पोर्टल</button>}</>}>
      <Err>{err}</Err>{msg && <div role="status" style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontWeight: 800 }}>{msg}</div>}{sync && <div style={{ ...card, color: C.sub }}>⏳ सुराना के Statement से मिलान हो रहा है…</div>}
      {!d.has ? <Sec t="अभी EW की sheet नहीं आई"><div style={{ fontSize: 15, lineHeight: 1.6 }}>इंपोर्ट केंद्र में अपनी <b>Veh_Details.xlsm</b> चुनें और <b>"🛡️ EW (EW 25)"</b> पर टिक रहने दें। नाम, महीने और सुराना से मिलान अपने-आप बन जाएगा।</div>{own ? <button type="button" onClick={() => nav('/data-import')} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16, marginTop: 10 }}>📥 इंपोर्ट केंद्र खोलें</button> : <None>यह काम मालिक करेंगे।</None>}</Sec> : <>
        <div ref={bar} style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 6, marginRight: 52, scrollMarginTop: 64 }}>{TABS.map(([k, t, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => go(k)} style={{ ...chip(tab === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{t}{n ? ` ${n}` : ''}</button>)}</div>
        {tab === '' && <Home {...P} />}{tab === 'fill' && <Fill {...P} />}{tab === 'wait' && <Wait {...P} />}{tab === 'twin' && <Twin {...P} />}{tab === 'cmp' && <Cmp {...P} />}{tab === 'all' && <All {...P} f={f} setF={setF} />}
      </>}
    </Page>
    {one && <OneSheet p={by.get(one)} {...P} close={() => setOne(null)} />}{say && <SaySheet {...say} close={() => setSay(null)} />}
  </>);
}

/** सुराना और sheet में जो-जो नहीं मिलता, हर एक के साथ क्या करना है */
function issues(d, real, by) {
  const o = [], add = (k, who, t, why, fix, x = {}) => o.push({ k, who, t, why, fix, ...x });
  for (const p of d.list) {
    (p.err || []).forEach(e => add('sheet', 'me', `sheet की पंक्ति ${p.row || '?'} में ग़लत नंबर`, e, `उस पंक्ति में नंबर ${p.no}${p.sName ? ` और नाम ${p.sName}` : ''} लिखें।`, { p }));
    if (p.cmp === 'noX') add('miss', 'me', `${fmt(p.d)}: यह policy आपकी sheet में नहीं है`, `सुराना ने ${p.sName || 'बिना नाम के'} ${inr(p.amt)} की policy लगाई है।`, `"EW 25" sheet में जोड़ें: ${dd(p.d)}, ${p.no}, ${p.sName || ''}, ${p.amt}`, { p });
    if (p.cmp === 'noS') add('noS', 'sur', `${fmt(p.d)}: यह policy सुराना के Statement में नहीं है`, `आपकी sheet में ${p.c?.n || p.name || 'बिना नाम'} के लिए ${inr(p.amt)} चढ़ी है।`, 'सुराना से पूछें, या sheet में नंबर जाँचें।', { p });
    if (p.cmp === 'amt') add('amt', 'sur', `${fmt(p.d)}: रक़म अलग है`, `sheet में ${inr(p.xAmt || p.amt)}, सुराना के Statement में ${inr(p.sAmt || p.amt)}।`, 'bill देखकर सही रक़म रखें।', { p });
    if (p.cmp === 'date') add('date', 'me', `तारीख़ अलग है: ${p.c?.n || p.name || p.sName || ''}`, `sheet में ${fmt(p.xD || p.d)}, सुराना के Statement में ${fmt(p.sD || p.d)}।`, `sheet में ${dd(p.sD || p.d)} कर दें।`, { p });
    if (p.off) add('name', 'me', `${fmt(p.d)}: नाम अलग लिखे हैं`, `sheet में ${p.name}, सुराना के Statement में ${p.sName}।`, 'policy का काग़ज़ देखकर सही नाम रखें।', { p });
  }
  for (const m of d.months) if (m.sum !== null && m.x > 0 && m.sum !== Math.max(m.x, m.s)) add('sum', 'me', `${monL(m.m)}: sheet के नीचे वाला जोड़ ग़लत`, `महीने वाली तालिका में ${m.sum} लिखी हैं, असल में ${Math.max(m.x, m.s)} policy हैं${m.s > m.x ? ` (${m.s - m.x} sheet में चढ़ी ही नहीं)` : ''}।`, `QTY में ${Math.max(m.x, m.s)} करें।`);
  for (const m of d.months) if (m.short > 0) add('disc', 'sur', `${monL(m.m)}: ${m.short} policy की छूट नहीं आई`, `${m.s} policy लगीं, छूट ${m.disc || 0} की मिली।`, `सुराना से ${inr(m.short * d.rate)} माँगें।`, { v: m.short * d.rate, m: m.m, got: m.disc || 0, say: `${monL(m.m)}: ${m.s} EW policy थीं, discount ${m.disc || 0} का मिला, ${m.short} का बाक़ी (${inr(m.short * d.rate)})` });
  if (d.noEw.length > 20) add('noew', 'me', `${d.noEw.length} ग्राहकों की बिक्री में EW का पैसा नहीं लिखा`, 'policy मिल गई, पर बिक्री में "1 EW" वाला ख़ाना ख़ाली है। शायद cost_detl sheet अभी नहीं आई।', 'इंपोर्ट केंद्र से "गाड़ी बिक्री + ग्राहक (cost_detl)" एक बार डालें।');
  else for (const id of d.noEw) { const p = by.get(id); if (p) add('noew', 'me', `${p.c.n} के खाते में EW का पैसा नहीं लिखा`, `policy ${fmt(p.d)} को आई (${inr(p.amt)}), पर बिक्री में "1 EW" वाला ख़ाना ख़ाली है।`, 'नीचे दबाएँ तो ऐप में लिख जाएगा। Excel की cost_detl sheet में भी भर दें।', { p, noew: true }); }
  return o;
}

// ══════════════ 🏠 सब एक जगह ═══════════════════════════════════════════════
function Home({ d, own, real, go, fill, odd }) {
  const sure = real.filter(p => p.st === 'hand' || p.st === 'name').length, sug = fill.filter(p => p.st === 'sug').length, none = fill.length - sug, M = d.months, data = M.map(m => ({ k: m.m, a: Math.max(m.x, m.s), b: m.c })), td = { padding: '7px 6px', borderTop: `1px solid ${C.line}`, textAlign: 'right', fontSize: 13, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }, th = { ...td, borderTop: 'none', fontSize: 12, color: C.sub, fontWeight: 800, whiteSpace: 'normal', verticalAlign: 'bottom' }, bad = on => (on ? { color: BAD, fontWeight: 900 } : {});
  const rows = [sure && { l: 'नाम पक्का', v: sure, c: SLOT[0] }, sug && { l: 'सुझाव है, देखना है', v: sug, c: SLOT[1] }, d.twins.length && { l: 'दोहरी', v: d.twins.length, c: SLOT[3] }, none && { l: 'ग्राहक नहीं मिला', v: none, c: '#94a3b8' }].filter(Boolean), twinV = sum(d.twins, t => d.list.find(p => p.id === t.bad)?.amt), late = d.wait.filter(w => w.days > 10);
  const todo = [fill.length && ['📝', `${fill.length} policy पर ग्राहक का नाम भरना है`, 'दिन के हिसाब से सुझाव तैयार हैं, देखकर एक दबाव में पक्का करें', 'fill', AMBER], d.wait.length && ['⏳', `${d.wait.length} ग्राहकों से EW का पैसा लिया, policy आनी है`, late.length ? `${late.length} को 10 दिन से ज़्यादा हो गए` : 'सब नई बिक्री हैं', 'wait', late.length ? BAD : AMBER], own && d.twins.length && ['👯', `${d.twins.length} ग्राहकों पर दो-दो policy लगी हैं`, `सुराना से ${inr(twinV)} वापस माँगने हैं`, 'twin', BAD], own && odd.length && ['⚖️', `${odd.length} जगह sheet और सुराना का हिसाब नहीं मिलता`, 'हर एक के साथ लिखा है कि क्या सुधारना है', 'cmp', BAD]].filter(Boolean);
  const Cell = ({ m, tot }) => <tr onClick={tot ? undefined : () => go('all', { m: m.m })} style={{ cursor: tot ? 'default' : 'pointer', ...(tot ? { background: C.soft, fontWeight: 900 } : {}) }}>
    <td style={{ ...td, textAlign: 'left', fontWeight: 800 }}>{tot ? 'कुल' : <button type="button" onClick={e => { e.stopPropagation(); go('all', { m: m.m }); }} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 800, color: C.blue, cursor: 'pointer' }}>{monL(m.m)}</button>}</td>
    <td style={{ ...td, ...bad(!tot && m.s > 0 && m.x !== m.s && d.to >= `${m.m}-28`) }}>{m.x || '—'}</td>{own && <><td style={{ ...td, ...bad(!tot && m.sum !== null && m.x > 0 && m.sum !== Math.max(m.x, m.s)) }}>{m.sum ?? '—'}</td><td style={td}>{m.s || (d.to && m.m >= d.to.slice(0, 7) ? 'आना है' : '—')}</td></>}<td style={td}>{m.c || '—'}</td>{own && <><td style={{ ...td, ...bad(!tot && m.short > 0) }}>{m.disc ?? '—'}</td><td style={td}>{m.amt ? Math.round(m.amt).toLocaleString('en-IN') : '—'}</td></>}<td style={{ ...td, color: m.blank ? AMBER : C.sub, fontWeight: m.blank ? 800 : 500 }}>{m.blank || '✓'}</td></tr>;
  return <>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 8, marginBottom: 10 }}>
      <Stat l="अब तक policy आईं" v={n0(real.length)} sub={own ? `${inr(sum(real, p => p.amt))} सुराना को` : ''} tone={BLUE} onClick={() => go('all')} />
      <Stat l="नाम पक्का" v={n0(sure)} sub={`${Math.round(sure / real.length * 100)}%`} tone={GOOD} onClick={() => go('all', { st: 'ok' })} />
      <Stat l="नाम भरना है" v={n0(fill.length)} sub={sug ? `${sug} पर सुझाव तैयार` : ''} tone={fill.length ? AMBER : GOOD} onClick={() => go('fill')} />
      <Stat l="policy आनी है" v={n0(d.wait.length)} sub={late.length ? `${late.length} को 10 दिन से ज़्यादा` : 'पैसा ले चुके'} tone={late.length ? BAD : d.wait.length ? AMBER : GOOD} onClick={() => go('wait')} />
      {own && <Stat l="दोहरी policy" v={n0(d.twins.length)} sub={d.twins.length ? `${inr(twinV)} वापस लेने हैं` : 'कोई नहीं'} tone={d.twins.length ? BAD : GOOD} onClick={() => go('twin')} />}
      {own && <Stat l="छूट कम आई" v={inr(sum(M, m => m.short) * d.rate)} sub={sum(M, m => m.short) ? `${sum(M, m => m.short)} policy की` : 'सब मिली'} tone={sum(M, m => m.short) ? BAD : GOOD} onClick={() => go('cmp')} />}
    </div>
    {todo.length ? <Sec t="🩺 अभी क्या करना है">{todo.map(([i, t, s, to, c]) => <button key={to} type="button" onClick={() => go(to)} style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', background: 'none', border: 'none', borderTop: `1px solid ${C.line}`, padding: '10px 0', font: 'inherit', color: C.ink, textAlign: 'left', cursor: 'pointer' }}><span style={{ fontSize: 22 }}>{i}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14.5 }}>{t}</b><span style={small}>{s}</span></span><b style={{ color: c, fontSize: 18 }}>›</b></button>)}</Sec> : <Sec tone={GOOD}><b>✅ EW का पूरा हिसाब मिल गया, कुछ बाक़ी नहीं।</b></Sec>}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(290px,1fr))', gap: '0 10px', alignItems: 'start' }}>
      <Sec t="📅 हर महीने कितनी" r="बिक्री के महीने से थोड़ा आगे-पीछे"><div style={{ overflowX: 'auto' }}><div style={{ minWidth: M.length * 24 }}><Months data={data} series={[{ k: 'a', l: 'policy आईं', c: BLUE }, { k: 'b', l: 'ग्राहकों से पैसा लिया', c: ORANGE }]} h={116} /></div></div></Sec>
      <Sec t="🧍 नाम कितनों पर है"><Donut rows={rows} mid={n0(real.length)} sub="policy" size={120} /><Legend rows={rows} /></Sec>
    </div>
    <Sec t="📊 महीने-वार पूरा हिसाब" r="महीना दबाएँ, उसकी policies खुलेंगी"><div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse', width: '100%', minWidth: own ? 560 : 320 }}><thead><tr><th style={{ ...th, textAlign: 'left', minWidth: 96 }}>महीना</th><th style={th}>आपकी sheet में</th>{own && <><th style={th}>sheet का अपना जोड़</th><th style={th}>सुराना के Statement में</th></>}<th style={th}>ग्राहकों से पैसा लिया</th>{own && <><th style={th}>छूट कितनी की</th><th style={th}>ख़र्च ₹</th></>}<th style={th}>नाम बाक़ी</th></tr></thead>
      <tbody>{M.slice().reverse().map(m => <Cell key={m.m} m={m} />)}<Cell tot m={{ x: sum(M, m => m.x), sum: sum(M, m => m.sum), s: sum(M, m => m.s), c: sum(M, m => m.c), disc: sum(M, m => m.disc), amt: sum(M, m => m.amt), blank: sum(M, m => m.blank) }} /></tbody></table></div>{own && <div style={{ ...small, marginTop: 6 }}>लाल = दोनों तरफ़ की गिनती नहीं मिलती। "⚖️ सुराना से मिलान" में लिखा है कि क्या ठीक करना है।</div>}</Sec>
  </>;
}

/** किसी policy के लिए ग्राहक चुनना: पहले जिनकी policy अभी तय नहीं, फिर आस-पास के बाक़ी */
function Who({ p, v, set, d, cands, label }) {
  const near = (l, a, b) => l.filter(c => c.d && dn(p.d) - dn(c.d) >= a && dn(p.d) - dn(c.d) <= b).sort((x, y) => (x.d < y.d ? 1 : -1)), A = near(cands, -5, 120), B = near(d.free, -5, 90).slice(0, 60), cur = [...cands, ...d.free, p.c].find(c => c?.id === v), op = c => <option key={c.id} value={c.id}>{`${c.n} · ${dd(c.d)} · ${c.m || ''} · ${c.ch || ''}`}</option>;
  return <select value={v || ''} onChange={e => set(e.target.value)} aria-label={label} style={{ ...fld, marginTop: 0, padding: '9px 8px', fontSize: 16 }}><option value="">— कौन सा ग्राहक —</option>{cur && !A.includes(cur) && !B.includes(cur) && op(cur)}<optgroup label="EW का पैसा दिया, policy तय नहीं">{A.map(op)}</optgroup><optgroup label="उन्हीं दिनों के बाक़ी ग्राहक (EW नहीं लिखा)">{B.map(op)}</optgroup></select>;
}
/** जिन ग्राहकों से EW लिया और policy अभी पक्की नहीं */
const candsOf = (d, fill) => { const m = new Map(); fill.forEach(p => p.c && m.set(p.c.id, p.c)); d.wait.forEach(c => m.set(c.id, c)); return [...m.values()]; };

// ══════════════ 📝 नाम भरना है ═════════════════════════════════════════════
function Fill({ d, own, fill, save, real }) {
  const cands = useMemo(() => candsOf(d, fill), [d, fill]), [pick, setPick] = useState({}), [busy, setBusy] = useState(''), [n, setN] = useState(4), days = useMemo(() => { const m = new Map(); fill.slice().reverse().forEach(p => m.set(p.d, [...(m.get(p.d) || []), p])); return [...m].map(([k, l]) => [k, l.slice().sort((a, b) => (a.no < b.no ? -1 : 1))]); }, [fill]), val = p => (pick[p.id] !== undefined ? pick[p.id] : p.c?.id || '');
  const set = (p, id) => setPick(o => { const x = { ...o, [p.id]: id }, was = val(p); if (id) fill.forEach(q => { if (q.id !== p.id && (o[q.id] !== undefined ? o[q.id] : q.c?.id || '') === id) x[q.id] = q.d === p.d && was ? was : ''; }); return x; });      // वही नाम उसी दिन की दूसरी policy पर हो तो आपस में बदल जाते हैं
  const done = async (k, l) => { const list = l.filter(p => val(p)).map(p => ({ id: p.id, custId: val(p), how: val(p) === p.c?.id ? 'sug' : 'hand' })); if (!list.length) return; setBusy(k); await save(list, `✅ ${fmt(k)} की ${list.length} policy पर नाम पक्का हो गया।`); setBusy(''); };
  return <>
    {!fill.length ? <Sec tone={GOOD}><b>✅ हर policy पर ग्राहक का नाम है।</b></Sec> : <>
      <Sec><div style={{ fontSize: 14.5, lineHeight: 1.6 }}>इन {fill.length} policy पर न sheet में नाम है, न सुराना ने लिखा। ऐप ने गाड़ी बिकने के क्रम से नाम रखे हैं: <b>दिन लगभग सही है, पर उस दिन कौन सा नंबर किसका है यह EW का काग़ज़ देखकर ही पक्का होगा।</b> नाम ग़लत हो तो बदलें, फिर दिन के नीचे वाला बटन दबाएँ।</div></Sec>
      {days.slice(0, n).map(([k, l]) => <Sec key={k} t={`📅 ${fmt(k)}`} r={`${l.length} policy`}>
        {l.map(p => { const c = [...cands, ...d.free].find(x => x.id === val(p)); return <div key={p.id} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 15, marginBottom: 5 }}><No v={p.no} /><span style={small}>{PLAN(p.plan)}{own ? ` · ${inr(p.amt)}` : ''}</span></div><Who p={p} v={val(p)} set={id => set(p, id)} d={d} cands={cands} label={`${p.no} किस ग्राहक की`} />{c && <div style={{ ...small, marginTop: 4 }}>{carT(c)}{pick[p.id] === undefined && p.why ? ` · ${p.why}` : ''}</div>}{p.name && <div style={{ ...small, color: AMBER, fontWeight: 700 }}>sheet में लिखा है: {p.name}</div>}</div>; })}
        <button type="button" disabled={!!busy || !l.some(val)} onClick={() => done(k, l)} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 15, marginTop: 6, opacity: busy || !l.some(val) ? .6 : 1 }}>{busy === k ? '⏳ सेव हो रहा है…' : `✅ ${fmt(k).replace(/ \d{4}$/, '')} के ${l.filter(val).length} नाम सही हैं`}</button></Sec>)}
      {days.length > n && <button type="button" onClick={() => setN(n + 8)} style={{ ...act, width: '100%', marginBottom: 10 }}>पुराने {days.length - n} दिन और दिखाएँ</button>}</>}
    {own && <BackToExcel real={real} list={d.list} />}
  </>;
}
/** नाम वापस Excel की sheet में: PARTICULARS वाला पूरा column, उसी क्रम में. जो पहले से लिखा है वह वैसा ही */
function BackToExcel({ list }) {
  const [sug, setSug] = useState(false), rows = list.filter(p => p.row > 0).sort((a, b) => a.row - b.row), a = rows[0]?.row, z = rows.at(-1)?.row; if (!rows.length) return null;
  const at = new Map(rows.map(p => [p.row, p])), gap = []; for (let i = a; i <= z; i++) if (!at.has(i)) gap.push(i);
  let added = 0; const txt = p => { const wrong = p.err?.length && p.sName, nm = wrong ? p.sName : p.name; if (nm && !/\?\s*$/.test(p.raw || '')) return wrong ? `SALES  SPARE PARTS ${p.sName}` : p.raw; const firm = ['hand', 'name'].includes(p.st), c = p.c && (firm || (sug && p.st === 'sug')); if (!c) return p.raw || 'SALES  SPARE PARTS'; added++; return `SALES  SPARE PARTS ${p.c.n.toUpperCase()}${firm ? '' : ' ?'}`; }, out = gap.length ? '' : rows.map(txt).join('\n');
  return <Sec t="📊 ये नाम अपनी Excel में भी भरें"><div style={{ fontSize: 14, lineHeight: 1.6 }}>{gap.length ? <>sheet की पंक्ति <b>{gap.slice(0, 6).join(', ')}</b> में voucher नंबर नहीं है। वह भरकर Excel दोबारा डालें, फिर यहाँ से नाम copy होंगे।</> : <><b>1.</b> नीचे copy दबाएँ। <b>2.</b> "EW 25" sheet में <b>C{a}</b> ख़ाने पर click करें। <b>3.</b> Paste करें। C{a} से C{z} तक नाम भर जाएँगे, जो पहले से लिखे हैं वे वैसे ही रहेंगे।</>}</div>
    {!gap.length && <><label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0', fontSize: 14, cursor: 'pointer' }}><input type="checkbox" checked={sug} onChange={e => setSug(e.target.checked)} style={{ width: 20, height: 20 }} />जो अभी पक्के नहीं हैं वे भी, आगे <b>?</b> लगाकर</label><div style={{ display: 'flex' }}><CopyBtn text={out}>📋 C column copy करें ({added} नए नाम)</CopyBtn></div><div style={{ ...small, marginTop: 6 }}>Excel डालने के बाद sheet में नई पंक्तियाँ जोड़ी हों तो पहले Excel दोबारा डाल लें, ताकि क्रम वही रहे।</div></>}</Sec>;
}

// ══════════════ ⏳ policy आनी है ════════════════════════════════════════════
function Wait({ d, fill, own, save, setSay, nav }) {
  const [on, setOn] = useState(''), l = d.wait.slice().reverse(), text = () => ['V P HONDA', 'इन गाड़ियों की EW policy अभी नहीं मिली:', ...d.wait.map((c, i) => `${i + 1}. ${c.n}, ${c.m}, chassis ${c.full || c.ch}, बिक्री ${dd(c.d)}`), 'कृपया बनाकर भेज दें।'].join('\n');
  if (!l.length) return <Sec tone={GOOD}><b>✅ जिनसे EW का पैसा लिया, सबकी policy आ चुकी है।</b></Sec>;
  return <>
    <Sec><div style={{ fontSize: 14.5, lineHeight: 1.6, marginBottom: 8 }}>इन ग्राहकों से EW का पैसा लिया है, पर कोई policy इनके नाम नहीं बैठती।</div>{own && <button type="button" onClick={() => setSay({ title: '💬 सुराना से EW मँगाएँ', text: text(), to: d.to, name: 'EW policy आनी है', rows: d.wait.map(c => ({ lv: 'ask', who: 'sur', d: c.d, what: 'Policy', nos: [], none: 'अभी नहीं आई', t: `${c.n}, ${c.m}, chassis ${c.full || c.ch}`, l: 'EW ली है', s: 'policy नहीं मिली', v: 0, todo: 'इस गाड़ी की EW policy बनाकर नंबर भेजें।' })) })} style={{ ...btn(GOOD), width: '100%', padding: 13 }}>💬 सुराना को सूची भेजें</button>}</Sec>
    {l.map(c => <section key={c.id} style={{ ...card, borderLeft: `4px solid ${c.days > 10 ? BAD : AMBER}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><button type="button" onClick={() => nav(`/customer-profile/${c.id}`)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 900, fontSize: 15.5, color: C.ink, textAlign: 'left', cursor: 'pointer' }}>{c.n} ›</button><b style={{ color: c.days > 10 ? BAD : AMBER, whiteSpace: 'nowrap', fontSize: 14 }}>{c.days > 0 ? `${c.days} दिन हुए` : 'आज बिकी'}</b></div>
      <div style={small}>{carT(c)}{own ? ` · EW ${inr(c.ew)}` : ''}</div>
      {fill.length > 0 && (on === c.id ? <select autoFocus defaultValue="" onChange={e => e.target.value && save([{ id: e.target.value, custId: c.id, how: 'hand' }], `✅ ${c.n} की policy दर्ज हुई।`)} aria-label={`${c.n} की policy`} style={{ ...fld, marginTop: 8 }}><option value="">— कौन सी policy —</option>{fill.slice().sort((a, b) => Math.abs(dn(a.d) - dn(c.d)) - Math.abs(dn(b.d) - dn(c.d))).slice(0, 80).map(p => <option key={p.id} value={p.id}>{`${p.no} · ${dd(p.d)}${p.c ? ` · अभी सुझाव: ${p.c.n}` : ''}`}</option>)}</select> : <button type="button" onClick={() => setOn(c.id)} style={{ ...act, marginTop: 8 }}>✅ आ गई, policy चुनें</button>)}
    </section>)}
  </>;
}

// ══════════════ 👯 दोहरी ═══════════════════════════════════════════════════
function Twin({ d, by, save, setSay, setOne }) {
  const l = d.twins.map(t => ({ ...t, g: by.get(t.good), b: by.get(t.bad) })).filter(t => t.g && t.b), text = () => ['V P HONDA', 'इन ग्राहकों की EW दो बार लगी दिख रही है। कृपया जाँचकर एक का पैसा वापस करें:', ...l.map((t, i) => `${i + 1}. ${t.c.n}, ${t.c.m}, chassis ${t.c.ch}: सही policy ${t.g.no} (${dd(t.g.d)}), दोहरी ${t.b.no} (${dd(t.b.d)}) ${inr(t.b.amt)}`), `कुल ${inr(sum(l, t => t.b.amt))}`].join('\n');
  if (!l.length) return <Sec tone={GOOD}><b>✅ किसी ग्राहक पर दो policy नहीं लगी।</b></Sec>;
  const Side = ({ p, t, c }) => <div style={{ border: `1px solid ${C.line}`, borderTop: `3px solid ${c}`, borderRadius: 10, padding: '8px 9px', minWidth: 0 }}><div style={{ ...small, fontWeight: 800 }}>{t}</div><div style={{ fontSize: 13.5, overflowWrap: 'anywhere' }}><No v={p.no} /></div><div style={small}>{fmt(p.d)}</div><b>{inr(p.amt)}</b><div style={small}>{PLAN(p.plan)}</div></div>;
  return <>
    <Sec><div style={{ fontSize: 14.5, lineHeight: 1.6, marginBottom: 8 }}>इन {l.length} ग्राहकों से EW का पैसा एक बार लिया, पर सुराना ने policy दो बार लगाई। कुल <b>{inr(sum(l, t => t.b.amt))}</b> वापस लेने हैं।</div><button type="button" onClick={() => setSay({ title: '💬 दोहरी EW, सुराना को भेजें', text: text(), to: d.to, name: 'एक ग्राहक पर दो EW', rows: l.map(t => ({ lv: 'ask', who: 'sur', d: t.b.d, what: 'Policy', nos: [t.g.no, t.b.no], t: `${t.c.n}, ${t.c.m}, chassis ${t.c.ch}`, l: 'एक EW', s: 'दो EW लगीं', v: t.b.amt, todo: `${t.b.no} (${dd(t.b.d)}) दोहरी है तो ${inr(t.b.amt)} वापस करें।` })) })} style={{ ...btn(GOOD), width: '100%', padding: 13 }}>💬 सुराना को भेजें</button></Sec>
    {l.map(t => <Sec key={t.bad} t={t.c.n} r={carT(t.c)}><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><Side p={t.g} t="✅ यह रखनी है" c={GOOD} /><Side p={t.b} t="❌ यह दोहरी है" c={BAD} /></div><div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 9 }}><button type="button" onClick={() => setOne(t.bad)} style={act}>यह किसी और ग्राहक की है</button><button type="button" onClick={() => window.confirm(`${t.c.n} ने सच में दो EW ली हैं?`) && save([{ id: t.bad, custId: t.c.id, how: 'both' }], `✅ ${t.c.n} की दोनों policy सही मान लीं।`)} style={act}>दोनों सही हैं</button></div></Sec>)}
  </>;
}

// ══════════════ ⚖️ सुराना से मिलान ═══════════════════════════════════════════
function Cmp({ d, real, odd, setSay, load, setErr, setMsg }) {
  const [busy, setBusy] = useState(''), ok = real.filter(p => p.cmp === 'ok').length, later = real.filter(p => p.cmp === 'later').length, sur = odd.filter(o => o.say), write = async o => { setBusy(o.p.id); try { await apiPut(`/api/customers/${o.p.c.id}`, { ew: o.p.amt }); await load(); setMsg(`✅ ${o.p.c.n} के खाते में ${inr(o.p.amt)} लिखा गया।`); } catch (e) { setErr(e.message); } setBusy(''); };
  const G = ({ t, l }) => l.length > 0 && <Sec t={`${t} (${l.length})`}>{l.map((o, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', fontSize: 14.5 }}><b>{o.t}</b>{o.p && <div style={{ fontSize: 13 }}><No v={o.p.no} /></div>}<div style={{ ...small, fontSize: 13.5 }}>{o.why}</div><div style={{ fontSize: 13.5, marginTop: 2, overflowWrap: 'anywhere' }}>👉 {o.fix}</div>{o.noew && <button type="button" disabled={!!busy} onClick={() => write(o)} style={{ ...btn(C.green), marginTop: 6, padding: '8px 12px' }}>{busy === o.p.id ? '⏳' : `✍️ ${inr(o.p.amt)} लिखें`}</button>}</div>)}</Sec>;
  return <>
    {!d.to ? <Sec tone={AMBER}><b>सुराना का Statement अभी नहीं जुड़ा।</b><div style={small}>🤝 सुराना पोर्टल पेज पर Statement डालें, उसके बाद यहाँ हर policy का मिलान दिखेगा।</div></Sec>
      : <Sec tone={odd.length ? AMBER : GOOD}><div style={{ fontSize: 15, lineHeight: 1.6 }}>Statement {fmt(d.to)} तक का है। <b>{ok} policy</b> का नंबर, तारीख़ और रक़म तीनों बराबर हैं।{later > 0 && <> <b>{later}</b> policy उसके बाद की हैं, अगले Statement में मिलेंगी।</>}{!odd.length && ' कोई फ़र्क़ नहीं।'}</div></Sec>}
    <G t="🤝 सुराना से ठीक कराना है" l={odd.filter(o => o.who === 'sur')} />{sur.length > 0 && <button type="button" onClick={() => setSay({ title: '💬 EW की छूट, सुराना को भेजें', text: ['V P HONDA', 'EW का discount इन महीनों में कम मिला है:', ...sur.map(o => o.say), `कुल ${inr(sum(sur, o => o.v))}`].join('\n'), to: d.to, name: 'EW की छूट कम आई', rows: sur.map(o => { const l = real.filter(p => p.d.startsWith(o.m) && p.inS); return { lv: 'ask', who: 'sur', d: '', what: 'Policy', nos: l.map(p => p.no), t: `${monL(o.m)} की EW छूट`, l: `${l.length} policy लगीं`, s: `छूट ${o.got} की मिली`, v: o.v, todo: `इन policy की बाक़ी छूट ${inr(o.v)} जमा करें, या वजह बताएँ।` }; }) })} style={{ ...btn(GOOD), width: '100%', padding: 13, marginBottom: 10 }}>💬 छूट की बात सुराना को भेजें</button>}
    <G t="📒 अपनी Excel में ठीक करना है" l={odd.filter(o => o.who === 'me' && !o.noew)} /><G t="🧍 ग्राहक के खाते में EW नहीं लिखा" l={odd.filter(o => o.noew)} />
  </>;
}

// ══════════════ 📋 हर policy ════════════════════════════════════════════════
function All({ real, own, f, setF, setOne }) {
  const [n, setN] = useState(40), t = f.q.trim().toLowerCase(), FS = [['', 'सब', () => true], ['ok', '✅ नाम पक्का', p => p.st === 'hand' || p.st === 'name'], ['sug', '📝 भरना है', p => p.st === 'sug' || p.st === 'none'], ['three', '3 साल वाली', p => p.plan === 3], ...(own ? [['twin', '👯 दोहरी', p => p.st === 'twin'], ['later', 'Statement में आनी है', p => p.cmp === 'later']] : [])], base = real.filter(p => (!f.m || p.d.startsWith(f.m)) && (!t || [p.no, p.name, p.sName, p.c?.n, p.c?.m, p.c?.ch, p.c?.reg, dd(p.d), fmt(p.d)].join(' ').toLowerCase().includes(t))), l = base.filter((FS.find(x => x[0] === f.st) || FS[0])[2]).slice().reverse(), months = [...new Set(real.map(p => p.d.slice(0, 7)))].reverse();
  useEffect(() => setN(40), [f]);
  return <>
    <input value={f.q} onChange={e => setF({ ...f, q: e.target.value })} placeholder="🔎 नाम, policy नंबर, chassis, गाड़ी नंबर" aria-label="policy खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}><select value={f.m} onChange={e => setF({ ...f, m: e.target.value })} aria-label="महीना" style={{ ...fld, width: 'auto', marginTop: 0, padding: '7px 8px' }}><option value="">हर महीना</option>{months.map(m => <option key={m} value={m}>{monL(m)}</option>)}</select>{FS.map(([k, x, fn]) => { const c = base.filter(fn).length; return (!k || c > 0 || f.st === k) && <button key={k} type="button" aria-pressed={f.st === k} onClick={() => setF({ ...f, st: k })} style={{ ...chip(f.st === k), padding: '7px 10px', fontSize: 12.5 }}>{x} {c}</button>; })}</div>
    <Sec r={null}>{!l.length && <None>इस खोज में कोई policy नहीं।</None>}{l.slice(0, n).map(p => <button key={p.id} type="button" onClick={() => setOne(p.id)} style={{ display: 'flex', gap: 8, width: '100%', background: 'none', border: 'none', borderTop: `1px solid ${C.line}`, padding: '9px 0', font: 'inherit', color: C.ink, textAlign: 'left', cursor: 'pointer' }}><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14.5, overflowWrap: 'anywhere' }}>{p.c?.n || p.name || 'नाम ख़ाली'}</b><span style={{ fontSize: 13 }}><No v={p.no} /></span><span style={{ ...small, display: 'block' }}>{fmt(p.d)}{p.c?.m ? ` · ${p.c.m}` : ''}{p.plan === 3 ? ' · 3 साल वाली' : ''}</span></span><span style={{ textAlign: 'right', fontSize: 12.5, flexShrink: 0 }}>{own && <b style={{ display: 'block', fontSize: 14 }}>{inr(p.amt)}</b>}<span style={{ color: ST[p.st][1], fontWeight: 800 }}>{ST[p.st][0]}</span></span></button>)}
      {l.length > n && <button type="button" onClick={() => setN(n + 80)} style={{ ...act, width: '100%', marginTop: 6 }}>और {l.length - n} दिखाएँ</button>}</Sec>
  </>;
}

/** एक policy: पूरा ब्योरा, और किस ग्राहक की है यह तय करना */
function OneSheet({ p, d, own, fill, save, nav, close }) {
  const [v, setV] = useState(p?.st === 'twin' ? '' : p?.c?.id || ''), [busy, setBusy] = useState(false), cands = useMemo(() => candsOf(d, fill), [d, fill]); if (!p) return null;
  const firm = p.how, can = own || !firm, rows = [['policy नंबर', <No key="n" v={p.no} />], ['तारीख़', fmt(p.d)], ['कितने साल', `${PLAN(p.plan)}${p.till ? ` · क़रीब ${fmt(p.till)} तक (पक्की तारीख़ policy पर लिखी है)` : ''}`], own && ['रक़म', inr(p.amt)], ['ग्राहक', p.c ? `${p.c.n} · ${carT(p.c)}` : 'नहीं मिला'], ['हाल', `${ST[p.st][0]}${p.why ? ` · ${p.why}` : ''}${p.by ? ` · ${p.by}, ${fmt(p.at)}` : ''}`], p.name && ['Excel में नाम', `${p.name}${p.row ? ` (पंक्ति ${p.row})` : ''}`], own && p.sName && ['Statement में नाम', p.sName], own && d.to && ['सुराना का Statement', { ok: '✅ बराबर', later: 'Statement इससे पहले तक का है', noS: '❌ इसमें नहीं है', noX: 'Statement में है, आपकी sheet में नहीं', amt: '⚠️ रक़म अलग', date: `⚠️ तारीख़ अलग (${fmt(p.sD || p.d)})` }[p.cmp] || '—']].filter(Boolean), go = async (id, m) => { setBusy(true); await save([{ id: p.id, custId: id, how: 'hand' }], m); setBusy(false); };
  return <BottomSheet title="🛡️ EW policy" close={close}>
    {rows.map(([a, b]) => <div key={a} style={{ display: 'grid', gridTemplateColumns: '104px 1fr', gap: 8, borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14 }}><span style={{ color: C.sub }}>{a}</span><b style={{ overflowWrap: 'anywhere' }}>{b}</b></div>)}
    {can && p.st !== 'zero' && <div style={{ marginTop: 10 }}><b style={{ fontSize: 14 }}>यह policy किसकी है?</b><div style={{ marginTop: 5 }}><Who p={p} v={v} set={setV} d={d} cands={cands} label="ग्राहक चुनें" /></div><button type="button" disabled={busy || !v} onClick={() => go(v, '✅ नाम पक्का हो गया।')} style={{ ...btn(C.green), width: '100%', padding: 13, marginTop: 8, opacity: busy || !v ? .6 : 1 }}>{busy ? '⏳' : '✅ यही ग्राहक है'}</button></div>}
    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 9 }}>{p.c && <button type="button" onClick={() => nav(`/customer-profile/${p.c.id}`)} style={act}>👤 ग्राहक का पन्ना</button>}{own && firm && <button type="button" disabled={busy} onClick={() => go('', '↩️ नाम हटा दिया, अब फिर सुझाव दिखेगा।')} style={act}>↩️ भरा हुआ नाम हटाएँ</button>}</div>
  </BottomSheet>;
}
/** 💬 भेजने से पहले पूरा संदेश दिखता है, बदल सकते हैं */
function SaySheet({ title, text, rows, name, to, close }) {
  const [pm, setPm] = useState(''), pdf = async () => { setPm('⏳ PDF बन रही है…'); try { setPm(await (await import('../utils/suranaDoc')).sharePdf({ a: '', z: to || '' }, rows, name, 'sur')); } catch (e) { setPm(`⚠️ ${e.message}`); } };
  const [t, setT] = useState(text), [ph, setPh] = useState(() => { try { return localStorage.getItem('vpSuranaPh') || ''; } catch { return ''; } }), n = ph.replace(/\D/g, '').slice(-10);
  return <BottomSheet title={title} close={close}><textarea value={t} onChange={e => setT(e.target.value)} rows={12} aria-label="संदेश" style={{ ...fld, fontSize: 14, lineHeight: 1.5 }} />
    <label style={{ ...small, display: 'block', margin: '8px 0' }}>सुराना का WhatsApp नंबर (ख़ाली रखें तो WhatsApp में नाम चुनें)<input value={ph} inputMode="tel" onChange={e => { setPh(e.target.value); try { localStorage.setItem('vpSuranaPh', e.target.value); } catch { /* */ } }} style={fld} /></label>
    <div style={{ display: 'flex', gap: 8 }}><a href={`https://wa.me/${n.length === 10 ? `91${n}` : ''}?text=${encodeURIComponent(t)}`} target="_blank" rel="noreferrer" style={{ ...btn(GOOD), flex: 1, textAlign: 'center', textDecoration: 'none', padding: 13 }}>💬 WhatsApp खोलें</a><CopyBtn text={t}>📋 कॉपी</CopyBtn></div>{rows?.length > 0 && <button type="button" onClick={pdf} style={{ ...act, width: '100%', padding: 12, marginTop: 8 }}>📄 PDF भेजें (policy नंबर सहित)</button>}{pm && <div role="status" style={{ ...small, fontWeight: 800, marginTop: 6 }}>{pm}</div>}</BottomSheet>;
}
async function excel(d, real, own) {
  const XLSX = await import('xlsx'), wb = XLSX.utils.book_new(), put = (n, rows) => rows.length && XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), n);
  put('EW policy', real.map(p => ({ 'तारीख़': dd(p.d), 'Policy नंबर': p.no, 'कितने साल': PLAN(p.plan), ...(own ? { 'रक़म': p.amt } : {}), 'ग्राहक': p.c?.n || '', 'गाड़ी': p.c?.m || '', 'Chassis': p.c?.ch || '', 'गाड़ी नंबर': p.c?.reg || '', 'बिक्री': dd(p.c?.d), 'हाल': ST[p.st][0].replace(/^\S+\s/, ''), 'Excel में नाम': p.name || '', 'Excel की पंक्ति': p.row || '', ...(own ? { 'Statement में नाम': p.sName || '', 'Statement से': { ok: 'बराबर', later: 'बाद की', noS: 'Statement में नहीं', noX: 'sheet में नहीं', amt: 'रक़म अलग', date: 'तारीख़ अलग' }[p.cmp] || '' } : {}) })));
  put('महीने-वार', d.months.map(m => ({ 'महीना': m.m, 'sheet में': m.x, ...(own ? { 'sheet का जोड़': m.sum ?? '', 'Statement में': m.s, 'छूट कितनी की': m.disc ?? '', 'रक़म': m.amt } : {}), 'ग्राहकों से पैसा लिया': m.c, 'नाम बाक़ी': m.blank })));
  put('policy आनी है', d.wait.map(c => ({ 'ग्राहक': c.n, 'गाड़ी': c.m, 'Chassis': c.full || c.ch, 'बिक्री': dd(c.d), 'कितने दिन': c.days })));
  XLSX.writeFile(wb, `VP_Honda_EW_${dd(d.today)}.xlsx`); return '⬇️ Excel उतर गई।';
}

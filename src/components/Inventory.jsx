// ════════════════════════════════════════════════════════════════════════════
// Inventory.jsx — 🆕 📦 पार्ट्स इन्वेंटरी के हिस्से (pages/PartsManagement.jsx में लगते हैं)
//   InvBoard    📊 डैशबोर्ड: कितना बचा, क्या मँगाना है, महीने-वार आया/लगा, stock कहाँ से बदलता है
//   InvMoves    🔄 आना-जाना: हर चाल, किस bill / किस ख़रीद से
//   VehicleBook 🏍️ गाड़ी-वार सर्विस: 1st, 2nd, 3rd… और हर बार कौन-से parts लगे
//   PartSheet   एक part का पूरा खाता + "गिनकर भरें"
// server: routes/inventory.js · नियम: utils/inventory.js
// ════════════════════════════════════════════════════════════════════════════
import { isOwner } from '../utils/owner';      // 🆕 👑 बदलना और हटाना सिर्फ़ मालिक
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { openForm } from '../utils/formDock';
import { C, btn, card, chip, fld, rs, fmt, today, num, newId, CopyBtn } from './EntryKit';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

export const IN = '#2a78d6', OUT = '#eb6834';                       // आया / लगा — पूरे पेज पर यही दो रंग
export const n0 = v => Number(v || 0).toLocaleString('en-IN');
const MON = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
export const monName = m => `${MON[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}`;
const SRC = { form: '🔩 Parts फ़ॉर्म', 'form-acc': '🎁 Accessories फ़ॉर्म', 'excel-in': '📊 Excel की ख़रीद', 'excel-out': '📊 Excel के bill', pdf: '🧾 PDF bill', bill: '🔧 जॉब कार्ड / सर्विस', sale: '🏍️ बिक्री के साथ', use: '➖ बिना bill' };
export const H = ({ children, sub }) => <div style={{ marginBottom: 8 }}><h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 900 }}>{children}</h3>{sub && <div style={{ fontSize: 12, color: C.sub }}>{sub}</div>}</div>;
export const small = { fontSize: 12, color: C.sub };
export const link = { background: 'none', border: 'none', padding: 0, color: C.blue, fontWeight: 800, cursor: 'pointer', textAlign: 'left', fontSize: 'inherit' };

/** पूरी इन्वेंटरी. कहीं से भी stock बदले (फ़ॉर्म, import) → अपने-आप ताज़ा */
export function useInventory() {
  const [data, setData] = useState(null), [err, setErr] = useState('');
  const load = useCallback(() => apiFetch('/api/inventory').then(d => { setData(d); setErr(''); }).catch(e => setErr(e.message)), []);
  useEffect(() => {
    load(); window.addEventListener('vp-stock', load);
    return () => window.removeEventListener('vp-stock', load);
  }, [load]);
  useFresh(load);
  return { data, err, load };
}

/** ख़त्म / कम / ठीक — एक ही नियम हर जगह */
export const stateOf = p => (p.work ? 'work' : p.stock <= 0 ? 'out' : (p.min > 0 ? p.stock <= p.min : p.days !== null && p.days <= 15) ? 'low' : 'ok');
const TAG = { out: ['✖ ख़त्म', '#fee2e2', '#991b1b'], low: ['⚠ कम', '#fef3c7', '#92400e'], ok: ['✔ ठीक', '#dcfce7', '#166534'], work: ['काम', '#f1f5f9', '#475569'] };
export const StateTag = ({ p }) => { const [t, bg, fg] = TAG[stateOf(p)]; return <span style={{ background: bg, color: fg, borderRadius: 99, padding: '2px 8px', fontSize: 11.5, fontWeight: 800, whiteSpace: 'nowrap' }}>{t}</span>; };

export function Tile({ label, value, sub, onClick, tone }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} style={{ ...card, margin: 0, textAlign: 'left', cursor: onClick ? 'pointer' : 'default', color: C.ink, borderLeft: tone ? `4px solid ${tone}` : card.border }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, color: C.sub }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.25 }}>{value}</div>
      {sub && <div style={small}>{sub}</div>}
    </button>
  );
}

/** महीने-वार आया / लगा. दबाने या ले जाने पर पूरा ब्योरा */
function MonthChart({ months }) {
  const [on, setOn] = useState(null), l = months.slice(-8), max = Math.max(1, ...l.flatMap(m => [m.in, m.out])), h = 130, cur = l.find(m => m.m === on);
  if (!l.length) return <p style={small}>अभी कोई आना-जाना दर्ज नहीं।</p>;
  return (
    <div>
      <div style={{ display: 'flex', gap: 14, fontSize: 12.5, fontWeight: 700, marginBottom: 6, flexWrap: 'wrap' }}>
        <span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: IN, marginRight: 5 }} />आया</span>
        <span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: OUT, marginRight: 5 }} />लगा</span>
        <span style={{ ...small, marginLeft: 'auto' }}>{cur ? `${monName(cur.m)}: आया ${n0(cur.in)}${cur.buy !== undefined ? ` (${rs(cur.buy)})` : ''} · लगा ${n0(cur.out)} (${rs(cur.sell)})` : 'नग में · महीने पर दबाएँ'}</span>
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', borderBottom: `1px solid ${C.line}` }} onMouseLeave={() => setOn(null)}>
        {l.map(m => (
          <button key={m.m} type="button" onMouseEnter={() => setOn(m.m)} onFocus={() => setOn(m.m)} onClick={() => setOn(m.m)} aria-label={`${monName(m.m)}: आया ${m.in}, लगा ${m.out}`}
            style={{ flex: 1, minWidth: 0, background: on === m.m ? C.soft : 'none', border: 'none', padding: '0 2px', cursor: 'pointer', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 2, height: h + 18 }}>
            {[[m.in, IN], [m.out, OUT]].map(([v, c]) => (
              <span key={c} style={{ width: '42%', maxWidth: 24, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <span style={{ fontSize: 10.5, color: C.sub, lineHeight: '15px' }}>{v || ''}</span>
                <span style={{ width: '100%', height: v ? Math.max(3, v / max * h) : 0, background: c, borderRadius: '4px 4px 0 0' }} />
              </span>
            ))}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6 }}>{l.map(m => <span key={m.m} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: C.sub, minWidth: 0 }}>{monName(m.m)}</span>)}</div>
    </div>
  );
}

const Row = ({ children, onClick }) => <div onClick={onClick} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: `1px solid ${C.line}`, fontSize: 13.5, cursor: onClick ? 'pointer' : 'default' }}>{children}</div>;
const PartName = ({ p, open }) => <button type="button" onClick={() => open(p.id)} style={{ ...link, flex: 1, minWidth: 0, color: C.ink }}><span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name || p.code}</span><span style={{ ...small, fontFamily: 'monospace', fontWeight: 600 }}>{p.code}</span></button>;

export function InvBoard({ data, open, show, dem = null, toDemand }) {
  const nav = useNavigate(), goods = useMemo(() => data.parts.filter(p => !p.work), [data]);
  const by = useMemo(() => ({ out: goods.filter(p => stateOf(p) === 'out' && p.used90 > 0), outAll: goods.filter(p => stateOf(p) === 'out'), low: goods.filter(p => stateOf(p) === 'low'), est: goods.filter(p => p.est) }), [goods]);
  const pcs = goods.reduce((s, p) => s + p.stock, 0), worth = goods.reduce((s, p) => s + p.stock * (p.mrp || p.price), 0), m = data.months.find(x => x.m === data.today.slice(0, 7)) || { in: 0, out: 0, sell: 0 };
  // मँगाना: एक महीने की खपत − अभी जितना है
  // 🆕 📝 सर्वर वाली सूची (backend utils/demand.js buyOf): इसमें ग्राहकों की माँग और आने वाली सर्विस भी है, और जो मँगा लिया वह नहीं. न आए तो पहले वाला हिसाब
  const order = useMemo(() => dem?.buy ? dem.buy.map(x => ({ ...x, need: x.q, min: 0, days: 0 })) : [...by.out, ...by.low].map(p => ({ ...p, need: Math.max(1, Math.ceil(p.used90 / 3) - p.stock, p.min ? p.min * 2 - p.stock : 0) })).sort((a, b) => b.used90 - a.used90), [by, dem]);
  // 🏪 पिछली बार जिससे आया था, सूची उसी को जाए (HONDA की अलग, RAJ की अलग)
  const ask = useMemo(() => { const m = new Map(); order.forEach(p => { const s = p.sup || 'किससे, पता नहीं'; m.set(s, [...(m.get(s) || []), p]); }); return [...m].sort((a, b) => b[1].length - a[1].length); }, [order]), lines = l => l.map((p, i) => `${i + 1}. ${p.code} ${p.name} — ${p.need} नग`).join('\n');
  const most = useMemo(() => goods.filter(p => p.used90 > 0).sort((a, b) => b.used90 - a.used90).slice(0, 8), [goods]);
  const src = [
    ['form', '+', () => openForm('parts')], ['form-acc', '+', () => openForm('acc')], ['excel-in', '+', () => nav('/data-import')],
    ['bill', '−', () => openForm('service')], ['pdf', '−', () => nav('/data-import')], ['excel-out', '−', () => nav('/data-import')], ['sale', '−', () => openForm('sale')], ['use', '−', () => openForm('parts')],
  ];
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, marginBottom: 10 }}>
        <Tile label="दुकान में अभी" value={`${n0(pcs)} नग`} sub={`${goods.length} तरह के · MRP पर ${rs(worth)}`} onClick={() => show('all')} />
        <Tile label="इस महीने आया" value={m.in ? `+${n0(m.in)}` : 0} sub={m.buy !== undefined ? rs(m.buy) : 'नग'} tone={IN} onClick={() => show('moves', 'in')} />
        <Tile label="इस महीने लगा" value={m.out ? `−${n0(m.out)}` : 0} sub={rs(m.sell)} tone={OUT} onClick={() => show('moves', 'out')} />
        <Tile label="✖ ख़त्म" value={by.outAll.length} sub={by.out.length ? `${by.out.length} हाल में लगे थे` : 'part'} tone="#b91c1c" onClick={() => show('out')} />
        <Tile label="⚠ कम बचे" value={by.low.length} sub="15 दिन से कम चलेंगे" tone="#b45309" onClick={() => show('low')} />
        <Tile label="≈ गिनना बाक़ी" value={by.est.length} sub="stock हिसाब से है, गिना नहीं" onClick={() => show('est')} />
      </div>

      <section style={card}><H sub="ख़रीद से +, bill से −">📈 महीने-वार आया और लगा</H><MonthChart months={data.months} /></section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 10 }}>
        <section style={card}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><div style={{ flex: 1 }}><H sub={dem?.buy ? 'ग्राहकों की माँग, और 90 दिन की खपत से एक महीने का माल' : 'पिछले 90 दिन की खपत से, एक महीने का माल'}>🛒 क्या मँगाना है</H></div>
            {order.length > 0 && <CopyBtn text={ask.map(([s, l]) => `${s}\n${lines(l)}`).join('\n\n')}>📋 सूची copy</CopyBtn>}</div>
          {order.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '0 0 8px' }}>{ask.map(([s, l]) => <a key={s} href={`https://wa.me/?text=${encodeURIComponent(`*V P HONDA* — ये parts चाहिए:\n\n${lines(l)}\n\nकब तक मिल जाएँगे?`)}`} target="_blank" rel="noreferrer" style={{ ...btn('#128C7E'), padding: '7px 11px', fontSize: 13, textDecoration: 'none' }}>📤 {s} ({l.length})</a>)}</div>}
          {!order.length && <p style={small}>✅ जो parts लगते हैं, सब हैं।</p>}
          {order.slice(0, 8).map(p => <Row key={p.id || p.code + p.name}><PartName p={p} open={i => i && open(i)} /><StateTag p={p} /><span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{p.need} नग</b><span style={{ ...small, display: 'block' }}>{p.cust ? `👤 ${p.names?.length || 1} ग्राहक` : `बचा ${p.stock ?? 0}`}{p.sup ? ` · ${p.sup}` : ''}</span></span></Row>)}
          {toDemand && dem && <button type="button" onClick={() => toDemand(dem.rows.length || order.length ? 'buy' : '')} style={{ ...btn(C.navy), width: '100%', marginTop: 10 }}>📝 पूरी सूची, मात्रा बदलें, "मँगा लिए" करें</button>}
          {order.length > 8 && <div style={{ ...small, marginTop: 6 }}>और {order.length - 8} — copy में पूरी सूची आएगी</div>}
        </section>
        <section style={card}>
          <H sub="पिछले 90 दिन">🔧 सबसे ज़्यादा लगने वाले</H>
          {!most.length && <p style={small}>90 दिन में कोई पार्ट्स bill नहीं। 📥 इंपोर्ट केंद्र से Excel या PDF bill लाएँ।</p>}
          {most.map(p => <Row key={p.id}><PartName p={p} open={open} /><span style={{ width: 70, height: 8, background: C.bg, borderRadius: 4, flexShrink: 0 }}><span style={{ display: 'block', height: 8, borderRadius: 4, background: OUT, width: `${p.used90 / most[0].used90 * 100}%` }} /></span><span style={{ textAlign: 'right', whiteSpace: 'nowrap', minWidth: 56 }}><b>{n0(p.used90)}</b><span style={{ ...small, display: 'block' }}>बचा {p.stock}</span></span></Row>)}
        </section>
      </div>

      <section style={card}>
        <H sub="पिछले 30 दिन। इनमें से कहीं भी डालें, stock यहीं बदलता है">🔗 stock कहाँ-कहाँ से बदलता है</H>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8 }}>
          {src.map(([k, sign, go]) => { const x = data.from[k]; return (
            <button key={k} type="button" onClick={go} style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: '8px 10px', textAlign: 'left', cursor: 'pointer', color: C.ink }}>
              <div style={{ fontWeight: 800, fontSize: 13 }}>{SRC[k]}</div>
              <div style={small}>{x ? `${sign} ${n0(x.q)} नग · ${x.n} बार` : `${sign} अभी कुछ नहीं`}</div>
            </button>); })}
        </div>
      </section>

      <Twins data={data} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 10 }}>
        <section style={card}>
          <div style={{ display: 'flex' }}><div style={{ flex: 1 }}><H>🕘 हाल में क्या बदला</H></div><button type="button" onClick={() => show('moves')} style={link}>सब देखें</button></div>
          {!data.recent.length && <p style={small}>30 दिन में कुछ नहीं बदला।</p>}
          {data.recent.map((x, i) => <MoveRow key={i} x={x} nav={nav} />)}
        </section>
        {data.work.length > 0 && <section style={card}>
          <H sub="bill में लिखे काम, इनका stock नहीं होता">🧽 धुलाई, मज़दूरी, consumable</H>
          {data.work.map(w => <Row key={w.name}><span style={{ flex: 1 }}>{w.name}</span><span style={small}>{n0(w.q)} बार</span><b style={{ minWidth: 80, textAlign: 'right' }}>{rs(w.amt)}</b></Row>)}
        </section>}
      </div>
    </div>
  );
}

/** एक ही part दो नाम से, दोनों में अपनी गिनती — मालिक देखकर जोड़ें (बाक़ी अपने-आप जुड़ जाते हैं) */
function Twins({ data }) {
  const [val, setVal] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  if (!data.owner || !data.twins.length) return null;
  const join = async l => {
    const k = l[0].id, sum = l.reduce((s, p) => s + p.stock, 0); setBusy(true); setErr('');
    try { await apiPost('/api/inventory/merge', { keep: k, drop: l.slice(1).map(p => p.id), stock: Number(val[k] ?? sum) }); window.dispatchEvent(new Event('vp-stock')); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <section style={{ ...card, border: '1px solid #f59e0b' }}>
      <H sub="Part No एक ही है, पर list में दो बार। जोड़ने पर bill और ख़रीद भी जुड़ जाएँगे">🧩 एक ही part दो बार</H>
      {err && <p role="alert" style={{ color: C.red, fontSize: 13 }}>{err}</p>}
      {data.twins.map(l => (
        <Row key={l[0].id}><div style={{ flex: 1, minWidth: 0 }}>{l.map(p => <div key={p.id}><b>{p.code}</b> <span style={small}>{p.name} · stock {p.stock}</span></div>)}</div>
          <input type="number" min="0" inputMode="numeric" aria-label="जोड़कर stock" value={val[l[0].id] ?? l.reduce((s, p) => s + p.stock, 0)} onChange={e => setVal({ ...val, [l[0].id]: e.target.value })} style={{ ...fld, width: 74, marginTop: 0 }} />
          <button type="button" disabled={busy} onClick={() => join(l)} style={btn(C.green)}>जोड़ें</button></Row>
      ))}
    </section>
  );
}

const MoveRow = ({ x, nav, part = true }) => (
  <Row>
    <b style={{ minWidth: 46, color: C.ink, background: x.q > 0 ? '#e3eefb' : '#fdeae1', borderRadius: 7, padding: '3px 6px', textAlign: 'center' }}>{x.q > 0 ? `+${x.q}` : `−${-x.q}`}</b>
    <div style={{ flex: 1, minWidth: 0 }}>
      {part && <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name || x.code} <span style={{ ...small, fontFamily: 'monospace' }}>{x.code}</span></div>}
      {(x.who !== 'ख़रीद' || x.bill) && <div style={part ? small : { fontWeight: 700 }}>{x.who}{x.reg ? ` · ${x.reg}` : ''}{x.bill ? <> · <button type="button" onClick={() => nav(`/invoice/${encodeURIComponent(x.billId || x.bill)}`)} style={link}>bill #{x.bill}</button></> : ''}</div>}
      <div style={{ fontSize: 11.5, color: C.sub }}>{SRC[x.src]}</div>
    </div>
    <span style={{ textAlign: 'right', whiteSpace: 'nowrap', fontSize: 12.5 }}>{fmt(x.d)}{x.bal !== undefined && <span style={{ display: 'block', fontWeight: 800 }}>बचा {x.bal}</span>}</span>
  </Row>
);

const Pager = ({ d, page, setPage }) => (d && d.pages > 1 ? (
  <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}>
    <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} style={{ ...btn('#fff', C.ink, C.line), opacity: page <= 1 ? .4 : 1 }}>◀ पिछला</button>
    <span style={small}>{page} / {d.pages}</span>
    <button type="button" disabled={page >= d.pages} onClick={() => setPage(page + 1)} style={{ ...btn('#fff', C.ink, C.line), opacity: page >= d.pages ? .4 : 1 }}>अगला ▶</button>
  </div>) : null);

/** लिखते ही नहीं, रुकने पर खोजे */
const useSearch = (path, params) => {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [again, setAgain] = useState(0), url = `${path}?${new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))}`;
  useEffect(() => { const f = () => setAgain(x => x + 1); window.addEventListener('vp-stock', f); return () => window.removeEventListener('vp-stock', f); }, []);
  useEffect(() => { let live = true; const t = setTimeout(() => apiFetch(url).then(x => { if (live) { setD(x); setErr(''); } }).catch(e => live && setErr(e.message)), 300); return () => { live = false; clearTimeout(t); }; }, [url, again]);
  return [d, err];
};

export function InvMoves({ start = '' }) {
  const nav = useNavigate(), [q, setQ] = useState(''), [dir, setDir] = useState(start), [page, setPage] = useState(1);
  const [d, err] = useSearch('/api/inventory/moves', { q: q.trim(), dir, page });
  return (
    <section style={card}>
      <input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="🔎 Part No, नाम, ग्राहक, गाड़ी नंबर या bill नंबर" style={{ ...fld, marginTop: 0 }} />
      <div style={{ display: 'flex', gap: 6, margin: '8px 0', flexWrap: 'wrap', alignItems: 'center' }}>
        {[['', 'सब'], ['in', '➕ आया'], ['out', '➖ लगा']].map(([k, t]) => <button key={k} type="button" onClick={() => { setDir(k); setPage(1); }} style={chip(dir === k)}>{t}</button>)}
        {d && <span style={{ ...small, marginLeft: 'auto' }}>{n0(d.total)} बार · +{n0(d.in)} · −{n0(d.out)}</span>}
      </div>
      {err && <p role="alert" style={{ color: C.red }}>{err}</p>}
      {!d && !err && <p style={small}>⏳ आ रहा है…</p>}
      {d && !d.list.length && <p style={small}>कुछ नहीं मिला।</p>}
      {d?.list.map((x, i) => <MoveRow key={i} x={x} nav={nav} />)}
      <Pager d={d} page={page} setPage={setPage} />
    </section>
  );
}

const nth = n => `${n}${['st', 'nd', 'rd'][n - 1] || 'th'}`;
export function VehicleBook({ start = '' }) {
  const nav = useNavigate(), [q, setQ] = useState(start), [sort, setSort] = useState(''), [page, setPage] = useState(1), [full, setFull] = useState('');
  const [d, err] = useSearch('/api/inventory/vehicles', { q: q.trim(), sort, page });
  return (
    <div>
      <section style={card}>
        <input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="🔎 ग्राहक, गाड़ी नंबर, chassis, मोबाइल या bill नंबर" style={{ ...fld, marginTop: 0 }} />
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {[['', '🕘 हाल की'], ['most', '🔁 सबसे ज़्यादा बार आई']].map(([k, t]) => <button key={k} type="button" onClick={() => { setSort(k); setPage(1); }} style={chip(sort === k)}>{t}</button>)}
        </div>
        {d && <p style={{ ...small, margin: '8px 0 0' }}>{n0(d.vehicles)} गाड़ियाँ, {n0(d.bills)} सर्विस bill · एक बार आईं {n0(d.by['1'])} · दो बार {n0(d.by['2'])} · तीन बार {n0(d.by['3'])} · चार या ज़्यादा {n0(d.by['4+'])}</p>}
      </section>
      {err && <p role="alert" style={{ color: C.red }}>{err}</p>}
      {!d && !err && <p style={small}>⏳ आ रहा है…</p>}
      {d && !d.list.length && <p style={small}>इस नाम या नंबर की कोई सर्विस नहीं मिली।</p>}
      {d?.list.map(v => {
        const all = full === v.key || v.visits.length <= 2, l = all ? v.visits : v.visits.slice(0, 2);
        return (
          <section key={v.key} style={card}>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 900, fontSize: 15.5 }}>{v.name || '—'}</div>
                <div style={small}>{[v.vehicle, v.reg || (v.sale && `S No ${v.sale}`), v.phone].filter(Boolean).join(' · ')}</div>
                {v.frame && <div style={{ ...small, fontFamily: 'monospace' }}>{v.frame}{v.sold ? ` · ख़रीदी ${fmt(v.sold)}` : ''}</div>}</div>
              <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b style={{ fontSize: 18 }}>{v.count} बार</b><div style={small}>{rs(v.spent)}</div></div>
            </div>
            {l.map(x => (
              <div key={x.id} style={{ borderLeft: `3px solid ${OUT}`, padding: '2px 0 4px 10px', marginTop: 10 }}>
                <div style={{ fontSize: 13.5, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}><b>{x.svc ? `${nth(x.svc)} सर्विस` : `${x.n}वीं बार`}</b><span>{fmt(x.d)}</span>{x.km > 0 && <span>{n0(x.km)} km</span>}{x.type && <span style={small}>{x.type}</span>}
                  <button type="button" onClick={() => nav(`/invoice/${x.id}`)} style={link}>bill #{x.bill}</button><b style={{ marginLeft: 'auto' }}>{rs(x.total)}</b></div>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>{x.parts.map((p, i) => <span key={i} title={p.code} style={{ background: p.work ? '#fff' : C.bg, border: `1px solid ${C.line}`, color: p.work ? C.sub : C.ink, borderRadius: 7, padding: '2px 7px', fontSize: 12 }}>{p.name || p.code}{p.q !== 1 ? ` ×${p.q}` : ''}</span>)}</div>
              </div>
            ))}
            {!all && <button type="button" onClick={() => setFull(v.key)} style={{ ...link, marginTop: 8 }}>पिछली {v.visits.length - 2} सर्विस भी देखें</button>}
          </section>
        );
      })}
      <Pager d={d} page={page} setPage={setPage} />
    </div>
  );
}

/** ➕ आज माल आया — मात्रा लिखो और जोड़ो. दाम, छूट, GST पिछली ख़रीद वाले */
function AddToday({ d, onDone, onErr }) {
  const l = d.last, p0 = { mrp: String(l?.mrp || d.mrp || ''), unit: String(l?.unit || (d.mrp ? Math.round(d.mrp / (1 + d.gst / 100) * 100) / 100 : '')), disc: String(l?.disc ?? 0), gst: String(l ? l.gst : d.gst) };
  const [qty, setQty] = useState(''), [date, setDate] = useState(today()), [p, setP] = useState(p0), [more, setMore] = useState(!num(p0.unit)), [busy, setBusy] = useState(false), id = useMemo(newId, [d]);
  const n = Number(qty), good = Number.isInteger(n) && n > 0, tax = num(p.unit) * n * (1 - num(p.disc) / 100), total = tax * (1 + num(p.gst) / 100);
  const save = async () => {
    if (!good) return onErr('कितने नग आए, लिखें।');
    if (!num(p.unit) && !num(p.mrp)) { setMore(true); return onErr('दाम भरें।'); }
    setBusy(true);
    try {
      await apiPost('/api/entry/stock', { formId: id, kind: d.acc ? 'acc' : 'parts', dir: 'in', date, supplier: l?.supplier || '', lines: [{ partId: d.part.id, code: d.part.code, name: d.part.name, hsn: d.hsn, mrp: p.mrp, unitPrice: p.unit, qty: n, uom: l?.uom || 'Nos', discPct: p.disc, gstRate: p.gst }] });
      await onDone(`${n} नग जुड़ गए: ${d.part.stock} → ${d.part.stock + n}`);
    } catch (e) { onErr(e.message); }
    setBusy(false);
  };
  const box = (k, t) => <label key={k} style={{ fontSize: 12.5, fontWeight: 800 }}>{t}<input inputMode="decimal" value={p[k]} onChange={e => setP({ ...p, [k]: e.target.value })} style={fld} /></label>;
  return (
    <div style={{ border: `2px solid ${C.green}`, borderRadius: 12, padding: 10, marginBottom: 8 }}>
      <b style={{ fontSize: 14.5 }}>➕ नया माल आया? यहीं जोड़ें</b>
      <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={{ fontSize: 13, fontWeight: 800, flex: '1 1 90px' }}>कितने नग<input inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} placeholder="जैसे 10" style={{ ...fld, fontSize: 18, fontWeight: 800 }} /></label>
        <label style={{ fontSize: 13, fontWeight: 800, flex: '1 1 130px' }}>तारीख़{date === today() ? ' (आज)' : ''}<input type="date" max={today()} value={date} onChange={e => setDate(e.target.value || today())} style={fld} /></label>
        <button type="button" disabled={busy} onClick={save} style={{ ...btn(C.green), flex: '1 1 120px', fontSize: 15, padding: '11px 12px' }}>{busy ? '⏳' : good ? `✅ ${n} जोड़ें` : '✅ जोड़ें'}</button>
      </div>
      {more ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6, marginTop: 6 }}>{box('mrp', 'MRP')}{box('unit', 'Unit ₹')}{box('disc', 'छूट %')}{box('gst', 'GST %')}</div>
        : <div style={{ ...small, marginTop: 6 }}>दाम {rs(num(p.unit))}{num(p.disc) ? `, छूट ${p.disc}%` : ''}{l ? ` (${fmt(l.date)} वाला)` : ''} <button type="button" onClick={() => setMore(true)} style={{ ...link, fontSize: 12.5 }}>दाम बदलें</button></div>}
      {good && num(p.unit) > 0 && <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 6 }}>stock {d.part.stock} → {d.part.stock + n} · bill {rs(total)}</div>}
    </div>
  );
}

/** एक part का खाता */
export function PartSheet({ id, part, onClose, owner = isOwner() }) {
  const nav = useNavigate(), [d, setD] = useState(null), [err, setErr] = useState(''), [cnt, setCnt] = useState(''), [min, setMin] = useState(part?.min ? String(part.min) : ''), [busy, setBusy] = useState(false), [ok, setOk] = useState('');
  const load = useCallback(() => apiFetch(`/api/inventory/moves?id=${id}`).then(setD).catch(e => setErr(e.message)), [id]);
  useEffect(() => { load(); const k = e => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [load, onClose]);
  const save = async (body, say) => {
    setBusy(true); setErr(''); setOk('');
    try {
      await apiPut(`/api/parts/${id}`, body);
      setOk(say); setCnt(''); await load(); window.dispatchEvent(new Event('vp-stock'));
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const p = d?.part || {}, num = cnt.trim() !== '' && Number.isInteger(Number(cnt)) && Number(cnt) >= 0;
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.6)', zIndex: 60, display: 'flex', justifyContent: 'center', alignItems: 'flex-end' }}>
      <div role="dialog" aria-modal="true" aria-label="part का खाता" onClick={e => e.stopPropagation()} style={{ background: '#fff', color: C.ink, width: '100%', maxWidth: 620, maxHeight: '92vh', overflowY: 'auto', borderRadius: '16px 16px 0 0', padding: 14 }}>
        <div style={{ display: 'flex', gap: 10 }}><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 900, fontSize: 17 }}>{p.name || part?.name || '…'}</div><div style={{ ...small, fontFamily: 'monospace' }}>{p.code || part?.code}</div>
          {(d?.aliases?.length > 0 || part?.merged) && <div style={small}>इसमें जुड़े: {[...new Set([...(d?.aliases || []), ...(part?.merged || [])])].join(', ')}</div>}</div>
          <button type="button" onClick={onClose} aria-label="बंद करें" style={{ ...btn('#fff', C.ink, C.line), alignSelf: 'flex-start' }}>✕</button></div>
        {err && <p role="alert" style={{ color: C.red, fontSize: 13.5 }}>{err}</p>}{ok && <p style={{ color: '#166534', fontWeight: 700, fontSize: 13.5 }}>✅ {ok}</p>}
        {!d && !err && <p style={small}>⏳ आ रहा है…</p>}
        {d && <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, margin: '10px 0' }}>
            {[['कुल आया', d.in, IN], ['कुल लगा', d.out, OUT], [p.est ? 'बचा ≈' : 'बचा', p.stock, C.ink]].map(([t, v, c]) => <div key={t} style={{ background: C.soft, borderTop: `3px solid ${c}`, borderRadius: 8, padding: '6px 8px' }}><div style={small}>{t}</div><b style={{ fontSize: 20 }}>{n0(v)}</b></div>)}
          </div>
          <p style={{ ...small, margin: '0 0 8px' }}>{p.est ? `≈ यह stock ख़रीद और bill के हिसाब से निकला है, गिना नहीं गया।${d.gap ? ` ${n0(d.gap)} नग ऐसे लगे जिनकी ख़रीद Excel में नहीं है।` : ''} एक बार गिनकर भर दें, फिर पक्का रहेगा।` : `✅ ${p.counted ? `${fmt(p.counted)} को` : ''} गिनकर भरा गया। उसके बाद का हर आना-जाना इसी पर जुड़ता-घटता है।`}</p>
          <AddToday d={d} onDone={async say => { setOk(say); setErr(''); await load(); window.dispatchEvent(new Event('vp-stock')); }} onErr={setErr} />
          {owner && <details style={{ background: C.soft, borderRadius: 10, padding: 10, marginBottom: 8 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5 }}>🔢 गिनकर stock ठीक करें, या "कम बचे" की सीमा भरें</summary>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 800, flex: '1 1 130px' }}>दुकान में गिनकर कितने हैं?<input type="number" min="0" inputMode="numeric" value={cnt} onChange={e => setCnt(e.target.value)} placeholder={String(p.stock)} style={fld} /></label>
            <button type="button" disabled={busy || !num} onClick={() => save({ stock: Number(cnt), counted: true }, `stock ${Number(cnt)} पक्का हुआ`)} style={{ ...btn(C.green), opacity: num ? 1 : .45 }}>🔢 यही stock है</button>
            <label style={{ fontSize: 13, fontWeight: 800, flex: '1 1 110px' }}>कितने बचें तो बताएँ<input type="number" min="0" inputMode="numeric" value={min} onChange={e => setMin(e.target.value)} placeholder="0" style={fld} /></label>
            <button type="button" disabled={busy} onClick={() => save({ minStock: Math.max(0, Number(min) || 0) }, 'सीमा सेव हुई')} style={btn('#fff', C.ink, C.line)}>सेव</button>
          </div></details>}
          <H sub={`${n0(d.total)} बार बदला, नया ऊपर`}>📒 पूरा खाता</H>
          {!d.list.length && <p style={small}>अभी कोई ख़रीद या bill नहीं।</p>}
          {d.list.map((x, i) => <MoveRow key={i} x={x} nav={nav} part={false} />)}
        </>}
      </div>
    </div>
  );
}

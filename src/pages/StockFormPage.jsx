// ════════════════════════════════════════════════════════════════════════════
// StockFormPage.jsx — 🔩 Parts और 🎁 Accessories की entry   (/parts-form · /accessory-form, और दाईं तरफ़ की खिड़की) 🆕 नया रूप
// ════════════════════════════════════════════════════════════════════════════
// Excel की एक पंक्ति = यहाँ की एक entry:
//   Part No डालो → नाम, HSN, MRP, दाम, छूट अपने-आप (पिछली ख़रीद से) → सिर्फ़ मात्रा भरो → ✅ → उसी तारीख़ में stock में जुड़ा, फ़ॉर्म फिर ख़ाली
//   दाम बढ़ा हो तो MRP बदल दो (Parts list में भी वही हो जाएगा). list में न हो तो नया part: पूरी जानकारी भरो. GST सबका 18%, इसलिए नहीं पूछते
//   किसका माल: सुराना / राज / आकाश (Accessories: सुराना / साहू). आकाश और साहू की sheet में सिर्फ़ रेट होता है, इसलिए वहाँ भी सिर्फ़ रेट
// नीचे: चढ़ी हुई entries की Excel जैसी सूची (components/EntrySheet.jsx)
// ➖ बिना bill के निकला और 🔢 गिनकर मिलाना: सबसे नीचे अलग बटन (?mode=out | count)
// server: routes/stockEntry.js · नियम: utils/stockEntry.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { autoDetectCategory } from '../utils/partCategory';
import ItemPick, { Qty } from '../components/ItemPick';
import EntrySheet from '../components/EntrySheet';
import { C, btn, card, grid2, chip, fld, rs, num, today, fmt, Page, topBtn, Section, F, Err, linkBtn, goField, goTop, draft, newId, CopyBtn, useFormNav, useFormQuery, Dock } from '../components/EntryKit';

const KIND = {
  parts: { icon: '🔩', title: 'Parts', color: '#1d4ed8', sups: [['SURANA', 'सुराना'], ['RAJ', 'राज'], ['AKASH', 'आकाश']], plain: ['AKASH'], hint: 'जैसे 17220-K0N-D00', other: ['/accessory-form', '🎁 Accessories'] },
  acc: { icon: '🎁', title: 'Accessories', color: '#7c3aed', sups: [['SURANA', 'सुराना'], ['SAHU', 'साहू']], plain: ['SAHU'], hint: 'जैसे Helmet या 08302-K0N-A00ZA', other: ['/parts-form', '🔩 Parts'] },
};
const REASONS = ['गाड़ी के साथ दिया', 'दुकान में लगा', 'टूटा / ख़राब', 'कंपनी को वापस'];
const REMARKS = ['HELMET', 'LEG GUARD', 'MATTY', 'TANK COVER', 'ACTIVA KIT', 'SEAT COVER', 'SIDE STAND'];
const GST = 18, BASE = 1 / (1 + GST / 100), r2 = n => Math.round(n * 100) / 100, s = v => (v ? String(r2(v)) : ''), flat = v => String(v || '').toUpperCase().replace(/[^A-Z0-9\u0900-\u097F]/g, '');
const dayBack = n => new Date(Date.now() + 330 * 60000 - n * 864e5).toISOString().slice(0, 10);
const ROW = () => ({ id: newId(), partId: '', code: '', name: '', hsn: '', mrp: '', unit: '', qty: '', uom: 'Nos', disc: '', remark: '', st: '', auto: true, ratio: BASE, stock: 0, oldMrp: 0 });      // st: '' ख़ाली · 'old' list में है · 'new' नया part
const box = kind => { const k = `vpStockWait-${kind}`; return { get: () => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } }, set: v => { try { if (v.length) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* */ } } }; };

/** पिछली ख़रीद से दाम: पहले उसी supplier की, नहीं तो किसी और की */
function priceOf(x, sup, K, disc) {
  const by = x.by || {}, gstOnes = Object.entries({ ...by, ...(x.last ? { [x.last.supplier]: by[x.last.supplier] || x.last } : {}) }).filter(([k]) => !K.plain.includes(k)).map(e => e[1]).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (K.plain.includes(sup)) { const l = by[sup] || (x.last?.supplier === sup ? x.last : null); return { mrp: s(x.mrp), unit: l ? s(l.unit) : '', disc: '', ratio: 0 }; }
  const l = by[sup] || gstOnes.find(z => z.supplier === sup) || gstOnes[0], mrp = x.mrp || l?.mrp || 0, ratio = l && l.gst === GST && l.mrp > 0 && l.unit > 0 && l.unit <= l.mrp ? l.unit / l.mrp : BASE;
  return { mrp: s(mrp), unit: s(mrp ? mrp * ratio : l?.unit), disc: s(l ? l.disc : disc), ratio };
}

export default function StockFormPage({ user, kind = 'parts' }) {
  const go = useFormNav(), inDock = useContext(Dock), query = useFormQuery(), K = KIND[kind], D = useMemo(() => draft(`vpStockForm-${kind}`), [kind]), W = useMemo(() => box(kind), [kind]), owner = user?.role === 'admin';
  const [mode, setMode] = useState(() => (query.get('mode') === 'count' && owner ? 'count' : query.get('mode') === 'out' ? 'out' : 'in')), [op, setOp] = useState(null), [left, setLeft] = useState([]), [ver, setVer] = useState(0), [err, setErr] = useState(''), [said, setSaid] = useState(null);
  const [h, setH] = useState(() => { const o = D.get()?.h; return { sup: o?.sup || K.sups[0][0], date: o?.day === today() ? o.date : today(), bill: o?.day === today() ? o.bill || '' : '' }; }), [r, setR] = useState(() => D.get()?.r || ROW()), [wait, setWait] = useState(() => W.get().map(x => ({ ...x, msg: '' })));
  const line = useRef(Promise.resolve()), tick = useRef(0), find = useRef(null), plain = K.plain.includes(h.sup), edit = o => { setR(x => ({ ...x, ...o })); if (err) setErr(''); };
  const load = useCallback(() => { apiFetch(`/api/entry/stock/options?kind=${kind}`).then(setOp).catch(e => setErr(e.message)); if (owner) apiFetch(`/api/entry/stock/left?kind=${kind}`).then(setLeft).catch(() => {}); }, [kind, owner]);
  useEffect(() => { load(); }, [load]); useEffect(() => { D.set({ h: { ...h, day: today() }, r }); }, [h, r, D]);
  const items = useMemo(() => (op ? [...op.items].sort((a, b) => (a.acc === (kind === 'acc') ? 0 : 1) - (b.acc === (kind === 'acc') ? 0 : 1)) : null), [op, kind]), mine = useMemo(() => items?.filter(x => x.acc === (kind === 'acc')) || null, [items, kind]);
  /** सेव हुआ → सूची, "Excel में नहीं" और पीछे खुला पेज ताज़ा (जल्दी-जल्दी भरें तो एक ही बार) */
  const fresh = useCallback(() => { clearTimeout(tick.current); tick.current = setTimeout(() => { setVer(v => v + 1); if (owner) apiFetch(`/api/entry/stock/left?kind=${kind}`).then(setLeft).catch(() => {}); window.dispatchEvent(new Event('vp-stock')); }, 500); }, [kind, owner]);

  // ── part चुनना ──────────────────────────────────────────────────────────────
  const choose = (x, sup = h.sup) => { edit({ partId: x.id, code: x.code, name: x.name, hsn: x.hsn || '', uom: x.last?.uom || 'Nos', remark: x.last?.remark || '', st: 'old', auto: true, stock: x.stock || 0, oldMrp: x.id ? x.mrp || 0 : 0, was: x.last?.qty ? { d: x.last.date, q: x.last.qty } : null, ...priceOf(x, sup, K, op?.disc) }); goField('qty'); };
  const newOne = q => { const code = /\d/.test(q) && !/\s/.test(q.trim()); edit({ ...ROW(), id: r.id, st: 'new', code: code ? q.trim().toUpperCase() : '', name: code ? '' : q.trim().toUpperCase(), disc: plain ? '' : s(op?.disc), ratio: plain ? 0 : BASE }); goField(code ? 'name' : 'code'); };
  const reset = () => { setR(ROW()); setErr(''); setTimeout(() => find.current?.focus({ preventScroll: true }), 60); };
  // 🆕 📝 डिमांड से आए (?code=&qty=&sup=): वही part, मात्रा और supplier भरा हुआ
  const pre = useRef(query.get('code') || ''); useEffect(() => { const code = pre.current; if (!items || !code) return; pre.current = ''; const sup = K.sups.some(z => z[0] === query.get('sup')) ? query.get('sup') : h.sup, x = items.find(z => flat(z.code) === flat(code)); if (sup !== h.sup) setH(o => ({ ...o, sup })); if (x) choose(x, sup); else { newOne(code); edit({ name: (query.get('name') || '').toUpperCase() }); } if (Number(query.get('qty')) > 0) edit({ qty: query.get('qty') }); }, [items]);      // eslint-disable-line react-hooks/exhaustive-deps
  const setSup = sup => { setH(x => ({ ...x, sup })); if (r.st === 'old') { const x = items?.find(z => (r.partId ? z.id === r.partId : flat(z.code) === flat(r.code) && z.name === r.name)); if (x) edit({ auto: true, ...priceOf(x, sup, K, op?.disc) }); } else if (r.st === 'new') edit(K.plain.includes(sup) ? { ratio: 0, unit: '', disc: '', auto: true } : { ratio: BASE, unit: s(num(r.mrp) * BASE), disc: r.disc || s(op?.disc), auto: true }); };
  const setMrp = v => edit({ mrp: v, ...(r.auto && r.ratio ? { unit: s(num(v) * r.ratio) } : {}) });
  const q = num(r.qty), gross = num(r.unit) * q, dAmt = plain ? 0 : gross * num(r.disc) / 100, tax = gross - dAmt, half = plain ? 0 : tax * GST / 200, total = tax + 2 * half, up = r.st === 'old' && r.oldMrp > 0 && num(r.mrp) > 0 && num(r.mrp) !== r.oldMrp;

  // ── सेव: फ़ॉर्म तुरंत ख़ाली, सर्वर पर पीछे से जाता है. न जाए तो यहीं लाल दिखता है ────────────
  const put = useCallback(fn => { const v = fn(W.get()); W.set(v); setWait(v); }, [W]);
  const send = useCallback(w => { line.current = line.current.then(async () => {
    put(l => l.map(x => (x.id === w.id ? { ...x, msg: '' } : x)));
    try {
      const a = await apiPost('/api/entry/stock', { formId: w.id, kind, dir: 'in', date: w.date, supplier: w.sup, billNo: w.bill, lines: [w.line] }), it = a.items?.[0]; put(l => l.filter(x => x.id !== w.id));
      if (it) { setSaid({ n: it.name || it.code, a: it.before, b: it.after, d: w.date, fresh: it.fresh }); setOp(o => { if (!o) return o; const last = { unit: num(w.line.unitPrice), disc: num(w.line.discPct), gst: w.line.gstRate, mrp: num(w.line.mrp), date: w.date, uom: w.line.uom, supplier: w.sup, remark: w.line.remark, qty: w.line.qty }, at = o.items.findIndex(x => x.id === it.id || (!x.id && flat(x.code || x.name) === flat(it.code || it.name))), was = at >= 0 ? o.items[at] : { acc: kind === 'acc', hsn: w.line.hsn, gst: GST, mrp: num(w.line.mrp), n: 0 }, now = { ...was, id: it.id, code: it.code, name: it.name, stock: it.after, n: (was.n || 0) + 1, last, by: { ...(was.by || (was.last ? { [was.last.supplier]: was.last } : {})), [w.sup]: last }, ...(w.line.setMrp ? { mrp: num(w.line.mrp) } : {}) }; return { ...o, items: at >= 0 ? o.items.map((x, i) => (i === at ? now : x)) : [...o.items, now] }; }); }
      fresh();
    } catch (e) { put(l => l.map(x => (x.id === w.id ? { ...x, msg: e.message || 'internet देखें' } : x))); }
  }); }, [kind, put, fresh]);
  const first = useRef(true); useEffect(() => { if (!first.current) return; first.current = false; W.get().forEach(send); }, [W, send]);      // पिछली बार जो नहीं जा पाई (दोबारा भेजने से दोहरी नहीं बनती)
  const save = e => {
    e?.preventDefault(); const bad = (m, f) => { setErr(m); goField(f); };
    if (!r.st) return bad('पहले Part No डालें।', 'find'); if (r.st === 'new' && !r.name.trim()) return bad('नए part का नाम भरें।', 'name'); if (r.st === 'new' && kind === 'parts' && !plain && !r.code.trim()) return bad('नए part का Part No भरें।', 'code');
    if (!(q > 0) || !Number.isInteger(q)) return bad('कितने नग आए, लिखें।', 'qty'); if (!(num(r.unit) > 0)) return bad(plain ? 'रेट भरें।' : 'MRP या Unit Price भरें।', plain ? 'unit' : 'mrp'); if (num(r.disc) > 100) return bad('छूट % जाँचें।', 'disc');
    const same = r.st === 'new' && r.code && items?.find(x => x.id && flat(x.code) === flat(r.code)); if (same) { choose(same); return setErr(`${same.code} पहले से list में है, उसकी जानकारी भर दी। मात्रा देखकर सेव करें।`); }
    const w = { id: r.id, date: h.date, sup: h.sup, bill: h.bill, line: { partId: r.partId, code: r.code.trim().toUpperCase(), name: r.name.trim().toUpperCase(), hsn: r.hsn, mrp: r.mrp, unitPrice: r.unit, qty: q, uom: r.uom || 'Nos', discPct: plain ? 0 : num(r.disc), gstRate: plain ? 0 : GST, remark: r.remark, setMrp: !!r.partId && up, category: autoDetectCategory(r.hsn, r.name) } };
    setSaid(null); put(l => [...l, w]); send(w); reset(); return undefined;
  };
  /** सूची से वापस फ़ॉर्म में: पुरानी हटी, अब सुधारकर फिर सेव करें */
  const back = x => { const it = items?.find(z => (x.partId ? z.id === x.partId : flat(z.code) === flat(x.code))); setH({ sup: K.sups.some(z => z[0] === x.sup) ? x.sup : K.sups[0][0], date: x.d, bill: x.bill }); setR({ ...ROW(), st: it ? 'old' : 'new', partId: it?.id || '', code: x.code || it?.code || '', name: x.name, hsn: x.hsn, mrp: s(x.mrp), unit: s(x.unit), qty: String(x.qty), uom: x.uom, disc: s(x.disc), remark: x.remark, stock: Math.max(0, (it?.stock || 0) - x.qty), oldMrp: it?.mrp || 0, auto: true, ratio: x.mrp ? x.unit / x.mrp : BASE }); load(); fresh(); goTop(); };

  const head = { icon: K.icon, title: `${K.title} की entry`, color: K.color, sub: 'Part No डालें, मात्रा भरें, stock में जुड़ जाएगा', right: <><button type="button" onClick={() => go(kind === 'acc' ? '/parts?tab=acc' : '/parts?tab=buy')} style={topBtn}>📊 पूरा हिसाब और chart</button><button type="button" onClick={() => go(K.other[0])} style={topBtn}>{K.other[1]}</button></> };
  if (mode !== 'in') return <Page {...head}>{mode === 'count' ? <Count kind={kind} items={mine} done={() => { load(); fresh(); }} back={() => setMode('in')} /> : <Out kind={kind} items={mine} done={() => { load(); fresh(); }} back={() => setMode('in')} />}</Page>;
  const line1 = c => ({ border: `1px solid ${c}` }), auto = r.st === 'old' ? { background: '#f0fdf4', ...line1('#bbf7d0') } : {}, off = !r.st, small = { fontSize: 12.5, color: C.sub }, x = v => rs(v);
  return (
    <Page {...head}>
      {owner && !inDock && <button type="button" onClick={() => go(`/bills?kind=${kind}`)} style={{ ...btn('#fff', '#1e40af', '#93c5fd'), width: '100%', marginBottom: 10, padding: '11px 12px', textAlign: 'left' }}>📸 पक्का बिल है? उसकी फ़ोटो डालें, ऐप पढ़कर entry कर देगा ›</button>}
      <form onSubmit={save} style={{ ...card, padding: '12px 12px 4px' }}>
        <div style={{ marginRight: inDock || window.innerWidth > 900 ? 0 : 56 }}>
          <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>किसका माल है</div>
          <div role="radiogroup" aria-label="किसका माल है" style={{ display: 'flex', gap: 6, marginBottom: 10 }}>{K.sups.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={h.sup === k} onClick={() => setSup(k)} style={{ ...chip(h.sup === k), flex: 1, padding: '11px 4px', fontSize: 15, ...(h.sup === k ? { background: K.color, border: `1px solid ${K.color}` } : {}) }}>{t}</button>)}</div>
        </div>
        <div data-f="date" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}><span style={{ fontSize: 13, fontWeight: 800 }}>तारीख़</span>{[[today(), 'आज'], [dayBack(1), 'कल']].map(([d, t]) => <button key={d} type="button" aria-pressed={h.date === d} onClick={() => setH({ ...h, date: d })} style={{ ...chip(h.date === d), padding: '7px 11px' }}>{t}</button>)}<input type="date" aria-label="तारीख़" max={today()} value={h.date} onChange={e => setH({ ...h, date: e.target.value || today() })} style={{ ...fld, width: 'auto', flex: '1 1 130px', marginTop: 0, padding: '7px 8px' }} /></div>

        <Search box={find} K={K} items={items} r={r} choose={choose} newOne={newOne} reset={reset} set={v => edit({ code: v })} />
        {r.st === 'new' && <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '8px 10px', fontSize: 13.5, fontWeight: 700, marginBottom: 10 }}>🆕 यह नया part है। पूरी जानकारी एक बार भर दें, अगली बार Part No डालते ही सब आ जाएगा।</div>}
        <F name="name" l="Description (नाम)" need={r.st === 'new'} v={r.name} set={v => edit({ name: v.toUpperCase() })} disabled={r.st !== 'new'} placeholder={off ? 'अपने-आप आएगा' : ''} style={auto} />
        <div style={grid2}>
          <F name="qty" l="Qty (कितने नग)" need inputMode="numeric" v={r.qty} set={v => edit({ qty: v.replace(/\D/g, '').slice(0, 4) })} disabled={off} placeholder="0" style={{ fontSize: 21, fontWeight: 900, textAlign: 'center', border: off ? `1px solid ${C.line}` : `2px solid ${C.green}` }} />
          <F name="mrp" l={plain ? 'MRP (पता हो तो)' : 'MRP ₹'} need={r.st === 'new' && !plain} inputMode="decimal" v={r.mrp} set={setMrp} disabled={off} style={{ fontSize: 18, fontWeight: 800, ...(up ? { background: '#fffbeb', ...line1('#fbbf24') } : auto) }} />
          <F name="unit" l={plain ? 'रेट ₹ (एक नग)' : 'Unit Price ₹'} need={plain && !off} inputMode="decimal" v={r.unit} set={v => edit({ unit: v, auto: false })} disabled={off} style={auto} />
          {!plain && <F name="disc" l="Disc %" inputMode="decimal" v={r.disc} set={v => edit({ disc: v })} disabled={off} style={auto} />}
          <F name="hsn" l="HSN Code" inputMode="numeric" v={r.hsn} set={v => edit({ hsn: v })} disabled={r.st !== 'new'} style={auto} />
          <F name="uom" l="UoM" v={r.uom} set={v => edit({ uom: v })} disabled={off} style={auto} />
          <F name="bill" l="bill नंबर (मर्ज़ी)" v={h.bill} set={v => setH({ ...h, bill: v })} />
          {kind === 'acc' && <><F name="remark" l="Remark" v={r.remark} set={v => edit({ remark: v.toUpperCase() })} disabled={off} list="acc-rem" style={auto} /><datalist id="acc-rem">{[...new Set([...(op?.remarks || []), ...REMARKS])].map(z => <option key={z} value={z} />)}</datalist></>}
        </div>
        {up && <div role="status" style={{ fontSize: 13.5, fontWeight: 800, color: C.amber, marginBottom: 8 }}>{num(r.mrp) > r.oldMrp ? '▲ दाम बढ़ा' : '▼ दाम घटा'}: MRP {x(r.oldMrp)} से {x(num(r.mrp))}। Parts list में भी यही हो जाएगा।</div>}
        {r.was?.d === h.date && <div role="status" style={{ fontSize: 13, fontWeight: 700, color: C.amber, marginBottom: 8 }}>👀 {fmt(h.date)} में इसके {r.was.q} नग पहले से चढ़े हैं। वही bill दोबारा तो नहीं भर रहे?</div>}
        {!off && <div style={{ background: C.soft, borderRadius: 10, padding: '9px 11px', fontSize: 13.5, marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>stock <b>{r.stock} → <span style={{ color: C.green, fontSize: 16 }}>{r.stock + q}</span></b></span><span>कुल <b style={{ fontSize: 17 }}>{x(total)}</b></span></div>
          <div style={small}>{plain ? 'इनके bill में GST अलग नहीं' : `छूट ${x(dAmt)} · Taxable ${x(tax)} · SGST 9% ${x(half)} · CGST 9% ${x(half)}`}</div></div>}
        <Err>{err}</Err>
        <button type="submit" style={{ ...btn(C.green), width: '100%', fontSize: 17, padding: 14, marginBottom: 10 }}>{q > 0 ? `✅ ${q} नग stock में जोड़ें` : '✅ stock में जोड़ें'}</button>
      </form>
      {said && <div role="status" style={{ ...card, background: '#f0fdf4', borderColor: '#86efac', color: '#166534', fontWeight: 800, fontSize: 14.5 }}>✅ {said.n}{said.fresh ? ' (list में नया)' : ''}: stock {said.a} → {said.b}<span style={{ fontWeight: 600 }}> · {fmt(said.d)} में चढ़ा</span></div>}
      {wait.map(w => <div key={w.id} style={{ ...card, padding: '9px 11px', fontSize: 14, borderColor: w.msg ? '#fecaca' : '#fde68a', background: w.msg ? '#fef2f2' : '#fffbeb' }}><b>{w.msg ? '❌' : '⏳'} {w.line.name || w.line.code} × {w.line.qty}</b>{w.msg ? <><div style={{ color: '#b91c1c', fontWeight: 700 }}>सेव नहीं हुई: {w.msg}</div><div style={{ display: 'flex', gap: 6, marginTop: 6 }}><button type="button" onClick={() => send(w)} style={{ ...btn(C.green), flex: 1 }}>🔁 फिर भेजें</button><button type="button" onClick={() => window.confirm('यह entry छोड़ दें? stock में कुछ नहीं जुड़ेगा।') && put(l => l.filter(z => z.id !== w.id))} style={{ ...btn('#fff', '#b91c1c', '#fecaca'), flex: 1 }}>छोड़ दें</button></div></> : <span style={small}> सेव हो रही है…</span>}</div>)}

      <EntrySheet kind={kind} ver={ver} sups={K.sups} onBack={back} onGone={() => { load(); fresh(); }} />
      {owner && left.length > 0 && <details style={{ ...card, background: '#fefce8', borderColor: '#fde68a' }}><summary style={{ fontWeight: 900, fontSize: 14.5, cursor: 'pointer' }}>📋 {left.reduce((t, g) => t + g.lines.length, 0)} entries आपकी Excel में अभी नहीं हैं</summary><div style={{ fontSize: 13, color: C.sub, margin: '6px 0' }}>कॉपी करके laptop पर उसी sheet की अगली ख़ाली पंक्ति के <b>A</b> कॉलम में चिपका दें। Excel बाद में import करेंगे तो ये दोबारा नहीं जुड़ेंगी।</div>
        {left.map(g => <div key={g.sheet} style={{ borderTop: '1px dashed #fde68a', padding: '8px 0', fontSize: 14 }}><b>{g.sheet} sheet</b> · {g.lines.length} पंक्तियाँ · {x(g.total)} <span style={small}>{fmt(g.date)}{g.to !== g.date ? ` से ${fmt(g.to)}` : ''}</span><div style={{ display: 'flex', gap: 6, marginTop: 6 }}><CopyBtn text={g.text}>📋 {g.lines.length} पंक्तियाँ कॉपी</CopyBtn><button type="button" onClick={async () => { if (!window.confirm(`${g.sheet} sheet में ये ${g.lines.length} पंक्तियाँ डाल दीं?`)) return; try { await apiPost('/api/entry/stock/in-excel', { groups: g.groups }); fresh(); } catch (e) { window.alert(e.message); } }} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>✅ Excel में डाल दीं</button></div></div>)}</details>}
      <section style={{ ...card, background: C.soft }}><b style={{ fontSize: 14 }}>stock के दूसरे काम</b>
        {[['out', '➖ बिना bill के निकला', 'टूटा, दुकान में लगा या कंपनी को वापस किया। bill बने तो stock अपने-आप घटता है।'], ['count', '🔢 गिनकर stock ठीक करें', 'दुकान में जितने नग सच में रखे हैं वही लिख दें। यह ख़रीद नहीं गिनी जाती।']].filter(z => owner || z[0] !== 'count').map(([k, t, d]) => <button key={k} type="button" onClick={() => { setMode(k); goTop(); }} style={{ ...btn('#fff', C.ink, C.line), width: '100%', textAlign: 'left', marginTop: 8 }}>{t}<span style={{ display: 'block', fontWeight: 500, fontSize: 12.5, color: C.sub }}>{d}</span></button>)}</section>
    </Page>
  );
}

/** Part No का खाना: लिखते ही मिलते-जुलते नीचे. पूरा नंबर मिल गया तो ख़ुद चुन लेता है */
function Search({ box: ref, K, items, r, choose, newOne, reset, set }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), k = flat(q), skip = useRef('');      // ✕ बदलें दबाया → वही नंबर दोबारा ख़ुद न चुने (हो सकता है नए part का नंबर उसी से शुरू होता हो)
  const list = useMemo(() => { if (!items || k.length < 2) return []; const w = q.toUpperCase().split(/\s+/).map(flat).filter(Boolean), rank = x => { const c = flat(x.code), n = flat(x.name); return c === k ? 0 : c.startsWith(k) ? 1 : c.includes(k) ? 2 : n.startsWith(k) ? 3 : w.every(z => (c + n).includes(z)) ? 4 : 9; }; return items.map(x => [rank(x), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || (b[1].n || 0) - (a[1].n || 0)).slice(0, 8).map(x => x[1]); }, [items, k, q]);
  const exact = k.length >= 4 ? list.find(x => flat(x.code) === k) : null, go = x => { skip.current = ''; setQ(''); setOpen(false); choose(x); }, fresh = () => { const v = q; setQ(''); setOpen(false); newOne(v); };
  useEffect(() => { if (!exact || k.length < 8 || k === skip.current || items.some(x => x !== exact && flat(x.code).startsWith(k))) return undefined; const t = setTimeout(() => go(exact), 350); return () => clearTimeout(t); }, [exact, k]);      // eslint-disable-line react-hooks/exhaustive-deps -- ज़रा रुककर, ताकि लंबा नंबर लिखते-लिखते बीच में न चुन ले
  if (r.st) return (
    <div data-f="code" style={{ marginBottom: 9 }}><span style={{ fontSize: 13, fontWeight: 800 }}>Part No{r.st === 'new' && K.title === 'Parts' && <span style={{ color: C.red }}> *</span>}</span>
      <div style={{ display: 'flex', gap: 6, marginTop: 3 }}>{r.st === 'new' ? <input value={r.code} onChange={e => set(e.target.value.toUpperCase())} aria-label="Part No" autoComplete="off" style={{ ...fld, marginTop: 0, flex: 1, fontFamily: 'monospace', fontWeight: 800 }} /> : <div style={{ ...fld, marginTop: 0, flex: 1, background: '#f0fdf4', borderColor: '#86efac', fontWeight: 900, fontFamily: 'monospace', overflowWrap: 'anywhere' }}>✅ {r.code || 'नंबर नहीं है'}</div>}<button type="button" onClick={() => { skip.current = flat(r.code); reset(); }} style={{ ...btn('#fff', C.ink, C.line), whiteSpace: 'nowrap' }}>✕ बदलें</button></div></div>);
  return (
    <div data-f="find" style={{ marginBottom: 9, position: 'relative' }}><label style={{ fontSize: 13, fontWeight: 800 }}>Part No या नाम<span style={{ color: C.red }}> *</span>
      <input ref={ref} value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={e => { if (e.key !== 'Enter') return; e.preventDefault(); if (exact || list.length === 1) go(exact || list[0]); else if (!list.length && k.length > 1) fresh(); }} placeholder={items ? `🔍 ${K.hint}` : '⏳ list आ रही है…'} autoComplete="off" autoCapitalize="characters" enterKeyHint="search" style={{ ...fld, fontSize: 18, fontWeight: 800, padding: '13px 11px', borderColor: '#94a3b8' }} /></label>
      {open && items && k.length > 1 && <div role="listbox" aria-label="मिलते-जुलते parts" style={{ border: `1px solid ${C.line}`, borderRadius: 10, marginTop: 4, overflow: 'hidden', boxShadow: '0 8px 20px rgba(15,23,42,.12)' }}>
        {list.map(x => <button key={x.id || x.code || x.name} type="button" role="option" aria-selected={x === exact} onClick={() => go(x)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', background: x === exact ? '#f0fdf4' : '#fff', border: 'none', borderBottom: `1px solid ${C.line}`, padding: '10px 11px', textAlign: 'left', cursor: 'pointer', color: C.ink, fontSize: 14 }}><span style={{ minWidth: 0 }}><b style={{ fontFamily: 'monospace' }}>{x.code || '—'}</b><span style={{ display: 'block', fontSize: 13, color: C.sub, overflowWrap: 'anywhere' }}>{x.name}</span></span><span style={{ fontSize: 12.5, color: C.sub, whiteSpace: 'nowrap', textAlign: 'right' }}>stock <b style={{ color: x.stock > 0 ? C.green : '#b91c1c' }}>{x.stock}</b>{x.mrp > 0 && <span style={{ display: 'block' }}>MRP {rs(x.mrp)}</span>}</span></button>)}
        <button type="button" onClick={fresh} style={{ width: '100%', background: '#eff6ff', border: 'none', padding: '11px', textAlign: 'left', cursor: 'pointer', color: C.blue, fontWeight: 800, fontSize: 14 }}>➕ {list.length ? 'इनमें नहीं है। ' : 'list में नहीं मिला। '}"{q.trim().toUpperCase()}" नया part है</button></div>}
    </div>);
}

/** ➖ बिना bill के निकला */
function Out({ kind, items, done, back }) {
  const [f, setF] = useState({ id: newId(), l: [], reason: REASONS[1], date: today(), regNo: '', who: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [ok, setOk] = useState(null), set = o => { setF(x => ({ ...x, ...o })); setErr(''); };
  const save = async () => { if (!f.l.length) return setErr('पहले सामान चुनें।'); setBusy(true); try { const r = await apiPost('/api/entry/stock', { formId: f.id, kind, dir: 'out', date: f.date, reason: f.reason, customerName: f.who, regNo: f.regNo, lines: f.l.map(l => ({ partId: l.partId, code: l.code, qty: l.qty })) }); setOk(r); setF({ id: newId(), l: [], reason: f.reason, date: today(), regNo: '', who: '' }); done(); goTop(); } catch (e) { setErr(e.message); } return setBusy(false); };
  return (
    <Section title="➖ बिना bill के क्या निकला"><button type="button" onClick={back} style={{ ...linkBtn, marginBottom: 6 }}>← माल आया वाली entry पर वापस</button>
      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>जॉब कार्ड, सर्विस या PDF bill से stock अपने-आप घटता है। वह यहाँ दोबारा न भरें।</div>
      <Done r={ok} />
      {f.l.map((l, i) => (
        <div key={l.partId} style={{ display: 'flex', alignItems: 'center', gap: 7, borderBottom: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 13.5 }}><span style={{ flex: 1, minWidth: 0 }}><b>{l.name || l.code}</b><span style={{ display: 'block', fontSize: 12, color: C.sub }}>stock {l.stock} → {l.stock - l.qty}</span></span>
          <Qty v={l.qty} max={l.stock} set={v => set({ l: f.l.map((x, j) => (j === i ? { ...x, qty: v } : x)) })} /><button type="button" aria-label="हटाएँ" onClick={() => set({ l: f.l.filter((_, j) => j !== i) })} style={{ background: 'none', border: 'none', color: C.sub, cursor: 'pointer', padding: 6 }}>✕</button></div>))}
      <div style={{ margin: '8px 0 12px' }}><ItemPick need items={items} pick={x => !f.l.some(o => o.partId === x.id) && set({ l: [...f.l, { partId: x.id, code: x.code, name: x.name, stock: x.stock, qty: 1 }] })} /></div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{REASONS.map(r => <button key={r} type="button" aria-pressed={f.reason === r} onClick={() => set({ reason: r })} style={chip(f.reason === r)}>{r}</button>)}</div>
      <div style={grid2}><F l="तारीख़" need type="date" max={today()} v={f.date} set={v => set({ date: v })} /><F l="गाड़ी नंबर" v={f.regNo} set={v => set({ regNo: v.toUpperCase() })} /></div><F l="किसे दिया" v={f.who} set={v => set({ who: v })} />
      <Err>{err}</Err><button type="button" onClick={save} disabled={busy} style={{ ...btn('#b91c1c'), width: '100%', fontSize: 16, padding: 13 }}>{busy ? '⏳ सेव हो रहा है…' : '➖ stock से घटाएँ'}</button>
    </Section>);
}
const Done = ({ r }) => (r ? <div role="status" style={{ ...card, borderColor: '#bbf7d0', background: '#f0fdf4' }}><b style={{ color: '#166534' }}>✅ {r.dir === 'count' ? `${r.items.length} चीज़ों की गिनती भर गई` : `${r.qty} नग stock से घटे`}</b>{r.items.map((x, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5, padding: '3px 0' }}><span>{x.name || x.code}</span><b style={{ whiteSpace: 'nowrap' }}>{x.before} → {x.after}</b></div>)}</div> : null);

/** 🔢 दुकान में अभी जितना रखा है वही stock — शुरू में एक बार, और जब भी गिनकर मिलाना हो */
function Count({ kind, items, done, back }) {
  const [list, setL] = useState([]), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [ok, setOk] = useState(null), set = l => { setL(l); setErr(''); };
  const add = x => !list.some(o => (x.id ? o.partId === x.id : o.name === x.name)) && set([...list, { partId: x.id, code: x.code, name: x.name, hsn: x.hsn || '', mrp: x.mrp || x.last?.mrp || 0, gstRate: x.gst || 18, stock: x.stock || 0, qty: '' }]), left = (items || []).filter(x => !x.id && !list.some(o => o.name === x.name));
  const save = async () => { const i = list.findIndex(x => x.qty === ''); if (!list.length) return setErr('पहले सामान चुनें।'); if (i >= 0) { setErr(`${list[i].name || list[i].code}: गिनती भरें (न हो तो 0)।`); return goField(`line${i}`); } setBusy(true); try { const r = await apiPost('/api/entry/stock/count', { kind, lines: list.map(x => ({ ...x, category: autoDetectCategory(x.hsn, x.name) })) }); setOk(r); setL([]); done(); goTop(); } catch (e) { setErr(e.message); } return setBusy(false); };
  return (
    <Section title="🔢 दुकान में अभी कितना है"><button type="button" onClick={back} style={{ ...linkBtn, marginBottom: 6 }}>← माल आया वाली entry पर वापस</button>
      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>गिनकर जो लिखेंगे, वही stock हो जाएगा। यह ख़रीद नहीं है, इसलिए P&L में कुछ नहीं जुड़ता।</div>
      <Done r={ok} />
      {list.map((l, i) => (
        <div key={l.partId || l.name + i} data-f={`line${i}`} style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 13.5 }}>
          <span style={{ flex: 1, minWidth: 0 }}><b>{l.name || l.code}</b><span style={{ display: 'block', fontSize: 12, color: C.sub }}>{l.partId ? `ऐप में ${l.stock}` : 'list में नई जुड़ेगी'}</span></span>
          <input value={l.qty} onChange={e => set(list.map((x, j) => (j === i ? { ...x, qty: e.target.value.replace(/\D/g, '') } : x)))} inputMode="numeric" placeholder="गिनती" aria-label={`${l.name || l.code} की गिनती`} style={{ width: 78, padding: '9px 8px', fontSize: 16, fontWeight: 800, textAlign: 'center', border: `1px solid ${C.line}`, borderRadius: 9 }} />
          <button type="button" aria-label="हटाएँ" onClick={() => set(list.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: C.sub, cursor: 'pointer', padding: 6 }}>✕</button></div>))}
      <div style={{ margin: '8px 0 12px' }}><ItemPick items={items} pick={add} onNew={v => add({ id: '', code: '', name: v.trim().toUpperCase() })} placeholder={kind === 'acc' ? '🔍 जैसे Helmet, Front Pipe' : '🔍 नाम या part code'} /></div>
      {kind === 'acc' && left.length > 0 && <button type="button" onClick={() => set([...list, ...left.map(x => ({ partId: '', code: x.code, name: x.name, hsn: x.hsn || '', mrp: x.mrp || 0, gstRate: x.gst || 18, stock: 0, qty: '' }))])} style={{ ...linkBtn, marginBottom: 10 }}>📋 Excel में पहले ख़रीदी {left.length} चीज़ें एक साथ लाएँ</button>}
      <Err>{err}</Err><button type="button" onClick={save} disabled={busy} style={{ ...btn(C.blue), width: '100%', fontSize: 16, padding: 13 }}>{busy ? '⏳ सेव हो रहा है…' : '✅ यही stock सेव करें'}</button>
    </Section>);
}

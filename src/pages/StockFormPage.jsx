// ════════════════════════════════════════════════════════════════════════════
// StockFormPage.jsx — 🆕 🔩 Parts और 🎁 Accessories का फ़ॉर्म   (/parts-form · /accessory-form)
//
// खाने Excel की "Parts" और "AcS_SUR" sheet वाले ही; हिसाब भी वही (दाम × मात्रा − छूट + GST).
//   ➕ आया   → Parts list के stock में जुड़ता है (नई चीज़ हो तो list में बनती है), P&L में उस महीने का ख़र्च
//   🔢 गिनती → दुकान में जितना है वही stock (ख़रीद नहीं, P&L में कुछ नहीं जुड़ता)
//   ➖ निकला → stock से घटता है (बिना bill वाला). bill से अपने-आप घटता है — जॉब कार्ड, सर्विस, PDF import.
// server: routes/stockEntry.js · नियम: utils/stockEntry.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { autoDetectCategory } from '../utils/partCategory';
import ItemPick, { Qty } from '../components/ItemPick';
import { C, btn, card, grid2, chip, rs, num, today, fmt, Page, topBtn, Section, F, Money, Seg, Err, linkBtn, goField, goTop, draft, newId, CopyBtn, useFormNav } from '../components/EntryKit';

const KIND = {
  parts: { icon: '🔩', title: 'Parts', color: '#1d4ed8', sheet: 'Parts', supplier: '', other: ['/accessory-form', '🎁 Accessories'] },
  acc: { icon: '🎁', title: 'Accessories', color: '#7c3aed', sheet: 'AcS_SUR', supplier: 'SURANA', other: ['/parts-form', '🔩 Parts'] },
};
const REASONS = ['गाड़ी के साथ दिया', 'दुकान में लगा', 'टूटा / ख़राब', 'कंपनी को वापस'];
const REMARKS = ['HELMET', 'LEG GUARD', 'MATTY', 'TANK COVER', 'ACTIVA KIT', 'SEAT COVER', 'SIDE STAND'];
const r2 = n => Math.round(n * 100) / 100;
const s = v => (v ? String(r2(v)) : '');
const calc = l => { const g = num(l.unitPrice) * num(l.qty), d = g * num(l.discPct) / 100, t = g - d, x = t * num(l.gstRate) / 100; return { disc: d, taxable: t, gst: x, total: t + x }; };
const empty = kind => ({ formId: newId(), dir: 'in', date: today(), supplier: KIND[kind].supplier, billNo: '', lines: [], out: [], cnt: [], reason: REASONS[0], customerName: '', regNo: '' });

export default function StockFormPage({ user, kind = 'parts' }) {
  const go = useFormNav(), K = KIND[kind], D = useMemo(() => draft(`vpStockDraft-${kind}`), [kind]), owner = user?.role === 'admin';
  const [f, setF] = useState(() => D.get() || empty(kind));
  const [op, setOp] = useState(null);
  const [recent, setRecent] = useState([]);
  const [left, setLeft] = useState([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = o => { setF(x => ({ ...x, ...o })); if (err) setErr(''); };

  const load = useCallback(() => {
    apiFetch(`/api/entry/stock/options?kind=${kind}`).then(setOp).catch(e => setErr(e.message));
    apiFetch(`/api/entry/stock/recent?kind=${kind}`).then(setRecent).catch(() => {});
    if (owner) apiFetch(`/api/entry/stock/left?kind=${kind}`).then(setLeft).catch(() => {});
  }, [kind, owner]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!done && (f.lines.length || f.out.length || f.cnt?.length)) D.set(f); }, [f, done, D]);

  const items = useMemo(() => (op ? (kind === 'acc' ? op.items.filter(x => x.acc) : op.items.filter(x => !x.acc)) : null), [op, kind]);
  const top = useMemo(() => (items || []).filter(x => x.last).sort((a, b) => String(b.last.date).localeCompare(String(a.last.date))), [items]);
  const fresh = () => { D.clear(); setF({ ...empty(kind), dir: f.dir }); setDone(null); setErr(''); load(); goTop(); };

  /** चुनते ही पिछली ख़रीद का दाम, छूट, GST भर जाए */
  const add = x => {
    const l = x.last || {}, gst = l.gst || x.gst || 18, mrp = x.mrp || l.mrp || 0, unit = l.unit && l.mrp ? l.unit * mrp / l.mrp : mrp / (1 + gst / 100);
    set({ lines: [...f.lines, { id: newId(), partId: x.id, code: x.code, name: x.name, hsn: x.hsn || '', mrp: s(mrp), oldMrp: x.id ? x.mrp : 0, unitPrice: s(unit), auto: true, ratio: mrp ? unit / mrp : 1 / 1.18, qty: '1', uom: l.uom || 'Nos', discPct: s(l.disc ?? op?.disc), gstRate: String(gst), remark: l.remark || '', setMrp: true }] });
  };
  const addNew = q => { const code = /\d/.test(q) && !/\s/.test(q.trim()); set({ lines: [...f.lines, { id: newId(), partId: '', isNew: true, code: code ? q.trim().toUpperCase() : '', name: code ? '' : q.trim().toUpperCase(), hsn: '', mrp: '', oldMrp: 0, unitPrice: '', auto: true, ratio: 1 / 1.18, qty: '1', uom: 'Nos', discPct: s(op?.disc), gstRate: '18', remark: '', setMrp: true }] }); };
  const edit = (i, o) => set({ lines: f.lines.map((l, j) => {
    if (j !== i) return l;
    const n = { ...l, ...o };
    if (o.gstRate !== undefined && l.auto && l.isNew) n.ratio = 1 / (1 + num(o.gstRate) / 100);
    if ((o.mrp !== undefined || o.gstRate !== undefined) && n.auto) n.unitPrice = s(num(n.mrp) * n.ratio);
    return n;
  }) });
  const sum = f.lines.reduce((t, l) => { const c = calc(l); return { qty: t.qty + num(l.qty), taxable: t.taxable + c.taxable, gst: t.gst + c.gst, total: t.total + c.total }; }, { qty: 0, taxable: 0, gst: 0, total: 0 });

  const save = async () => {
    setErr('');
    const bad = (m, i) => { setErr(m); if (i !== undefined) goField(`line${i}`); };
    if (f.dir === 'count') {
      const l = f.cnt || [], i = l.findIndex(x => x.qty === '');
      if (!l.length) return bad('पहले सामान चुनें।');
      if (i >= 0) return bad(`${l[i].name || l[i].code} — गिनती भरें (न हो तो 0)।`, i);
      setBusy(true);
      try {
        const r = await apiPost('/api/entry/stock/count', { kind, lines: l.map(x => ({ ...x, category: autoDetectCategory(x.hsn, x.name) })) });
        D.clear(); setDone(r); load(); goTop(); window.dispatchEvent(new Event('vp-stock'));
      } catch (e) { bad(e.message, e.data?.line); }
      return setBusy(false);
    }
    const isIn = f.dir === 'in', list = isIn ? f.lines : f.out;
    if (!list.length) return bad('पहले सामान चुनें।');
    if (isIn) for (let i = 0; i < list.length; i++) {
      const l = list[i];
      if (!l.name.trim()) return bad(`${i + 1} नंबर — सामान का नाम भरें।`, i);
      if (!(num(l.qty) > 0)) return bad(`${i + 1} नंबर — मात्रा भरें।`, i);
      if (!(num(l.mrp) > 0) && !(num(l.unitPrice) > 0)) return bad(`${i + 1} नंबर — MRP भरें।`, i);
    }
    setBusy(true);
    try {
      const r = await apiPost('/api/entry/stock', { formId: f.formId, kind, dir: f.dir, date: f.date, supplier: f.supplier, billNo: f.billNo, reason: f.reason, customerName: f.customerName, regNo: f.regNo,
        lines: isIn ? list.map(({ id, auto, ratio, oldMrp, isNew, ...l }) => ({ ...l, setMrp: !!l.partId && l.setMrp && num(l.mrp) !== oldMrp, category: autoDetectCategory(l.hsn, l.name) })) : list.map(l => ({ partId: l.partId, code: l.code, qty: l.qty })) });
      D.clear(); setDone(r); load(); goTop();
      try { window.dispatchEvent(new Event('vp-stock')); } catch { /* */ }
    } catch (e) { bad(e.message, e.data?.line); }
    setBusy(false);
  };
  const undo = async g => {
    if (!window.confirm(`${fmt(g.date)} की यह entry हटाएँ? stock भी वापस पहले जैसा हो जाएगा।`)) return;
    try { await apiPost('/api/entry/stock/undo', { group: g.group }); load(); window.dispatchEvent(new Event('vp-stock')); } catch (e) { window.alert(e.message); }
  };
  const inExcel = async g => { try { await apiPost('/api/entry/stock/in-excel', { group: g.group }); load(); } catch (e) { window.alert(e.message); } };

  const head = { icon: K.icon, title: `${K.title} — आया / निकला`, color: K.color, sub: 'stock, Parts list और P&L अपने-आप', right: <><button onClick={() => go('/parts')} style={topBtn}>📦 Parts list</button><button onClick={() => go(K.other[0])} style={topBtn}>{K.other[1]}</button></> };
  const more = (
    <>
      {owner && left.length > 0 && (
        <details style={{ ...card, background: '#fefce8', borderColor: '#fde68a' }}><summary style={{ fontWeight: 900, fontSize: 14.5, cursor: 'pointer' }}>📋 {left.length} ख़रीद Excel में नहीं है</summary>
          <div style={{ fontSize: 12.5, color: C.sub, margin: '6px 0' }}>कॉपी करके laptop पर <b>{K.sheet}</b> sheet की अगली ख़ाली पंक्ति के <b>A</b> कॉलम में चिपकाएँ। अगली बार Excel import करने पर यह ख़रीद दोबारा नहीं जुड़ेगी।</div>
          {left.map(g => <div key={g.group} style={{ borderTop: '1px dashed #fde68a', padding: '8px 0', fontSize: 13.5 }}><b>{fmt(g.date)}</b> · {g.lines.length} चीज़ें · {rs(g.total)}
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}><CopyBtn text={g.text}>📋 कॉपी</CopyBtn><button onClick={() => inExcel(g)} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>✅ Excel में डाल दी</button></div></div>)}
        </details>
      )}
      {recent.length > 0 && (
        <details style={card}><summary style={{ fontWeight: 900, fontSize: 14.5, cursor: 'pointer' }}>🕘 हाल की entries ({recent.length})</summary>
          {recent.map(g => (
            <div key={g.group} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px dashed ${C.line}`, padding: '8px 0', fontSize: 13.5 }}>
              <span style={{ minWidth: 0 }}><b style={{ color: g.dir === 'in' ? C.green : '#b91c1c' }}>{g.dir === 'in' ? '➕' : '➖'} {g.lines.map(l => `${l.name || l.code} ×${l.qty}`).slice(0, 3).join(', ')}{g.lines.length > 3 ? ` +${g.lines.length - 3}` : ''}</b>
                <span style={{ display: 'block', color: C.sub, fontSize: 12.5 }}>{[fmt(g.date), g.dir === 'in' ? rs(g.total) : g.remark, g.supplier, g.billNo && `bill ${g.billNo}`, g.by].filter(Boolean).join(' · ')}</span></span>
              {g.undo && <button onClick={() => undo(g)} style={{ ...btn('#fff', '#b91c1c', '#fecaca'), padding: '4px 9px', fontSize: 12, alignSelf: 'center', whiteSpace: 'nowrap' }}>↩️ हटाएँ</button>}
            </div>
          ))}
        </details>
      )}
    </>
  );

  if (done) return (
    <Page {...head}>
      <div style={{ ...card, borderColor: '#bbf7d0' }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: '#166534' }}>✅ {done.again ? 'यह entry पहले ही सेव हो चुकी है' : done.dir === 'count' ? `${done.items.length} चीज़ों की गिनती भर गई` : done.dir === 'in' ? `${done.qty} नग stock में जुड़े` : `${done.qty} नग stock से घटे`}</div>
        {done.dir === 'in' && <div style={{ fontSize: 14.5, fontWeight: 700 }}>कुल {rs(done.total)} · P&L में ख़र्च जुड़ गया</div>}
        <div style={{ marginTop: 8 }}>{done.items.map((x, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 13.5 }}><span>{x.name || x.code}{x.fresh && <span style={{ color: C.blue, fontWeight: 800 }}> · list में नया</span>}</span><b style={{ whiteSpace: 'nowrap' }}>{x.before} → {x.after}</b></div>)}</div>
        <div style={{ ...grid2, marginTop: 10 }}><button onClick={fresh} style={btn(C.green)}>➕ एक और</button><button onClick={() => go('/parts')} style={btn('#fff', C.ink, C.line)}>📦 Parts list</button></div>
      </div>
      {more}
    </Page>
  );

  return (
    <Page {...head}>
      <Seg v={f.dir} set={v => set({ dir: v })} options={[['in', '➕ आया'], ['out', '➖ निकला'], ['count', '🔢 गिनती']]} />
      {f.dir === 'count' ? <Count kind={kind} items={items} list={f.cnt || []} set={cnt => set({ cnt })} /> : f.dir === 'in' ? (
        <>
          <Section n="1" title="bill">
            <div style={grid2}><F name="date" l="तारीख़" need type="date" max={today()} v={f.date} set={v => set({ date: v })} /><F l="bill नंबर" v={f.billNo} set={v => set({ billNo: v })} /></div>
            <F l="किससे आया" v={f.supplier} set={v => set({ supplier: v.toUpperCase() })} list={`sup-${kind}`} />
            <datalist id={`sup-${kind}`}>{[...new Set([...(kind === 'acc' ? ['SURANA', 'SAHU'] : []), ...(op?.suppliers || [])])].map(x => <option key={x} value={x} />)}</datalist>
          </Section>
          <Section n="2" title="सामान">
            {f.lines.map((l, i) => <Line key={l.id} l={l} i={i} kind={kind} remarks={op?.remarks} edit={o => edit(i, o)} drop={() => set({ lines: f.lines.filter((_, j) => j !== i) })} />)}
            {f.lines.length > 0 && <div style={{ fontSize: 13, fontWeight: 800, margin: '4px 0 6px' }}>इसी bill में और</div>}
            <ItemPick items={items} top={f.lines.length ? [] : top} pick={add} onNew={addNew} placeholder={kind === 'acc' ? '🔍 जैसे Helmet, Front Pipe' : '🔍 नाम या part code'} />
          </Section>
          {f.lines.length > 0 && <div style={{ ...card, background: C.soft, fontSize: 14 }}>{sum.qty} नग · Taxable {rs(sum.taxable)} · GST {rs(sum.gst)}<div>bill का कुल: <b style={{ fontSize: 20 }}>{rs(sum.total)}</b></div></div>}
        </>
      ) : (
        <Section title="क्या निकला">
          <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>bill बन रहा हो (जॉब कार्ड, सर्विस, PDF) तो यहाँ मत भरें, वहाँ से stock अपने-आप घटता है।</div>
          {f.out.map((l, i) => (
            <div key={l.partId} data-f={`line${i}`} style={{ display: 'flex', alignItems: 'center', gap: 7, borderBottom: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 13.5 }}>
              <span style={{ flex: 1, minWidth: 0 }}><b>{l.name || l.code}</b><span style={{ display: 'block', fontSize: 12, color: C.sub }}>stock {l.stock} → {l.stock - l.qty}</span></span>
              <Qty v={l.qty} max={l.stock} set={v => set({ out: f.out.map((x, j) => (j === i ? { ...x, qty: v } : x)) })} />
              <button type="button" aria-label="हटाएँ" onClick={() => set({ out: f.out.filter((_, j) => j !== i) })} style={{ background: 'none', border: 'none', color: C.sub, cursor: 'pointer', padding: 6 }}>✕</button>
            </div>
          ))}
          <div style={{ margin: '8px 0 12px' }}><ItemPick need items={items} pick={x => !f.out.some(o => o.partId === x.id) && set({ out: [...f.out, { partId: x.id, code: x.code, name: x.name, stock: x.stock, qty: 1 }] })} /></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{REASONS.map(r => <button key={r} type="button" aria-pressed={f.reason === r} onClick={() => set({ reason: r })} style={chip(f.reason === r)}>{r}</button>)}</div>
          <div style={grid2}><F l="तारीख़" need type="date" max={today()} v={f.date} set={v => set({ date: v })} /><F l="गाड़ी नंबर" v={f.regNo} set={v => set({ regNo: v.toUpperCase() })} /></div>
          <F l="किसे दिया" v={f.customerName} set={v => set({ customerName: v })} />
        </Section>
      )}
      <Err>{err}</Err>
      <button onClick={save} disabled={busy} style={{ ...btn(f.dir === 'out' ? '#b91c1c' : C.green), width: '100%', fontSize: 17, padding: 14, marginBottom: 12 }}>{busy ? '⏳ सेव हो रहा है…' : f.dir === 'count' ? '✅ यही stock सेव करें' : f.dir === 'in' ? '✅ सेव करें, stock में जोड़ें' : '✅ सेव करें, stock से घटाएँ'}</button>
      {more}
    </Page>
  );
}

/** 🔢 दुकान में अभी जितना रखा है वही stock — शुरू में एक बार, और जब भी गिनकर मिलाना हो */
function Count({ kind, items, list, set }) {
  const add = x => !list.some(o => (x.id ? o.partId === x.id : o.name === x.name)) && set([...list, { partId: x.id, code: x.code, name: x.name, hsn: x.hsn || '', mrp: x.mrp || x.last?.mrp || 0, gstRate: x.gst || 18, stock: x.stock || 0, qty: '' }]);
  const left = (items || []).filter(x => !x.id && !list.some(o => o.name === x.name));
  return (
    <Section title="दुकान में अभी कितना है">
      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>गिनकर जो लिखेंगे, वही stock हो जाएगा। यह ख़रीद नहीं है, इसलिए P&L में कुछ नहीं जुड़ता।</div>
      {list.map((l, i) => (
        <div key={l.partId || l.name + i} data-f={`line${i}`} style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 13.5 }}>
          <span style={{ flex: 1, minWidth: 0 }}><b>{l.name || l.code}</b><span style={{ display: 'block', fontSize: 12, color: C.sub }}>{l.partId ? `ऐप में ${l.stock}` : 'list में नई जुड़ेगी'}</span></span>
          <input value={l.qty} onChange={e => set(list.map((x, j) => (j === i ? { ...x, qty: e.target.value.replace(/\D/g, '') } : x)))} inputMode="numeric" placeholder="गिनती" aria-label={`${l.name || l.code} की गिनती`} style={{ width: 78, padding: '9px 8px', fontSize: 16, fontWeight: 800, textAlign: 'center', border: `1px solid ${C.line}`, borderRadius: 9 }} />
          <button type="button" aria-label="हटाएँ" onClick={() => set(list.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: C.sub, cursor: 'pointer', padding: 6 }}>✕</button>
        </div>
      ))}
      <div style={{ marginTop: 8 }}><ItemPick items={items} pick={add} onNew={q => add({ id: '', code: '', name: q.trim().toUpperCase() })} placeholder={kind === 'acc' ? '🔍 जैसे Helmet, Front Pipe' : '🔍 नाम या part code'} /></div>
      {kind === 'acc' && left.length > 0 && <button type="button" onClick={() => set([...list, ...left.map(x => ({ partId: '', code: x.code, name: x.name, hsn: x.hsn || '', mrp: x.mrp || 0, gstRate: x.gst || 18, stock: 0, qty: '' }))])} style={{ ...linkBtn, marginTop: 8 }}>📋 Excel में पहले ख़रीदी {left.length} चीज़ें एक साथ लाएँ</button>}
    </Section>
  );
}

function Line({ l, i, kind, remarks, edit, drop }) {
  const c = calc(l), up = num(l.mrp) > 0 && l.oldMrp > 0 && num(l.mrp) !== l.oldMrp;
  return (
    <div data-f={`line${i}`} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: '10px 10px 6px', marginBottom: 10, background: C.soft }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
        <div style={{ minWidth: 0, fontSize: 14 }}><b>{i + 1}. {l.name || (l.isNew ? 'नई चीज़' : l.code)}</b>{!l.isNew && <div style={{ fontSize: 12, color: C.sub }}>{[l.code, l.hsn && `HSN ${l.hsn}`].filter(Boolean).join(' · ')}</div>}</div>
        <button type="button" onClick={drop} aria-label="हटाएँ" style={{ background: 'none', border: 'none', color: C.sub, cursor: 'pointer', fontSize: 16, padding: 4 }}>✕</button>
      </div>
      {l.isNew && <><F l="नाम" need v={l.name} set={v => edit({ name: v.toUpperCase() })} /><div style={grid2}><F l="Part Code" v={l.code} set={v => edit({ code: v.toUpperCase() })} /><F l="HSN Code" inputMode="numeric" v={l.hsn} set={v => edit({ hsn: v })} /></div></>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <F l="मात्रा" need inputMode="numeric" v={l.qty} set={v => edit({ qty: v.replace(/\D/g, '') })} /><Money l="MRP" v={l.mrp} set={v => edit({ mrp: v })} /><Money l="छूट %" v={l.discPct} set={v => edit({ discPct: v })} />
        <Money l="Unit Price" v={l.unitPrice} set={v => edit({ unitPrice: v, auto: false })} /><Money l="GST %" v={l.gstRate} set={v => edit({ gstRate: v })} /><F l="UoM" v={l.uom} set={v => edit({ uom: v })} />
      </div>
      {kind === 'acc' && <><F l="Remark" v={l.remark} set={v => edit({ remark: v.toUpperCase() })} list="acc-rem" />{i === 0 && <datalist id="acc-rem">{[...new Set([...(remarks || []), ...REMARKS])].map(x => <option key={x} value={x} />)}</datalist>}</>}
      {up && <label style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13, fontWeight: 700, color: C.amber, marginBottom: 6 }}><input type="checkbox" checked={l.setMrp} onChange={e => edit({ setMrp: e.target.checked })} style={{ width: 18, height: 18 }} />MRP {rs(l.oldMrp)} → {rs(num(l.mrp))}: Parts list में भी बदलें</label>}
      <div style={{ fontSize: 13, color: C.sub, paddingBottom: 4 }}>छूट {rs(c.disc)} · Taxable {rs(c.taxable)} · GST {rs(c.gst)} · <b style={{ color: C.ink, fontSize: 15 }}>कुल {rs(c.total)}</b></div>
    </div>
  );
}

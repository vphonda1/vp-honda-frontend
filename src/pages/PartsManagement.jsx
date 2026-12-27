// ════════════════════════════════════════════════════════════════════════════
// PartsManagement.jsx — 📦 पार्ट्स इन्वेंटरी   (/parts)      ?tab=board|demand|photo|buy|acc|list|moves|vehicles   ?q=   ?part=   ?from=RAJ
//   📊 डैशबोर्ड · 📝 डिमांड 🆕 · 🏍️ तस्वीर से code 🆕 · 🔩 Parts ख़रीद · 🎁 Accessories · 📦 stock सूची · 🔄 आना-जाना · 🏍️ गाड़ी-वार सर्विस     (हिस्से: components/Inventory.jsx, BuyBook.jsx)
// ऐप में stock की एक ही संख्या है — फ़ॉर्म, जॉब कार्ड, PDF, Excel, बिक्री सब यही बदलते हैं और यहीं दिखता है.
// ════════════════════════════════════════════════════════════════════════════
import { pageBg } from '../utils/ui3d';      // 🆕 🎨
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiPost, apiPut, apiDelete } from '../utils/apiConfig';
import { openForm } from '../utils/formDock';
import { autoDetectCategory } from '../utils/partCategory';
import { checkOwner } from '../utils/authClient';   // 🔐 password सर्वर पर जाँचा जाता है
import { C, btn, card, chip, fld, topBtn, Err } from '../components/EntryKit';
import { useInventory, InvBoard, InvMoves, VehicleBook, PartSheet, StateTag, stateOf } from '../components/Inventory';
import BuyBook from '../components/BuyBook';
import DemandBook, { useDemand } from '../components/DemandBook';      // 🆕 📝
import SuranaNote from '../components/SuranaNote';

const CATS = ['Engine', 'Electrical', 'Filters', 'Consumables', 'Brakes', 'Suspension', 'Bearings', 'Tyres', 'Body Parts', 'Hardware', 'Transmission', 'Accessory', 'Other'];
const PartFinder = lazy(() => import('../components/PartFinder'));      // 🆕 🏍️ गाड़ी की तस्वीर पर दबाओ, part code मिले
const TABS = [['board', '📊 डैशबोर्ड'], ['demand', '📝 डिमांड'], ['photo', '🏍️ तस्वीर से code'], ['buy', '🔩 Parts ख़रीद'], ['acc', '🎁 Accessories'], ['list', '📦 stock सूची'], ['moves', '🔄 आना-जाना'], ['vehicles', '🏍️ गाड़ी-वार सर्विस']];
const SHOW = [['all', 'सब'], ['out', '✖ ख़त्म'], ['low', '⚠ कम'], ['est', '≈ गिनना बाक़ी'], ['acc', '🎁 Accessories']];
const PER = 25;
const blank = { partNo: '', description: '', hsnCode: '', category: '', mrp: '', unitPrice: '', stock: '' };
const small = { fontSize: 12, color: C.sub };

export default function PartsManagement({ user }) {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), { data, err, load } = useInventory();
  const tab = TABS.some(t => t[0] === sp.get('tab')) ? sp.get('tab') : 'board';
  const dem = useDemand(tab === 'board' || tab === 'demand');
  const [q, setQ] = useState(sp.get('q') || ''), [cat, setCat] = useState('All'), [show, setShow] = useState(sp.get('show') || 'all'), [page, setPage] = useState(1);
  const [form, setForm] = useState(null), [msg, setMsg] = useState(''), [open, setOpen] = useState(sp.get('part') || ''), [dir, setDir] = useState('');
  const [isAdmin, setIsAdmin] = useState(user?.role === 'admin');
  const go = (t, more = {}) => { setSp({ tab: t, ...more }, { replace: true }); window.scrollTo(0, 0); };
  useEffect(() => { setPage(1); }, [q, cat, show]);

  const list = useMemo(() => {
    const t = q.trim().toUpperCase(), k = t.replace(/[^A-Z0-9]/g, '').replace(/O/g, '0');       // 15412K0N, 15412-KON — सब चलेगा
    return (data?.parts || []).filter(p => (!t || p.name.toUpperCase().includes(t) || (t.length > 2 && p.sups?.some(x => x.startsWith(t))) || (k && p.code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').includes(k)))
      && (cat === 'All' || p.cat === cat) && (show === 'all' || (show === 'est' ? p.est && !p.work : show === 'acc' ? p.cat === 'Accessory' : stateOf(p) === show)))
      .sort((a, b) => b.used90 - a.used90 || b.out - a.out || a.name.localeCompare(b.name));
  }, [data, q, cat, show]);
  const pages = Math.max(1, Math.ceil(list.length / PER)), rows = list.slice((page - 1) * PER, page * PER), sel = data?.parts.find(p => p.id === open);

  const set = o => setForm(f => { const n = { ...f, ...o }; if ((o.hsnCode !== undefined || o.description !== undefined) && n.category !== 'Accessory') { const c = autoDetectCategory(n.hsnCode, n.description); if (c !== 'Other' || !n.category) n.category = c; } return n; });
  const save = async () => {
    if (!form.partNo.trim() || !form.description.trim()) return setMsg('Part No और नाम दोनों भरें।');
    const body = { partNo: form.partNo.trim(), partNumber: form.partNo.trim(), description: form.description.trim(), partName: form.description.trim(), hsnCode: form.hsnCode, category: form.category, mrp: Number(form.mrp) || 0, unitPrice: Number(form.unitPrice) || 0 };
    if (form.stock !== '' && Number(form.stock) !== form.was) body.stock = Number(form.stock) || 0;
    try { if (form.id) await apiPut(`/api/parts/${form.id}`, body); else await apiPost('/api/parts', { stock: 0, ...body }); setForm(null); setMsg('✅ सेव हो गया'); load(); }
    catch (e) { setMsg(e.message); }
  };
  const del = async p => {
    if (!isAdmin) return setMsg('🔒 part सिर्फ़ मालिक हटा सकते हैं।');
    if (!window.confirm(`${p.code} ${p.name} को list से हटाएँ?\nउसके पुराने bill और ख़रीद बने रहेंगे।`)) return;
    try { await apiDelete(`/api/parts/${p.id}`); setMsg('✅ हटा दिया'); load(); } catch (e) { setMsg(e.message); }
  };
  const showFrom = (s, d = '') => { if (s === 'moves') { setDir(d); return go('moves'); } setShow(s); setQ(''); setCat('All'); go('list'); };

  return (
    <div style={{ minHeight: '100vh', background: pageBg('#0f766e'), color: C.ink, padding: '14px 10px 110px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, #1d4ed8)`, color: '#fff', borderRadius: 16, padding: '12px 14px', marginBottom: 10 }}>
          <div style={{ paddingRight: 54 }}><h1 style={{ fontSize: 20, fontWeight: 900, margin: 0 }}>📦 पार्ट्स इन्वेंटरी</h1><div style={{ fontSize: 12, opacity: .9 }}>आया तो +, bill बना तो −. फ़ॉर्म, जॉब कार्ड, PDF, Excel सब यहीं जुड़ते हैं</div></div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <button onClick={() => openForm('demand')} style={topBtn}>📝 डिमांड लिखें</button>
            <button onClick={() => openForm('parts')} style={topBtn}>🔩 Parts की entry</button>
            <button onClick={() => openForm('acc')} style={topBtn}>🎁 Accessories</button>
            <button onClick={() => nav('/data-import')} style={topBtn}>📥 Excel / PDF से लाएँ</button>
            {user?.role === 'admin' && <button onClick={() => nav('/bills')} style={topBtn}>📸 पक्के बिल</button>}
            {!isAdmin && <button onClick={async () => { if (await checkOwner(prompt('Admin Password:'))) setIsAdmin(true); }} style={topBtn}>🔒 मालिक</button>}
          </div>
        </div>

        <div role="tablist" style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 10, paddingBottom: 2 }}>
          {TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setDir(''); go(k); }} style={{ ...chip(tab === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{t}</button>)}
        </div>
        <Err>{err && `Parts नहीं आए — ${err}`}</Err>
        {msg && <div role="status" style={{ ...card, padding: '9px 11px', fontWeight: 700, fontSize: 13.5, display: 'flex' }}><span style={{ flex: 1 }}>{msg}</span><button onClick={() => setMsg('')} aria-label="हटाएँ" style={{ background: 'none', border: 'none', cursor: 'pointer' }}>✕</button></div>}
        {!data && !err && !['demand', 'photo'].includes(tab) && <p style={small}>⏳ आ रहा है…</p>}
        {tab === 'demand' && <DemandBook {...dem} />}
        {tab === 'photo' && <Suspense fallback={<p style={small}>⏳ आ रहा है…</p>}><PartFinder owner={isAdmin} /></Suspense>}

        {tab === 'board' && <SuranaNote dept="parts,acc" name="Parts और Accessories" tab="parts" />}
        {data && tab === 'board' && (data.parts.length || data.recent.length ? <InvBoard data={data} dem={dem.d} toDemand={v => go('demand', v ? { v } : {})} open={setOpen} show={showFrom} />
          : <section style={card}><b>अभी कोई part नहीं है।</b><p style={small}>इंपोर्ट केंद्र में Veh_Details Excel चुनें — Parts, Accessories और bill एक साथ आ जाएँगे और list अपने-आप बनेगी।</p><button onClick={() => nav('/data-import')} style={btn(C.green)}>📥 इंपोर्ट केंद्र खोलें</button></section>)}
        {(tab === 'buy' || tab === 'acc') && <BuyBook key={tab} kind={tab === 'acc' ? 'acc' : 'parts'} open={setOpen} from={sp.get('from') || ''} pick={f => go(tab, f ? { from: f } : {})} />}
        {tab === 'moves' && <InvMoves key={dir} start={dir} />}
        {tab === 'vehicles' && <VehicleBook start={sp.get('q') || ''} />}

        {data && tab === 'list' && <>
          <section style={card}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 Part No, नाम या RAJ, HONDA" style={{ ...fld, marginTop: 0, flex: '2 1 200px', width: 'auto' }} />
              <select aria-label="category" value={cat} onChange={e => setCat(e.target.value)} style={{ ...fld, marginTop: 0, flex: '1 1 130px', width: 'auto' }}><option value="All">सब category</option>{CATS.map(c => <option key={c}>{c}</option>)}</select>
              <button onClick={() => { setMsg(''); setForm(form ? null : { ...blank }); }} style={btn(C.green)}>➕ नया part</button>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>{SHOW.map(([k, t]) => <button key={k} onClick={() => setShow(k)} style={chip(show === k)}>{t}</button>)}<span style={{ ...small, marginLeft: 'auto' }}>{list.length} part</span></div>
          </section>

          {form && <section style={{ ...card, border: `1px solid ${C.green}` }}>
            <b>{form.id ? '✏️ part सुधारें' : '➕ नया part'}</b>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, margin: '8px 0' }}>
              {[['partNo', 'Part No *'], ['description', 'नाम *'], ['hsnCode', 'HSN'], ['mrp', 'MRP ₹', 1], ['unitPrice', 'Unit Price ₹', 1], ['stock', form.id ? 'stock (गिनकर)' : 'stock', 1]].map(([k, l, n]) => (
                <label key={k} style={{ fontSize: 13, fontWeight: 800 }}>{l}<input type={n ? 'number' : 'text'} min={n ? 0 : undefined} value={form[k]} onChange={e => set({ [k]: e.target.value })} style={fld} /></label>))}
              <label style={{ fontSize: 13, fontWeight: 800 }}>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={fld}><option value="">—</option>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>
            </div>
            <div style={{ display: 'flex', gap: 8 }}><button onClick={save} style={btn(C.green)}>सेव</button><button onClick={() => setForm(null)} style={btn('#fff', C.ink, C.line)}>रद्द</button></div>
          </section>}

          <section style={{ ...card, padding: '4px 12px' }}>
            {!rows.length && <p style={small}>कोई part नहीं मिला।</p>}
            {rows.map(p => (
              <div key={p.id} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', alignItems: 'center', borderBottom: `1px solid ${C.line}`, padding: '9px 0' }}>
                <button onClick={() => setOpen(p.id)} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: C.ink, flex: '1 1 210px', minWidth: 0 }}>
                  <span style={{ fontWeight: 800, fontSize: 14, display: 'block' }}>{p.name || p.code}</span>
                  <span style={{ ...small, fontFamily: 'monospace' }}>{p.code}</span> <span style={small}>· {p.cat}{p.mrp ? ` · MRP ₹${p.mrp}` : ''}{p.price ? ` · Unit ₹${p.price}` : ''}{p.sup ? ` · ${p.sup} से` : ''}</span>
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,54px) 74px auto', gap: 4, alignItems: 'center', textAlign: 'center', marginLeft: 'auto' }}>
                  {[['आया', p.in], ['लगा', p.out], [p.est ? 'बचा ≈' : 'बचा', p.stock, 1]].map(([t, v, b]) => <span key={t}><span style={{ fontSize: 11, color: C.sub, display: 'block' }}>{t}</span><b style={{ fontSize: b ? 17 : 14, fontWeight: b ? 900 : 600 }}>{p.work && t !== 'लगा' ? '—' : v}</b></span>)}
                  <StateTag p={p} />
                  <span style={{ display: 'flex', gap: 4 }}>
                    {isAdmin && <button onClick={() => { setMsg(''); setForm({ id: p.id, partNo: p.code, description: p.name, hsnCode: p.hsn, category: p.cat, mrp: p.mrp, unitPrice: p.price, stock: p.stock, was: p.stock }); window.scrollTo(0, 0); }} title="सुधारें" aria-label={`${p.name} सुधारें`} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 8px' }}>✏️</button>}
                    {isAdmin && <button onClick={() => del(p)} title="हटाएँ" aria-label={`${p.name} हटाएँ`} style={{ ...btn('#fff', C.red, C.line), padding: '6px 8px' }}>🗑️</button>}
                  </span>
                </div>
              </div>
            ))}
          </section>
          {pages > 1 && <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} style={{ ...btn('#fff', C.ink, C.line), opacity: page <= 1 ? .4 : 1 }}>◀ पिछला</button><span style={small}>{page} / {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage(page + 1)} style={{ ...btn('#fff', C.ink, C.line), opacity: page >= pages ? .4 : 1 }}>अगला ▶</button></div>}
        </>}
      </div>
      {open && <PartSheet key={open} id={open} part={sel} owner={isAdmin} onClose={() => setOpen('')} />}
    </div>
  );
}

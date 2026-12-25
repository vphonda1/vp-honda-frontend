// ════════════════════════════════════════════════════════════════════════════
// QuotationPage.jsx — 📋 Quotation (route: /quotation   ?model=  ?name=&phone=)
// ════════════════════════════════════════════════════════════════════════════
// 🆕 दाम अब सीधे 🏷️ Price List (Excel की Rate List) से आते हैं. पहले 21 मॉडल के पुराने दाम इसी file में लिखे थे,
//    इसलिए नई list आने पर भी quotation में कम दाम छपता था. मॉडल भी वही दिखेंगे जो आज की list में हैं.
// 🆕 पहले जो accessory नहीं चुनी, वह PDF में "FREE" छपती थी. अब हर चीज़ साफ़ चुनी जाती है: पैसे से / मुफ़्त / नहीं.
// PDF, छापना, WhatsApp: utils/quoteDoc.js · server: routes/quotations.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { saveFile } from '../utils/taxInvoice';
import { quoteSum, quotePdf, printQuote, quoteText, inr, PAY } from '../utils/quoteDoc';
import { Page, topBtn, Section, Err, F, Money, Seg, grid2, num, today, goField, goTop } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, tel, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const HEAT = { Hot: ['🔴', 'पक्का लगता है', '#b91c1c'], Warm: ['🟡', 'सोच रहे हैं', '#b45309'], Cold: ['🔵', 'अभी नहीं', '#1d4ed8'] }, act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 };
const EXTRA = [['Seat Cover', 250], ['Matting', 350], ['Helmet', 1500], ['Side Stand', 450], ['Ladies Step', 980], ['Guards', 2500], ['Zero Dep Insurance', 350], ['Affidavit', 250]];
const me = () => { try { const s = JSON.parse(localStorage.getItem('vpSession') || '{}'); return { name: s.role === 'admin' ? 'V P HONDA' : s.name || 'V P HONDA', phone: s.role === 'admin' ? '9713394738' : s.phone || '9713394738' }; } catch { return { name: 'V P HONDA', phone: '9713394738' }; } };
const keyOf = q => q.id ?? q._id, val = v => Math.round(Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0), clean = s => String(s || '').replace(/acces\s*s?\s*ory/i, 'Accessory').trim();
/** Price List का नोट "Hypothication Charge - Rs 800 Extra" → 800 */
const hypOf = l => val((l?.notes || []).find(n => /hypoth/i.test(n))?.match(/(\d[\d,]*)/)?.[1]) || 800;

export default function QuotationPage() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), owner = isOwner(), T = today();
  const [all, setAll] = useState(null), [list, setList] = useState(undefined), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [q, setQ] = useState(''), [heat, setHeat] = useState(''), [form, setForm] = useState(null), [view, setView] = useState(null), [n, setN] = useState(20);
  const load = useCallback(() => apiFetch('/api/quotations').then(l => { setAll((Array.isArray(l) ? l : []).map(x => ({ ...x, accessories: x.accessories || [], followUpDates: x.followUpDates || [] }))); setErr(''); }).catch(e => setErr(e.message)), []);
  useEffect(() => { load(); apiFetch('/api/price-list').then(x => setList(x || null)).catch(() => setList(null)); }, [load]);
  useFresh(load);
  useEffect(() => { const m = sp.get('model'), a = sp.get('name'), p = sp.get('phone'); if (!m && !a && !p) return; setSp({}, { replace: true }); setForm({ model: m || '', customerName: a || '', mobile: p || '' }); }, [sp, setSp]);
  const shown = useMemo(() => { const t = q.trim().toLowerCase(); return (all || []).filter(x => (!heat || (heat === 'call' ? x.followupDate && x.followupDate <= T : x.status === heat)) && (!t || [x.customerName, x.mobile, x.model, x.quotationNo].some(v => String(v || '').toLowerCase().includes(t)))).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))); }, [all, q, heat, T]);
  const nextNo = () => { const y = T.slice(0, 4); return `ENQ-${y}-${String((all || []).reduce((m, x) => { const g = new RegExp(`^ENQ-${y}-(\\d+)$`).exec(x.quotationNo || ''); return g ? Math.max(m, +g[1]) : m; }, 0) + 1).padStart(4, '0')}`; };
  const put = async (x, gone = []) => apiPost('/api/quotations/sync', { quotations: x ? [x] : [], gone });
  const called = async x => { if ((x.followUpDates || []).includes(T)) return; try { await put({ ...x, followUpDates: [...(x.followUpDates || []), T] }); setMsg('📞 आज की बात दर्ज हुई'); load(); } catch (e) { setMsg('❌ ' + e.message); } };
  const del = async x => { if (!window.confirm(`${x.customerName} की quotation ${x.quotationNo} हटाएँ?`)) return; try { await put(null, [x._id || keyOf(x)]); setView(null); setMsg('🗑️ हट गई'); load(); } catch (e) { setMsg('❌ ' + e.message); } };

  if (form) return <Form start={form} list={list} no={nextNo} close={() => { setForm(null); goTop(); }} save={put} done={x => { setForm(null); setMsg('✅ Quotation तैयार है'); goTop(); load(); setView(x); }} />;
  return (
    <Page icon="📋" title="Quotation" sub="ताज़ा Price List के दाम से, PDF और WhatsApp" color="#4338ca"
      right={<><button type="button" onClick={() => setForm({})} style={{ ...topBtn, background: '#16a34a' }}>➕ नई Quotation</button><button type="button" onClick={() => nav('/price-list')} style={topBtn}>🏷️ Price List</button></>}>
      <Err>{err}</Err>
      {list === null && <div style={{ ...card, background: '#fff7ed', borderColor: '#fed7aa', fontSize: 13.5 }}>⚠️ अभी Price List नहीं आई है, इसलिए दाम हाथ से भरने होंगे। <button type="button" onClick={() => nav('/data-import')} style={{ background: 'none', border: 'none', color: C.blue, fontWeight: 800, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>Excel से लाएँ</button></div>}
      {list && <div style={{ ...small, marginBottom: 8, marginRight: 56 }}>🏷️ दाम: {list.title || 'Price List'}</div>}
      {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
      {!all && !err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ आ रहा है…</section>}
      {all && <>
        {all.length > 0 && <><input value={q} onChange={e => { setQ(e.target.value); setN(20); }} placeholder="🔎 नाम, फ़ोन, मॉडल या नंबर" aria-label="Quotation खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{[['', `सब ${all.length}`], ['call', `📞 आज call ${all.filter(x => x.followupDate && x.followupDate <= T).length}`], ...Object.entries(HEAT).map(([k, [i, l]]) => [k, `${i} ${l} ${all.filter(x => x.status === k).length}`])].map(([k, l]) => <button key={k} type="button" aria-pressed={heat === k} onClick={() => { setHeat(k); setN(20); }} style={{ ...chip(heat === k), padding: '7px 10px' }}>{l}</button>)}</div></>}
        {!shown.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>{all.length ? 'इसमें कोई quotation नहीं मिली।' : 'अभी कोई quotation नहीं बनी।'}</b>{!all.length && <div style={{ marginTop: 10 }}><button type="button" onClick={() => setForm({})} style={btn(C.green)}>➕ पहली Quotation बनाएँ</button></div>}</section>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,330px),1fr))', gap: 8 }}>
          {shown.slice(0, n).map(x => { const s = quoteSum(x), p = tel(x.mobile), h = HEAT[x.status] || HEAT.Warm, late = x.followupDate && x.followupDate <= T; return (
            <article key={String(keyOf(x))} style={{ ...card, margin: 0, borderLeft: `5px solid ${h[2]}` }}>
              <button type="button" onClick={() => setView(x)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', background: 'none', border: 'none', padding: 0, font: 'inherit', color: C.ink, textAlign: 'left', cursor: 'pointer' }}><span style={{ minWidth: 0 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{x.customerName}</b><span style={{ ...small, display: 'block' }}>{x.model}</span><span style={{ ...small, display: 'block' }}>{fmt(x.date)} · {x.quotationNo} · {PAY[s.t]}</span></span><span style={{ textAlign: 'right' }}><b style={{ fontSize: 16.5, whiteSpace: 'nowrap' }}>{inr(s.total)}</b><span style={{ ...small, display: 'block', color: h[2], fontWeight: 800 }}>{h[0]} {h[1]}</span></span></button>
              {(late || x.followUpDates.length > 0) && <div style={{ fontSize: 13, marginTop: 4 }}>{late && <b style={{ color: BAD }}>📅 {x.followupDate === T ? 'आज' : fmt(x.followupDate)} call करनी है </b>}{x.followUpDates.length > 0 && <span style={{ color: C.sub }}>📞 {x.followUpDates.length} बार बात हुई, आख़िरी {fmt([...x.followUpDates].sort().at(-1))}</span>}</div>}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{p && <><a href={`tel:${p}`} onClick={() => called(x)} aria-label={`${x.customerName} को फ़ोन करें`} style={{ ...act, textDecoration: 'none', color: GOOD }}>📞 call</a><a href={`https://wa.me/91${p}?text=${encodeURIComponent(quoteText(x))}`} target="_blank" rel="noreferrer" aria-label={`${x.customerName} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></>}<button type="button" onClick={() => setView(x)} style={act}>📄 PDF</button>{owner && <button type="button" onClick={() => setForm(x)} aria-label={`${x.customerName} की quotation सुधारें`} style={act}>✏️</button>}</div>
            </article>); })}
        </div>
        {shown.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({shown.length - n} बाक़ी)</button>}
      </>}
      {view && <View x={view} owner={owner} close={() => setView(null)} edit={() => { setForm(view); setView(null); }} del={() => del(view)} sell={() => nav(`/sale-form?name=${encodeURIComponent(view.customerName || '')}&phone=${tel(view.mobile)}`)} />}
    </Page>
  );
}

function View({ x, owner, close, edit, del, sell }) {
  const s = quoteSum(x), [busy, setBusy] = useState(''), [m, setM] = useState(''), p = tel(x.mobile), run = (k, fn) => async () => { setBusy(k); setM(''); try { setM(await fn() || ''); } catch (e) { setM('❌ ' + e.message); } setBusy(''); };
  const send = run('wa', async () => { const f = await quotePdf(x); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name, text: quoteText(x) }); return ''; } catch (e) { return e.name === 'AbortError' ? '' : '✅ PDF तैयार है, एक बार फिर दबाएँ।'; } } saveFile(f); if (p) window.open(`https://wa.me/91${p}?text=${encodeURIComponent(quoteText(x))}`, '_blank', 'noopener'); return 'PDF डाउनलोड हो गई, WhatsApp में 📎 से जोड़ दें।'; });
  const row = (l, v, b) => <div key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: b ? 16 : 14, fontWeight: b ? 900 : 500 }}><span>{l}</span><b style={{ whiteSpace: 'nowrap' }}>{v}</b></div>;
  return (
    <BottomSheet title={`📋 ${x.quotationNo}`} close={close}>
      <b style={{ fontSize: 16 }}>{x.customerName}</b><div style={small}>{[x.model, x.colour, PAY[s.t], fmt(x.date)].filter(Boolean).join(' · ')}</div>
      <div style={{ margin: '8px 0 12px' }}>{row('Ex-Showroom', inr(s.ex))}{row('RTO', inr(s.rto))}{row('बीमा', inr(s.ins))}{s.hyp > 0 && row('Hypothecation', inr(s.hyp))}{row('On-Road', inr(s.road), 1)}{s.paid.map(a => row(`+ ${a.name}`, inr(a.price)))}{s.off > 0 && row('छूट', `− ${inr(s.off)}`)}{(s.paid.length > 0 || s.off > 0) && row('कुल', inr(s.total), 1)}{s.free.length > 0 && <div style={{ color: GOOD, fontWeight: 800, fontSize: 13.5 }}>🎁 मुफ़्त: {s.free.map(a => a.name).join(', ')}</div>}{x.remarks && <div style={small}>{x.remarks}</div>}</div>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}><button type="button" disabled={!!busy} onClick={send} style={{ ...btn('#128C7E'), flex: '1 1 140px' }}>{busy === 'wa' ? '⏳…' : '📤 WhatsApp पर भेजें'}</button><button type="button" disabled={!!busy} onClick={run('pdf', async () => { saveFile(await quotePdf(x)); return '✅ PDF डाउनलोड हो गई।'; })} style={{ ...btn('#15803d'), flex: '1 1 90px' }}>{busy === 'pdf' ? '⏳…' : '⬇️ PDF'}</button><button type="button" disabled={!!busy} onClick={run('print', async () => { printQuote(x); })} style={{ ...btn('#c2410c'), flex: '1 1 90px' }}>🖨️ छापें</button></div>
      {m && <div role="status" style={{ marginTop: 8, fontWeight: 700, color: m.startsWith('❌') ? BAD : GOOD }}>{m}</div>}
      <div style={{ display: 'flex', gap: 7, marginTop: 9 }}><button type="button" onClick={sell} style={{ ...act, flex: 1 }}>🏍️ गाड़ी ले ली, बिक्री भरें</button>{owner && <><button type="button" onClick={edit} style={act}>✏️ सुधारें</button><button type="button" onClick={del} aria-label="हटाएँ" style={{ ...act, color: BAD }}>🗑️</button></>}</div>
    </BottomSheet>
  );
}

function Form({ start, list, no, close, save, done }) {
  const models = (list?.rows || []).filter(r => r.type === 'model' && r.model), h = list?.headers || {};
  const extras = m => { const r = models.find(x => x.model === m); return [...(r ? [['zeroDep', 'EW 3+1 Yr'], ['warranty', 'EW 3+3 Yr'], ['accessory', 'Accessory (Guard set)']].map(([k, d]) => ({ name: k === 'accessory' ? d : clean(h[k]) || d, price: val(r[k]) })).filter(a => a.price) : []), ...EXTRA.map(([name, price]) => ({ name, price }))]; };
  const [f, setF] = useState(() => ({ date: today(), customerName: '', mobile: '', email: '', fatherName: '', address: '', model: '', colour: '', status: 'Warm', followupDate: '', remarks: '', discount: '', ...start, pay: String(start.selectedPaymentType || 'CASH').toUpperCase(), ...(() => { const p = start[String(start.selectedPaymentType || 'cash').toLowerCase()] || start.cash || {}; return { ex: p.exShowroomPrice || '', rto: p.registrationAmount || '', ins: p.insurance || '', hyp: p.hypothecation || '' }; })() }));
  const [pick, setPick] = useState(() => { const o = {}; (start.accessories || []).forEach(a => { if (a.type === 'paid' || (start.v2 && a.type === 'free')) o[a.name] = { type: a.type, price: a.price }; }); return o; });
  const [err, setErr] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), set = o => { setF(x => ({ ...x, ...o })); if (bad && bad in o) { setBad(''); setErr(''); } }, S = k => v => set({ [k]: v });
  const choose = m => { const r = models.find(x => x.model === m); set({ model: m, ...(r ? { ex: val(r.exShowroom), rto: val(r.rto), ins: val(r.insurance), hyp: hypOf(list) } : {}) }); setPick(p => Object.fromEntries(Object.entries(p).map(([k, v]) => { const e = extras(m).find(a => a.name === k); return [k, e ? { ...v, price: v.type === 'paid' ? e.price : v.price } : v]; }))); };
  useEffect(() => { if (start.model && !start.cash && models.length && !f.ex) { const m = models.find(x => x.model === start.model); if (m) choose(m.model); } }, [list]);      // eslint-disable-line react-hooks/exhaustive-deps
  const acc = Object.entries(pick).filter(([, v]) => v.type).map(([name, v]) => ({ name, type: v.type, price: v.type === 'paid' ? num(v.price) : 0 })), price = { exShowroomPrice: num(f.ex), registrationAmount: num(f.rto), insurance: num(f.ins), hypothecation: num(f.hyp) };
  const make = () => ({ ...start, id: keyOf(start) ?? Date.now(), v2: true, quotationNo: start.quotationNo || no(), date: f.date, customerName: f.customerName.trim(), mobile: f.mobile, email: String(f.email || '').trim().toLowerCase(), fatherName: f.fatherName, address: f.address, model: f.model, colour: f.colour, status: f.status, followupDate: f.followupDate, followUpDates: start.followUpDates || [], remarks: f.remarks, discount: num(f.discount), selectedPaymentType: f.pay, cash: price, finance: price, dd: price, accessories: acc, listTitle: list?.title || start.listTitle || '', salesmanName: start.salesmanName || me().name, salesmanPhone: start.salesmanPhone || me().phone, createdAt: start.createdAt || new Date().toISOString() });
  const s = quoteSum(make());
  const go = async () => {
    const stop = (k, m) => { setErr(m); setBad(k); goField(k); };
    if (!f.customerName.trim()) return stop('customerName', 'ग्राहक का नाम भरें।'); if (tel(f.mobile).length !== 10) return stop('mobile', 'मोबाइल 10 अंकों का भरें।'); if (f.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(f.email).trim())) return stop('email', 'ईमेल पता सही लिखें, या ख़ाली छोड़ें।'); if (!f.model) return stop('model', 'मॉडल चुनें।'); if (!(num(f.ex) > 0)) return stop('ex', 'Ex-Showroom दाम भरें।');
    setBusy(true); setErr(''); try { const x = make(); await save(x); done(x); } catch (e) { setErr(e.message); setBusy(false); } return undefined;
  };
  const item = a => { const v = pick[a.name] || {}, one = (k, l) => <button type="button" aria-pressed={v.type === k} onClick={() => setPick({ ...pick, [a.name]: { type: v.type === k ? '' : k, price: v.price ?? a.price } })} style={{ ...chip(v.type === k), padding: '6px 9px', fontSize: 12.5 }}>{l}</button>; return <div key={a.name} style={{ display: 'flex', alignItems: 'center', gap: 6, borderTop: `1px solid ${C.line}`, padding: '7px 0' }}><span style={{ flex: 1, minWidth: 0, fontSize: 14 }}>{a.name}</span>{v.type === 'paid' ? <input value={v.price ?? a.price} inputMode="numeric" aria-label={`${a.name} का दाम`} onChange={e => setPick({ ...pick, [a.name]: { type: 'paid', price: e.target.value.replace(/\D/g, '') } })} style={{ ...fld, width: 74, marginTop: 0, padding: 6, textAlign: 'right' }} /> : <span style={small}>{inr(a.price)}</span>}{one('paid', 'पैसे से')}{one('free', 'मुफ़्त')}</div>; };
  const items = extras(f.model), old = Object.keys(pick).filter(k => !items.some(a => a.name === k)).map(name => ({ name, price: pick[name].price }));
  return (
    <Page icon="📋" title={start.quotationNo ? `${start.quotationNo} सुधारें` : 'नई Quotation'} sub={list?.title || 'दाम हाथ से भरें'} color="#4338ca" right={<button type="button" onClick={close} style={topBtn}>← सूची</button>}>
      <Section n="1" title="ग्राहक">
        <div style={grid2}><F name="customerName" l="नाम" need v={f.customerName} set={S('customerName')} bad={bad === 'customerName'} /><F name="mobile" l="मोबाइल" need type="tel" inputMode="numeric" maxLength={10} v={f.mobile} set={v => S('mobile')(v.replace(/\D/g, ''))} bad={bad === 'mobile'} /></div>
        <div style={grid2}><F l="पिता का नाम" v={f.fatherName} set={S('fatherName')} /><F l="पता" v={f.address} set={S('address')} /></div>
        <F name="email" l="ईमेल" type="email" inputMode="email" autoCapitalize="none" v={f.email} set={S('email')} bad={bad === 'email'} />
      </Section>
      <Section n="2" title="गाड़ी और दाम">
        {models.length > 0 ? <label data-f="model" style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9 }}>मॉडल<span style={{ color: C.red }}> *</span><select value={f.model} onChange={e => choose(e.target.value)} style={{ ...fld, ...(bad === 'model' ? { border: `2px solid ${C.red}` } : {}) }}><option value="">— चुनें —</option>{f.model && !models.some(m => m.model === f.model) && <option>{f.model}</option>}{models.map((m, i) => <option key={m.model + i} value={m.model}>{m.model} — {inr(m.offerPrice)}</option>)}</select></label> : <F name="model" l="मॉडल" need v={f.model} set={S('model')} bad={bad === 'model'} />}
        <Seg v={f.pay} set={S('pay')} options={[['CASH', '💵 नक़द'], ['FINANCE', '🏦 फ़ाइनेंस'], ['DD', '🧾 DD']]} />
        <div style={grid2}><Money name="ex" l="Ex-Showroom" v={f.ex} set={S('ex')} bad={bad === 'ex'} /><Money l="RTO" v={f.rto} set={S('rto')} /></div><div style={grid2}><Money l="बीमा" v={f.ins} set={S('ins')} />{f.pay === 'CASH' ? <F l="रंग" v={f.colour} set={S('colour')} /> : <Money l="Hypothecation" v={f.hyp} set={S('hyp')} />}</div>{f.pay !== 'CASH' && <F l="रंग" v={f.colour} set={S('colour')} />}
        <div style={{ fontWeight: 900, fontSize: 15 }}>On-Road: {inr(s.road)}</div>
      </Section>
      <Section n="3" title="साथ में क्या"><div style={{ ...small, marginBottom: 4 }}>जो नहीं चुनेंगे वह quotation में नहीं छपेगा।</div>{[...items, ...old].map(item)}<div style={{ marginTop: 10 }}><Money l="छूट (₹)" v={f.discount} set={S('discount')} /></div></Section>
      <Section n="4" title="आगे क्या"><Seg v={f.status} set={S('status')} options={Object.entries(HEAT).map(([k, [i, l]]) => [k, `${i} ${l}`])} /><div style={grid2}><F l="अगली call कब" type="date" min={today()} v={f.followupDate} set={S('followupDate')} /><F l="तारीख़" type="date" max={today()} v={f.date} set={S('date')} /></div><F l="नोट (PDF में छपेगा)" v={f.remarks} set={S('remarks')} maxLength={200} /></Section>
      <div style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 16 }}><b>कुल</b><b style={{ fontSize: 24 }}>{inr(s.total)}</b></div>
      <Err>{err}</Err><button type="button" onClick={go} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 17 }}>{busy ? '⏳ सेव हो रही है…' : '✅ Quotation बनाएँ'}</button>
    </Page>
  );
}

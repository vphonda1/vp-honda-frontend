// ════════════════════════════════════════════════════════════════════════════
// InvoiceManagementDashboard.jsx — 🧾 सारे bill (route: /invoice-management   ?q=  ?type=vehicle|service)
// ════════════════════════════════════════════════════════════════════════════
// गाड़ी और पार्ट्स / सर्विस के bill अलग-अलग. bill दबाओ → /invoice/:id (पूरा bill, छापना, PDF, WhatsApp).
// नया bill यहाँ नहीं बनता: गाड़ी → नई बिक्री / Vehicle Sales, सर्विस → सर्विस फ़ॉर्म या जॉब कार्ड, PDF / Excel → इंपोर्ट केंद्र.
// 🆕 पहले अंग्रेज़ी में था, एक पन्ने पर 5 bill दिखते थे और फ़ोन पर तालिका कट जाती थी.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { changedInterval } from '../utils/pollControl';
import { invType, invKey, countDay, invAmount, itemCount, mergeInvoices, cacheInvoices } from '../utils/invoiceKey';
import { checkOwner } from '../utils/authClient';
import { isOwner } from '../utils/owner';
import { Page, topBtn, Err, today } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, n0, money, Months, monL, GOOD, BAD, BLUE } from '../components/DashKit';

const getLS = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : []; } catch { return []; } };
const act = { ...btn('#fff', C.ink, C.line), padding: '6px 9px', fontSize: 12.5 }, isId = v => /^[0-9a-f]{24}$/i.test(String(v || '')), inr = v => `₹${Math.round(v || 0).toLocaleString('en-IN')}`;
const noOf = i => i.invoiceNumber || i.invoiceNo || i.id || '—', dayOf = i => String(countDay(i) || i.date || i.createdAt || '').slice(0, 10), esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const from = i => (i.importedFrom ? `📄 PDF${i.xl ? ' + Excel' : ''}` : i.source === 'excel' ? '📊 Excel' : i.source === 'service-form' ? '🔧 सर्विस फ़ॉर्म' : '✍️ ऐप में बना');

function printList(l, title) {
  const w = window.open('', '_blank'); if (!w) throw new Error('Popup बंद है। browser में इस app के popup चालू करें।');
  w.document.write(`<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>VP Honda ${esc(title)}</title><style>@page{size:A4;margin:10mm}body{font:12px 'Noto Sans Devanagari',Arial,sans-serif;color:#000}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 6px;text-align:left}th{background:#eee}.r{text-align:right}</style></head><body><h2 style="margin:0 0 4px">V P HONDA: ${esc(title)}</h2><p style="margin:0 0 8px">${l.length} bill · कुल ${inr(l.reduce((s, i) => s + invAmount(i), 0))}</p><table><tr><th>#</th><th>नंबर</th><th>तारीख़</th><th>ग्राहक</th><th>मोबाइल</th><th>गाड़ी</th><th class="r">रक़म</th></tr>${l.map((i, k) => `<tr><td>${k + 1}</td><td>${esc(noOf(i))}</td><td>${dayOf(i) ? fmt(dayOf(i)) : ''}</td><td>${esc(i.customerName)}</td><td>${esc(i.customerPhone)}</td><td>${esc([i.vehicle, i.regNo].filter(Boolean).join(' · '))}</td><td class="r">${inr(invAmount(i))}</td></tr>`).join('')}</table></body></html>`);
  w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* बंद कर दी */ } }, 400);
}

export default function InvoiceManagementDashboard() {
  const nav = useNavigate(), [sp] = useSearchParams(), owner = isOwner(), T = today();
  const [all, setAll] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [q, setQ] = useState(sp.get('q') || ''), [mon, setMon] = useState(''), [n, setN] = useState(25);
  const [type, setType0] = useState(() => { if (['vehicle', 'service'].includes(sp.get('type'))) return sp.get('type'); try { return localStorage.getItem('vpInvoiceTab') === 'vehicle' ? 'vehicle' : 'service'; } catch { return 'service'; } });
  const setType = t => { setType0(t); setMon(''); setN(25); try { localStorage.setItem('vpInvoiceTab', t); } catch { /* ज़रूरी नहीं */ } };
  const load = useCallback(async () => {
    let db = [], ok = false; try { db = await apiFetch('/api/invoices?lite=1'); ok = Array.isArray(db); setErr(''); } catch (e) { setErr(e.message); }
    const merged = mergeInvoices(ok ? db : [], getLS('invoices'), ok); if (ok) cacheInvoices(merged);          // + इस फ़ोन के वे bill जो सर्वर तक नहीं पहुँचे
    setAll(mergeInvoices(merged.map(i => ({ ...i, _s: 'db' })), getLS('generatedInvoices').map(i => ({ ...i, _s: 'g' }))).map(i => ({ ...i, _d: dayOf(i), _t: invType(i), _a: invAmount(i) })).sort((a, b) => b._d.localeCompare(a._d)));
    return ok;
  }, []);
  useEffect(() => { load(); return changedInterval(load); }, [load]);
  const mine = useMemo(() => (all || []).filter(i => i._t === type), [all, type]);
  const months = useMemo(() => { const m = new Map(); let y = +T.slice(0, 4), k = +T.slice(5, 7); for (let i = 0; i < 12; i++) { m.set(`${y}-${String(k).padStart(2, '0')}`, [0, 0]); if (--k === 0) { k = 12; y--; } } mine.forEach(i => { const e = m.get(i._d.slice(0, 7)); if (e) { e[0]++; e[1] += i._a; } }); return [...m].reverse().map(([a, [c, v]]) => ({ k: a, v, c })); }, [mine, T]);
  const list = useMemo(() => { const t = q.trim().toLowerCase(), k = t.replace(/[^a-z0-9]/g, ''); return mine.filter(i => (!mon || i._d.startsWith(mon)) && (!t || String(i.customerName || '').toLowerCase().includes(t) || (k && [noOf(i), i.customerPhone, i.regNo, i.vehicle].some(x => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '').includes(k))))); }, [mine, q, mon]);
  const mons = useMemo(() => [...new Set(mine.map(i => i._d.slice(0, 7)).filter(x => /^\d{4}-\d\d$/.test(x)))].sort().reverse(), [mine]), sum = l => l.reduce((s, i) => s + i._a, 0), cnt = t => (all || []).filter(i => i._t === t).length, zero = list.filter(i => !i._a).length;

  const del = async i => {
    if (!window.confirm(`${i._t === 'vehicle' ? '🏍️ गाड़ी' : '🔧 पार्ट्स'} bill ${noOf(i)} (${i.customerName || '—'}) हटाएँ?${i._t === 'service' && i._s === 'db' ? '\n\nइसके parts stock में वापस जुड़ जाएँगे।' : ''}`)) return;
    try {
      if (i._s === 'g') localStorage.setItem('generatedInvoices', JSON.stringify(getLS('generatedInvoices').filter(x => x.id !== i.id)));
      else { await apiFetch(`/api/invoices/${isId(i._id) ? i._id : encodeURIComponent(noOf(i))}?type=${i._t}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; }); cacheInvoices(getLS('invoices').filter(x => invKey(x) !== invKey(i))); }
      setMsg(`✅ bill ${noOf(i)} हट गया`); load();
    } catch (e) { setMsg('❌ ' + e.message); }
  };
  const flip = async i => { const to = i._t === 'vehicle' ? 'service' : 'vehicle'; if (!window.confirm(`bill ${noOf(i)} को ${to === 'vehicle' ? '🏍️ गाड़ी' : '🔧 पार्ट्स / सर्विस'} में डालें?`)) return; try { await apiPut(`/api/invoices/${i._id}`, { invoiceType: to }); setMsg('✅ दूसरी सूची में डाल दिया'); load(); } catch (e) { setMsg('❌ ' + e.message); } };
  const clear = async () => {
    const l = type === 'vehicle' ? 'गाड़ी' : 'पार्ट्स / सर्विस'; if (!window.confirm(`⚠️ ${l} के सारे ${mine.length} bill हमेशा के लिए हटेंगे। पक्का?`)) return;
    try { if (!(await checkOwner(window.prompt('मालिक का password:')))) return; await apiPost('/api/invoices/clear', { type }); cacheInvoices(getLS('invoices').filter(x => invType(x) !== type)); setMsg(`✅ ${l} के bill हट गए`); load(); } catch (e) { setMsg('❌ ' + e.message); }
  };

  return (
    <Page icon="🧾" title="सारे bill" sub="गाड़ी और पार्ट्स / सर्विस के Tax Invoice" color="#1d4ed8"
      right={<><button type="button" onClick={() => nav('/data-import')} style={topBtn}>📥 PDF / Excel से लाएँ</button><button type="button" onClick={() => nav('/service-form')} style={topBtn}>➕ सर्विस bill</button></>}>
      <Err>{err}</Err>
      {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
      {!all ? <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ bill आ रहे हैं…</section> : <>
        <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 10, marginRight: 56 }}>{[['service', '🔧 पार्ट्स / सर्विस'], ['vehicle', '🏍️ गाड़ी']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={type === k} onClick={() => setType(k)} style={{ ...chip(type === k), flex: 1 }}>{l} {n0(cnt(k))}</button>)}</div>
        <section style={card}><b style={{ fontSize: 14.5 }}>📈 हर महीने के bill</b><Months data={months} series={[{ k: 'v', l: 'रक़म', c: BLUE, cash: true }]} note={c => ` · ${months.find(m => m.k === c.k)?.c || 0} bill`} />{type === 'service' && <div style={{ ...small, marginTop: 4 }}>सर्विस की असली तारीख़ से, bill चढ़ाने के दिन से नहीं।</div>}</section>
        <input value={q} onChange={e => { setQ(e.target.value); setN(25); }} placeholder="🔎 bill नंबर, नाम, फ़ोन या गाड़ी नंबर" aria-label="bill खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
          <select value={mon} onChange={e => { setMon(e.target.value); setN(25); }} aria-label="महीना" style={{ ...fld, width: 'auto', marginTop: 0, padding: 8, fontSize: 14 }}><option value="">सब महीने</option>{mons.map(m => <option key={m} value={m}>{monL(m)}</option>)}</select>
          <b style={{ fontSize: 14 }}>{n0(list.length)} bill · {money(sum(list))}</b>
          <button type="button" disabled={!list.length} onClick={() => { try { printList(list, `${type === 'vehicle' ? 'गाड़ी' : 'पार्ट्स / सर्विस'} के bill${mon ? `, ${monL(mon)}` : ''}`); } catch (e) { setMsg('❌ ' + e.message); } }} style={act}>🖨️ सूची छापें</button>
        </div>
        {type === 'service' && zero > 0 && <div style={{ ...card, background: '#fff7ed', borderColor: '#fed7aa', fontSize: 13.5 }}>{n0(zero)} bill में रक़म ₹0 है। इनमें कुछ मुफ़्त सर्विस हैं, बाक़ी की PDF इंपोर्ट केंद्र में दोबारा चुनें, रक़म भर जाएगी।</div>}
        {!list.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>कोई bill नहीं मिला।</b></section>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,330px),1fr))', gap: 8 }}>
          {list.slice(0, n).map((i, k) => (
            <article key={(i._id || i.id || '') + k} style={{ ...card, margin: 0 }}>
              <button type="button" onClick={() => nav(`/invoice/${isId(i._id) ? i._id : encodeURIComponent(noOf(i))}`)} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 8, background: 'none', border: 'none', padding: 0, font: 'inherit', color: C.ink, textAlign: 'left', cursor: 'pointer' }}>
                <span style={{ minWidth: 0 }}><b style={{ fontSize: 15, overflowWrap: 'anywhere' }}>{i.customerName || '—'}</b><span style={{ ...small, display: 'block' }}>{[i.vehicle, i.regNo].filter(Boolean).join(' · ')}</span><span style={{ ...small, display: 'block' }}>#{noOf(i)} · {i._d ? fmt(i._d) : 'तारीख़ नहीं'}{itemCount(i) ? ` · ${itemCount(i)} parts` : ''}</span></span>
                <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b style={{ fontSize: 16.5, color: i._a ? C.ink : BAD }}>{inr(i._a)}</b><span style={{ ...small, display: 'block', color: C.blue, fontWeight: 800 }}>खोलें ›</span></span></button>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 5 }}><span style={small}>{from(i)}{i._s === 'g' ? ' · सिर्फ़ इस फ़ोन में' : ''}</span>{(owner || i._s === 'g') && <span style={{ display: 'flex', gap: 5 }}>{owner && i._s === 'db' && (i._t === 'vehicle' ? i._a < 50000 : i._a >= 30000) && <button type="button" onClick={() => flip(i)} style={act}>⇄ सूची बदलें</button>}<button type="button" onClick={() => del(i)} aria-label={`bill ${noOf(i)} हटाएँ`} style={{ ...act, color: BAD }}>🗑️</button></span>}</div>
            </article>))}
        </div>
        {list.length > n && <button type="button" onClick={() => setN(n + 50)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({n0(list.length - n)} बाक़ी)</button>}
        {owner && mine.length > 0 && <details style={{ marginTop: 18 }}><summary style={{ ...small, cursor: 'pointer' }}>⚠️ सारे bill एक साथ हटाना</summary><div style={{ ...small, margin: '6px 0' }}>सिर्फ़ तब, जब सब कुछ Excel और PDF से दोबारा लाना हो। दोहरे bill हटाने हों तो इंपोर्ट केंद्र में "🧹 दोहरे bill" है।</div><button type="button" onClick={clear} style={{ ...btn('#fff', BAD, '#fecaca') }}>🗑️ {type === 'vehicle' ? 'गाड़ी' : 'पार्ट्स / सर्विस'} के सारे {n0(mine.length)} bill हटाएँ</button></details>}
      </>}
    </Page>
  );
}

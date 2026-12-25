// ════════════════════════════════════════════════════════════════════════════
// DocumentVault.jsx — 📁 Document Wallet (route: /documents) 🆕 नया रूप
//   ?q=नाम या मोबाइल → सीधे वही ग्राहक     ?show=bad|ins|rto|su|none|exp → वही सूची
// ════════════════════════════════════════════════════════════════════════════
// हर ग्राहक के लिए ऐप ख़ुद बताता है कि अगला काम क्या है: कौन सा काग़ज़ चाहिए, क्या भेजना है, या सब पूरा.
//   • policy आ चुकी, बीमे की तारीख़ दर्ज है या गाड़ी का नंबर आ चुका → "बीमा भेजें" में नहीं गिनते (पहले पुराने ग्राहक भी सूची में पड़े रहते थे)
//   • बीमे की तारीख़ में साल ग़लत (2027 की जगह 2026) → एक दबाव से ठीक. पहले तारीख़ सुधारने का कोई रास्ता ही नहीं था.
// हिस्से: components/DocForm.jsx (डालना) · DocShare.jsx (भेजना, रिकॉर्ड) · DocTools.jsx (देखना, 🩺 जाँच)
// नियम:   utils/docFolders.js (folder, ज़रूरी काग़ज़, तारीख़) · utils/docFiles.js (फ़ोटो / PDF का इंजन)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut, apiDelete } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { NEED, MUST, DOC_TYPES, typeInfo, buildFolders, matches, linkCustomers, expiryOf, numsOf } from '../utils/docFolders';
import { getPagesAsBlobs, getDocBytes, isHttpUrl } from '../utils/docFiles';
import { DocView, DocCheck, thumbOf, openFile } from '../components/DocTools';
import { useDocShare, SentNote, KINDS } from '../components/DocShare';
import DocForm, { fillFrom } from '../components/DocForm';
import { Donut, Legend } from '../components/DashCharts';
import { Page, topBtn, Err, F, today } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, n0, Stat, None, GOOD, BAD, ORANGE } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5, textDecoration: 'none' }, AMBER = '#b45309', ist = d => (d ? new Date(+new Date(d) + 330 * 60000).toISOString().slice(0, 10) : ''), idOf = d => d._id || d.id;
const hiList = l => l.map(k => typeInfo(k).hi).join(', '), CUST_CAN = ['aadhar', 'pan'];                    // ये ग्राहक ही दे सकता है
const plate = c => String(c?.registrationNo || c?.linkedVehicle?.regNo || '').replace(/[\s-]/g, '').toUpperCase();

export default function DocumentVault() {
  const nav = useNavigate(), [sp] = useSearchParams(), owner = isOwner(), T = today(), q0 = sp.get('q') || '';
  const [docs, setDocs] = useState(null), [cust, setCust] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [q, setQ] = useState(q0), [show, setShow] = useState(() => (['bad', 'ins', 'rto', 'su', 'none', 'exp'].includes(sp.get('show')) ? sp.get('show') : '')), [n, setN] = useState(25), [key, setKey] = useState(''), [form, setForm] = useState(null), [view, setView] = useState(null), [exp, setExp] = useState(null), [check, setCheck] = useState(false), [kind, setKind] = useState('');
  const ids = useRef([]), y = useRef(0), first = useRef(!!q0);
  const load = useCallback(() => { setErr(''); return Promise.all([apiFetch('/api/documents').then(l => setDocs(Array.isArray(l) ? l : [])).catch(e => { setErr(`काग़ज़ों की सूची नहीं आई: ${e.message}`); setDocs(o => o || []); }), apiFetch('/api/customers').then(l => setCust(Array.isArray(l) ? l : [])).catch(() => setCust(o => o || []))]); }, []);
  useEffect(() => { load(); }, [load]);
  useFresh(load);
  const D = docs || [], folders = useMemo(() => buildFolders(D), [docs]), link = useMemo(() => { const r = linkCustomers(folders, cust || []); r.none.sort((a, b) => (!!plate(a)) - (!!plate(b)) || String(b.invoiceDate || '').localeCompare(String(a.invoiceDate || ''))); return r; }, [folders, cust]);      // eslint-disable-line react-hooks/exhaustive-deps
  const S = useDocShare({ folders, setDocs, say: setMsg });

  /** इस ग्राहक का हाल और अगला काम */
  const stateOf = f => {
    const c = link.byKey[f.key], reg = plate(c), miss = k => NEED[k].filter(x => !f.has.has(x)), done = { ins: f.has.has('insurance') || !!reg || /^\d{4}-/.test(c?.insDate || ''), su: f.has.has('su_tax_invoice') || !!reg, rto: !!reg || f.has.has('rc') }, send = k => !done[k] && !miss(k).length && !S.sent(f.key, k);
    let next = null;
    for (const k of ['ins', 'su', 'rto']) { if (done[k]) continue; const m = miss(k); if (k === 'rto' && m.length && m.every(x => (x === 'insurance' && !done.ins) || (x === 'su_tax_invoice' && !done.su))) continue; if (m.length) { next = { add: m[0], t: `${hiList(m)} चाहिए`, why: KINDS[k][1] }; break; } if (!S.sent(f.key, k)) { next = { send: k, t: `${KINDS[k][1]} के काग़ज़ भेजें` }; break; } }
    if (!next) next = done.ins && done.su && done.rto ? { ok: 1, t: reg ? `नंबर आ गया · ${reg}` : 'सब पूरा' } : { wait: 1, t: !done.ins ? 'भेज दिए, policy का इंतज़ार' : !done.su ? 'भेज दिए, SU बिल का इंतज़ार' : 'भेज दिए, RTO का इंतज़ार', add: !done.ins ? 'insurance' : !done.su ? 'su_tax_invoice' : 'rc' };
    return { c, reg, done, send, next, bad: miss('ins').length > 0 };
  };
  const all = useMemo(() => Object.values(folders).map(f => ({ f, s: stateOf(f) })).sort((a, b) => (+new Date(b.f.date || 0) || 0) - (+new Date(a.f.date || 0) || 0)), [folders, link, S.log]);      // eslint-disable-line react-hooks/exhaustive-deps
  /** हर तरह के काग़ज़ की सबसे आगे वाली तारीख़ (नई policy डाल दी तो पुरानी की चेतावनी नहीं) */
  const alerts = useMemo(() => all.flatMap(({ f, s }) => { const m = {}; f.docs.forEach(d => { const e = expiryOf(d, T, String(s.c?.invoiceDate || '').slice(0, 10)), v = e?.fix || String(d.expiryDate || ''); if (e && (!m[d.docType] || v > m[d.docType].v)) m[d.docType] = { d, e, v, f, s }; }); return Object.values(m).filter(x => x.e.st !== 'ok'); }).sort((a, b) => (b.e.st === 'typo') - (a.e.st === 'typo') || Math.abs(a.e.left) - Math.abs(b.e.left)), [all, T]);
  const wait = !cust, lists = { ins: all.filter(x => x.s.send('ins')), rto: all.filter(x => x.s.send('rto')), su: all.filter(x => x.s.send('su')), bad: all.filter(x => x.s.bad).sort((a, b) => (!!a.s.reg) - (!!b.s.reg)) }, cur = key && folders[key] ? { f: folders[key], s: stateOf(folders[key]) } : null;

  // ── खोलना और वापस (फ़ोन का Back भी) ───────────────────────────────────────────
  const open = k => { y.current = window.scrollY; setMsg(''); setKey(k); if (!window.history.state?.vpDoc) window.history.pushState({ ...(window.history.state || {}), vpDoc: true }, ''); requestAnimationFrame(() => window.scrollTo(0, 0)); };
  const mark = v => { const { vpDoc, ...s } = window.history.state || {}; window.history.replaceState(v ? { ...s, vpDoc: v } : s, ''); };      // ?q= से सीधे खुला folder: फ़ोन का Back पिछले पन्ने पर जाए
  const back = () => { const v = window.history.state?.vpDoc; if (v === true) { window.history.back(); return; } if (v) mark(''); setKey(''); };
  useEffect(() => { const f = () => { if (!window.history.state?.vpDoc) setKey(k => { if (k) requestAnimationFrame(() => window.scrollTo(0, y.current)); return ''; }); }; window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f); }, []);
  useEffect(() => { if (!first.current || !docs) return; first.current = false; const l = all.filter(x => matches(x.f, q0)); if (l.length === 1) { if (!window.history.state?.vpDoc) mark('q'); setKey(l[0].f.key); } }, [docs]);      // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {                                                                 // काग़ज़ जुड़ने या हटने से folder की चाबी बदल सकती है → उसी ग्राहक पर रहो
    if (!key || !docs) return; const f = folders[key]; if (f) { ids.current = f.docs.map(idOf); return; }
    const was = new Set(ids.current), g = all.find(x => x.f.docs.some(d => was.has(idOf(d)))); if (g) setKey(g.f.key); else back();
  }, [folders, key]);                                                               // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setN(25); }, [q, show, kind]);

  // ── काम ───────────────────────────────────────────────────────────────────
  const swap = d => setDocs(l => l.map(x => (idOf(x) === idOf(d) ? { ...x, ...d } : x)));
  const run = async (fn, t) => { setErr(''); setMsg(''); try { const r = await fn(); setMsg(t); return r; } catch (e) { setErr(e.message); return null; } };
  const fixYear = x => run(async () => swap(await apiPost(`/api/documents/${idOf(x.d)}/year`, { expiryDate: x.e.fix })), `✅ ${x.f.name}: बीमा अब ${fmt(x.e.fix)} तक`);
  const quiet = x => window.confirm(`${x.f.name} के इस बीमे की याद बंद करें?\nकाग़ज़ नहीं हटेगा, सिर्फ़ चेतावनी हटेगी।`) && run(async () => swap(await apiPut(`/api/documents/${idOf(x.d)}`, { expiryOff: true })), `🔕 ${x.f.name} की याद बंद`);
  const del = async d => { if (!window.confirm(`${d.customerName || ''} का "${typeInfo(d.docType).hi}" हमेशा के लिए हटाएँ?\n\nयह वापस नहीं आएगा।`)) return; const ok = await run(async () => { try { await apiDelete(`/api/documents/${idOf(d)}`); } catch (e) { if (e?.status !== 404) throw e; } return 1; }, '🗑️ हट गया'); if (ok) { setView(null); setDocs(l => l.filter(x => idOf(x) !== idOf(d))); } };
  const add = (f, s, type) => setForm(f ? { fill: fillFrom(s?.c, f.docs), cust: s?.c || null, type } : { type });
  const see = async d => {
    setView({ d, src: '', err: '' }); if (isHttpUrl(d.fileUrl)) { setView({ d, src: d.fileUrl, err: '' }); return; }
    try { const x = await apiFetch(`/api/documents/${idOf(d)}`), src = x.fileUrl || x.fileData || ''; setView(v => (v && idOf(v.d) === idOf(d) ? { d, src, err: src ? '' : 'इस काग़ज़ में कोई फ़ाइल नहीं है। हटाकर दोबारा डालें।' } : v)); } catch (e) { setView(v => (v ? { d, src: '', err: `फ़ाइल नहीं आई: ${e?.message || 'internet देखें'}` } : v)); }
  };
  const doNext = (f, s) => (s.next.send ? S.sendKind(f, s.next.send) : add(f, s, s.next.add));
  const ask = (f, l) => { const p = numsOf(f.phone)[0], w = f.name.split(' ')[0]; return `https://wa.me/${p ? `91${p}` : ''}?text=${encodeURIComponent(`नमस्ते ${w[0] + w.slice(1).toLowerCase()} जी 🙏\nVP Honda से। आपकी गाड़ी${f.vehicleModel ? ` (${f.vehicleModel})` : ''} के बीमे और RTO के लिए ये काग़ज़ चाहिए:\n\n${l.map(k => `📄 ${k === 'aadhar' ? 'आधार कार्ड (आगे और पीछे)' : 'PAN कार्ड'}`).join('\n')}\n\nसाफ़ फ़ोटो इसी नंबर पर भेज दें।\n📞 9713394738`)}`; };

  const sheets = <>
    {form && <DocForm start={form} docs={D} customers={cust || []} close={() => setForm(null)} added={d => setDocs(l => [d, ...(l || [])])} />}
    {view && <ViewSheet v={view} owner={owner} close={() => setView(null)} retry={() => see(view.d)} share={() => { const d = view.d; setView(null); S.sendOne(d); }} del={() => del(view.d)} save={async x => { const r = await run(() => apiPut(`/api/documents/${idOf(view.d)}`, x), '✅ बदल गया'); if (r) { swap(r); setView(v => v && ({ ...v, d: { ...v.d, ...r } })); } return !!r; }} />}
    {exp && <DateSheet x={exp} close={() => setExp(null)} save={async v => { const r = await run(() => apiPut(`/api/documents/${idOf(exp.d)}`, v), `✅ ${exp.f.name}: बीमा ${fmt(v.expiryDate)} तक`); if (r) { swap(r); setExp(null); } }} />}
    {S.ui}</>;
  const note = <><Err>{err}</Err>{msg && <div role="status" style={{ ...card, borderColor: msg.startsWith('❌') ? '#fecaca' : '#bbf7d0', background: msg.startsWith('❌') ? '#fef2f2' : '#f0fdf4', fontWeight: 800, color: msg.startsWith('❌') ? '#b91c1c' : '#166534', display: 'flex', gap: 8 }}><span style={{ flex: 1 }}>{msg}</span><button type="button" onClick={() => setMsg('')} aria-label="बंद करें" style={{ border: 'none', background: 'none', cursor: 'pointer' }}>✕</button></div>}</>;
  if (!docs) return <Page icon="📁" title="Document Wallet" color="#0f766e"><section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ काग़ज़ों की सूची आ रही है…</section></Page>;
  const Alert = x => { const { d, e, f, s } = x, p = numsOf(f.phone)[0]; return (
    <div key={idOf(d)} style={{ ...card, borderLeft: `5px solid ${e.st === 'typo' ? '#f59e0b' : e.st === 'over' ? BAD : ORANGE}` }}>
      <button type="button" onClick={() => open(f.key)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer', color: C.ink, width: '100%' }}><b style={{ fontSize: 15.5 }}>🛡️ {f.name}</b><div style={{ fontSize: 13.5, color: e.st === 'typo' ? AMBER : BAD, fontWeight: 800 }}>{e.st === 'typo' ? `बीमे का साल ग़लत लगता है: ${fmt(d.expiryDate)}` : e.left < 0 ? `बीमा ${-e.left} दिन पहले ख़त्म · ${fmt(d.expiryDate)}` : e.left === 0 ? 'बीमा आज ख़त्म' : `बीमा ${e.left} दिन में ख़त्म · ${fmt(d.expiryDate)}`}</div>{e.st === 'typo' && <div style={small}>{s.c?.invoiceDate ? `गाड़ी ${fmt(String(s.c.invoiceDate).slice(0, 10))} को बिकी` : `काग़ज़ ${fmt(ist(d.savedAt))} को डाला`}, इसलिए यह तारीख़ नहीं हो सकती</div>}</button>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        {e.st === 'typo' ? <button type="button" onClick={() => fixYear(x)} style={btn(GOOD)}>✅ {fmt(e.fix)} कर दें</button> : <button type="button" onClick={() => add(f, s, 'insurance')} style={btn(GOOD)}>🛡️ नई policy डालें</button>}
        {e.st !== 'typo' && p && <a href={`https://wa.me/91${p}?text=${encodeURIComponent(`नमस्ते ${f.name.split(' ')[0]} जी 🙏\nVP Honda से। आपकी गाड़ी${f.vehicleModel ? ` (${f.vehicleModel})` : ''} का बीमा ${fmt(d.expiryDate)} को ${e.left < 0 ? 'ख़त्म हो चुका है' : 'ख़त्म हो रहा है'}। नया बीमा हमारे यहाँ तुरंत हो जाएगा।\n📞 9713394738`)}`} target="_blank" rel="noreferrer" style={act}>💬 याद दिलाएँ</a>}
        {owner && <><button type="button" onClick={() => setExp(x)} style={act}>✏️ तारीख़</button><button type="button" onClick={() => quiet(x)} style={act}>🔕 याद हटाएँ</button></>}
      </div>
    </div>); };

  // ── एक ग्राहक ───────────────────────────────────────────────────────────────
  if (cur) {
    const { f, s } = cur, phones = numsOf(f.phone), lack = MUST.filter(k => !f.has.has(k)), askL = CUST_CAN.filter(k => !f.has.has(k)), of = k => f.docs.filter(d => d.docType === k), other = f.docs.filter(d => !MUST.includes(d.docType)), al = alerts.filter(a => a.f.key === f.key);
    return (
      <Page icon="📁" title={f.name} sub={[f.vehicleModel, s.reg || (f.chassisNo ? `चेसिस ${f.chassisNo.slice(-6)}` : '')].filter(Boolean).join(' · ') || `${f.docs.length} काग़ज़`} color="#0f766e"
        right={<><button type="button" onClick={back} style={topBtn}>← सब ग्राहक</button>{phones.map(p => <a key={p} href={`tel:${p}`} style={{ ...topBtn, textDecoration: 'none' }}>📞 {p}</a>)}</>}>
        {note}
        <section style={{ ...card, marginRight: 56, borderLeft: `5px solid ${s.next.ok ? GOOD : s.next.wait ? '#94a3b8' : ORANGE}` }}><div style={small}>{s.next.ok ? '✅ हो गया' : s.next.wait ? '⏳ इंतज़ार' : '👉 अगला काम'}</div><b style={{ fontSize: 16 }}>{s.next.t}</b>
          {!s.next.ok && <div style={{ marginTop: 8 }}><button type="button" onClick={() => doNext(f, s)} style={btn(s.next.wait ? '#475569' : GOOD)}>{s.next.send ? `${KINDS[s.next.send][0]} अभी भेजें` : `➕ ${typeInfo(s.next.add).hi} डालें`}</button></div>}</section>
        {al.map(Alert)}

        <section style={card}><h2 style={H}>📤 काग़ज़ भेजें</h2><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8 }}>
          {['ins', 'su', 'rto', 'disk'].map(k => { const nd = NEED[k], r = nd ? f.ready[k] : f.docs.length, full = !nd || r === nd.length, miss = nd ? nd.filter(x => !f.has.has(x)) : [], [ic, l, c] = KINDS[k]; return (
            <div key={k} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 10 }}><button type="button" onClick={() => (k === 'disk' ? S.openSave(f) : S.sendKind(f, k))} style={{ ...btn(full ? c : '#fff', full ? '#fff' : C.ink, full ? c : C.line), width: '100%' }}>{ic} {l}{nd ? ` ${r}/${nd.length}` : ''}</button>
              {miss.length > 0 && <div style={{ fontSize: 12.5, color: BAD, fontWeight: 700, marginTop: 5 }}>नहीं: {hiList(miss)}</div>}<SentNote s={S.sent(f.key, k)} word={k === 'disk' ? 'रखे' : 'भेजा'} /></div>); })}</div></section>

        <section style={card}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><h2 style={H}>📋 ज़रूरी काग़ज़ <span style={{ color: lack.length ? AMBER : GOOD }}>{MUST.length - lack.length}/{MUST.length}</span></h2>{askL.length > 0 && !s.reg && <a href={ask(f, askL)} target="_blank" rel="noreferrer" style={{ ...act, padding: '6px 10px', marginBottom: 6 }}>💬 ग्राहक से माँगें</a>}</div>
          {MUST.map(k => { const l = of(k), t = typeInfo(k); return (
            <div key={k} style={{ display: 'flex', gap: 9, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '9px 0' }}><span style={{ fontSize: 17 }}>{l.length ? '✅' : '⬜'}</span>
              <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5, color: l.length ? C.ink : C.sub }}>{t.hi}</b>{l.length > 0 && <div style={small}>{[ist(l[0].savedAt) && fmt(ist(l[0].savedAt)), l.length > 1 && `${l.length} हैं`, k === 'insurance' && l[0].expiryDate && `${fmt(l[0].expiryDate)} तक`].filter(Boolean).join(' · ')}</div>}</div>
              <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>{l.slice(0, 3).map(d => <Mini key={idOf(d)} d={d} on={() => see(d)} />)}<button type="button" onClick={() => add(f, s, k)} aria-label={`${t.hi} डालें`} style={{ ...btn(l.length ? '#fff' : '#eff6ff', C.blue, l.length ? C.line : '#bfdbfe'), padding: '7px 11px' }}>{l.length ? '＋' : '📷 डालें'}</button></div></div>); })}</section>

        <section style={card}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={H}>🗂️ दूसरे काग़ज़ {other.length || ''}</h2><button type="button" onClick={() => add(f, s, 'delivery_photo')} style={{ ...act, padding: '6px 10px', marginBottom: 6 }}>＋ डालें</button></div>{other.length ? <Wall l={other} see={see} /> : <None>RC, फ़ोटो, Passbook जैसे काग़ज़ यहाँ दिखेंगे।</None>}</section>
        <section style={card}><h2 style={H}>📇 जानकारी</h2>{[['मोबाइल', f.phone], ['नॉमिनी', f.nomineeName], ['बैंक', f.hypothecation], ['चेसिस', f.chassisNo], ['गाड़ी नंबर', s.reg]].filter(x => x[1]).map(([a, b]) => <div key={a} style={{ display: 'grid', gridTemplateColumns: '92px 1fr', gap: 8, borderTop: `1px solid ${C.line}`, padding: '6px 0', fontSize: 14 }}><span style={{ color: C.sub }}>{a}</span><b style={{ overflowWrap: 'anywhere' }}>{b}</b></div>)}{s.c && <button type="button" onClick={() => nav(`/customer-profile/${s.c._id}`)} style={{ ...act, width: '100%', marginTop: 8 }}>👤 ग्राहक का पूरा पन्ना (सर्विस, बीमा, पैसा)</button>}</section>
        {sheets}
      </Page>);
  }

  // ── सूची ───────────────────────────────────────────────────────────────────
  const t = q.trim(), picks = t ? all.filter(x => matches(x.f, t)) : show === 'none' || show === 'exp' || show === 'all' ? [] : show.startsWith('no-') ? all.filter(x => !x.f.has.has(show.slice(3))).sort((a, b) => (!!a.s.reg) - (!!b.s.reg)) : show ? lists[show] : all;
  const noneL = link.none.filter(c => !t || `${c.customerName || c.name} ${c.phone || ''} ${c.chassisNo || ''}`.toLowerCase().includes(t.toLowerCase())), full = all.length - lists.bad.length, gaps = NEED.ins.map(k => ({ k, v: all.filter(x => !x.f.has.has(k)).length })).filter(x => x.v).sort((a, b) => b.v - a.v), wallL = show === 'all' ? D.filter(d => (!kind || d.docType === kind) && (!t || `${d.customerName} ${d.customerPhone || ''}`.toLowerCase().includes(t.toLowerCase()))) : [];
  const Row = ({ f, s }) => (
    <article style={{ ...card, padding: 0, overflow: 'hidden' }}>
      <button type="button" onClick={() => open(f.key)} style={{ display: 'block', width: '100%', background: 'none', border: 'none', padding: '11px 12px 8px', font: 'inherit', textAlign: 'left', cursor: 'pointer', color: C.ink }}>
        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 16, overflowWrap: 'anywhere' }}>{f.name}</b><span style={{ ...small, whiteSpace: 'nowrap' }}>{f.docs.length} काग़ज़ ›</span></span>
        <span style={{ ...small, display: 'block' }}>{[numsOf(f.phone)[0], f.vehicleModel, s.reg].filter(Boolean).join(' · ')}</span>
        <span style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>{NEED.ins.map(k => { const on = f.has.has(k); return <span key={k} style={{ fontSize: 12, fontWeight: 700, borderRadius: 7, padding: '2px 7px', background: on ? '#f0fdf4' : '#fef2f2', color: on ? '#166534' : '#b91c1c' }}>{on ? '✓' : '✕'} {typeInfo(k).hi}</span>; })}</span></button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: `1px solid ${C.line}`, padding: '7px 12px', background: C.soft }}><span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 800, color: s.next.ok ? GOOD : s.next.wait ? C.sub : AMBER }}>{s.next.ok ? '✅' : s.next.wait ? '⏳' : '👉'} {s.next.t}</span>{!s.next.ok && !s.next.wait && <button type="button" onClick={() => doNext(f, s)} style={{ ...btn(s.next.send ? KINDS[s.next.send][2] : '#fff', s.next.send ? '#fff' : C.blue, s.next.send ? KINDS[s.next.send][2] : '#bfdbfe'), padding: '7px 12px', fontSize: 13, flexShrink: 0 }}>{s.next.send ? '📤 भेजें' : `📷 ${typeInfo(s.next.add).hi}`}</button>}</div>
    </article>);
  const num = k => (wait ? '…' : n0(k)), CH = [['', `सब ${n0(all.length)}`], ['ins', `🛡️ बीमा भेजें ${num(lists.ins.length)}`], ['su', `📄 SU Tax ${num(lists.su.length)}`], ['rto', `🚗 RTO भेजें ${num(lists.rto.length)}`], ['bad', `❌ अधूरे ${n0(lists.bad.length)}`], ['none', `📭 folder नहीं ${num(link.none.length)}`], ...(alerts.length ? [['exp', `📅 बीमा तारीख़ ${alerts.length}`]] : []), ['all', '🗂️ सारे काग़ज़']];
  return (
    <Page icon="📁" title="Document Wallet" sub={`${n0(D.length)} काग़ज़ · ${n0(all.length)} ग्राहक`} color="#0f766e" right={<><button type="button" onClick={() => add()} style={{ ...topBtn, background: '#16a34a' }}>➕ काग़ज़ डालें</button><button type="button" onClick={() => { setDocs(null); load(); }} aria-label="ताज़ा करें" style={topBtn}>🔄</button>{owner && <button type="button" onClick={() => setCheck(true)} disabled={check} style={topBtn}>🩺 जाँचें</button>}</>}>
      {note}{check && <div style={{ marginRight: 56 }}><DocCheck total={D.length} onClose={() => setCheck(false)} onOpen={b => { const x = all.find(z => z.f.docs.some(d => d._id === b.id)); if (x) open(x.f.key); }} /></div>}
      <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && picks.length === 1) { e.target.blur(); open(picks[0].f.key); } }} placeholder="🔎 नाम, मोबाइल या चेसिस" aria-label="ग्राहक या काग़ज़ खोजें" style={{ ...fld, marginTop: 0, marginBottom: 10, width: 'calc(100% - 56px)' }} />

      {!t && !show && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8, marginBottom: 10, marginRight: 56 }}>
          <Stat l="🛡️ बीमा भेजें" v={num(lists.ins.length)} sub="काग़ज़ पूरे, भेजे नहीं" tone={lists.ins.length ? GOOD : ''} onClick={() => setShow('ins')} /><Stat l="🚗 RTO भेजें" v={num(lists.rto.length)} sub="काग़ज़ पूरे, भेजे नहीं" tone={lists.rto.length ? '#6d28d9' : ''} onClick={() => setShow('rto')} />
          <Stat l="❌ काग़ज़ अधूरे" v={n0(lists.bad.length)} sub={wait ? '' : `${n0(lists.bad.filter(x => !x.s.reg).length)} का RTO भी बाक़ी`} tone={lists.bad.length ? ORANGE : ''} onClick={() => setShow('bad')} /><Stat l="📭 folder ही नहीं" v={num(link.none.length)} sub={wait ? '' : `${n0(link.none.filter(c => !plate(c)).length)} का नंबर भी नहीं आया`} tone={link.none.length ? BAD : ''} onClick={() => setShow('none')} /></div>
        {alerts.length > 0 && <>{alerts.slice(0, 2).map(Alert)}{alerts.length > 2 && <button type="button" onClick={() => setShow('exp')} style={{ ...act, width: '100%', marginBottom: 10 }}>📅 बीमे की बाक़ी {alerts.length - 2} तारीख़ें देखें</button>}</>}
        {all.length > 0 && <section style={card}><h2 style={H}>📊 काग़ज़ों का हाल</h2><div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}><div style={{ flex: '0 0 auto' }}><Donut rows={[{ l: 'पूरे', v: full, c: GOOD }, { l: 'अधूरे', v: lists.bad.length, c: ORANGE }]} mid={`${Math.round(full / all.length * 100)}%`} sub="पूरे" /></div><div style={{ flex: '1 1 130px' }}><Legend rows={[{ l: 'पूरे', v: full, c: GOOD }, { l: 'अधूरे', v: lists.bad.length, c: ORANGE }]} share={false} /></div></div>
          {gaps.length > 0 && <><div style={{ fontWeight: 800, fontSize: 13.5, margin: '10px 0 2px' }}>सबसे ज़्यादा क्या नहीं है (दबाकर नाम देखें)</div>{gaps.map(g => <button key={g.k} type="button" onClick={() => setShow(`no-${g.k}`)} style={{ display: 'block', width: '100%', background: 'none', border: 'none', padding: '6px 0', font: 'inherit', cursor: 'pointer', color: C.ink }}><span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><span>{typeInfo(g.k).hi}</span><b>{n0(g.v)} ग्राहक</b></span><span style={{ display: 'block', height: 8, borderRadius: 4, background: C.bg, marginTop: 3 }}><span style={{ display: 'block', height: 8, borderRadius: 4, background: ORANGE, width: `${Math.max(2, g.v / gaps[0].v * 100)}%` }} /></span></button>)}</>}</section>}</>}

      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 6 }}>{CH.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setQ(''); }} style={{ ...chip(show === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{l}</button>)}{show.startsWith('no-') && <button type="button" onClick={() => setShow('')} style={{ ...chip(true), whiteSpace: 'nowrap', flexShrink: 0, order: -1 }}>{typeInfo(show.slice(3)).hi} नहीं ✕</button>}</div>
      {show === 'exp' && !t && (alerts.length ? alerts.map(Alert) : <None>सब बीमे चालू हैं ✅</None>)}
      {show === 'none' && <><None>ये गाड़ियाँ बिक चुकीं, पर इनका एक भी काग़ज़ यहाँ नहीं है।</None>{wait ? <None>⏳</None> : noneL.slice(0, n).map(c => <article key={c._id} style={{ ...card, display: 'flex', gap: 9, alignItems: 'center' }}><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15.5 }}>{c.customerName || c.name}</b><div style={small}>{[numsOf(c.phone)[0], c.vehicleModel, plate(c), c.invoiceDate && `बिकी ${fmt(String(c.invoiceDate).slice(0, 10))}`].filter(Boolean).join(' · ')}</div></div><button type="button" onClick={() => setForm({ fill: fillFrom(c, []), cust: c, type: 'aadhar' })} style={{ ...btn('#eff6ff', C.blue, '#bfdbfe'), flexShrink: 0 }}>📷 डालें</button></article>)}{!wait && !noneL.length && <None>सबके folder हैं ✅</None>}{noneL.length > n && <More n={noneL.length - n} on={() => setN(n + 50)} />}</>}
      {show === 'all' ? <><select value={kind} onChange={e => setKind(e.target.value)} aria-label="कौन सा काग़ज़" style={{ ...fld, marginBottom: 10 }}><option value="">हर तरह के काग़ज़ ({n0(D.length)})</option>{DOC_TYPES.map(x => [x, D.filter(d => d.docType === x.key).length]).filter(x => x[1]).map(([x, c]) => <option key={x.key} value={x.key}>{x.icon} {x.hi} ({n0(c)})</option>)}</select><Wall l={wallL.slice(0, n + 15)} see={see} names />{!wallL.length && <None>कोई काग़ज़ नहीं मिला।</None>}{wallL.length > n + 15 && <More n={wallL.length - n - 15} on={() => setN(n + 60)} />}</>
        : (t || (show !== 'none' && show !== 'exp')) && <>{picks.slice(0, n).map(x => <Row key={x.f.key} {...x} />)}{!picks.length && <None>{t ? 'इस नाम या नंबर का कोई folder नहीं मिला।' : wait ? '⏳' : show ? 'इस सूची में कोई नहीं बचा ✅' : '"➕ काग़ज़ डालें" से शुरू करें।'}</None>}{t && !picks.length && <button type="button" onClick={() => add()} style={btn(GOOD)}>➕ इस ग्राहक का काग़ज़ डालें</button>}{picks.length > n && <More n={picks.length - n} on={() => setN(n + 40)} />}</>}
      {sheets}
    </Page>
  );
}

const H = { fontSize: 15.5, fontWeight: 900, margin: '0 0 8px' };
const More = ({ n, on }) => <button type="button" onClick={on} style={{ ...act, width: '100%', padding: 12, marginTop: 6 }}>और दिखाएँ ({n0(n)} बाक़ी)</button>;
/** छोटी झलक */
function Mini({ d, on, big }) {
  const [bad, setBad] = useState(false), u = thumbOf(d), s = big ? { width: '100%', height: 92 } : { width: 38, height: 38 };
  return <button type="button" onClick={on} aria-label={`${d.customerName || ''} ${typeInfo(d.docType).hi} देखें`} style={{ ...s, padding: 0, border: `1px solid ${C.line}`, borderRadius: 8, background: C.bg, overflow: 'hidden', cursor: 'pointer', display: 'grid', placeItems: 'center', fontSize: big ? 30 : 17 }}>{u && !bad ? <img src={u} alt="" loading="lazy" onError={() => setBad(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : d.fileType === 'pdf' ? '📄' : d.fileType === 'video' ? '🎥' : typeInfo(d.docType).icon}</button>;
}
const Wall = ({ l, see, names }) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(104px,1fr))', gap: 8 }}>{l.map(d => <div key={idOf(d)} style={{ minWidth: 0 }}><Mini d={d} on={() => see(d)} big /><div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{names ? d.customerName : typeInfo(d.docType).hi}</div><div style={{ ...small, fontSize: 11.5 }}>{names ? typeInfo(d.docType).hi : d.savedAt ? fmt(ist(d.savedAt)) : ''}</div></div>)}</div>;

function ViewSheet({ v, owner, close, retry, share, del, save }) {
  const { d, src, err } = v, [ed, setEd] = useState(false), [f, setF] = useState({ docType: d.docType, expiryDate: String(d.expiryDate || '').slice(0, 10) }), [busy, setBusy] = useState(false), t = typeInfo(d.docType);
  const ok = async () => { setBusy(true); const n = typeInfo(f.docType); if (await save({ docType: n.key, docTypeLabel: n.label, docIcon: n.icon, expiryDate: n.key === 'insurance' ? f.expiryDate : '', ...(n.key === 'insurance' ? { expiryOk: true, expiryOff: false } : {}) })) setEd(false); setBusy(false); };
  return (
    <BottomSheet title={`${t.icon} ${t.hi}`} close={close} wide>
      <div style={{ ...small, marginBottom: 8 }}>{[d.customerName, d.savedAt && `डाला ${fmt(ist(d.savedAt))}`, d.docType === 'insurance' && d.expiryDate && `${fmt(d.expiryDate)} तक`, d.notes].filter(Boolean).join(' · ')}</div>
      <div style={{ background: '#0f172a', borderRadius: 11, minHeight: 180, maxHeight: '58vh', overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><DocView doc={d} src={src} err={err} retry={retry} pagesOf={async () => (await getPagesAsBlobs({ ...d, fileUrl: null, fileData: null }, (await getDocBytes({ fileUrl: isHttpUrl(src) ? src : null, fileData: src })).bytes)).pages} /></div>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 10 }}><button type="button" onClick={share} style={{ ...btn(GOOD), flex: '1 1 120px' }}>📤 भेजें</button>{src && <button type="button" onClick={() => openFile(src)} style={{ ...act, flex: '1 1 100px' }}>↗️ पूरा खोलें</button>}{owner && <><button type="button" onClick={() => setEd(!ed)} aria-expanded={ed} style={{ ...act, flex: '1 1 80px' }}>✏️ बदलें</button><button type="button" onClick={del} style={{ ...act, color: BAD }}>🗑️ हटाएँ</button></>}</div>
      {ed && <div style={{ border: `1px solid ${C.line}`, borderRadius: 11, padding: 11, marginTop: 10 }}><label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9 }}>यह कौन सा काग़ज़ है<select value={f.docType} onChange={e => setF({ ...f, docType: e.target.value })} style={fld}>{DOC_TYPES.map(x => <option key={x.key} value={x.key}>{x.icon} {x.hi}</option>)}</select></label>{f.docType === 'insurance' && <F l="बीमा कब तक का है" type="date" v={f.expiryDate} set={x => setF({ ...f, expiryDate: x })} />}<button type="button" onClick={ok} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 12 }}>{busy ? '⏳…' : '✅ सेव करें'}</button></div>}
    </BottomSheet>);
}
function DateSheet({ x, close, save }) {
  const [v, setV] = useState(x.e.fix || String(x.d.expiryDate).slice(0, 10)), [busy, setBusy] = useState(false);
  return <BottomSheet title={`🛡️ ${x.f.name}`} close={close}><div style={{ ...small, marginBottom: 9 }}>अभी लिखा है: {fmt(x.d.expiryDate)}</div><F l="बीमा कब तक का है" type="date" v={v} set={setV} /><button type="button" disabled={busy || !v} onClick={async () => { setBusy(true); await save({ expiryDate: v, expiryOk: true, expiryOff: false }); setBusy(false); }} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button></BottomSheet>;
}

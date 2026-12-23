// ════════════════════════════════════════════════════════════════════════════
// components/DocForm.jsx — ➕ Document Wallet में काग़ज़ डालना 🆕
// ════════════════════════════════════════════════════════════════════════════
// • folder से खोलें तो ग्राहक की सारी जानकारी भरी आती है, और जो काग़ज़ बाक़ी है वही चुना रहता है.
// • सेव होते ही अगला बाक़ी काग़ज़ सामने आता है. gallery से कई फ़ोटो एक साथ.
// • बीमा: आख़िरी तारीख़ ग़लत साल की हो (2027 की जगह 2026) तो सेव से पहले ही रोकता है. PDF हो तो तारीख़ उसी में से पढ़ने की कोशिश.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';
import { processFile, uploadToCloudinary, MAX_PDF_KB } from '../utils/docFiles';
import { DOC_TYPES, MUST, typeInfo, folderKey, numsOf, expiryOf } from '../utils/docFolders';
import { F, Err, today } from './EntryKit';
import { C, btn, chip, fld, small, fmt, GOOD, BAD } from './DashKit';
import BottomSheet from './BottomSheet';
import ScanTrimModal from './ScanTrimModal';

const S = v => String(v ?? '').trim(), pickS = (...v) => v.map(S).find(Boolean) || '', DAY = 864e5, plus = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
/** ग्राहक का record + उसके पुराने काग़ज़ → फ़ॉर्म के ख़ाने */
export function fillFrom(cust, docs) {
  const from = k => S(docs.find(d => S(d[k]))?.[k]), c = cust || {}, p1 = S(c.phone || c.mobileNo), p2 = S(c.alternatePhone || c.alternateMobileNo || c.phone2 || c.mobileNo2);
  return {
    customerName: pickS(docs[0]?.customerName, c.customerName, c.name), customerPhone: pickS(docs.find(d => numsOf(d.customerPhone).length)?.customerPhone, p2 && p2 !== p1 ? `${p1}/ ${p2}` : p1),
    aadharNo: pickS(from('aadharNo'), c.aadhar, c.aadharNo).replace(/\D/g, '').slice(0, 12), vehicleModel: pickS(from('vehicleModel'), c.vehicleModel, c.linkedVehicle?.name), chassisNo: pickS(from('chassisNo'), c.chassisNo, c.linkedVehicle?.frameNo, c.linkedVehicle?.chassisNo).toUpperCase(),
    nomineeName: pickS(from('nomineeName'), c.nomineeName, c.nominee), hypothecation: pickS(from('hypothecation'), c.financerName, c.financeCompany, c.hypothecation), notes: '',
  };
}
/** बीमे की PDF से: अब से 200–400 दिन बाद वाली तारीख़ (एक साल वाला बीमा) जो सबसे ज़्यादा बार लिखी हो */
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function policyEnd(text, T = today()) {
  const n = new Map(); for (const m of String(text).matchAll(/(?<!\d)(\d{1,2})[\s/.-]{1,3}(\d{1,2}|[A-Za-z]{3,9})[\s/.,-]{1,3}(20\d{2})(?!\d)/g)) { const mo = /^\d/.test(m[2]) ? +m[2] : MON.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; if (!(mo >= 1 && mo <= 12 && +m[1] >= 1 && +m[1] <= 31)) continue; const d = `${m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}`, k = (Date.parse(d) - Date.parse(T)) / DAY; if (k >= 200 && k <= 400) n.set(d, (n.get(d) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] || '';
}

const Pick = ({ l, busy, on, ...p }) => <label style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 40%', textAlign: 'center', padding: '13px 8px', fontSize: 14.5, opacity: busy ? .5 : 1 }}>{l}<input type="file" hidden disabled={!!busy} onChange={e => { const fs = [...e.target.files]; e.target.value = ''; on(fs); }} {...p} /></label>;

export default function DocForm({ start = {}, docs, customers, close, added }) {
  const [f, setF] = useState(start.fill || null), [q, setQ] = useState(''), [items, setItems] = useState([]), [type, setType] = useState(start.type || ''), [exp, setExp] = useState(''), [expSure, setExpSure] = useState(false), [expFrom, setExpFrom] = useState(''), [cut, setCut] = useState(null), [auto, setAuto] = useState(true), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(''), [cust, setCust] = useState(start.cust || null);
  const nid = useRef(1), live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const mine = useMemo(() => { if (!f) return []; const k = folderKey(f.customerName, f.customerPhone), ph = numsOf(f.customerPhone), nm = k.split('_')[0]; return docs.filter(d => folderKey(d.customerName, d.customerPhone) === k || (folderKey(d.customerName).split('_')[0] === nm && numsOf(d.customerPhone).some(n => ph.includes(n)))); }, [f?.customerName, f?.customerPhone, docs]);      // eslint-disable-line react-hooks/exhaustive-deps
  const have = useMemo(() => new Set(mine.map(d => d.docType)), [mine]), left = MUST.filter(k => !have.has(k)), cur = type || left[0] || 'other', ins = items.length ? items.some(x => x.type === 'insurance') : cur === 'insurance', sold = S(cust?.invoiceDate).slice(0, 10);
  const banks = useMemo(() => { const n = {}; docs.forEach(d => { const h = S(d.hypothecation); if (h) n[h] = (n[h] || 0) + 1; }); return Object.entries(n).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 40); }, [docs]);
  const chk = exp ? expiryOf({ docType: 'insurance', expiryDate: exp, savedAt: today(), expiryOk: expSure }, today(), sold) : null, warn = chk?.st === 'typo';
  const set = k => v => setF(o => ({ ...o, [k]: v })), upd = (id, v) => setItems(l => l.map(x => (x.id === id ? { ...x, ...v } : x)));
  const hits = useMemo(() => { const t = q.trim().toLowerCase(); if (!t) return []; const dg = t.replace(/\D/g, ''); return customers.filter(c => S(c.customerName || c.name).toLowerCase().includes(t) || (dg.length > 2 && `${c.phone || c.mobileNo || ''} ${c.chassisNo || ''}`.replace(/[^\d ]/g, '').includes(dg))).slice(0, 12); }, [q, customers]);
  const choose = c => { const nm = S(c.customerName || c.name), nums = numsOf(c.phone || c.mobileNo), old = docs.filter(d => folderKey(d.customerName).split('_')[0] === folderKey(nm).split('_')[0] && (!nums.length || numsOf(d.customerPhone).some(n => nums.includes(n)))).sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || ''))); setCust(c); setF(fillFrom(c, old)); setQ(''); setType(''); setErr(''); };

  // ── फ़ाइल चुनना ──────────────────────────────────────────────────────────────
  const put = async (file, kind, asType) => {
    const id = nid.current++; setItems(l => [...l, { id, type: asType, name: file.name, wait: 1 }]);
    try { const d = await processFile(file, kind); if (live.current) upd(id, { data: d, wait: 0, url: kind === 'image' && d.blob ? URL.createObjectURL(d.blob) : '' }); }
    catch (e) { if (live.current) { setItems(l => l.filter(x => x.id !== id)); setErr(e?.message || 'यह फ़ाइल नहीं खुली।'); } }
    if (kind === 'pdf' && asType === 'insurance' && file.size < 6e6) { try { const { readPdf } = await import('../utils/pdfRead'), r = await readPdf(file), e = r ? policyEnd(r.text) : ''; if (e && live.current) setExp(o => { if (o) return o; setExpFrom('PDF में लिखी मिली, एक बार मिला लें'); return e; }); } catch { /* तारीख़ हाथ से */ } }
  };
  const picked = (list, kind) => { const l = [...(list || [])]; if (!l.length) return; setErr(''); setOk(''); if (kind === 'image' && l.length === 1 && auto) { setCut({ file: l[0], name: l[0].name, type: cur }); return; } l.forEach(x => put(x, kind || (/pdf/.test(x.type) ? 'pdf' : /^video/.test(x.type) ? 'video' : 'image'), cur)); };

  // ── सेव ────────────────────────────────────────────────────────────────────
  const save = async () => {
    setErr(''); setOk(''); if (!S(f.customerName)) return setErr('ग्राहक का नाम लिखें।'); if (!items.length) return setErr('पहले फ़ोटो या PDF चुनें।'); if (items.some(x => x.wait)) return setErr('फ़ाइल तैयार हो रही है, एक पल रुकें।');
    if (ins && !exp) return setErr('बीमा कब तक का है, वह तारीख़ भरें।'); if (ins && warn) return setErr('बीमे की तारीख़ एक बार देख लें।');
    const done = []; let bad = '';
    for (const [i, x] of items.entries()) {
      setBusy(`${i + 1}/${items.length} सेव हो रहा है…`); const t = typeInfo(x.type), d = x.data; let url = null, inside = null;
      try {
        try { url = await uploadToCloudinary(d.blob || d.dataUrl, d.fileName); } catch (e) { if (d.dataUrl && d.sizeKB <= 700) inside = d.dataUrl; else throw new Error(`Cloudinary ने नहीं लिया: ${e.message}`); }
        const { notes, ...who } = f;
        const saved = await apiFetch('/api/documents', { method: 'POST', body: JSON.stringify({ ...who, customerName: S(f.customerName), notes, folder: folderKey(f.customerName, f.customerPhone), docType: t.key, docTypeLabel: t.label, docIcon: t.icon, expiryDate: t.key === 'insurance' ? exp : '', ...(t.key === 'insurance' && expSure ? { expiryOk: true } : {}), fileUrl: url, fileData: inside, fileType: d.fileType, fileName: d.fileName, savedAt: new Date().toISOString(), storageType: url ? 'cloudinary' : 'mongodb' }) });
        done.push(x); added(saved);
      } catch (e) { bad = `${t.hi} सेव नहीं हुआ: ${e?.message || 'internet देखें'}`; break; }
    }
    if (!live.current) return undefined; setBusy(''); done.forEach(x => x.url && URL.revokeObjectURL(x.url)); setItems(l => l.filter(x => !done.includes(x)));
    if (bad) return setErr(`${bad} बाक़ी वैसे ही हैं, फिर से सेव दबाएँ।`);
    setOk(`✅ ${done.map(x => typeInfo(x.type).hi).filter((v, i, a) => a.indexOf(v) === i).join(', ')} सेव हो गया`); setType(''); setExp(''); setExpSure(false); setExpFrom(''); return undefined;
  };

  return (
    <BottomSheet title="➕ काग़ज़ डालें" close={() => (!busy && (!items.length || window.confirm('चुनी हुई फ़ाइलें सेव नहीं हुईं। बंद करें?')) ? close() : null)}>
      {/* 1. ग्राहक */}
      {!f ? <div style={{ marginBottom: 12 }}>
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 ग्राहक का नाम, मोबाइल या चेसिस" aria-label="ग्राहक खोजें" style={fld} />
        {hits.map(c => { const n = docs.filter(d => folderKey(d.customerName).split('_')[0] === folderKey(c.customerName || c.name).split('_')[0]).length; return <button key={c._id} type="button" onClick={() => choose(c)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', textAlign: 'left', marginTop: 6 }}><b>{c.customerName || c.name}</b>{n > 0 && <span style={{ ...small, color: GOOD }}> · 📁 {n}</span>}<div style={small}>{[c.phone || c.mobileNo, c.vehicleModel].filter(Boolean).join(' · ')}</div></button>; })}
        {q.trim().length > 1 && <button type="button" onClick={() => { const dg = q.replace(/\D/g, ''); setF({ ...fillFrom(null, []), customerName: dg.length >= 10 ? '' : q.trim().toUpperCase(), customerPhone: dg.length >= 10 ? dg.slice(-10) : '' }); setQ(''); }} style={{ ...btn('#eff6ff', C.blue, '#bfdbfe'), width: '100%', marginTop: 6 }}>➕ "{q.trim()}" नया ग्राहक (सूची में नहीं है)</button>}
        {!q && <div style={{ ...small, marginTop: 8 }}>नाम का पहला अक्षर लिखते ही सूची खुलेगी।</div>}
      </div> : <>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 11, padding: '9px 11px', marginBottom: 12 }}><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>👤 {f.customerName || 'नाम भरें'}</b><div style={{ ...small, overflowWrap: 'anywhere' }}>{[f.customerPhone, f.vehicleModel].filter(Boolean).join(' · ') || 'नीचे "और जानकारी" में भरें'}</div></div>{!items.length && !busy && <button type="button" onClick={() => { setF(null); setCust(null); setType(''); setOk(''); }} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 11px' }}>बदलें</button>}</div>
        {ok && <div role="status" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 11, padding: '9px 11px', fontWeight: 800, color: '#166534', marginBottom: 12 }}>{ok}<div style={{ fontWeight: 600, fontSize: 13.5, color: C.ink }}>{left.length ? `अभी बाक़ी: ${left.map(k => typeInfo(k).hi).join(', ')}` : 'सारे ज़रूरी काग़ज़ पूरे 🎉'}</div></div>}

        {/* 2. कौन सा */}
        <b style={{ fontSize: 14 }}>कौन सा काग़ज़?</b>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '6px 0 6px' }}>{MUST.map(k => { const t = typeInfo(k), on = cur === k; return <button key={k} type="button" aria-pressed={on} onClick={() => setType(k)} style={{ ...chip(on), padding: '8px 10px', ...(have.has(k) && !on ? { color: GOOD, borderColor: '#bbf7d0', background: '#f0fdf4' } : {}) }}>{have.has(k) ? '✅' : t.icon} {t.hi}</button>; })}</div>
        <select value={MUST.includes(cur) ? '' : cur} onChange={e => setType(e.target.value)} aria-label="दूसरे काग़ज़" style={{ ...fld, marginBottom: 12, fontSize: 14.5 }}><option value="">दूसरे काग़ज़ (RC, फ़ोटो, Passbook…)</option>{DOC_TYPES.filter(t => !MUST.includes(t.key)).map(t => <option key={t.key} value={t.key}>{t.icon} {t.hi}</option>)}</select>

        {/* 3. फ़ाइल */}
        {items.map(x => <div key={x.id} style={{ display: 'flex', gap: 9, alignItems: 'center', border: `1px solid ${C.line}`, borderRadius: 11, padding: 8, marginBottom: 7 }}>
          {x.url ? <img src={x.url} alt="" style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} /> : <span style={{ width: 54, height: 54, display: 'grid', placeItems: 'center', background: C.bg, borderRadius: 8, fontSize: 24, flexShrink: 0 }}>{x.wait ? '⏳' : x.data?.fileType === 'pdf' ? '📄' : '🎥'}</span>}
          <div style={{ flex: 1, minWidth: 0 }}><select value={x.type} disabled={!!busy} onChange={e => upd(x.id, { type: e.target.value })} aria-label="यह कौन सा काग़ज़ है" style={{ ...fld, marginTop: 0, padding: '7px 8px', fontSize: 14 }}>{DOC_TYPES.map(t => <option key={t.key} value={t.key}>{t.icon} {t.hi}</option>)}</select><div style={{ ...small, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>{x.wait ? 'छोटी हो रही है…' : `${x.data.sizeKB} KB${x.data.compFailed ? ' · छोटी नहीं हुई' : x.data.origKB > x.data.sizeKB ? ` (पहले ${x.data.origKB})` : x.data.fileType === 'pdf' && x.data.sizeKB > MAX_PDF_KB ? ' · भेजते समय छोटी होगी' : ''}`}</div></div>
          {!x.wait && x.data?.fileType === 'image' && <button type="button" disabled={!!busy} onClick={() => setCut({ file: x.data.blob || x.data.dataUrl, name: x.data.fileName, type: x.type, id: x.id })} aria-label="ख़ाली जगह काटें" style={{ ...btn('#fff', C.ink, C.line), padding: '8px 10px' }}>✂️</button>}
          <button type="button" disabled={!!busy} onClick={() => { if (x.url) URL.revokeObjectURL(x.url); setItems(l => l.filter(z => z.id !== x.id)); }} aria-label="यह फ़ाइल हटाएँ" style={{ ...btn('#fff', BAD, C.line), padding: '8px 10px' }}>✕</button></div>)}
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 8 }}><Pick l="📷 कैमरा" busy={busy} on={l => picked(l, 'image')} accept="image/*" capture="environment" /><Pick l="🖼️ गैलरी (कई भी)" busy={busy} on={l => picked(l, 'image')} accept="image/*" multiple /><Pick l="📄 PDF" busy={busy} on={l => picked(l, 'pdf')} accept="application/pdf" multiple /><Pick l="🎥 वीडियो" busy={busy} on={l => picked(l, 'video')} accept="video/mp4,video/quicktime,video/*" /></div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 12, cursor: 'pointer' }}><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} style={{ width: 18, height: 18 }} />✂️ फ़ोटो की ख़ाली जगह काटने की खिड़की खोलें</label>

        {/* बीमे की तारीख़ */}
        {ins && <div style={{ background: warn ? '#fff7ed' : C.soft, border: `1px solid ${warn ? '#fdba74' : C.line}`, borderRadius: 11, padding: '10px 11px 4px', marginBottom: 12 }}>
          <F l="🛡️ बीमा कब तक का है" need type="date" v={exp} set={v => { setExp(v); setExpSure(false); setExpFrom(''); }} hint={expFrom || undefined} />
          {!exp && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 9 }}>{[...(sold && (Date.parse(today()) - Date.parse(sold)) / DAY < 60 ? [['बिक्री से 1 साल', plus(sold, 364)]] : []), ['आज से 1 साल', plus(today(), 364)]].map(([l, v]) => <button key={l} type="button" onClick={() => { setExp(v); setExpFrom('policy से मिलाकर देख लें'); }} style={{ ...chip(false), padding: '6px 10px' }}>{l} · {fmt(v)}</button>)}</div>}
          {warn && <div role="alert" style={{ fontSize: 14, marginBottom: 10 }}><b>⚠️ {fmt(exp)} तो {chk.left < 0 ? 'बीत चुकी है' : 'बहुत पास है'}।</b> साल ग़लत तो नहीं?<div style={{ display: 'flex', gap: 7, marginTop: 7, flexWrap: 'wrap' }}><button type="button" onClick={() => { setExp(chk.fix); setErr(''); }} style={btn(GOOD)}>✅ {fmt(chk.fix)} करें</button><button type="button" onClick={() => { setExpSure(true); setErr(''); }} style={btn('#fff', C.ink, C.line)}>पुरानी policy है, यही सही</button></div></div>}
          {exp && !warn && <div style={{ ...small, color: chk?.st === 'over' ? BAD : GOOD, fontWeight: 800, margin: '-4px 0 8px' }}>{chk?.st === 'over' ? 'यह policy ख़त्म हो चुकी है' : `${Math.round((Date.parse(exp) - Date.parse(today())) / DAY)} दिन बाक़ी`}</div>}
        </div>}

        <details open={!f.customerName || undefined} style={{ marginBottom: 12 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 14 }}>और जानकारी (नॉमिनी, बैंक, चेसिस)</summary><div style={{ marginTop: 8 }}>
          <F l="ग्राहक का नाम" need v={f.customerName} set={set('customerName')} /><F l="मोबाइल" inputMode="tel" v={f.customerPhone} set={v => set('customerPhone')(v.replace(/[^\d/ ]/g, ''))} /><F l="आधार नंबर" inputMode="numeric" maxLength={12} v={f.aadharNo} set={v => set('aadharNo')(v.replace(/\D/g, ''))} />
          <F l="नॉमिनी" v={f.nomineeName} set={set('nomineeName')} /><F l="बैंक / फ़ाइनेंस" list="vp-banks" v={f.hypothecation} set={set('hypothecation')} /><datalist id="vp-banks">{banks.map(b => <option key={b} value={b} />)}</datalist><F l="गाड़ी" v={f.vehicleModel} set={set('vehicleModel')} /><F l="चेसिस नंबर" v={f.chassisNo} set={v => set('chassisNo')(v.toUpperCase())} /><F l="नोट" v={f.notes} set={set('notes')} /></div></details>
        <Err>{err}</Err>
        <div style={{ display: 'flex', gap: 8 }}><button type="button" onClick={save} disabled={!!busy || !items.length} style={{ ...btn(C.green), flex: 2, padding: 14, fontSize: 16, opacity: busy || !items.length ? .55 : 1 }}>{busy || `✅ सेव करें${items.length > 1 ? ` (${items.length})` : ''}`}</button>{!items.length && <button type="button" onClick={close} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>{ok ? 'हो गया' : 'बंद'}</button>}</div>
      </>}
      {cut && <ScanTrimModal src={cut.file} fileName={cut.name || 'scan.jpg'} onApply={file => { const c = cut; setCut(null); if (c.id) setItems(l => l.filter(x => x.id !== c.id)); put(file, 'image', c.type); }} onSkip={() => { const c = cut; setCut(null); if (!c.id) put(c.file, 'image', c.type); }} />}
    </BottomSheet>
  );
}

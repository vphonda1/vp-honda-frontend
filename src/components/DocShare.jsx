// ════════════════════════════════════════════════════════════════════════════
// components/DocShare.jsx — 📤 Document Wallet: काग़ज़ भेजना, laptop में रखना, और "कब भेजा" का रिकॉर्ड 🆕
// ════════════════════════════════════════════════════════════════════════════
// (पहले pages/DocumentVault.jsx के अंदर था; भेजने का तरीक़ा, संदेश और रिकॉर्ड वही हैं)
// भेजना दो क़दम में है: पहले सारी PDF बनती हैं, फिर एक दबाव में जाती हैं. बीच में इंतज़ार हो तो फ़ोन share की खिड़की नहीं खोलता.
// रिकॉर्ड फ़ोन पर तुरंत और सर्वर पर (/api/documents/sent-log), ताकि हर फ़ोन और laptop पर दिखे.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';
import { sendWhatsApp } from '../utils/smartUtils';
import { NEED, folderKey, typeInfo } from '../utils/docFolders';
import { buildShareFiles, downloadAllFiles, isHttpUrl, cleanPart, MAX_PDF_KB } from '../utils/docFiles';
import { C, btn, small, fmt, GOOD, BAD } from './DashKit';
import BottomSheet from './BottomSheet';

export const KINDS = { ins: ['🛡️', 'बीमा', '#15803d'], su: ['📄', 'SU Tax', '#b45309'], rto: ['🚗', 'RTO / Pal', '#6d28d9'], disk: ['💾', 'Laptop में रखें', '#0e7490'] };
const LS = 'vpDocSentLog', readLocal = () => { try { const v = JSON.parse(localStorage.getItem(LS) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }, keepLocal = o => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch { /* भरा हुआ */ } };
const istDay = d => new Date(+new Date(d) + 330 * 60000).toISOString().slice(0, 10), FOOT = '🏍️ VP Honda, Bhopal · 📞 9713394738', today = () => new Date().toLocaleDateString('en-IN');

/** भेजे जाने वाला संदेश — हर तरह के लिए वही जो पहले से जाता है */
function textOf(kind, folder, valid) {
  const have = new Set(folder.docs.map(d => d.docType)), miss = NEED[kind].filter(k => !have.has(k)), first = folder.docs[0] || {}, L = `📎 Documents:\n${valid.map(d => `✅ ${d.docTypeLabel}`).join('\n')}`, M = miss.length ? `\n\n❌ Missing:\n${miss.map(k => `❌ ${typeInfo(k).label}`).join('\n')}` : '';
  const car = `🏍️ ${folder.vehicleModel || first.vehicleModel || ''}\n🔢 Chassis: ${folder.chassisNo || first.chassisNo || ''}`, end = `\n\n📅 ${today()}\n${FOOT}`, who = `👤 ${folder.name}\n📞 ${folder.phone || ''}`;
  if (kind === 'ins') return `🛡️ *VP Honda — Insurance Documents*\n${who}\n👥 Nominee: ${folder.nomineeName || '—'}\n🏦 Hypothecation: ${folder.hypothecation || '—'}\n\n${L}${M}${end}`;
  return `${kind === 'rto' ? '🚗 *VP Honda — RTO Documents (Pal)*' : '📄 *VP Honda — SU Tax Invoice Documents*'}\n${who}\n${car}\n\n${L}${M}${end}`;
}

export function useDocShare({ folders, setDocs, say }) {
  const [log, setLog] = useState(readLocal), [pack, setPack] = useState(null), [work, setWork] = useState(''), [gone, setGone] = useState([]), [pick, setPick] = useState(null), [sel, setSel] = useState([]), [err, setErr] = useState(''), lastPack = useRef(null);

  // ── रिकॉर्ड ────────────────────────────────────────────────────────────────
  const loadLog = useCallback(async () => {
    try {
      const server = await apiFetch('/api/documents/sent-log'); if (!server || typeof server !== 'object') return;
      const merged = { ...server };
      for (const [k, v] of Object.entries(readLocal())) {                          // फ़ोन पर ज़्यादा दर्ज है (तब internet नहीं था) → सर्वर को भी बताओ
        const sv = server[k]; if (sv && (v?.count || 0) <= (sv.count || 0) && (v?.history || []).length <= (sv.history || []).length) continue;
        merged[k] = v; const [fKey, kind] = k.split('|');
        if (fKey && kind) apiFetch('/api/documents/sent-log', { method: 'POST', body: JSON.stringify({ fKey, kind, count: v.count || 1, files: v.files || 0, last: v.last, history: v.history || [] }) }).catch(() => {});
      }
      setLog(merged); keepLocal(merged);
    } catch { /* फ़ोन वाला रिकॉर्ड दिखता रहे */ }
  }, []);
  useEffect(() => { loadLog(); const v = () => document.visibilityState === 'visible' && loadLog(); document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, [loadLog]);
  const mark = (meta, n) => {
    if (!meta?.fKey || !meta.kind) return; const k = `${meta.fKey}|${meta.kind}`, fresh = lastPack.current !== meta.packId; lastPack.current = meta.packId;      // एक ही खिड़की से कई file = 1 बार
    setLog(prev => { const old = prev[k] || { count: 0 }, now = new Date().toISOString(), h = Array.isArray(old.history) ? old.history : [], next = { ...prev, [k]: { count: old.count + (fresh ? 1 : 0), last: now, files: n || old.files || 0, history: fresh ? [...h, now].slice(-50) : h } }; keepLocal(next); return next; });
    apiFetch('/api/documents/sent-log', { method: 'POST', body: JSON.stringify({ fKey: meta.fKey, kind: meta.kind, inc: fresh ? 1 : 0, files: n || 0 }) }).then(row => row && setLog(prev => { const next = { ...prev, [k]: row }; keepLocal(next); return next; })).catch(() => {});
  };
  /** एक ग्राहक के दो folder जुड़कर एक हुए हों तो दोनों का रिकॉर्ड साथ */
  const sent = (key, kind) => {
    const l = (folders[key]?.keys || [key]).map(k => log[`${k}|${kind}`]).filter(x => x && (x.count || x.last)); if (l.length < 2) return l[0] || null;
    return { count: l.reduce((s, x) => s + (x.count || 0), 0), last: l.map(x => x.last).filter(Boolean).sort().pop(), history: l.flatMap(x => x.history || []).sort() };
  };

  // ── तैयारी और भेजना ─────────────────────────────────────────────────────────
  const full = async d => { if (isHttpUrl(d.fileUrl)) return { ...d, fileData: d.fileUrl }; const f = await apiFetch(`/api/documents/${d._id || d.id}`), src = f?.fileUrl || f?.fileData; if (!src) throw new Error('फ़ाइल नहीं मिली'); return { ...d, fileData: src, fileUrl: isHttpUrl(src) ? src : null }; };
  const gotSmall = (id, url) => setDocs(l => l.map(x => ((x._id || x.id) === id ? { ...x, fileUrl: url, storageType: 'cloudinary' } : x)));       // PDF छोटी हुई → अगली बार तुरंत जाएगी
  const loadAll = async l => { const r = await Promise.all(l.map(d => full(d).catch(() => null))), ok = r.filter(Boolean); return { ok, lost: l.filter((_, i) => !r[i]).map(d => typeInfo(d.docType).hi) }; };
  const prepare = async (docs, text, title, meta, lost = []) => {
    setWork('तैयार हो रहे हैं…'); setGone([]); setErr('');
    try {
      const r = await buildShareFiles(docs, setWork, gotSmall); if (!r.files.length) throw new Error(`कोई काग़ज़ तैयार नहीं हुआ। ${r.failReasons.slice(0, 3).join(' · ')}`);
      setPack({ ...r, failReasons: [...lost.map(x => `${x} नहीं खुला`), ...r.failReasons], text, title, docs, meta: meta ? { ...meta, packId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` } : null });
    } catch (e) { say(`❌ ${e?.message || 'तैयार नहीं हुआ'} internet देखकर दोबारा करें।`); }
    setWork('');
  };
  const sendKind = async (folder, kind) => {
    const need = folder.docs.filter(d => NEED[kind].includes(d.docType)); if (!need.length) return say(`❌ ${KINDS[kind][1]} के लिए अभी एक भी काग़ज़ नहीं है।`);
    setWork('काग़ज़ आ रहे हैं…'); const { ok, lost } = await loadAll(need); if (!ok.length) { setWork(''); return say('❌ एक भी काग़ज़ नहीं खुला। internet देखकर दोबारा करें।'); }
    return prepare(ok, textOf(kind, folder, ok), `${{ ins: 'Insurance', rto: 'RTO', su: 'SU Tax' }[kind]} - ${folder.name}`, { fKey: folderKey(folder.name, folder.phone), kind }, lost);
  };
  const sendOne = async doc => { setWork('काग़ज़ आ रहा है…'); try { const one = await full(doc); await prepare([one], `📄 *VP Honda Document*\n👤 ${doc.customerName}\n📂 ${doc.docTypeLabel}\n📅 ${new Date(doc.savedAt || Date.now()).toLocaleDateString('en-IN')}\n\n${FOOT}`, `${doc.docTypeLabel} - ${doc.customerName}`); } catch (e) { setWork(''); say(`❌ फ़ाइल नहीं आई: ${e?.message || ''}`); } };
  const shareAll = () => {                                                          // यहाँ share से पहले कोई इंतज़ार नहीं
    const { files, text, title, meta } = pack; setErr('');
    if (!navigator.share) { downloadAllFiles(files).then(() => { const p = window.prompt('📱 WhatsApp नंबर (10 अंक):'); if (p) { sendWhatsApp(p, text); mark(meta, files.length); } }); return; }
    if (!navigator.canShare?.({ files })) { setErr('यह फ़ोन एक साथ इतनी फ़ाइलें नहीं भेजता। नीचे से एक-एक भेजें।'); return; }
    navigator.share({ title, text, files }).then(() => { setGone(files.map((_, i) => i)); mark(meta, files.length); navigator.clipboard?.writeText(text).catch(() => {}); }).catch(e => e?.name !== 'AbortError' && setErr('एक साथ नहीं गए। नीचे से एक-एक भेजें।'));
  };
  const shareOne = i => {
    const { files, fileLabels, text, title, meta } = pack, f = files[i]; setErr(''); if (!navigator.share) { downloadAllFiles([f]); return; }
    navigator.share({ title: f.name, text: i === 0 ? text : `📄 ${fileLabels[i]} — ${title}`, files: [f] }).then(() => { setGone(p => (p.includes(i) ? p : [...p, i])); mark(meta, files.length); }).catch(e => e?.name !== 'AbortError' && setErr(`${fileLabels[i]} नहीं गया, दोबारा दबाएँ।`));
  };

  // ── 💾 laptop में रखना ───────────────────────────────────────────────────────
  const openSave = folder => { setPick(folder); setSel(folder.docs.map(d => d._id || d.id)); };
  const toDisk = async ask => {
    const folder = pick, chosen = folder.docs.filter(d => sel.includes(d._id || d.id)); if (!chosen.length) return; let dir = null;
    if (ask && window.showDirectoryPicker) { try { dir = await window.showDirectoryPicker({ mode: 'readwrite', startIn: 'downloads' }); } catch (e) { if (e?.name === 'AbortError') return; } }      // अनुमति दबाने के तुरंत बाद
    setPick(null); setWork('काग़ज़ आ रहे हैं…');
    try {
      const { ok, lost } = await loadAll(chosen), { files, failReasons } = await buildShareFiles(ok, setWork, gotSmall); if (!files.length) throw new Error('कोई फ़ाइल तैयार नहीं हुई');
      const nm = cleanPart(folder.name) || 'Documents';
      if (dir) {
        let sub = dir; try { sub = await dir.getDirectoryHandle(nm, { create: true }); } catch { /* नाम की दिक़्क़त → मुख्य folder में */ } const used = new Set();
        for (let i = 0; i < files.length; i++) {
          setWork(`रखी जा रही है ${i + 1}/${files.length}`); let name = files[i].name; const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : ''; for (let n = 2; used.has(name); n++) name = `${stem}${n}${ext}`; used.add(name);
          const w = await (await sub.getFileHandle(name, { create: true })).createWritable(); await w.write(files[i]); await w.close();
        }
      } else await downloadAllFiles(files);
      mark({ fKey: folderKey(folder.name, folder.phone), kind: 'disk', packId: `disk-${Date.now()}` }, files.length); const miss = lost.length + failReasons.filter(x => !/KB/.test(x)).length; say(`✅ ${files.length} फ़ाइलें ${dir ? `"${nm}" folder में रख दीं` : 'Downloads में उतर गईं'}${miss ? ` · ${miss} छूटीं` : ''}`);
    } catch (e) { say(`❌ नहीं रख पाए: ${e?.message || ''}`); }
    setWork('');
  };

  const row = { ...btn('#fff', C.ink, C.line), display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', padding: '11px 12px', marginBottom: 6 }, wide = { ...btn(GOOD), width: '100%', padding: 14, fontSize: 16, marginBottom: 8 }, half = { ...btn('#fff', C.ink, C.line), flex: 1 };
  const ui = <>
    {pack && <BottomSheet title="📤 भेजने के लिए तैयार" close={() => setPack(null)}>
      <div style={{ ...small, marginBottom: 10 }}>{pack.title} · {pack.files.length} फ़ाइल · {pack.totalKB > 1024 ? `${(pack.totalKB / 1024).toFixed(1)} MB` : `${pack.totalKB} KB`}</div>
      {pack.failReasons.length > 0 && <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>⚠️ {pack.failReasons.slice(0, 3).join(' · ')}</div>}
      <button type="button" onClick={shareAll} style={wide}>📤 सब एक साथ भेजें ({pack.files.length})</button>{err && <div role="alert" style={{ color: BAD, fontWeight: 800, fontSize: 13.5, marginBottom: 8 }}>⚠️ {err}</div>}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}><button type="button" onClick={() => navigator.clipboard?.writeText(pack.text).then(() => setErr('')).catch(() => setErr('कॉपी नहीं हुआ'))} style={half}>📋 संदेश कॉपी</button><button type="button" onClick={() => downloadAllFiles(pack.files)} style={half}>⬇️ सब उतारें</button></div>
      {pack.files.some(f => f.size > MAX_PDF_KB * 1024) && <button type="button" onClick={() => prepare(pack.docs, pack.text, pack.title, pack.meta)} style={{ ...half, width: '100%', marginBottom: 12 }}>🗜️ बड़ी फ़ाइलें फिर से छोटी करें</button>}
      <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>या एक-एक करके:</div>
      {pack.files.map((f, i) => { const g = gone.includes(i); return <button key={i} type="button" onClick={() => shareOne(i)} style={{ ...row, ...(g ? { background: '#f0fdf4', borderColor: '#86efac' } : {}) }}><span>{g ? '✅' : '📄'}</span><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pack.fileLabels[i]}</span><span style={small}>{Math.round(f.size / 1024)} KB</span></button>; })}
    </BottomSheet>}
    {pick && <BottomSheet title="💾 Laptop / फ़ोन में रखें" close={() => setPick(null)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}><span style={small}>{pick.name} · {sel.length}/{pick.docs.length} चुने</span><button type="button" onClick={() => setSel(sel.length === pick.docs.length ? [] : pick.docs.map(d => d._id || d.id))} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 11px' }}>{sel.length === pick.docs.length ? 'सब हटाएँ' : 'सब चुनें'}</button></div>
      {pick.docs.map(d => { const id = d._id || d.id; return <label key={id} style={{ ...row, cursor: 'pointer' }}><input type="checkbox" checked={sel.includes(id)} onChange={() => setSel(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]))} style={{ width: 19, height: 19, accentColor: '#0e7490' }} /><span style={{ flex: 1, minWidth: 0 }}>{typeInfo(d.docType).icon} {typeInfo(d.docType).hi}</span><span style={small}>{d.savedAt ? fmt(istDay(d.savedAt)) : ''}</span></label>; })}
      {!!window.showDirectoryPicker && <button type="button" disabled={!sel.length} onClick={() => toDisk(true)} style={{ ...wide, background: '#0e7490', borderColor: '#0e7490', opacity: sel.length ? 1 : .5 }}>📁 folder चुनकर रखें ({sel.length})</button>}
      <button type="button" disabled={!sel.length} onClick={() => toDisk(false)} style={window.showDirectoryPicker ? { ...half, width: '100%' } : { ...wide, background: '#0e7490', borderColor: '#0e7490', opacity: sel.length ? 1 : .5 }}>⬇️ Downloads में उतारें</button>
      <div style={{ ...small, marginTop: 8 }}>{window.showDirectoryPicker ? 'folder चुनने पर उसमें ग्राहक के नाम का folder अपने-आप बनता है।' : 'folder चुनना हो तो laptop पर Chrome या Edge में खोलें।'}</div>
    </BottomSheet>}
    {work && <div role="status" style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.6)', zIndex: 220, display: 'grid', placeItems: 'center' }}><div style={{ background: '#fff', borderRadius: 14, padding: '20px 26px', textAlign: 'center', maxWidth: 300 }}><div style={{ fontSize: 26 }}>⏳</div><b>काग़ज़ तैयार हो रहे हैं</b><div style={{ ...small, marginTop: 4 }}>{work}</div></div></div>}
  </>;
  return { sendKind, sendOne, openSave, sent, ui, log };
}

/** "भेजा ×3 · आख़िरी 12 दिस" — दबाने पर सारी तारीख़ें */
export function SentNote({ s, word = 'भेजा' }) {
  if (!s) return null; const h = (Array.isArray(s.history) && s.history.length ? s.history : [s.last]).filter(x => x && !Number.isNaN(+new Date(x))), T = d => { const t = new Date(+new Date(d) + 330 * 60000).toISOString(); return `${fmt(t.slice(0, 10))}, ${(+t.slice(11, 13) % 12) || 12}:${t.slice(14, 16)} ${+t.slice(11, 13) < 12 ? 'am' : 'pm'}`; };
  return <details style={{ fontSize: 12.5, marginTop: 4 }}><summary style={{ cursor: 'pointer', color: GOOD, fontWeight: 800 }}>✅ {word} ×{s.count || 1}{s.last ? ` · ${fmt(istDay(s.last))}` : ''}</summary><div style={{ color: C.sub, lineHeight: 1.6, marginTop: 2 }}>{h.slice(-12).reverse().map((x, i) => <div key={i}>{T(x)}</div>)}</div></details>;
}

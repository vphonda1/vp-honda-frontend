// ════════════════════════════════════════════════════════════════════════════
// components/SuranaImport.jsx — 🆕 📥 सुराना का Statement / Ledger डालना
// एक ही हिस्सा दो जगह से खुलता है: 🤝 सुराना पोर्टल और 📥 इंपोर्ट केंद्र
// ════════════════════════════════════════════════════════════════════════════
import { useRef, useState } from 'react';
import { readFile, save } from '../utils/suranaStore';
import { C, btn, small, fmt, n0, BAD } from './DashKit';
import BottomSheet from './BottomSheet';

/** 📥 एक ही बटन: Statement (पुराना, नया) और Veh_Details, कोई भी, एक साथ. पहचान अपने-आप */
export default function ImportSheet({ close, done, D }) {
  const pick = useRef(null), [l, setL] = useState([]), [busy, setBusy] = useState(false), up = (i, x) => setL(o => o.map((z, j) => (j === i ? { ...z, ...x } : z)));
  const onPick = async e => {
    const fs = [...(e.target.files || [])]; e.target.value = ''; if (!fs.length) return; setBusy(true); setL(fs.map(f => ({ n: f.name, s: 'run', t: 'पढ़ी जा रही है…' }))); let any = 0; const got = [];
    for (const [i, f] of fs.entries()) { await new Promise(r => setTimeout(r, 30)); try { got.push([i, await readFile(f)]); up(i, { t: 'पढ़ ली, सेव हो रही है…' }); } catch (x) { up(i, { s: 'err', t: x.message }); } }
    for (const [i, x] of got.sort((a, b) => (a[1].z < b[1].z ? -1 : 1))) { try { const r = await save(x); any++; up(i, { s: 'ok', t: `${x.kind === 'led' ? '📒 आपका Ledger' : `📄 सुराना का Statement (${x.info.sheets.length} साल की sheet)`} · ${n0(x.n)} entries · ${fmt(x.a)} से ${fmt(x.z)}${r.same ? ' · यह पहले से डाली हुई है' : ''}` }); } catch (er) { up(i, { s: 'err', t: er.message }); } }
    if (any) await done(); setBusy(false);
  };
  return (
    <BottomSheet title="📥 file डालें" close={busy ? () => {} : close}>
      <div style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 10 }}>सुराना का <b>Statement (.xlsx)</b> और अपनी <b>Veh_Details.xlsm</b>, दोनों एक साथ चुन सकते हैं। ऐप ख़ुद पहचान लेगा कि कौन सी क्या है। Veh_Details में से सिर्फ़ Ledger sheet ली जाती है।</div>
      <button type="button" disabled={busy} onClick={() => pick.current.click()} style={{ ...btn(C.green), width: '100%', padding: 15, fontSize: 16 }}>{busy ? '⏳ रुकिए…' : '📂 Excel file चुनें'}</button><input ref={pick} type="file" multiple accept=".xlsx,.xlsm,.xls" onChange={onPick} style={{ display: 'none' }} />
      {l.map((x, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', fontSize: 14 }}><b style={{ overflowWrap: 'anywhere' }}>{x.s === 'ok' ? '✅' : x.s === 'err' ? '❌' : '⏳'} {x.n}</b><div style={{ ...small, color: x.s === 'err' ? BAD : C.sub }}>{x.t}</div></div>)}
      {l.some(x => x.s === 'ok') && !busy && <button type="button" onClick={close} style={{ ...btn(C.navy), width: '100%', padding: 13, marginTop: 10 }}>मिलान देखें</button>}
      {!l.length && D?.led && <div style={{ ...small, marginTop: 10 }}>अभी चल रही: 📒 {D.led.name} ({fmt(D.led.z)} तक){D.stm ? ` · 📄 ${D.stm.name} (${fmt(D.stm.z)} तक)` : ''}</div>}
    </BottomSheet>);
}

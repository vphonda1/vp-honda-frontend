// ════════════════════════════════════════════════════════════════════════════
// PaperSheet.jsx — 📄 A4 पन्ना सामने दिखाओ, नीचे भेजने और छापने के बटन 🆕
//   <PaperSheet title name make={fs => html} from={13} close />     पन्ने: utils/paperForms.js
//   <BlankForms close />  — ग्राहक फ़ॉर्म और 5 SOP फ़ॉर्म, ख़ाली (प्रिंटिंग प्रेस / किताब के लिए)
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { gatePaper, intimPaper, onePage, salePaper, sopAllPaper, sopPaper } from '../utils/paperForms';
import { ROLES, ROLE_KEYS } from '../utils/sopData';
import { C, btn, chip } from './EntryKit';
import BottomSheet from './BottomSheet';

/** mail = { to, send(base64) } हो तो ग्राहक के ईमेल का बटन भी */
export function Paper({ title, name, make, from = 13, blank, mail }) {
  const doc = useMemo(() => onePage(make, from), [make, from]);
  const box = useRef(null), fr = useRef(null), [w, setW] = useState(0), [say, setSay] = useState(''), z = Math.min(1, (w || 340) / 794), busy = say.startsWith('⏳');
  useEffect(() => { const el = box.current, see = () => setW(el.clientWidth); see(); const o = new ResizeObserver(see); o.observe(el); return () => o.disconnect(); }, []);
  useEffect(() => setSay(''), [doc]);
  const send = async () => {
    setSay('⏳ PDF बन रही है…');
    try {
      const [{ htmlToPdf }, { sendFile }] = await Promise.all([import('../utils/domPdf'), import('../utils/suranaDoc')]);
      setSay(await sendFile(new File([await htmlToPdf(doc, name)], `${name}.pdf`, { type: 'application/pdf' }), title));
    } catch (e) { setSay(`⚠️ PDF नहीं बनी: ${e.message}`); }
  };
  const post = async () => {      // 🆕 📧
    if (!window.confirm(`यह PDF ${mail.to} पर भेजें?`)) return;
    setSay('⏳ ईमेल जा रहा है…');
    try {
      const { htmlToPdf } = await import('../utils/domPdf'), b = await htmlToPdf(doc, name);
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
      const r = await mail.send(String(url).split(',')[1]); setSay(`✅ ${r.to} पर भेज दिया`);
    } catch (e) { setSay(`⚠️ ${e.message}`); }
  };
  const print = () => { const v = fr.current?.contentWindow; v?.focus(); v?.print(); };
  return <>
    <div ref={box} style={{ border: `1px solid ${C.line}`, background: '#fff', overflow: 'hidden', height: 1123 * z }}>
      <iframe ref={fr} title={title} srcDoc={doc} sandbox="allow-same-origin allow-modals" style={{ width: 794, height: 1123, border: 0, transform: `scale(${z})`, transformOrigin: '0 0', display: 'block' }} />
    </div>
    <div style={{ display: 'flex', gap: 8, marginTop: 10, position: 'sticky', bottom: 0, background: '#fff', padding: '6px 0' }}>
      <button type="button" disabled={busy} onClick={send} style={{ ...btn(C.green), flex: 1.6, padding: 13, fontSize: 15.5 }}>{blank ? '📄 PDF उतारें या भेजें' : '📤 WhatsApp / PDF'}</button>
      {mail?.to && <button type="button" disabled={busy} onClick={post} style={{ ...btn(C.blue), flex: 1 }}>📧 ईमेल</button>}
      <button type="button" onClick={print} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>🖨️ छापें</button>
    </div>
    {say && <div role="status" style={{ fontSize: 13.5, fontWeight: 800 }}>{say}</div>}
  </>;
}
export default function PaperSheet({ close, ...p }) { return <BottomSheet title={p.title} close={close} wide><Paper {...p} /></BottomSheet>; }

const BLANK = [['intim', '📝 Intimation', fs => intimPaper(null, fs), 'VP_Honda_Intimation_Khali'], ['sale', '🏍️ ग्राहक फ़ॉर्म', fs => salePaper(null, fs), 'VP_Honda_Grahak_Form_Khali'],
  ['sop5', '📘 SOP पाँचों एक पन्ने पर', fs => sopAllPaper(Math.min(fs, 11.5)), 'VP_Honda_SOP_5_in_1_Khali'], ['gate', '🚪 गेट पास', fs => gatePaper(null, fs), 'VP_Honda_Gate_Pass_Khali'],
  ...ROLE_KEYS.map(k => [k, `${ROLES[k].icon} ${ROLES[k].label} (अलग)`, fs => sopPaper(k, fs), `VP_Honda_SOP_${k}_Khali`])];
export function BlankList() {
  const [k, setK] = useState('intim'), x = BLANK.find(b => b[0] === k);
  return <>
    <div role="group" aria-label="कौन सा फ़ॉर्म" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{BLANK.map(b => <button key={b[0]} type="button" aria-pressed={k === b[0]} onClick={() => setK(b[0])} style={chip(k === b[0])}>{b[1]}</button>)}</div>
    <Paper key={k} title={`${x[1]} (ख़ाली)`} name={x[3]} make={x[2]} blank />
  </>;
}
export const BlankForms = ({ close }) => <BottomSheet title="🖨️ ख़ाली फ़ॉर्म (A4 छपाई)" close={close} wide><BlankList /></BottomSheet>;

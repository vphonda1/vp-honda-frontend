// ════════════════════════════════════════════════════════════════════════════
// components/OwnerLoans.jsx — ✍️ बैंक खाता, लोन, OD और पेंशन भरने के फ़ॉर्म (components/OwnerAccounts.jsx इन्हें खोलता है) 🆕
// स्टेटमेंट डालने पर ज़्यादातर खाने अपने-आप भरते हैं (utils/docIn.js). किस्त में ब्याज और मूलधन सर्वर अलग करता है (backend utils/ownerBook.js).
// ════════════════════════════════════════════════════════════════════════════
import { useState } from 'react';
import { F, Money, Pick, Seg, linkBtn } from './EntryKit';
import { C, btn, small } from './DashKit';

export const USE = [['biz', '🏪 धंधे में'], ['home', '🏠 मकान में'], ['me', '👤 पर्सनल काम में']], TAG = { biz: ['धंधे का', '#1d4ed8', '#eff6ff'], home: ['मकान का', '#7c3aed', '#f5f3ff'], me: ['पर्सनल', '#b45309', '#fffbeb'] };
const two = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }, End = ({ busy, save, close }) => <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><button type="button" disabled={busy} onClick={save} style={{ ...btn(C.green), flex: 1, padding: 13 }}>{busy ? '⏳' : '✅ सेव करें'}</button><button type="button" onClick={close} style={btn('#fff', C.ink, C.line)}>रहने दें</button></div>;
const Tail = ({ f, set }) => <div style={two}><F l="IFSC" v={f.ifsc} set={v => set('ifsc')(v.toUpperCase())} maxLength={11} placeholder="SBIN0001234" /><F l="शाखा (branch)" v={f.br} set={set('br')} maxLength={40} /></div>;

export function LoanForm({ init, acs, busy, onSave, close }) {
  const [f, setF] = useState(() => { const a = acs.find(x => x.id === init.aid) || acs.find(x => x.n === init.ac); return { use: 'biz', ...init, aid: a?.id || '', ac: a?.n || init.ac || '' }; }), set = k => v => setF(o => ({ ...o, [k]: v })), od = f.k === 'od', [more, setMore] = useState(!!init.end), names = acs.map(a => a.n);
  return <div style={{ marginTop: 10 }}>
    {!init.id && !init.sid && <Seg v={f.k} set={set('k')} options={[['emi', 'किस्त वाला लोन'], ['od', 'OD / flexi loan']]} />}
    <F l="नाम" need v={f.n} set={set('n')} maxLength={40} /><div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>यह पैसा किस काम में लगा?</div><Seg v={f.use} set={set('use')} options={USE} />
    <F l={od ? 'OD खाता नंबर' : 'लोन खाता नंबर'} v={f.no} set={set('no')} maxLength={24} hint="बैंक के ऐप या पासबुक में लिखा होता है। इसी से ऐप पहचानता है कि कौन सा स्टेटमेंट इसका है।" /><Tail f={f} set={set} />
    {!od ? <><div style={two}><Money l="महीने की किस्त ₹" need v={f.emi} set={set('emi')} /><F l="किस तारीख़ को कटती है" inputMode="numeric" v={f.day} set={set('day')} placeholder="5" /></div>
      <div style={two}><Money l="आज कितना बाक़ी है ₹" v={f.left} set={set('left')} /><F l="ब्याज दर % साल की" inputMode="decimal" v={f.rate} set={set('rate')} placeholder="10.5" /></div>
      <p style={{ ...small, margin: '-4px 0 10px', lineHeight: 1.5 }}>किस्त, बाक़ी रक़म (Outstanding) और ब्याज दर, तीनों बैंक के ऐप में "Loan" दबाने पर दिखते हैं।</p>
      <div style={two}><Money l="शुरू में कितना लिया था ₹" v={f.amt} set={set('amt')} /><F l="कुल कितनी किस्तें थीं" inputMode="numeric" v={f.tot} set={set('tot')} placeholder="60" /></div><F l="पहली किस्त किस महीने कटी" type="month" v={f.from} set={set('from')} /></>
      : <><div style={two}><Money l="OD की limit ₹" v={f.lim} set={set('lim')} /><Money l="अभी कितना निकाला हुआ है ₹" v={f.left} set={set('left')} /><F l="ब्याज दर % साल की" inputMode="decimal" v={f.rate} set={set('rate')} placeholder="9.8" /><Money l="महीने का ब्याज ₹ (पता हो तो)" v={f.mi} set={set('mi')} /></div>
        <p style={{ ...small, margin: '-4px 0 10px', lineHeight: 1.5 }}>OD में रक़म रोज़ बदलती है। स्टेटमेंट डालने पर असली रक़म और असली ब्याज आ जाता है।</p></>}
    <Pick l={od ? 'लेन-देन किस खाते से होता है' : 'किस्त किस खाते से कटती है'} v={f.ac} set={v => setF(o => ({ ...o, ac: v, aid: acs.find(a => a.n === v)?.id || '' }))} options={names} />
    <button type="button" onClick={() => setMore(!more)} aria-expanded={more} style={linkBtn}>{od ? 'OD बंद हो गया' : 'लोन पूरा चुक गया'} {more ? '▴' : '▾'}</button>
    {more && <div style={{ marginTop: 6 }}><F l={od ? 'किस महीने बंद हुआ' : 'आख़िरी किस्त किस महीने'} type="month" v={f.end} set={set('end')} /></div>}
    <End busy={busy} save={() => onSave(f)} close={close} />
  </div>;
}
export function AccForm({ init, busy, onSave, close }) {
  const [f, setF] = useState({ k: 'sav', of: 'me', bank: 'SBI', ...init }), set = k => v => setF(o => ({ ...o, [k]: v }));
  return <div style={{ marginTop: 10 }}><F l="खाते का नाम" need v={f.n} set={set('n')} maxLength={40} /><Seg v={f.k} set={set('k')} options={[['sav', 'सेविंग (पर्सनल)'], ['cur', 'चालू (current)']]} /><F l="खाता नंबर" inputMode="numeric" v={f.no} set={set('no')} maxLength={24} hint="CA को ITR में सारे खातों के नंबर और IFSC चाहिए। स्टेटमेंट डालेंगे तो अपने-आप भर जाता है।" /><Tail f={f} set={set} />
    <Pick l="बैंक" v={f.bank} set={set('bank')} options={['SBI', 'Axis', 'HDFC', 'ICICI', 'PNB', 'BOB', 'Union', 'BOI', 'Kotak', 'Canara', 'Central']} /><div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>इसमें किस काम का पैसा आता है?</div><Seg v={f.of} set={set('of')} options={[['vp', 'VP Honda'], ['md', 'MD, फ़ाइनेंस'], ['me', 'घर, पर्सनल']]} />
    <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, fontWeight: 800, margin: '4px 0 12px' }}><input type="checkbox" checked={!!f.jt} onChange={e => set('jt')(e.target.checked)} style={{ width: 20, height: 20 }} />👥 यह जॉइंट खाता है (दो नाम पर)</label>
    <End busy={busy} save={() => onSave(f)} close={close} /></div>;
}
export function PenForm({ init, busy, onSave, close }) {
  const [f, setF] = useState(init || { a: '' }), set = k => v => setF(o => ({ ...o, [k]: v }));
  return <div style={{ marginTop: 10 }}><div style={two}><Money l="हर महीने ₹" need v={f.a} set={set('a')} /><F l="किस तारीख़ को आती है" inputMode="numeric" v={f.day} set={set('day')} placeholder="1" /></div><F l="कब से (पता हो तो)" type="month" v={f.from} set={set('from')} /><End busy={busy} save={() => onSave(f)} close={close} /></div>;
}

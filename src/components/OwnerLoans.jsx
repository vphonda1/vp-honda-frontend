// ════════════════════════════════════════════════════════════════════════════
// components/OwnerLoans.jsx — 🏦 लोन, OD और पेंशन भरना और देखना (pages/OwnerBookPage.jsx का दूसरा हिस्सा) 🆕
// किस्त में ब्याज और मूलधन सर्वर अलग करता है (backend utils/ownerBook.js). OD का असली ब्याज "साल की ITR" में डाले स्टेटमेंट से आता है.
// ════════════════════════════════════════════════════════════════════════════
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiDelete, apiPut } from '../utils/apiConfig';
import { Err, F, Money, Seg, linkBtn } from './EntryKit';
import { C, btn, card, BAD, small, monL, Head, None } from './DashKit';
import { rs } from '../utils/ownerView';

const USE = [['biz', '🏪 धंधे में'], ['home', '🏠 मकान में'], ['me', '👤 पर्सनल काम में']], TAG = { biz: ['धंधे का', '#1d4ed8', '#eff6ff'], home: ['मकान का', '#7c3aed', '#f5f3ff'], me: ['पर्सनल', '#b45309', '#fffbeb'] };
/** आपके बताए लोन, नाम और खाते पहले से भरे हुए */
const SEED = [
  { sid: 'term', k: 'emi', n: 'SBI टर्म लोन', use: 'biz', ac: 'SBI चालू खाता' }, { sid: 'odsbi', k: 'od', n: 'SBI OD', use: 'biz', ac: 'SBI चालू खाता' }, { sid: 'odbaj', k: 'od', n: 'Bajaj OD', use: 'biz', ac: 'SBI चालू खाता' },
  { sid: 'homel', k: 'emi', n: 'SBI होम लोन', use: 'home', ac: 'SBI पर्सनल खाता' }, { sid: 'pers', k: 'emi', n: 'SBI पर्सनल लोन', use: 'me', ac: 'SBI सेविंग खाता' }];
const dmy = d => (d ? d.split('-').reverse().join('-') : ''), skipOf = () => { try { return JSON.parse(localStorage.getItem('vp_loan_skip') || '[]'); } catch { return []; } };
const Cell = ({ l, v, bad }) => <div style={{ minWidth: 0 }}><div style={{ fontSize: 11.5, color: C.sub }}>{l}</div><b style={{ fontSize: 14, color: bad ? BAD : C.ink, overflowWrap: 'anywhere' }}>{v}</b></div>;

function Form({ init, busy, onSave, close }) {
  const [f, setF] = useState({ use: 'biz', ...init }), set = k => v => setF(o => ({ ...o, [k]: v })), od = f.k === 'od', [more, setMore] = useState(!!(init.amt || init.end));
  return <div style={{ marginTop: 10 }}>
    {!init.id && !init.sid && <Seg v={f.k} set={set('k')} options={[['emi', 'किस्त वाला लोन'], ['od', 'OD / flexi loan']]} />}
    <F l="नाम" need v={f.n} set={set('n')} maxLength={40} /><div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>यह पैसा किस काम में लगा?</div><Seg v={f.use} set={set('use')} options={USE} />
    {!od ? <><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><Money l="महीने की किस्त ₹" need v={f.emi} set={set('emi')} /><F l="किस तारीख़ को कटती है" inputMode="numeric" v={f.day} set={set('day')} placeholder="5" /></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><Money l="आज कितना बाक़ी है ₹" v={f.left} set={set('left')} /><F l="ब्याज दर % साल की" inputMode="decimal" v={f.rate} set={set('rate')} placeholder="10.5" /></div>
      <p style={{ ...small, margin: '-4px 0 10px', lineHeight: 1.5 }}>किस्त, बाक़ी रक़म (Outstanding) और ब्याज दर, तीनों बैंक के ऐप में "Loan" दबाने पर दिखते हैं।</p></>
      : <><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><Money l="OD की limit ₹" v={f.lim} set={set('lim')} /><Money l="अभी कितना निकाला हुआ है ₹" v={f.left} set={set('left')} /><F l="ब्याज दर % साल की" inputMode="decimal" v={f.rate} set={set('rate')} placeholder="9.8" /><Money l="महीने का ब्याज ₹ (पता हो तो)" v={f.mi} set={set('mi')} /></div>
        <p style={{ ...small, margin: '-4px 0 10px', lineHeight: 1.5 }}>OD में रक़म रोज़ बदलती है, इसलिए यह अंदाज़े के लिए है। असली ब्याज स्टेटमेंट से आएगा।</p></>}
    <F l={od ? 'लेन-देन किस खाते से होता है' : 'किस्त किस खाते से कटती है'} v={f.ac} set={set('ac')} maxLength={40} hint={od ? '' : 'SBI के दो पर्सनल खाते हों तो आख़िरी 4 अंक भी लिखें, जैसे "SBI सेविंग …1234"। किस्त से एक दिन पहले सूचना में यही नाम आएगा।'} /><F l={od ? 'OD खाते के आख़िरी 4 अंक' : 'लोन खाते के आख़िरी 4 अंक (चाहें तो)'} inputMode="numeric" v={f.l4} set={set('l4')} maxLength={4} hint="इसी से ऐप पहचानता है कि कौन सा स्टेटमेंट इसका है। पूरा खाता नंबर न लिखें।" />
    <button type="button" onClick={() => setMore(!more)} aria-expanded={more} style={linkBtn}>{od ? 'कब से चल रहा है, या बंद हो गया' : 'बाक़ी रक़म पता नहीं, या लोन बंद हो गया'} {more ? '▴' : '▾'}</button>
    {more && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>{!od && <Money l="शुरू में कुल कितना लिया था ₹" v={f.amt} set={set('amt')} />}<F l={od ? 'किस महीने से' : 'पहली किस्त किस महीने कटी'} type="month" v={f.from} set={set('from')} /><F l={od ? 'बंद हुआ तो किस महीने' : 'बंद हुआ तो आख़िरी किस्त'} type="month" v={f.end} set={set('end')} /></div>}
    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><button type="button" disabled={busy} onClick={() => onSave(f)} style={{ ...btn(C.green), flex: 1, padding: 13 }}>{busy ? '⏳' : '✅ सेव करें'}</button><button type="button" onClick={close} style={btn('#fff', C.ink, C.line)}>रहने दें</button></div>
  </div>;
}
function Loan({ l, cur, fyText, edit, drop }) {
  const [t, c, bg] = TAG[l.use] || TAG.me, od = l.k === 'od', x = l.now, r = (Number(l.rate) || 0) / 1200, int = !od && x.left ? x.left * r : null;
  return <div style={{ ...card, borderLeft: `5px solid ${c}`, opacity: x.off ? .65 : 1 }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ flex: 1, minWidth: 0, fontSize: 15.5, overflowWrap: 'anywhere' }}>{l.n}</b><span style={{ background: bg, color: c, borderRadius: 99, padding: '3px 10px', fontSize: 12, fontWeight: 800 }}>{x.off ? 'बंद' : t}</span></div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px', marginTop: 10 }}>
      <Cell l={od ? 'निकाला हुआ' : 'मूलधन बाक़ी'} v={x.left === null || (od && !x.left) ? 'नहीं भरा' : rs(x.left)} bad={!x.left && !x.off} />{od ? <Cell l="OD की limit" v={l.lim ? rs(l.lim) : 'नहीं भरी'} /> : <Cell l="महीने की किस्त" v={rs(l.emi)} />}
      {!od && <Cell l="अगली किस्त" v={x.next ? dmy(x.next) : 'कोई नहीं'} />}<Cell l="किस खाते से" v={l.ac || 'नहीं भरा'} />
      {int !== null && l.rate ? <Cell l="अगली किस्त में" v={`ब्याज ${rs(int)}, मूलधन ${rs(Math.min(x.left, l.emi - int))}`} /> : <Cell l="ब्याज दर" v={l.rate ? `${l.rate}%` : 'नहीं भरी'} bad={!l.rate} />}{!od && <Cell l="कितनी किस्त बाक़ी" v={x.bad ? 'किस्त ब्याज से कम है' : x.rest ? `${x.rest} (${monL(x.over)} तक)` : x.rest === 0 ? 'पूरा हो गया' : 'पता नहीं'} bad={x.bad} />}
      <Cell l={`${fyText} में ब्याज`} v={rs(l.y.int)} />{od && <Cell l="ब्याज कहाँ से" v={l.y.bank ? `${l.y.bank} महीने स्टेटमेंट से${l.y.est ? `, ${l.y.est} अंदाज़े से` : ''}` : 'अंदाज़े से'} />}
    </div>
    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><button type="button" onClick={edit} style={{ ...btn('#fff', C.ink, C.line), padding: '7px 13px' }}>✏️ बदलें</button><button type="button" onClick={drop} aria-label={`${l.n} हटाएँ`} style={{ ...btn('#fff', BAD, C.line), padding: '7px 13px' }}>🗑️</button></div>
    {l.at && !od && <div style={{ ...small, marginTop: 6 }}>बाक़ी रक़म {dmy(l.at)} को लिखी थी, उसके बाद की किस्तें ऐप ख़ुद घटाता है{l.at.slice(0, 7) < cur.slice(0, 4) ? '। बैंक के ऐप से एक बार मिला लें' : ''}।</div>}
  </div>;
}

export default function OwnerLoans({ d, put }) {
  const nav = useNavigate(), [open, setOpen] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [skip, setSkip] = useState(skipOf), [pen, setPen] = useState(null);
  const run = async fn => { setBusy(true); setErr(''); try { put(await fn()); setOpen(''); setPen(null); } catch (e) { setErr(e.message); } setBusy(false); }, q = `?fy=${d.fy}`, save = f => run(() => apiPut(`/api/my-book/loan${q}`, { loan: f }));
  const drop = l => { if (window.confirm(`"${l.n}" हटा दें? हिसाब से इसका ब्याज और किस्त हट जाएगी। लोन पूरा चुक गया हो तो हटाएँ नहीं, "✏️ बदलें" में आख़िरी किस्त का महीना भरें।`)) run(() => apiDelete(`/api/my-book/loan/${l.id}${q}`)); };
  const seeds = SEED.filter(s => !skip.includes(s.sid) && !d.loans.some(l => l.sid === s.sid)), hide = s => { const x = [...skip, s.sid]; setSkip(x); try { localStorage.setItem('vp_loan_skip', JSON.stringify(x)); } catch { /* */ } }, next = d.loans.filter(l => l.now.next).sort((a, b) => (a.now.next < b.now.next ? -1 : 1)), fyText = `${d.fy}-${String((d.fy + 1) % 100).padStart(2, '0')}`, P = d.pens, bankPen = d.rows.filter(r => r.pen && r.penSrc === 'bank').length;
  return <>
    <Err>{err}</Err>
    {d.loans.length > 0 && <div style={{ ...card, background: 'linear-gradient(135deg,#1e1b4b,#3730a3)', color: '#fff', border: 0 }}><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{[['हर महीने कुल किस्त', d.debt.emi], ['धंधे का उधार', d.debt.biz], ['मकान, पर्सनल का उधार', d.debt.own]].map(([l, v]) => <div key={l}><div style={{ fontSize: 12.5, opacity: .85 }}>{l}</div><b style={{ fontSize: 19 }}>{rs(v)}</b></div>)}</div>{next.length > 0 && <div style={{ borderTop: '1px solid rgba(255,255,255,.25)', marginTop: 10, paddingTop: 8, fontSize: 13.5, lineHeight: 1.6 }}>{next.slice(0, 4).map(l => <div key={l.id}>📅 {dmy(l.now.next)}: {l.n} {rs(l.emi)}{l.ac ? `, ${l.ac.replace(/खाता$/, 'खाते')} से` : ''}</div>)}</div>}</div>}
    {seeds.length > 0 && <div style={{ ...card, background: '#fffbeb', borderColor: '#fcd34d' }}><b style={{ fontSize: 15 }}>इनकी रक़म भर दें</b><p style={{ ...small, margin: '2px 0 4px' }}>नाम और खाता पहले से भरा है।</p>{seeds.map(s => <div key={s.sid} style={{ borderTop: '1px solid #fde68a', padding: '9px 0' }}><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>{s.n}</b><span style={{ display: 'block', ...small }}>{TAG[s.use][0]} · {s.ac}</span></span>{open !== s.sid && <><button type="button" onClick={() => setOpen(s.sid)} style={{ ...btn(C.navy), padding: '8px 15px' }}>भरें</button><button type="button" onClick={() => hide(s)} aria-label={`${s.n} नहीं है`} style={{ ...btn('#fff', C.sub, C.line), padding: '8px 11px' }}>✕</button></>}</div>{open === s.sid && <Form init={s} busy={busy} onSave={save} close={() => setOpen('')} />}</div>)}</div>}
    {d.loans.map(l => (open === l.id ? <div key={l.id} style={card}><b>{l.n}</b><Form init={{ ...l, left: l.k === 'od' ? l.left : l.now.left ?? l.left }} busy={busy} onSave={save} close={() => setOpen('')} /></div> : <Loan key={l.id} l={l} cur={d.cur} fyText={fyText} edit={() => setOpen(l.id)} drop={() => drop(l)} />))}
    {open === 'new' ? <div style={card}><b>नया लोन या OD</b><Form init={{ k: 'emi', n: '' }} busy={busy} onSave={save} close={() => setOpen('')} /></div> : <button type="button" onClick={() => setOpen('new')} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginBottom: 12 }}>➕ और लोन या OD जोड़ें</button>}
    <div style={card}><Head>🎖️ पेंशन</Head>{pen ? <><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><Money l="हर महीने ₹" v={pen.a} set={v => setPen(o => ({ ...o, a: v }))} /><F l="कब से (पता हो तो)" type="month" v={pen.from} set={v => setPen(o => ({ ...o, from: v }))} /></div><div style={{ display: 'flex', gap: 8 }}><button type="button" disabled={busy} onClick={() => run(() => apiPut(`/api/my-book/pens${q}`, pen))} style={{ ...btn(C.green), flex: 1 }}>{busy ? '⏳' : '✅ सेव करें'}</button><button type="button" onClick={() => setPen(null)} style={btn('#fff', C.ink, C.line)}>रहने दें</button></div></>
      : <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><div style={{ flex: 1 }}>{P ? <><b style={{ fontSize: 19 }}>{rs(P.a)}</b> <span style={small}>हर महीने, SBI पर्सनल खाते में</span></> : <None>अभी नहीं भरी।</None>}{bankPen > 0 && <div style={small}>{bankPen} महीने की असली रक़म बैंक स्टेटमेंट से ली है।</div>}</div><button type="button" onClick={() => setPen(P || { a: '' })} style={{ ...btn(P ? '#fff' : C.navy, P ? C.ink : '#fff', P ? C.line : C.navy), padding: '8px 15px' }}>{P ? '✏️ बदलें' : 'भरें'}</button></div>}
      <p style={{ ...small, margin: '8px 0 0', lineHeight: 1.5 }}>पेंशन धंधे की कमाई में नहीं जुड़ती, अलग पंक्ति में दिखती है। ITR में यह वेतन जैसी आमदनी है।</p></div>
    <div style={{ ...card, background: '#eff6ff', borderColor: '#bfdbfe' }}><b style={{ fontSize: 14.5 }}>ब्याज और मूलधन में फ़र्क़</b><p style={{ fontSize: 13.5, lineHeight: 1.6, margin: '4px 0 8px' }}>किस्त के दो हिस्से होते हैं। <b>ब्याज</b> ख़र्च है, मुनाफ़े में से घटता है। <b>मूलधन</b> अपना ही उधार चुकाना है, ख़र्च नहीं। मकान और पर्सनल लोन का ब्याज धंधे के मुनाफ़े से नहीं घटता।</p><button type="button" onClick={() => nav('/ca-report?tab=itr')} style={{ ...btn(C.blue), padding: '8px 13px', fontSize: 13 }}>🏦 OD का स्टेटमेंट डालें ›</button></div>
  </>;
}

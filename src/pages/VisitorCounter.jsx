// ════════════════════════════════════════════════════════════════════════════
// VisitorCounter.jsx — 👁️ शोरूम में कौन आया: इंक्वायरी (route: /visitors)
// ════════════════════════════════════════════════════════════════════════════
//   नया → बात हुई → Quotation → भाव-ताव → बिक गई / छूट गई
// हर नाम पर: कौन देख रहा है, क्या बात हुई, अगली call कब. call का दिन निकल जाए तो सबसे ऊपर लाल में (और रिमाइंडर, Calendar, Dashboard में भी).
// data: server `visitors` (utils/trackingStore.js). internet न हो तो फ़ोन में रुकता है, आते ही चला जाता है.
// 🆕 हल्का रूप, chart (कहाँ से आए, क्यों छूटे), और "बिक गई" से सीधे बिक्री फ़ॉर्म नाम-फ़ोन भरा हुआ.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { changedInterval } from '../utils/pollControl';
import { loadAll, saveOne, updateOne, deleteOne } from '../utils/trackingStore';
import { isOwner } from '../utils/owner';
import { Page, topBtn, Err, F, grid2, today } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, tel, Bars, None, GOOD, BAD, ORANGE } from '../components/DashKit';
import { Box, Wall } from '../components/DashCharts';
import BottomSheet from '../components/BottomSheet';

const STAGES = [['new', 'नया', '🆕', '#1d4ed8'], ['contacted', 'बात हुई', '📞', '#0e7490'], ['quoted', 'Quotation दिया', '📄', '#7c3aed'], ['negotiating', 'भाव-ताव', '🤝', '#b45309'], ['won', 'बिक गई', '✅', '#15803d'], ['lost', 'छूट गई', '❌', '#b91c1c']], ST = Object.fromEntries(STAGES.map(s => [s[0], s]));
const LIVE = ['new', 'contacted', 'quoted', 'negotiating'], LOST = ['दाम ज़्यादा लगा', 'दूसरी company ली', 'दूसरे dealer से ली', 'Finance नहीं हुआ', 'अभी टाल दिया', 'संपर्क नहीं हो रहा', 'अन्य'];
const WHY = [['Purchase', 'गाड़ी लेनी है'], ['Service', 'सर्विस'], ['Spare Parts', 'Parts'], ['Insurance', 'बीमा'], ['General Inquiry', 'दूसरी बात']], FROM = ['Walk-in', 'Phone', 'WhatsApp', 'जान-पहचान', 'Facebook', 'अन्य'], FROM_HI = { 'Walk-in': 'ख़ुद आए', Phone: 'फ़ोन' };
const act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 }, sel = { ...fld, marginTop: 0, padding: 8, fontSize: 14 };
const ist = d => { const t = new Date(d); return Number.isNaN(+t) ? '' : new Date(+t + 330 * 60000).toISOString().slice(0, 10); }, ago = d => Math.max(0, Math.round((Date.parse(today()) - Date.parse(d)) / 864e5));
const me = () => { try { return JSON.parse(localStorage.getItem('vpSession') || '{}').name || ''; } catch { return ''; } }, stOf = l => l.stage || (l.converted ? 'won' : 'new'), idOf = l => l.localId || l.id || l._id;
const waOf = l => `नमस्ते ${l.name === 'Quick Entry' ? '' : l.name} जी 🙏\n\nआप V P HONDA शोरूम आए थे। ${l.interestedModel ? `*${l.interestedModel}*` : 'गाड़ी'} के दाम, रंग और फ़ाइनेंस की जानकारी के लिए बताएँ, या शोरूम पधारें।\n\n📍 नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738`;
const count = (l, f) => { const m = new Map(); l.forEach(x => { const k = f(x); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]).map(([a, v]) => ({ l: a, v })); };

export default function VisitorCounter() {
  const nav = useNavigate(), owner = isOwner(), who = me(), T = today();
  const [all, setAll] = useState(null), [staff, setStaff] = useState([]), [stage, setStage] = useState('open'), [days, setDays] = useState('all'), [by, setBy] = useState(''), [q, setQ] = useState(''), [open, setOpen] = useState(''), [sheet, setSheet] = useState(null), [msg, setMsg] = useState(''), [n, setN] = useState(20);
  const load = useCallback(() => loadAll('visitors').then(l => { setAll((Array.isArray(l) ? l : []).map(x => ({ ...x, _d: ist(x.visitTime || x.createdAt) }))); return true; }).catch(() => { setAll(a => a || []); return false; }), []);
  useEffect(() => { load(); apiFetch('/api/staff').then(r => setStaff((Array.isArray(r) ? r : []).filter(s => s.active !== false).map(s => s.name).filter(Boolean))).catch(() => {}); return changedInterval(load); }, [load]);
  useEffect(() => { setN(20); }, [stage, days, by, q]);
  const L = all || [], late = l => l.nextFollowUp && LIVE.includes(stOf(l)) && l.nextFollowUp < T, dueNow = l => l.nextFollowUp && LIVE.includes(stOf(l)) && l.nextFollowUp <= T;
  const in30 = L.filter(l => l._d && ago(l._d) <= 30), won30 = in30.filter(l => stOf(l) === 'won').length, buy = in30.filter(l => (l.purpose || 'Purchase') === 'Purchase').length;
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return L.filter(l => (stage === 'all' || (stage === 'open' ? LIVE.includes(stOf(l)) : stage === 'due' ? dueNow(l) : stOf(l) === stage)) && (days === 'all' || (l._d && ago(l._d) <= Number(days))) && (!by || (by === '-' ? !l.handledBy : l.handledBy === by)) && (!t || [l.name, l.phone, l.interestedModel, l.notes].some(v => String(v || '').toLowerCase().includes(t))))
      .sort((a, b) => dueNow(b) - dueNow(a) || (dueNow(a) ? String(a.nextFollowUp).localeCompare(String(b.nextFollowUp)) : 0) || b._d.localeCompare(a._d));
  }, [all, stage, days, by, q]);      // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (l, patch, ok) => { setMsg(''); const r = await updateOne('visitors', idOf(l), patch); setSheet(null); setMsg(r.saved ? ok : r.queued ? '📶 internet आते ही सेव हो जाएगा' : '❌ सेव नहीं हुआ, फिर दबाएँ'); load(); };
  const move = (l, s) => (s === 'lost' ? setSheet({ k: 'lost', l }) : save(l, { stage: s, ...(s === 'won' ? { converted: true, convertedAt: new Date().toISOString(), nextFollowUp: '' } : {}) }, `${ST[s][2]} ${ST[s][1]}`));
  const quick = async () => { const r = await saveOne('visitors', { name: 'Quick Entry', purpose: 'General Inquiry', stage: 'new', handledBy: who, visitTime: new Date().toISOString(), followUps: [] }).catch(() => ({})); setMsg(r.saved || r.queued ? '👣 एक और गिना गया' : '❌ सेव नहीं हुआ'); load(); };
  const tile = (l, v, k, tone) => <button key={l} type="button" aria-pressed={stage === k} onClick={() => setStage(k)} style={{ ...card, margin: 0, padding: '8px 4px', textAlign: 'center', cursor: 'pointer', font: 'inherit', color: C.ink, ...(stage === k ? { border: `2px solid ${C.ink}` } : {}) }}><b style={{ fontSize: 22, display: 'block', color: tone || C.ink }}>{v}</b><span style={{ fontSize: 12, fontWeight: 700 }}>{l}</span></button>;

  return (
    <Page icon="👁️" title="शोरूम में कौन आया" sub="हर इंक्वायरी का आगे क्या हुआ" color="#7c3aed"
      right={<><button type="button" onClick={() => setSheet({ k: 'new' })} style={{ ...topBtn, background: '#16a34a' }}>➕ नई इंक्वायरी</button><button type="button" onClick={quick} title="नाम नहीं पूछा, सिर्फ़ गिनती" style={topBtn}>👣 सिर्फ़ गिनती</button></>}>
      {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌ से') ? BAD : GOOD }}>{msg}</div>}
      {!all ? <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ आ रहा है…</section> : <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6, marginBottom: 10, marginRight: 56 }}>{tile('आज call', L.filter(dueNow).length, 'due', L.some(dueNow) ? BAD : '')}{tile('चालू', L.filter(l => LIVE.includes(stOf(l))).length, 'open')}{tile('बिक गईं', L.filter(l => stOf(l) === 'won').length, 'won', GOOD)}{tile('छूट गईं', L.filter(l => stOf(l) === 'lost').length, 'lost')}</div>
        {L.length > 0 && <Wall>
          <Box t="📊 पिछले 30 दिन" r={`आज ${L.filter(l => l._d === T).length} आए`} wide><div style={{ fontSize: 14.5, lineHeight: 1.6, marginBottom: 4 }}><b>{in30.length}</b> लोग आए, <b>{buy}</b> गाड़ी लेने। <b style={{ color: GOOD }}>{won30} बिकीं</b>{buy ? ` (हर 100 में ${Math.round(won30 / buy * 100)})` : ''}।</div><Bars rows={STAGES.map(([k, l, ic, c]) => ({ l: `${ic} ${l}`, v: in30.filter(x => stOf(x) === k).length, c })).filter(r => r.v)} /></Box>
          <Box t="📍 कहाँ से आए" r="अब तक">{count(L, l => l.source && (FROM_HI[l.source] || l.source)).length ? <Bars rows={count(L, l => l.source && (FROM_HI[l.source] || l.source)).slice(0, 5)} /> : <None>लिखा नहीं गया।</None>}</Box>
          <Box t="❌ क्यों छूटे" r="अब तक">{count(L, l => l.lostReason).length ? <Bars rows={count(L, l => l.lostReason).slice(0, 5).map(r => ({ ...r, c: ORANGE }))} /> : <None>अभी कोई नहीं छूटा।</None>}</Box>
        </Wall>}
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, फ़ोन, मॉडल या बात" aria-label="इंक्वायरी खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>{[['open', 'सब चालू'], ...STAGES.map(s => [s[0], `${s[2]} ${s[1]}`]), ['all', 'सब']].map(([k, l]) => <button key={k} type="button" aria-pressed={stage === k} onClick={() => setStage(k)} style={{ ...chip(stage === k), whiteSpace: 'nowrap', flexShrink: 0, padding: '7px 10px' }}>{l}</button>)}</div>
        <div style={{ ...grid2, margin: '4px 0 8px' }}><select value={days} onChange={e => setDays(e.target.value)} aria-label="कब आए" style={sel}><option value="all">कभी भी आए</option><option value="0">आज आए</option><option value="7">7 दिन में</option><option value="30">30 दिन में</option></select><select value={by} onChange={e => setBy(e.target.value)} aria-label="किसके पास" style={sel}><option value="">सब कर्मचारी</option>{who && <option value={who}>सिर्फ़ मेरे</option>}<option value="-">किसी को नहीं सौंपे</option>{staff.filter(s => s !== who).map(s => <option key={s}>{s}</option>)}</select></div>
        {!list.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>{L.length ? 'इसमें कोई नहीं मिला।' : 'अभी कोई इंक्वायरी दर्ज नहीं।'}</b>{!L.length && <div style={{ ...small, marginTop: 6 }}>जो भी शोरूम आए या फ़ोन करे, "➕ नई इंक्वायरी" से लिख दें। ऐप ख़ुद याद दिलाएगा कि कब call करना है।</div>}</section>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,330px),1fr))', gap: 8 }}>
          {list.slice(0, n).map(l => { const s = ST[stOf(l)] || ST.new, id = idOf(l), on = open === id, p = tel(l.phone), live = LIVE.includes(s[0]); return (
            <article key={id} style={{ ...card, margin: 0, borderLeft: `5px solid ${late(l) ? BAD : s[3]}` }}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : id)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', background: 'none', border: 'none', padding: 0, font: 'inherit', color: C.ink, textAlign: 'left', cursor: 'pointer' }}>
                <span style={{ minWidth: 0 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{l.name === 'Quick Entry' ? 'बिना नाम' : l.name || 'बिना नाम'}</b><span style={{ ...small, display: 'block' }}>{[l.interestedModel || (WHY.find(w => w[0] === l.purpose) || [])[1], l.budget && `₹${Number(l.budget).toLocaleString('en-IN')}`, l._d && (ago(l._d) ? `${ago(l._d)} दिन पहले` : 'आज')].filter(Boolean).join(' · ')}</span><span style={{ ...small, display: 'block' }}>👤 {l.handledBy || 'किसी को नहीं सौंपा'}</span></span>
                <b style={{ fontSize: 12.5, color: s[3], whiteSpace: 'nowrap' }}>{s[2]} {s[1]}</b></button>
              {l.nextFollowUp && live && <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4, color: late(l) ? BAD : dueNow(l) ? ORANGE : C.sub }}>📅 {late(l) ? `${fmt(l.nextFollowUp)} को call करनी थी` : dueNow(l) ? 'आज call करनी है' : `${fmt(l.nextFollowUp)} को call`}</div>}
              {l.lostReason && s[0] === 'lost' && <div style={{ fontSize: 13, color: BAD, marginTop: 4 }}>{l.lostReason}</div>}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {p && <><a href={`tel:${p}`} aria-label={`${l.name} को फ़ोन करें`} style={{ ...act, textDecoration: 'none', color: GOOD }}>📞</a><a href={`https://wa.me/91${p}?text=${encodeURIComponent(waOf(l))}`} target="_blank" rel="noreferrer" aria-label={`${l.name} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></>}
                {live && <button type="button" onClick={() => setSheet({ k: 'talk', l })} style={{ ...btn('#7c3aed'), padding: '9px 11px', fontSize: 13 }}>📝 क्या बात हुई</button>}
                {live && (l.purpose || 'Purchase') === 'Purchase' && <button type="button" onClick={() => nav(`/quotation?name=${encodeURIComponent(l.name === 'Quick Entry' ? '' : l.name || '')}&phone=${p}`)} aria-label={`${l.name} की Quotation बनाएँ`} style={act}>📋 दाम</button>}
                {s[0] === 'won' && <button type="button" onClick={() => nav(`/sale-form?name=${encodeURIComponent(l.name === 'Quick Entry' ? '' : l.name || '')}&phone=${p}`)} style={{ ...btn('#15803d'), padding: '9px 11px', fontSize: 13 }}>🏍️ बिक्री भरें</button>}
              </div>
              {on && <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 9, paddingTop: 9 }}>
                {l.notes && <div style={{ fontSize: 13.5, marginBottom: 8 }}>🗣️ {l.notes}</div>}
                <div style={{ ...small, fontWeight: 800, marginBottom: 4 }}>अब कहाँ तक पहुँची</div><div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{STAGES.map(([k, t, ic]) => <button key={k} type="button" aria-pressed={k === s[0]} disabled={k === s[0]} onClick={() => move(l, k)} style={{ ...chip(k === s[0]), padding: '6px 9px', fontSize: 12.5 }}>{ic} {t}</button>)}</div>
                <label style={{ ...small, fontWeight: 800, display: 'block', marginTop: 9 }}>कौन देख रहा है<select value={l.handledBy || ''} onChange={e => save(l, { handledBy: e.target.value }, e.target.value ? `👤 ${e.target.value} को सौंपा` : 'सौंपना हटाया')} style={{ ...sel, marginTop: 3 }}><option value="">किसी को नहीं</option>{[...new Set([l.handledBy, who, ...staff])].filter(Boolean).map(x => <option key={x}>{x}</option>)}</select></label>
                {(l.followUps || []).length > 0 && <div style={{ marginTop: 9 }}><div style={{ ...small, fontWeight: 800 }}>पिछली बातचीत</div>{[...l.followUps].reverse().map((f, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '5px 0', fontSize: 13 }}><b>{fmt(ist(f.date))}</b> · {(ST[f.outcome] || [])[1] || 'बात हुई'}{f.note && f.note !== '—' ? ` · ${f.note}` : ''}{f.by ? <span style={small}> · {f.by}</span> : ''}</div>)}</div>}
                {owner && <button type="button" onClick={async () => { if (!window.confirm(`${l.name} की इंक्वायरी हटाएँ?`)) return; await deleteOne('visitors', id); setMsg('🗑️ हट गई'); load(); }} style={{ ...act, color: BAD, marginTop: 9 }}>🗑️ हटाएँ</button>}
              </div>}
            </article>); })}
        </div>
        {list.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({list.length - n} बाक़ी)</button>}
      </>}
      {sheet?.k === 'new' && <Fresh who={who} staff={staff} close={() => setSheet(null)} done={t => { setSheet(null); setMsg(t); setStage('open'); load(); }} />}
      {sheet?.k === 'talk' && <Talk l={sheet.l} who={who} close={() => setSheet(null)} save={save} />}
      {sheet?.k === 'lost' && <Lost l={sheet.l} who={who} close={() => setSheet(null)} save={save} />}
    </Page>
  );
}

const Pills = ({ v, set, options }) => <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{options.map(([k, l]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => set(k)} style={{ ...chip(v === k), padding: '7px 10px' }}>{l}</button>)}</div>;
const Save = ({ busy, onClick, children }) => <button type="button" onClick={onClick} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : children}</button>;
const plus = n => new Date(Date.parse(today()) + n * 864e5).toISOString().slice(0, 10);

function Fresh({ who, staff, close, done }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', purpose: 'Purchase', interestedModel: '', budget: '', source: 'Walk-in', handledBy: who, notes: '', nextFollowUp: '' }), S = k => v => setF(x => ({ ...x, [k]: v })), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async () => {
    if (!f.name.trim()) return setErr('नाम भरें।'); if (f.phone && f.phone.length !== 10) return setErr('मोबाइल 10 अंकों का भरें।'); if (f.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email)) return setErr('ईमेल पता सही लिखें, या ख़ाली छोड़ें।');
    setBusy(true); setErr(''); const r = await saveOne('visitors', { ...f, name: f.name.trim(), stage: 'new', converted: false, visitTime: new Date().toISOString(), followUps: [] }).catch(() => ({}));
    if (r.saved || r.queued) return done(`✅ ${f.name.trim()} की इंक्वायरी जुड़ गई`); setErr('सेव नहीं हुआ, फिर कोशिश करें।'); setBusy(false); return undefined;
  };
  return (
    <BottomSheet title="➕ नई इंक्वायरी" close={close}>
      <div style={grid2}><F l="नाम" need v={f.name} set={S('name')} /><F l="मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={f.phone} set={v => S('phone')(v.replace(/\D/g, ''))} /></div>
      <F l="ईमेल" type="email" inputMode="email" autoCapitalize="none" v={f.email} set={v => S('email')(v.trim())} />
      <Pills v={f.purpose} set={S('purpose')} options={WHY} />
      <div style={grid2}><F l="कौन सी गाड़ी" placeholder="जैसे Shine 100" v={f.interestedModel} set={S('interestedModel')} /><F l="बजट (₹)" inputMode="numeric" v={f.budget} set={v => S('budget')(v.replace(/\D/g, ''))} /></div>
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 5 }}>कहाँ से</div><Pills v={f.source} set={S('source')} options={FROM.map(x => [x, FROM_HI[x] || x])} />
      <F l="क्या बात हुई" v={f.notes} set={S('notes')} /><F l="अगली call कब" type="date" min={today()} v={f.nextFollowUp} set={S('nextFollowUp')} /><Pills v={f.nextFollowUp} set={S('nextFollowUp')} options={[[plus(1), 'कल'], [plus(3), '3 दिन बाद'], [plus(7), '7 दिन बाद']]} />
      <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 10 }}>कौन देखेगा<select value={f.handledBy} onChange={e => S('handledBy')(e.target.value)} style={fld}><option value="">किसी को नहीं</option>{[...new Set([who, ...staff])].filter(Boolean).map(x => <option key={x}>{x}</option>)}</select></label>
      <Err>{err}</Err><Save busy={busy} onClick={go}>✅ सेव करें</Save>
    </BottomSheet>
  );
}
function Talk({ l, who, close, save }) {
  const [f, setF] = useState({ note: '', outcome: stOf(l) === 'new' ? 'contacted' : stOf(l), next: '' }), [busy, setBusy] = useState(false);
  const go = () => { setBusy(true); return save(l, { stage: f.outcome, ...(f.outcome === 'won' ? { converted: true, convertedAt: new Date().toISOString() } : {}), nextFollowUp: f.outcome === 'won' ? '' : f.next, followUps: [...(l.followUps || []), { date: new Date().toISOString(), note: f.note || '—', by: who, outcome: f.outcome }] }, f.next ? `✅ दर्ज हुआ, ${fmt(f.next)} को याद आएगी` : '✅ दर्ज हुआ'); };
  return (
    <BottomSheet title={`📝 ${l.name}`} close={close}>
      <Pills v={f.outcome} set={v => setF({ ...f, outcome: v })} options={STAGES.filter(s => !['lost', 'new'].includes(s[0])).map(s => [s[0], `${s[2]} ${s[1]}`])} />
      <F l="क्या बात हुई" v={f.note} set={v => setF({ ...f, note: v })} />
      {f.outcome !== 'won' && <><F l="अगली call कब" type="date" min={today()} v={f.next} set={v => setF({ ...f, next: v })} /><Pills v={f.next} set={v => setF({ ...f, next: v })} options={[[plus(1), 'कल'], [plus(3), '3 दिन बाद'], [plus(7), '7 दिन बाद'], ['', 'नहीं करनी']]} /></>}
      <Save busy={busy} onClick={go}>✅ सेव करें</Save>
    </BottomSheet>
  );
}
function Lost({ l, who, close, save }) {
  const [why, setWhy] = useState(LOST[0]), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  return (
    <BottomSheet title={`❌ ${l.name}: क्यों छूटी?`} close={close}>
      <Pills v={why} set={setWhy} options={LOST.map(x => [x, x])} /><F l="और कुछ" v={note} set={setNote} />
      <Save busy={busy} onClick={() => { setBusy(true); save(l, { stage: 'lost', lostReason: why, nextFollowUp: '', followUps: [...(l.followUps || []), { date: new Date().toISOString(), note: note || why, by: who, outcome: 'lost' }] }, 'छूटने की वजह दर्ज हुई'); }}>✅ दर्ज करें</Save>
    </BottomSheet>
  );
}

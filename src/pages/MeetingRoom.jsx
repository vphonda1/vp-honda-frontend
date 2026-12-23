// ════════════════════════════════════════════════════════════════════════════
// MeetingRoom.jsx — 🎥 वीडियो मीटिंग 🆕 (route: /meeting   ?id= सूचना से खुली मीटिंग)
// ════════════════════════════════════════════════════════════════════════════
// पुराना पेज मीटिंग शुरू करते ही टूट जाता था, और वह जिस मुफ़्त सेवा को पेज के अंदर दिखाता था उसने यह सुविधा बंद कर दी है.
// अब वीडियो Google Meet में चलता है (सबके Android फ़ोन में पहले से है). ऐप का काम: किसे बुलाना है, सबको सूचना,
// 15 मिनट पहले याद, कौन कब जुड़ा, और क्या तय हुआ.   server: /api/meetings (backend routes/meetings.js)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { visibleInterval } from '../utils/pollControl';
import { Page, topBtn, Err, F, Seg, grid2, today } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, None, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';

const TITLES = ['सुबह की मीटिंग', 'सेल्स की बात', 'सर्विस की बात', 'हिसाब', 'ज़रूरी बात'];
const ist = d => new Date(+new Date(d) + 330 * 60000).toISOString(), clock = d => { const [h, m] = ist(d).slice(11, 16).split(':').map(Number); return `${h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात'} ${h % 12 || 12}:${String(m).padStart(2, '0')}`; };
const when = d => { const x = ist(d).slice(0, 10), n = Math.round((Date.parse(x) - Date.parse(today())) / 864e5); return `${n === 0 ? 'आज' : n === 1 ? 'कल' : n === -1 ? 'कल (बीता)' : fmt(x)}, ${clock(d)}`; };
const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5, textDecoration: 'none' }, GM = 'https://meet.google.com/', isGoogle = l => String(l).startsWith(GM);
const invite = m => `🎥 *VP Honda मीटिंग*\n\n📌 ${m.title}\n🕐 ${m.st === 'live' ? 'अभी चल रही है' : when(m.at)}\n\n👉 जुड़ने के लिए दबाएँ:\n${m.link}`;

export default function MeetingRoom() {
  const nav = useNavigate(), [sp] = useSearchParams(), hot = sp.get('id') || '';
  const [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [sheet, setSheet] = useState(null);
  const load = useCallback(() => apiFetch('/api/meetings').then(x => { setD(x); setErr(''); return x; }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), []);
  useEffect(() => { load(); }, [load]);
  const live = d?.now.some(m => m.st === 'live');
  useEffect(() => (live ? visibleInterval(load, 20000, { runNow: false }) : undefined), [live, load]);                 // चल रही मीटिंग में कौन जुड़ा; न चल रही हो तो सर्वर से कोई बात नहीं
  const run = async (fn, ok) => { setErr(''); setMsg(''); try { const r = await fn(); setMsg(typeof ok === 'function' ? ok(r) : ok); await load(); return r; } catch (e) { setErr(e.message); return null; } };
  if (!d) return <Page icon="🎥" title="मीटिंग" color="#6d28d9"><Err>{err}</Err>{!err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ आ रहा है…</section>}</Page>;

  const now = [...d.now].sort((a, b) => (b.id === hot) - (a.id === hot) || (b.st === 'live') - (a.st === 'live')), join = m => { apiPost(`/api/meetings/${m.id}/join`, {}).then(load).catch(e => setErr(e.message)); };
  const Card = ({ m }) => { const on = m.st === 'live', soon = on || +new Date(m.at) - Date.now() < 20 * 60000, came = m.who.filter(w => w.at), not = m.who.filter(w => !w.at); return (
    <article style={{ ...card, borderLeft: `5px solid ${on ? '#dc2626' : '#6d28d9'}`, ...(m.id === hot ? { boxShadow: '0 0 0 3px #ddd6fe' } : {}) }}>
      <div style={{ paddingRight: 44 }}><b style={{ fontSize: 17, overflowWrap: 'anywhere', display: 'block' }}>{m.title}</b><b style={{ color: on ? '#dc2626' : '#6d28d9', fontSize: 13.5 }}>{on ? '🔴 चल रही है' : `📅 ${when(m.at)}`}</b></div>
      <div style={small}>{m.mine ? '' : `${m.by} ने बुलाया · `}{on ? `${clock(m.at)} से · ` : ''}{m.who.length} लोग बुलाए{isGoogle(m.link) ? '' : ' · Jitsi'}</div>
      <a href={m.link} target="_blank" rel="noreferrer" onClick={() => join(m)} style={{ ...btn(soon ? '#15803d' : '#fff', soon ? '#fff' : '#15803d', '#15803d'), display: 'block', textAlign: 'center', textDecoration: 'none', padding: 13, fontSize: 16.5, margin: '10px 0 8px' }}>🎥 {m.joined ? 'फिर से जुड़ें' : 'जुड़ें'}</a>
      {m.who.length > 0 && <div style={{ fontSize: 13.5, lineHeight: 1.7 }}>{came.length > 0 && <div><b style={{ color: GOOD }}>✅ जुड़े:</b> {came.map(w => `${w.name} (${clock(w.at)})`).join(', ')}</div>}{on && not.length > 0 && <div><b style={{ color: BAD }}>⏳ नहीं जुड़े:</b> {not.map(w => w.name).join(', ')}</div>}{!on && <div style={small}>{m.who.map(w => w.name).join(', ')}</div>}</div>}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
        {m.mine && not.length > 0 && <button type="button" onClick={() => run(() => apiPost(`/api/meetings/${m.id}/remind`, {}), r => (r.sent ? `🔔 ${r.left} लोगों को फिर सूचना गई` : 'किसी के फ़ोन पर सूचना चालू नहीं है, WhatsApp पर भेजें'))} style={act}>🔔 फिर बुलाएँ</button>}
        <a href={`https://wa.me/?text=${encodeURIComponent(invite(m))}`} target="_blank" rel="noreferrer" style={act}>💬 WhatsApp पर link</a>
        {m.mine && <button type="button" onClick={() => setSheet({ end: m })} style={act}>🏁 ख़त्म</button>}
        {m.mine && !on && <button type="button" onClick={() => window.confirm(`"${m.title}" मीटिंग रद्द करें? सबको सूचना जाएगी।`) && run(() => apiPost(`/api/meetings/${m.id}/off`, {}), '❌ मीटिंग रद्द हुई')} style={{ ...act, color: BAD }}>✖️ रद्द</button>}
      </div>
    </article>); };

  return (
    <Page icon="🎥" title="मीटिंग" sub="एक बटन से टीम को वीडियो पर बुलाएँ" color="#6d28d9" right={<><button type="button" onClick={() => setSheet('new')} style={{ ...topBtn, background: '#16a34a' }}>➕ मीटिंग</button><button type="button" onClick={() => nav('/chat')} style={topBtn}>💬 Chat</button></>}>
      <Err>{err}</Err>{msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: GOOD }}>{msg}</div>}
      {d.me.owner && !d.shop && <LinkBox run={run} />}
      {hot && !d.now.some(m => m.id === hot) && !d.old.some(m => m.id === hot) && <None>जिस मीटिंग की सूचना थी वह ख़त्म या रद्द हो चुकी है।</None>}
      {now.map(m => <Card key={m.id} m={m} />)}
      {!now.length && <section style={{ ...card, textAlign: 'center', padding: '22px 14px' }}><div style={{ fontSize: 34 }}>🎥</div><b style={{ fontSize: 16 }}>अभी कोई मीटिंग नहीं</b><div style={{ ...small, margin: '4px 0 12px' }}>अभी बुलाएँ, या आगे का समय तय करें।</div><button type="button" onClick={() => setSheet('new')} style={{ ...btn('#6d28d9'), padding: '12px 22px', fontSize: 15.5 }}>➕ मीटिंग रखें</button></section>}
      <Customer />
      {d.old.length > 0 && <section style={card}><h2 style={{ fontSize: 15.5, fontWeight: 900, margin: '0 0 4px' }}>🗂️ हो चुकी मीटिंग</h2>{d.old.map(m => { const c = m.who.filter(w => w.at); return (
        <details key={m.id} open={m.id === hot || undefined} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0' }}><summary style={{ cursor: 'pointer', fontSize: 14.5 }}><b>{m.title}</b><span style={small}> · {when(m.at)} · {c.length}/{m.who.length} जुड़े{m.note ? ' · 📝' : ''}</span></summary>
          <div style={{ fontSize: 13.5, marginTop: 6, lineHeight: 1.6 }}>{m.note ? <div style={{ whiteSpace: 'pre-wrap', background: C.soft, borderRadius: 9, padding: 9, marginBottom: 6 }}>{m.note}</div> : null}{c.length > 0 && <div>✅ {c.map(w => `${w.name} (${clock(w.at)})`).join(', ')}</div>}{m.who.some(w => !w.at) && <div>❌ नहीं आए: {m.who.filter(w => !w.at).map(w => w.name).join(', ')}</div>}{m.mine && <button type="button" onClick={() => setSheet({ end: m })} style={{ ...act, padding: '5px 9px', marginTop: 6 }}>✏️ {m.note ? 'नोट बदलें' : 'क्या तय हुआ, लिखें'}</button>}</div></details>); })}</section>}
      {d.me.owner && d.shop && <details style={card}><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 14.5 }}>⚙️ दुकान का वीडियो link</summary><div style={{ fontSize: 13.5, margin: '6px 0', overflowWrap: 'anywhere' }}>{d.shop}</div><LinkBox run={run} now={d.shop} /></details>}
      {sheet === 'new' && <NewMeet d={d} close={() => setSheet(null)} done={async r => { setSheet(null); setMsg(r.meeting.st === 'live' ? `✅ ${r.sent ? 'सूचना चली गई, अब "जुड़ें" दबाएँ' : 'मीटिंग बन गई। सूचना किसी फ़ोन पर नहीं गई, WhatsApp से link भेजें'}` : '✅ मीटिंग तय हुई, 15 मिनट पहले सबको याद आएगी'); await load(); }} />}
      {sheet?.end && <EndSheet m={sheet.end} close={() => setSheet(null)} save={async note => { const ok = await run(() => apiPost(`/api/meetings/${sheet.end.id}/end`, { note }), '✅ सेव हुआ'); if (ok) setSheet(null); }} />}
    </Page>
  );
}

/** 🔗 दुकान का पक्का link — मालिक, एक ही बार */
function LinkBox({ run, now }) {
  const [v, setV] = useState('');
  return (
    <section style={now ? {} : { ...card, background: '#faf5ff', borderColor: '#ddd6fe' }}>
      {!now && <><b style={{ fontSize: 15.5, display: 'block', paddingRight: 48 }}>पहले एक बार का काम: दुकान का Google Meet link</b><ol style={{ margin: '6px 0 10px', paddingLeft: 20, listStyle: 'decimal', fontSize: 14, lineHeight: 1.7 }}><li>नीचे वाला बटन दबाकर Google Meet खोलें</li><li><b>New meeting</b> → <b>Create a meeting for later</b> (फ़ोन में शब्द थोड़े अलग हो सकते हैं)</li><li>जो link आए उसे copy करके यहाँ चिपका दें</li></ol></>}
      <a href={GM} target="_blank" rel="noreferrer" style={{ ...act, display: 'inline-block', marginBottom: 8 }}>🌐 Google Meet खोलें</a>
      <F l="Google Meet का link" placeholder="meet.google.com/abc-defg-hij" v={v} set={setV} />
      <button type="button" disabled={!v.trim()} onClick={async () => { if (await run(() => apiPut('/api/meetings/link', { link: v }), '✅ link सेव हुआ, अब हर मीटिंग इसी पर होगी')) setV(''); }} style={{ ...btn('#6d28d9'), width: '100%', padding: 12, opacity: v.trim() ? 1 : .5 }}>✅ {now ? 'link बदलें' : 'सेव करें'}</button>
      {!now && <div style={{ ...small, marginTop: 7 }}>link न डालें तो भी मीटिंग Jitsi पर चलेगी, पर उसमें शुरू करने वाले को हर बार Google से login करना पड़ सकता है।</div>}
    </section>
  );
}

function NewMeet({ d, close, done }) {
  const [f, setF] = useState({ title: TITLES[0], mode: 'now', date: today(), time: '09:30' }), [who, setWho] = useState(d.staff.filter(s => s.id !== 'admin-1' || !d.me.owner).map(s => s.id)), [err, setErr] = useState(''), [busy, setBusy] = useState(false), S = k => v => setF(x => ({ ...x, [k]: v })), all = who.length === d.staff.length;
  const save = async () => {
    if (!who.length) return setErr('कम से कम एक व्यक्ति चुनें।'); if (f.mode === 'later' && !(f.date && f.time)) return setErr('तारीख़ और समय चुनें।'); setBusy(true); setErr('');
    try { await done(await apiPost('/api/meetings', { title: f.title, who, at: f.mode === 'now' ? '' : `${f.date}T${f.time}:00+05:30` })); } catch (e) { setErr(e.message); setBusy(false); } return undefined;
  };
  return (
    <BottomSheet title="➕ मीटिंग" close={close}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>{TITLES.map(t => <button key={t} type="button" aria-pressed={f.title === t} onClick={() => S('title')(t)} style={{ ...chip(f.title === t), padding: '7px 10px' }}>{t}</button>)}</div>
      <F l="किस बारे में" v={f.title} set={S('title')} maxLength={80} />
      <Seg v={f.mode} set={S('mode')} options={[['now', '🎥 अभी बुलाएँ'], ['later', '📅 समय तय करें']]} />
      {f.mode === 'later' && <div style={grid2}><F l="तारीख़" type="date" min={today()} v={f.date} set={S('date')} /><F l="समय" type="time" v={f.time} set={S('time')} /></div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 6px' }}><b style={{ fontSize: 14 }}>किसे बुलाना है ({who.length})</b><button type="button" onClick={() => setWho(all ? [] : d.staff.map(s => s.id))} style={{ ...act, padding: '5px 10px' }}>{all ? 'सब हटाएँ' : 'सबको'}</button></div>
      <div style={{ border: `1px solid ${C.line}`, borderRadius: 11, marginBottom: 12 }}>{d.staff.map((s, i) => { const on = who.includes(s.id); return (
        <label key={s.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 11px', borderTop: i ? `1px solid ${C.line}` : 'none', cursor: 'pointer' }}><input type="checkbox" checked={on} onChange={() => setWho(on ? who.filter(x => x !== s.id) : [...who, s.id])} style={{ width: 20, height: 20, accentColor: '#6d28d9' }} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{s.name}</b>{s.pos && <span style={small}> · {s.pos}</span>}{!s.bell && <span style={{ display: 'block', fontSize: 12, color: C.amber, fontWeight: 700 }}>🔕 इनके फ़ोन पर सूचना चालू नहीं, WhatsApp से बताएँ</span>}</span></label>); })}{!d.staff.length && <None>स्टाफ़ सूची ख़ाली है।</None>}</div>
      <Err>{err}</Err><button type="button" onClick={save} disabled={busy} style={{ ...btn('#6d28d9'), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : f.mode === 'now' ? '🎥 अभी बुलाएँ' : '📅 मीटिंग तय करें'}</button>
    </BottomSheet>
  );
}
function EndSheet({ m, close, save }) {
  const [v, setV] = useState(m.note || ''), [busy, setBusy] = useState(false);
  return <BottomSheet title={`🏁 ${m.title}`} close={close}><label style={{ fontSize: 13, fontWeight: 800 }}>क्या तय हुआ? (सब बुलाए गए लोग पढ़ सकेंगे)<textarea rows={6} value={v} onChange={e => setV(e.target.value)} placeholder={'जैसे:\n1. कल से 9:15 पर सब आएँ\n2. राजू 10 पुराने ग्राहकों को फ़ोन करेंगे'} style={{ ...fld, resize: 'vertical', lineHeight: 1.5 }} /></label>
    <button type="button" disabled={busy} onClick={async () => { setBusy(true); await save(v); setBusy(false); }} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16, marginTop: 10 }}>{busy ? '⏳…' : m.st === 'done' ? '✅ सेव करें' : '🏁 मीटिंग ख़त्म करें'}</button></BottomSheet>;
}
/** 📹 ग्राहक के साथ: WhatsApp का अपना वीडियो कॉल सबसे आसान, ग्राहक को कुछ नया नहीं करना */
function Customer() {
  const [p, setP] = useState(''), ok = /^[6-9]\d{9}$/.test(p);
  return (
    <section style={card}><h2 style={{ fontSize: 15.5, fontWeight: 900, margin: '0 0 2px' }}>📹 ग्राहक से वीडियो पर बात</h2><div style={{ ...small, marginBottom: 8 }}>गाड़ी, रंग या ख़राब part वीडियो पर दिखाने के लिए।</div>
      <div style={{ display: 'flex', gap: 7 }}><input value={p} onChange={e => setP(e.target.value.replace(/\D/g, '').slice(-10))} type="tel" inputMode="numeric" placeholder="ग्राहक का मोबाइल" aria-label="ग्राहक का मोबाइल" style={{ ...fld, marginTop: 0, flex: 1 }} /><a href={ok ? `https://wa.me/91${p}?text=${encodeURIComponent('नमस्ते जी 🙏 VP Honda से। क्या अभी 2 मिनट वीडियो कॉल पर बात हो सकती है? गाड़ी दिखानी है।')}` : undefined} aria-disabled={!ok} target="_blank" rel="noreferrer" style={{ ...btn(ok ? '#15803d' : '#94a3b8'), textDecoration: 'none', whiteSpace: 'nowrap', pointerEvents: ok ? 'auto' : 'none' }}>💬 खोलें</a></div>
      <div style={{ ...small, marginTop: 7 }}>WhatsApp खुलेगा: संदेश भेजें, फिर ऊपर 📹 दबाकर कॉल करें।</div></section>
  );
}

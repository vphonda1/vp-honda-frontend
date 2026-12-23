// ════════════════════════════════════════════════════════════════════════════
// TeamChat.jsx — 💬 टीम की बातचीत 🆕 (पूरा नया)   route: /chat   ?room=group_general | dm_…
// ════════════════════════════════════════════════════════════════════════════
// पहले: सूची बाईं तरफ़ छिपी थी, iPhone पर संदेश का menu खुलता ही नहीं था, 200 संदेश के बाद नए नहीं दिखते थे,
// और chat "बंद" रहती थी तो किसी को पता ही नहीं चलता था कि संदेश आया है.
// अब: खोलते ही सब बातचीत और नए की गिनती; संदेश पर दबाने से जवाब/सुधार/हटाना; संदेश आते ही फ़ोन पर सूचना.
//
// ⚡ सर्वर पर बोझ: सिर्फ़ खुली और सामने दिखती बातचीत पूछती है (8 सेकंड; 2 मिनट चुप्पी हो तो 25; 10 मिनट पर रुक जाती है).
//    सूचना आते ही उसी पल ताज़ा होती है (service-worker 'PUSH'). फ़ोटो, आवाज़, फ़ाइल दबाने पर ही उतरती है.
// server: /api/messages (backend routes/messages.js)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut, apiPatch, apiDelete } from '../utils/apiConfig';
import { getStableLocation } from '../utils/stableGps';
import { Page, topBtn, Err, today, newId, fmt } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, None, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';
import { saveFile } from '../utils/taxInvoice';

const EMO = ['👍', '❤️', '😂', '🙏', '✅'], P = '#6d28d9', MAX = 4 * 1024 * 1024, R = r => `/api/messages/r/${encodeURIComponent(r)}`;
const nm = n => (n === 'Admin' ? 'मालिक' : n), istOf = d => new Date(+new Date(d) + 330 * 60000).toISOString(), dayOf = d => istOf(d).slice(0, 10), clock = d => { const [h, m] = istOf(d).slice(11, 16).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const dayT = x => { const n = Math.round((Date.parse(today()) - Date.parse(x)) / 864e5); return n === 0 ? 'आज' : n === 1 ? 'कल' : fmt(x); };
const KIND = { image: '📷 फ़ोटो', audio: '🎤 आवाज़', document: '📄 फ़ाइल', location: '📍 जगह', video: '🎥 वीडियो' }, brief = m => m.text || KIND[m.fileType] || 'संदेश';
const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5 };
const files = new Map();                                   // एक बार उतरी फ़ाइल दोबारा नहीं (ऐप बंद होने तक)
const fileOf = id => { if (!files.has(id)) { const p = apiFetch(`/api/messages/file/${id}`); files.set(id, p); p.catch(() => files.delete(id)); if (files.size > 30) files.delete(files.keys().next().value); } return files.get(id); };
const read = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('फ़ाइल पढ़ी नहीं गई')); r.readAsDataURL(f); });
async function shrink(file, max, q) { const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close?.(); return c.toDataURL('image/jpeg', q); }
const toFile = async (d, name) => new File([await (await fetch(d)).blob()], name || 'file');

export default function TeamChat() {
  const nav = useNavigate(), [sp] = useSearchParams(), room = sp.get('room') || '', [wide, setWide] = useState(() => window.innerWidth >= 900), [home, setHome] = useState(null), [err, setErr] = useState(''), [grp, setGrp] = useState(null), [q, setQ] = useState(''), [hits, setHits] = useState(null);
  const load = useCallback(() => apiFetch('/api/messages/home').then(x => { setHome(x); setErr(''); window.dispatchEvent(new CustomEvent('vp-chat-n', { detail: [...x.groups, ...x.people].reduce((s, r) => s + r.un, 0) })); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), []);
  useEffect(() => { load(); }, [load, room]);
  useEffect(() => { const f = () => setWide(window.innerWidth >= 900), sw = e => { if (e.data?.type === 'PUSH' && e.data.chat && e.data.chat !== room) load(); }, v = () => !document.hidden && !room && load(); window.addEventListener('resize', f); document.addEventListener('visibilitychange', v); navigator.serviceWorker?.addEventListener?.('message', sw); return () => { window.removeEventListener('resize', f); document.removeEventListener('visibilitychange', v); navigator.serviceWorker?.removeEventListener?.('message', sw); }; }, [load, room]);
  const all = useMemo(() => (home ? [...home.groups, ...home.people] : []), [home]), cur = all.find(r => r.room === room), open = r => nav(`/chat?room=${encodeURIComponent(r)}`, { replace: wide && !!room });
  const find = async t => { setQ(t); if (t.trim().length < 2) { setHits(null); return; } try { setHits(await apiFetch(`/api/messages/search?q=${encodeURIComponent(t.trim())}`)); } catch (e) { setErr(e.message); } };
  const stars = async () => { try { setQ('⭐'); setHits(await apiFetch('/api/messages/starred')); } catch (e) { setErr(e.message); } };
  const Item = r => (
    <button key={r.room} type="button" onClick={() => open(r.room)} style={{ display: 'flex', width: '100%', gap: 11, alignItems: 'center', padding: '10px 11px', border: 'none', borderTop: `1px solid ${C.line}`, background: r.room === room ? '#f5f3ff' : '#fff', cursor: 'pointer', textAlign: 'left', font: 'inherit', color: C.ink }}>
      <span style={{ width: 42, height: 42, borderRadius: '50%', background: r.ids ? '#ede9fe' : '#e0f2fe', color: r.ids ? P : '#0369a1', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: r.ids ? 20 : 17, flexShrink: 0 }}>{r.ids ? [...r.name][0] : nm(r.name)[0]?.toUpperCase()}</span>
      <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.ids ? r.name.replace(/^\S+\s/, '') : nm(r.name)}</b>{r.last && <span style={{ ...small, fontSize: 11.5, whiteSpace: 'nowrap', color: r.un ? P : C.sub }}>{dayOf(r.last.at) === today() ? clock(r.last.at) : dayT(dayOf(r.last.at))}</span>}</span>
        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ ...small, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: r.un ? 800 : 500, color: r.un ? C.ink : C.sub }}>{r.last ? `${r.last.by === home.me.name ? 'आप: ' : r.ids ? `${nm(r.last.by).split(' ')[0]}: ` : ''}${r.last.t}` : r.pos || 'बातचीत शुरू करें'}</span>{r.un > 0 && <b style={{ background: P, color: '#fff', borderRadius: 10, padding: '1px 7px', fontSize: 11.5, flexShrink: 0 }}>{r.un > 99 ? '99+' : r.un}</b>}</span></span>
    </button>);
  const list = home && (hits ? <section style={{ ...card, padding: 0, overflow: 'hidden' }}>{hits.map(m => { const r = all.find(x => x.room === m.room); return <button key={m._id} type="button" onClick={() => { setHits(null); setQ(''); open(m.room); }} style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', borderTop: `1px solid ${C.line}`, background: '#fff', padding: '9px 11px', cursor: 'pointer', font: 'inherit', color: C.ink }}><b style={{ fontSize: 13.5 }}>{nm(m.sender)}</b><span style={small}> · {r ? (r.ids ? r.name : 'निजी') : ''} · {dayT(dayOf(m.createdAt))}</span><div style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{brief(m)}</div></button>; })}{!hits.length && <div style={{ padding: 12 }}><None>कुछ नहीं मिला।</None></div>}</section>
    : <><section style={{ ...card, padding: 0, overflow: 'hidden' }}>{home.groups.map(Item)}</section><h3 style={{ fontSize: 13.5, fontWeight: 900, margin: '4px 4px 6px', color: C.sub }}>अलग से बात (सिर्फ़ आप दोनों को दिखेगी)</h3><section style={{ ...card, padding: 0, overflow: 'hidden' }}>{[...home.people].sort((a, b) => String(b.last?.at || '').localeCompare(String(a.last?.at || ''))).map(Item)}{!home.people.length && <div style={{ padding: 12 }}><None>स्टाफ़ सूची ख़ाली है।</None></div>}</section></>);
  const bar = <div style={{ display: 'flex', gap: 7, marginBottom: 10, marginRight: wide ? 0 : 56 }}><input value={q} onChange={e => find(e.target.value)} placeholder="🔎 संदेश खोजें" aria-label="संदेश खोजें" style={{ ...fld, marginTop: 0, flex: 1 }} />{hits ? <button type="button" onClick={() => { setHits(null); setQ(''); }} aria-label="खोज बंद करें" style={act}>✕</button> : <button type="button" onClick={stars} aria-label="तारे वाले संदेश" style={act}>⭐</button>}</div>;

  if (room && home && !cur) return <Page icon="💬" title="Team Chat" color={P}><Err>यह बातचीत आपके लिए नहीं है, या वह व्यक्ति अब स्टाफ़ में नहीं है।</Err><button type="button" onClick={() => nav('/chat')} style={btn(P)}>💬 सब बातचीत</button></Page>;
  const box = cur && <Room key={room} r={cur} me={home.me} all={all} back={() => nav('/chat')} wide={wide} openG={cur.ids && home.me.owner ? () => setGrp(cur) : null} seen={load} />;
  if (cur && !wide) return <>{box}{grp && <Members g={grp} people={home.people} close={() => setGrp(null)} done={() => { setGrp(null); load(); }} />}</>;
  return (
    <Page icon="💬" title="Team Chat" sub="टीम से बात, फ़ोटो और आवाज़" color={P} right={<><button type="button" onClick={() => nav('/meeting')} style={topBtn}>🎥 मीटिंग</button>{home?.me.owner && !wide && <button type="button" onClick={() => setGrp(home.groups[0])} style={topBtn}>👥 ग्रुप में कौन</button>}</>}>
      <Err>{err}</Err>{!home && !err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ आ रहा है…</section>}
      {home && (wide ? <div style={{ display: 'grid', gridTemplateColumns: '290px minmax(0,1fr)', gap: 10, alignItems: 'start' }}><div>{bar}{list}</div><div>{box || <section style={{ ...card, textAlign: 'center', padding: 40, color: C.sub }}>बाईं तरफ़ से कोई बातचीत चुनें</section>}</div></div> : <>{bar}{list}<div style={small}>संदेश और फ़ोटो 90 दिन बाद अपने-आप मिटते हैं।</div></>)}
      {grp && <Members g={grp} groups={home.groups} pick={setGrp} people={home.people} close={() => setGrp(null)} done={() => { setGrp(null); load(); }} />}
    </Page>
  );
}

// ── एक बातचीत ─────────────────────────────────────────────────────────────────
function Room({ r, me, all, back, wide, openG, seen }) {
  const [l, setL] = useState(null), [more, setMore] = useState(false), [n, setN] = useState(1), [err, setErr] = useState(''), [text, setText] = useState(''), [reply, setReply] = useState(null), [edit, setEdit] = useState(null), [menu, setMenu] = useState(null), [fwd, setFwd] = useState(null), [att, setAtt] = useState(false), [pic, setPic] = useState(null), [idle, setIdle] = useState(false), [rec, setRec] = useState(null), [busy, setBusy] = useState('');
  const since = useRef(''), last = useRef(Date.now()), end = useRef(null), box = useRef(null), inp = useRef(null), stick = useRef(true), mr = useRef(null), asking = useRef(false), live = useRef(true);
  const merge = useCallback((old, inn) => { const m = new Map((old || []).map(x => [x._id, x])); inn.forEach(x => { if (x.cid) for (const [k, v] of m) if (v.cid === x.cid && k !== x._id) m.delete(k); m.set(x._id, x); }); return [...m.values()].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))); }, []);
  const mark = useCallback(() => apiPost(`${R(r.room)}/read`, {}).then(() => seen()).catch(() => {}), [r.room, seen]);
  const pull = useCallback(async first => {
    if (asking.current) return; asking.current = true;
    try {
      const x = await apiFetch(`${R(r.room)}${!first && since.current ? `?since=${encodeURIComponent(since.current)}` : ''}`); if (!live.current) return;
      since.current = new Date(+new Date(x.now) - 3000).toISOString(); setErr('');            // 3 सेकंड पीछे से: बीच में सेव हुआ संदेश न छूटे (दोहरा merge में हट जाता है)
      if (first) { setL(x.list); setMore(x.more); setN(x.n); if (x.list.some(m => m.sender !== me.name)) mark(); }
      else if (x.list.length) { setL(o => { if (x.list.some(m => m.sender !== me.name && !(o || []).some(z => z._id === m._id))) { last.current = Date.now(); mark(); } return merge(o, x.list); }); }
    } catch (e) { if (live.current && first) setErr(e.message); } finally { asking.current = false; }
  }, [r.room, me.name, mark, merge]);
  useEffect(() => {
    live.current = true; pull(true); let was = Date.now();
    const t = setInterval(() => { const q = Date.now() - last.current; if (document.hidden) return; if (q > 600000) { setIdle(true); return; } if (Date.now() - was >= (q < 120000 ? 7500 : 24000)) { was = Date.now(); pull(); } }, 4000);
    const sw = e => { if (e.data?.type === 'PUSH' && e.data.chat === r.room && !document.hidden) { last.current = Date.now(); setIdle(false); pull(); } }, v = () => { if (!document.hidden) { last.current = Date.now(); setIdle(false); pull(); } };
    navigator.serviceWorker?.addEventListener?.('message', sw); document.addEventListener('visibilitychange', v); document.body.classList.add('vp-room');
    return () => { live.current = false; clearInterval(t); navigator.serviceWorker?.removeEventListener?.('message', sw); document.removeEventListener('visibilitychange', v); document.body.classList.remove('vp-room'); try { mr.current?.stream?.getTracks().forEach(z => z.stop()); } catch { /* */ } };
  }, [pull, r.room]);
  useEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [l]);
  const older = async () => { const b = box.current, h = b.scrollHeight; stick.current = false; try { const x = await apiFetch(`${R(r.room)}?before=${encodeURIComponent(l[0].createdAt)}`); setMore(x.more); setL(o => merge(o, x.list)); requestAnimationFrame(() => { b.scrollTop = b.scrollHeight - h; }); } catch (e) { setErr(e.message); } };

  const send = async (extra = {}) => {
    const t = extra.fileType ? '' : text.trim(); if (!t && !extra.fileType) return; last.current = Date.now(); setIdle(false); setErr('');
    if (edit && t) { const id = edit._id; setEdit(null); setText(''); try { const x = await apiPatch(`/api/messages/m/${id}`, { text: t }); setL(o => merge(o, [x])); } catch (e) { setErr(e.message); setText(t); } return; }
    const cid = newId(), rp = reply && { id: reply._id, sender: reply.sender, text: brief(reply).slice(0, 80), fileType: reply.fileType }, body = { text: t, cid, ...extra, ...(rp ? { replyTo: rp } : {}) }, tmp = { ...body, fileData: undefined, _id: `t-${cid}`, sender: me.name, createdAt: new Date().toISOString(), wait: 1, hasFile: !!extra.fileData };
    stick.current = true; setL(o => [...(o || []), tmp]); if (t) setText(''); setReply(null); await post(tmp, body);
  };
  const post = async (tmp, body) => { try { const x = await apiPost(R(r.room), body); if (live.current) setL(o => merge((o || []).filter(z => z._id !== tmp._id), [x])); } catch (e) { if (live.current) { setL(o => (o || []).map(z => (z._id === tmp._id ? { ...tmp, wait: 0, fail: e.message, body } : z))); } } };
  const again = m => { setL(o => o.map(z => (z._id === m._id ? { ...m, wait: 1, fail: '' } : z))); post(m, m.body); };
  const pickFile = async (e, photo) => {
    const f = e.target.files?.[0]; e.target.value = ''; setAtt(false); if (!f) return; setBusy('⏳ तैयार हो रहा है…'); setErr('');
    try {
      if (photo || /^image\//.test(f.type)) await send({ fileType: 'image', fileData: await shrink(f, 1280, .72), thumb: await shrink(f, 220, .6), fileName: f.name });
      else { if (/^video\//.test(f.type)) throw new Error('वीडियो WhatsApp पर भेजें, यहाँ की जगह जल्दी भर जाएगी।'); if (f.size > MAX) throw new Error('फ़ाइल 4 MB से बड़ी है। इसे WhatsApp पर भेजें।'); await send({ fileType: 'document', fileData: await read(f), fileName: f.name }); }
    } catch (x) { setErr(x.message || 'यह फ़ाइल नहीं खुली।'); } setBusy('');
  };
  const place = async () => { setAtt(false); setBusy('📍 जगह ली जा रही है…'); try { const g = await getStableLocation(); await send({ fileType: 'location', location: { lat: g.lat ?? g.latitude, lng: g.lng ?? g.longitude } }); } catch (e) { setErr(e.message || 'जगह नहीं मिली। फ़ोन में Location चालू करें।'); } setBusy(''); };
  const talk = async () => {
    if (rec) { mr.current?.stop(); return; }
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true }), type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '', m = new MediaRecorder(st, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 24000 }), ch = [], t0 = Date.now(); mr.current = m; m.drop = false;
      const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); setRec(s || 1); if (s >= 180) m.stop(); }, 500);
      m.ondataavailable = e => e.data.size && ch.push(e.data);
      m.onstop = async () => { clearInterval(tick); st.getTracks().forEach(z => z.stop()); setRec(null); const s = Math.round((Date.now() - t0) / 1000); if (m.drop || s < 1 || !live.current) return; try { await send({ fileType: 'audio', fileData: await read(new Blob(ch, { type: (m.mimeType || 'audio/webm').split(';')[0] })), duration: s }); } catch (e) { setErr(e.message); } };
      m.start(); setRec(1); setErr('');
    } catch { setErr('माइक की अनुमति नहीं मिली। फ़ोन की सेटिंग में इस app के लिए Microphone चालू करें।'); }
  };
  const emo = async (m, e) => { setMenu(null); try { const x = await apiPatch(`/api/messages/m/${m._id}`, { emoji: e }); setL(o => merge(o, [x])); } catch (z) { setErr(z.message); } };
  const star = async m => { setMenu(null); try { const x = await apiPatch(`/api/messages/m/${m._id}`, { star: !(m.starredBy || []).includes(me.name) }); setL(o => merge(o, [x])); } catch (z) { setErr(z.message); } };
  const del = async m => { setMenu(null); if (!window.confirm('यह संदेश सबके लिए हटाएँ?')) return; try { await apiDelete(`/api/messages/m/${m._id}`); setL(o => o.map(z => (z._id === m._id ? { ...z, deleted: true, text: '', fileType: 'text', hasFile: false } : z))); } catch (z) { setErr(z.message); } };
  const show = async m => { setErr(''); try { if (m.fileType === 'image') setPic({ t: m.thumb }); const f = await fileOf(m._id); if (m.fileType === 'image') setPic({ src: f.data }); else saveFile(await toFile(f.data, f.name)); } catch (e) { setPic(null); setErr(e.message); } };

  let prev = '';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', background: '#ede9f6', color: C.ink, ...(wide ? { height: 'calc(100vh - 210px)', minHeight: 420, borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.line}` } : { height: 'calc(100dvh - 48px)' }) }}>
      <style>{'body.vp-room .vp-float{display:none!important}'}</style>
      <header style={{ display: 'flex', alignItems: 'center', gap: 9, background: '#fff', borderBottom: `1px solid ${C.line}`, padding: '8px 10px' }}>
        {!wide && <button type="button" onClick={back} aria-label="वापस" style={{ ...act, padding: '7px 11px' }}>←</button>}
        <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 16.5, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.ids ? r.name : nm(r.name)}</b><span style={{ ...small, fontSize: 12 }}>{r.ids ? `${r.ids.length + 1} लोग` : `${r.pos || ''}${r.pos ? ' · ' : ''}सिर्फ़ आप दोनों`}</span></div>
        {openG && <button type="button" onClick={openG} aria-label="ग्रुप में कौन" style={{ ...act, padding: '7px 10px' }}>👥</button>}
      </header>
      <div ref={box} onScroll={e => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80; }} style={{ flex: 1, overflowY: 'auto', padding: '10px 10px 6px', overscrollBehavior: 'contain' }}>
        {more && <div style={{ textAlign: 'center', marginBottom: 8 }}><button type="button" onClick={older} style={{ ...act, padding: '6px 12px' }}>और पुराने संदेश</button></div>}
        {!l && !err && <div style={{ textAlign: 'center', color: C.sub, padding: 20 }}>⏳</div>}
        {l && !l.length && <div style={{ textAlign: 'center', color: C.sub, padding: '36px 12px', fontSize: 14.5 }}>अभी कोई संदेश नहीं।<br />पहला संदेश आप भेजें 👇</div>}
        {(l || []).map((m, i) => { const mine = m.sender === me.name, dd = dayOf(m.createdAt), nd = dd !== prev; prev = dd; const same = !nd && l[i - 1]?.sender === m.sender, rx = Object.entries(m.reactions || {}).filter(x => x[1]?.length), rd = (m.readBy || []).length; return (
          <div key={m._id}>
            {nd && <div style={{ textAlign: 'center', margin: '8px 0' }}><span style={{ background: '#fff', borderRadius: 9, padding: '3px 10px', fontSize: 12, fontWeight: 800, color: C.sub }}>{dayT(dd)}</span></div>}
            <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginTop: same ? 3 : 9 }}>
              <div style={{ maxWidth: '82%', background: mine ? '#ddd6fe' : '#fff', borderRadius: mine ? '14px 4px 14px 14px' : '4px 14px 14px 14px', padding: '7px 10px', opacity: m.wait ? .65 : 1, border: m.fail ? `1px solid ${BAD}` : 'none', minWidth: 74 }}>
                {r.ids && !mine && !same && <div style={{ fontSize: 12.5, fontWeight: 900, color: P }}>{nm(m.sender)}</div>}
                {m.forwarded && <div style={{ ...small, fontSize: 11.5 }}>➡️ आगे भेजा</div>}
                {m.replyTo?.id && <div style={{ borderLeft: `3px solid ${P}`, background: 'rgba(255,255,255,.6)', borderRadius: 6, padding: '4px 8px', fontSize: 12.5, marginBottom: 4, overflowWrap: 'anywhere' }}><b>{nm(m.replyTo.sender)}</b><br />{m.replyTo.text || KIND[m.replyTo.fileType]}</div>}
                <div role={m.deleted || m.wait || m.fail ? undefined : 'button'} tabIndex={m.deleted ? undefined : 0} aria-label={m.deleted ? undefined : `${nm(m.sender)}: ${brief(m)}. विकल्प खोलें`} onKeyDown={e => e.key === 'Enter' && e.target === e.currentTarget && !m.deleted && setMenu(m)} onClick={() => !m.deleted && !m.wait && !m.fail && setMenu(m)} style={{ cursor: m.deleted ? 'default' : 'pointer' }}>
                  {m.deleted ? <i style={{ color: C.sub, fontSize: 13.5 }}>🚫 यह संदेश हटा दिया गया</i> : <>
                    {m.fileType === 'image' && <button type="button" onClick={e => { e.stopPropagation(); if (!m.wait) show(m); }} aria-label="फ़ोटो खोलें" style={{ border: 'none', padding: 0, background: '#e2e8f0', borderRadius: 10, cursor: 'pointer', display: 'block', minWidth: 130, minHeight: 90, overflow: 'hidden' }}>{m.thumb ? <img src={m.thumb} alt="" style={{ display: 'block', width: 210, maxWidth: '100%' }} /> : <span style={{ display: 'grid', placeItems: 'center', height: 90, fontWeight: 800, fontSize: 13.5, color: C.ink }}>📷 फ़ोटो देखें</span>}</button>}
                    {(m.fileType === 'audio' || m.fileType === 'video') && <Voice m={m} fail={setErr} />}
                    {m.fileType === 'document' && <button type="button" onClick={e => { e.stopPropagation(); if (!m.wait) show(m); }} style={{ ...act, textAlign: 'left', overflowWrap: 'anywhere', whiteSpace: 'normal' }}>📄 {m.fileName || 'फ़ाइल'}<span style={{ display: 'block', ...small, fontSize: 11.5 }}>{m.fileSize ? `${Math.max(1, Math.round(m.fileSize / 1024))} KB · ` : ''}दबाकर उतारें</span></button>}
                    {m.fileType === 'location' && m.location?.lat && <a href={`https://maps.google.com/?q=${m.location.lat},${m.location.lng}`} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} style={{ ...act, display: 'inline-block', textDecoration: 'none' }}>📍 नक़्शे पर देखें</a>}
                    {m.text && <div style={{ fontSize: 15, lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.text}</div>}
                  </>}
                </div>
                <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end', alignItems: 'center', fontSize: 11, color: C.sub, marginTop: 1 }}>{(m.starredBy || []).includes(me.name) && '⭐'}{m.edited && !m.deleted && 'सुधारा'}<span>{clock(m.createdAt)}</span>{mine && !m.deleted && (m.wait ? '⏳' : m.fail ? '⚠️' : <b style={{ color: rd ? '#2563eb' : C.sub }} title={rd ? `${(m.readBy || []).map(nm).join(', ')} ने पढ़ा` : 'पहुँच गया'} aria-label={rd ? 'पढ़ लिया' : 'भेज दिया'}>{rd ? '✓✓' : '✓'}</b>)}</div>
                {m.fail && <button type="button" onClick={() => again(m)} style={{ ...act, padding: '4px 9px', color: BAD, fontSize: 12.5, whiteSpace: 'normal', textAlign: 'left' }}>🔄 नहीं गया: {m.fail} फिर भेजें</button>}
                {rx.length > 0 && !m.deleted && <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>{rx.map(([e, w]) => <button key={e} type="button" onClick={() => emo(m, e)} title={w.map(nm).join(', ')} aria-label={`${e} ${w.map(nm).join(', ')}`} style={{ border: `1px solid ${w.includes(me.name) ? P : C.line}`, background: '#fff', borderRadius: 11, padding: '1px 7px', fontSize: 12.5, cursor: 'pointer' }}>{e}{w.length > 1 ? ` ${w.length}` : ''}</button>)}</div>}
              </div>
            </div>
          </div>); })}
        <span ref={end} />
      </div>
      {idle && <button type="button" onClick={() => { last.current = Date.now(); setIdle(false); pull(); }} style={{ border: 'none', background: '#fef3c7', padding: 9, fontWeight: 800, cursor: 'pointer', color: C.ink }}>⏸️ 10 मिनट से चुप्पी, दबाकर ताज़ा करें</button>}
      <footer style={{ background: '#fff', borderTop: `1px solid ${C.line}`, padding: '8px 9px calc(8px + env(safe-area-inset-bottom, 0px))' }}>
        {err && <div role="alert" style={{ color: '#b91c1c', fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>⚠️ {err} <button type="button" onClick={() => setErr('')} aria-label="बंद करें" style={{ border: 'none', background: 'none', cursor: 'pointer' }}>✕</button></div>}{busy && <div role="status" style={{ ...small, marginBottom: 6 }}>{busy}</div>}
        {(reply || edit) && <div style={{ display: 'flex', gap: 8, alignItems: 'center', borderLeft: `3px solid ${P}`, background: C.soft, borderRadius: 7, padding: '5px 9px', marginBottom: 6, fontSize: 13 }}><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b>{edit ? '✏️ सुधार रहे हैं' : `↩️ ${nm(reply.sender)}`}</b> {brief(edit || reply)}</span><button type="button" onClick={() => { if (edit) setText(''); setReply(null); setEdit(null); }} aria-label="रहने दें" style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 15 }}>✕</button></div>}
        {rec ? <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ flex: 1, color: BAD }}>🔴 {Math.floor(rec / 60)}:{String(rec % 60).padStart(2, '0')} बोलिए…</b><button type="button" onClick={() => { mr.current.drop = true; mr.current.stop(); }} style={act}>✕ रद्द</button><button type="button" onClick={talk} style={{ ...btn(P), padding: '11px 16px' }}>➤ भेजें</button></div>
          : <div style={{ display: 'flex', gap: 7, alignItems: 'flex-end' }}>
            <button type="button" onClick={() => setAtt(true)} aria-label="फ़ोटो, फ़ाइल या जगह लगाएँ" style={{ ...act, padding: '11px 11px' }}>📎</button>
            <textarea ref={inp} value={text} rows={Math.min(4, text.split('\n').length)} onChange={e => { setText(e.target.value); last.current = Date.now(); }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && wide) { e.preventDefault(); send(); } }} placeholder="संदेश लिखें" aria-label="संदेश लिखें" style={{ ...fld, marginTop: 0, flex: 1, resize: 'none', minHeight: 44, lineHeight: 1.4 }} />
            {text.trim() ? <button type="button" onClick={() => send()} aria-label="भेजें" style={{ ...btn(P), padding: '11px 15px', fontSize: 16 }}>➤</button> : <button type="button" onClick={talk} aria-label="आवाज़ रिकॉर्ड करें" style={{ ...btn(P), padding: '11px 14px', fontSize: 16 }}>🎤</button>}</div>}
      </footer>

      {att && <BottomSheet title="क्या भेजना है" close={() => setAtt(false)}><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {[['📷 कैमरा', <input key="c" type="file" accept="image/*" capture="environment" hidden onChange={e => pickFile(e, true)} />], ['🖼️ गैलरी से फ़ोटो', <input key="g" type="file" accept="image/*" hidden onChange={e => pickFile(e, true)} />], ['📄 फ़ाइल (4 MB तक)', <input key="f" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,image/*" hidden onChange={pickFile} />]].map(([t, i]) => <label key={t} style={{ ...act, padding: 15, textAlign: 'center', fontSize: 14.5 }}>{t}{i}</label>)}
        <button type="button" onClick={place} style={{ ...act, padding: 15, fontSize: 14.5 }}>📍 मेरी जगह</button></div></BottomSheet>}
      {menu && <BottomSheet title={nm(menu.sender)} close={() => setMenu(null)}>
        <div style={{ ...small, fontSize: 14, marginBottom: 10, overflowWrap: 'anywhere', maxHeight: 90, overflow: 'hidden' }}>{brief(menu)}</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>{EMO.map(e => <button key={e} type="button" onClick={() => emo(menu, e)} aria-label={`निशान ${e}`} style={{ ...act, flex: 1, fontSize: 21, padding: '8px 0', borderColor: menu.reactions?.[e]?.includes(me.name) ? P : C.line }}>{e}</button>)}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" onClick={() => { setReply(menu); setEdit(null); setMenu(null); setTimeout(() => inp.current?.focus(), 60); }} style={big}>↩️ जवाब दें</button><button type="button" onClick={() => { setFwd(menu); setMenu(null); }} style={big}>➡️ आगे भेजें</button><button type="button" onClick={() => star(menu)} style={big}>⭐ {(menu.starredBy || []).includes(me.name) ? 'तारा हटाएँ' : 'तारा लगाएँ'}</button>
          {menu.text && <button type="button" onClick={() => { navigator.clipboard?.writeText(menu.text).catch(() => {}); setMenu(null); }} style={big}>📋 कॉपी</button>}
          {menu.sender === me.name && menu.text && !menu.forwarded && <button type="button" onClick={() => { setEdit(menu); setReply(null); setText(menu.text); setMenu(null); setTimeout(() => inp.current?.focus(), 60); }} style={big}>✏️ सुधारें</button>}
          {(menu.sender === me.name || me.owner) && <button type="button" onClick={() => del(menu)} style={{ ...big, color: BAD }}>🗑️ हटाएँ</button>}</div>
        {menu.sender === me.name && r.ids && <div style={{ ...small, marginTop: 10 }}>{(menu.readBy || []).length ? `पढ़ा: ${menu.readBy.map(nm).join(', ')}` : 'अभी किसी ने नहीं पढ़ा'}</div>}
      </BottomSheet>}
      {fwd && <BottomSheet title="➡️ किसे भेजें" close={() => setFwd(null)}>{all.filter(x => x.room !== r.room).map(x => <button key={x.room} type="button" onClick={async () => { const m = fwd; setFwd(null); try { await apiPost(R(x.room), { from: m._id, cid: newId() }); setBusy(`✅ ${x.ids ? x.name : nm(x.name)} को भेज दिया`); setTimeout(() => live.current && setBusy(''), 2500); } catch (e) { setErr(e.message); } }} style={{ ...big, display: 'block', width: '100%', textAlign: 'left', marginBottom: 6 }}>{x.ids ? x.name : `👤 ${nm(x.name)}`}</button>)}</BottomSheet>}
      {pic && <div role="dialog" aria-label="फ़ोटो" onClick={() => setPic(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.93)', zIndex: 210, display: 'grid', placeItems: 'center', padding: 10 }}>{pic.src || pic.t ? <img src={pic.src || pic.t} alt="" style={{ maxWidth: '100%', maxHeight: '88vh', objectFit: 'contain', filter: pic.src ? 'none' : 'blur(6px)' }} /> : <span style={{ color: '#fff' }}>⏳</span>}<div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 8 }}>{pic.src && <button type="button" onClick={async e => { e.stopPropagation(); saveFile(await toFile(pic.src, `Photo_${Date.now()}.jpg`)); }} style={act}>⬇️</button>}<button type="button" aria-label="बंद करें" style={act}>✕</button></div></div>}
    </div>
  );
}
const big = { ...act, padding: '12px 10px', fontSize: 14.5 };

function Voice({ m, fail }) {
  const [src, setSrc] = useState(''), [w, setW] = useState(false), T = m.fileType === 'video' ? 'video' : 'audio', t = m.duration ? `${Math.floor(m.duration / 60)}:${String(m.duration % 60).padStart(2, '0')}` : '';
  if (src) return <T src={src} controls autoPlay playsInline onClick={e => e.stopPropagation()} style={{ width: 230, maxWidth: '100%', display: 'block' }} />;
  return <button type="button" disabled={w || !!m.wait} onClick={async e => { e.stopPropagation(); setW(true); try { setSrc((await fileOf(m._id)).data); } catch (x) { fail(x.message); } setW(false); }} style={{ ...act, minWidth: 120 }}>{w ? '⏳' : '▶️'} {T === 'video' ? 'वीडियो' : 'आवाज़'} {t}</button>;
}

/** 👥 ग्रुप में कौन — मालिक */
function Members({ g, groups, pick, people, close, done }) {
  const staff = people.filter(p => p.id !== 'admin-1'), [ids, setIds] = useState(g.ids), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { setIds(g.ids); }, [g]);
  const save = async () => { if (!ids.length) return setErr('कम से कम एक व्यक्ति चुनें।'); setBusy(true); setErr(''); try { await apiPut(`/api/messages/groups/${g.id}`, { ids: ids.length === staff.length && g.id !== 'manager' ? [] : ids }); done(); } catch (e) { setErr(e.message); setBusy(false); } return undefined; };
  return (
    <BottomSheet title="👥 ग्रुप में कौन" close={close}>
      {groups && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{groups.map(x => <button key={x.id} type="button" aria-pressed={x.id === g.id} onClick={() => pick(x)} style={{ ...chip(x.id === g.id), padding: '7px 10px' }}>{x.name}</button>)}</div>}
      {!groups && <b>{g.name}</b>}<div style={{ ...small, margin: '4px 0 8px' }}>जो इसमें नहीं हैं, उन्हें इस ग्रुप के संदेश नहीं दिखेंगे और सूचना भी नहीं जाएगी।</div>
      <div style={{ border: `1px solid ${C.line}`, borderRadius: 11, marginBottom: 12 }}>{staff.map((s, i) => { const on = ids.includes(s.id); return <label key={s.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 11px', borderTop: i ? `1px solid ${C.line}` : 'none', cursor: 'pointer' }}><input type="checkbox" checked={on} onChange={() => setIds(on ? ids.filter(x => x !== s.id) : [...ids, s.id])} style={{ width: 20, height: 20, accentColor: P }} /><b style={{ fontSize: 14.5 }}>{s.name}</b><span style={small}>{s.pos}</span></label>; })}</div>
      <Err>{err}</Err><button type="button" onClick={save} disabled={busy} style={{ ...btn(GOOD), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button>
    </BottomSheet>
  );
}

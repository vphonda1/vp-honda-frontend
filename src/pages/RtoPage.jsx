// ════════════════════════════════════════════════════════════════════════════
// RtoPage.jsx — 🚗 RTO बाक़ी 🆕   (route: /rto)
// नियम: insurance की तारीख़ + 7 दिन = आख़िरी दिन (उसके बाद पेनल्टी). 🆕 बीमा हुआ ही नहीं → पेनल्टी नहीं, "बीमा बाक़ी";
//       3वें दिन से रोज़ याद — "अभी X दिन बाक़ी". डेटा: Excel की "RTO" sheet
//       (📥 इंपोर्ट केंद्र) + यहाँ "✅ RTO हो गया".
// ════════════════════════════════════════════════════════════════════════════
import { b3, pageBg, cardLook, fldLook } from '../utils/ui3d';      // 🆕 3D बटन
import { isOwner } from '../utils/owner';      // 🆕 👑 बदलना और हटाना सिर्फ़ मालिक
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', bg: '#f1f5f9', red: '#DC0000', green: '#16a34a', amber: '#b45309', blue: '#2563eb', navy: '#1e1b4b' };
const btn = (bg, fg = '#fff', bd) => ({ ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, textDecoration: 'none' });
const fld = { ...fldLook, padding: '8px 10px', fontSize: 14, color: C.ink, boxSizing: 'border-box' };
const card = { ...cardLook, padding: 12, marginBottom: 10 };
const MON = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
const fmtD = s => (s ? `${Number(s.slice(8, 10))} ${MON[Number(s.slice(5, 7)) - 1]} ${s.slice(2, 4)}` : '—');
const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const STAGE = {
  penalty: { bg: '#fee2e2', fg: '#b91c1c', icon: '🚨' },
  last:    { bg: '#ffedd5', fg: '#c2410c', icon: '⏰' },
  due:     { bg: '#fef9c3', fg: '#854d0e', icon: '🚗' },
  wait:    { bg: '#eff6ff', fg: '#1e40af', icon: '🕐' },
  noins:   { bg: '#fee2e2', fg: '#b91c1c', icon: '🛡️' },
  done:    { bg: '#dcfce7', fg: '#166534', icon: '✅' },
};

async function jfetch(path, opts) {
  const r = await fetch(api(path), { headers: { 'Content-Type': 'application/json' }, ...opts });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || (r.status === 404 ? 'Render पर नया backend (routes/rto.js) deploy करें।' : `गड़बड़ी (${r.status})`));
  return d;
}

export default function RtoPage({ user }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [err, setErr] = useState('');
  const [doneFor, setDoneFor] = useState(null);

  const load = useCallback(async () => {
    setErr('');
    try { setData(await jfetch(`/api/rto?status=${all ? 'all' : 'pending'}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`)); }
    catch (e) { setErr(e.message); }
  }, [all, q]);
  useEffect(() => { const t = setTimeout(load, q ? 350 : 0); return () => clearTimeout(t); }, [load, q]);
  useFresh(load);

  const c = data?.counts;
  return (
    <div style={{ minHeight: '100vh', background: pageBg('#7c3aed'), color: C.ink, padding: '14px 12px 170px' }}>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: '12px 68px 12px 14px', marginBottom: 10 }}>
          <div style={{ fontSize: 19, fontWeight: 900 }}>🚗 RTO बाक़ी</div>
          <div style={{ fontSize: 12, opacity: .9 }}>Insurance से 7 दिन में RTO — उसके बाद पेनल्टी · 3वें दिन से रोज़ याद</div>
        </div>

        {c && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 8, marginBottom: 10, marginRight: 52 }}>
            {[['🚨 पेनल्टी लग रही', c.penalty, C.red], ['🛡️ बीमा नहीं हुआ', c.noins ?? 0, C.amber], ['🚗 इसी हफ़्ते करना', c.due, C.amber], ['⏳ कुल बाक़ी', c.pending, C.blue], ['📋 कुल रिकॉर्ड', c.total, C.sub]].map(([l, v, col]) => (
              <div key={l} style={{ ...card, marginBottom: 0, borderTop: `4px solid ${col}` }}>
                <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 800 }}>{l}</div>
                <div style={{ fontSize: 22, fontWeight: 900, color: col }}>{v}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ ...card, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 नाम / S No / गाड़ी नंबर / मोबाइल" style={{ ...fld, flex: 1, minWidth: 180 }} aria-label="खोजें" />
          <label style={{ fontSize: 13, display: 'flex', gap: 5, alignItems: 'center' }}><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /> हो चुके भी दिखाएँ</label>
          {user?.role === 'admin' && <button onClick={() => navigate('/data-import')} style={btn('#fff', C.blue, C.line)}>📥 Excel से अपडेट</button>}
        </div>

        {err && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>⚠️ {err}</div>}
        {!data ? (!err && <div style={{ textAlign: 'center', color: C.sub, padding: 30 }}>⏳ खुल रहा है…</div>) : data.list.length === 0 ? (
          <div style={card}>{c?.total ? '🎉 किसी का RTO बाक़ी नहीं।' : 'अभी कोई RTO रिकॉर्ड नहीं — मालिक "📥 इंपोर्ट केंद्र" से Excel (RTO sheet) डालें।'}</div>
        ) : data.list.map(r => <RtoCard key={r.id} r={r} onDone={() => setDoneFor(r)} onIns={() => setDoneFor({ ...r, ins: true })} reload={load} />)}
      </div>
      {doneFor && <DoneSheet r={doneFor} user={user} close={() => setDoneFor(null)} reload={load} />}
    </div>
  );
}

function RtoCard({ r, onDone, onIns, reload }) {
  const s = STAGE[r.stage] || STAGE.wait;
  const ph = String(r.phone || '').replace(/\D/g, '').slice(-10);
  const undo = async () => { if (window.confirm('इसे फिर से "बाक़ी" में डालें?')) { try { await jfetch(`/api/rto/${r.id}/undo`, { method: 'POST' }); reload(); } catch (e) { alert(e.message); } } };
  return (
    <div style={{ ...card, borderLeft: `5px solid ${s.fg}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 15 }}>{r.name}{r.father ? <span style={{ color: C.sub, fontWeight: 600, fontSize: 12.5 }}> s/o {r.father}</span> : ''}</div>
          <div style={{ fontSize: 12.5, color: C.sub }}>{r.model}{r.color ? ` · ${r.color}` : ''} · S No {r.sNo || '—'}{r.finance ? ` · ${r.finance}` : ''}</div>
        </div>
        <span style={{ background: s.bg, color: s.fg, borderRadius: 999, padding: '4px 11px', fontSize: 13, fontWeight: 900, alignSelf: 'flex-start', whiteSpace: 'nowrap' }}>
          {s.icon} {r.done ? (r.rtoDate ? `RTO ${fmtD(r.rtoDate)}` : `नंबर ${r.regNo}`) : r.msg || 'तारीख़ नहीं'}
        </span>
      </div>
      <div style={{ fontSize: 12.5, marginTop: 6 }}>
        {r.stage === 'noins' ? <>🛡️ <b style={{ color: s.fg }}>बीमा अभी नहीं हुआ</b>{r.saleDate ? <> · बिकी <b>{fmtD(r.saleDate)}</b>{r.sold > 0 ? ` (${r.sold} दिन पहले)` : ''}</> : ''}<div style={{ color: C.sub }}>बीमा होते ही उस दिन से RTO के 7 दिन गिने जाएँगे।</div></>
          : r.base ? <>🛡️ बीमा: <b>{fmtD(r.base)}</b>{r.deadline && !r.done ? <> · आख़िरी दिन: <b style={{ color: s.fg }}>{fmtD(r.deadline)}</b></> : ''}</>
          : null}
        {/^[A-Z]{2}/i.test(r.regNo || '') && !r.done ? <> · नंबर: {r.regNo}</> : ''}
        {r.doneInApp && <span style={{ color: C.sub }}> · ✔ app में दर्ज ({r.doneBy || '—'})</span>}
        {r.note && <div style={{ color: C.sub }}>📝 {r.note}</div>}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        {ph && <a href={`tel:${ph}`} style={btn('#fff', C.ink, C.line)}>📞 कॉल</a>}
        {ph && !r.done && <a href={`https://wa.me/91${ph}?text=${encodeURIComponent(r.stage === 'noins' ? `नमस्ते ${r.name} जी 🙏\nआपकी ${r.model} का बीमा अभी बाक़ी है। बीमे के बाद ही RTO (नंबर) होगा। आधार, PAN और नॉमिनी का नाम जल्दी भेज दें।\n— VP Honda, भोपाल` : `नमस्ते ${r.name} जी 🙏\nआपकी ${r.model} का RTO (registration) अभी बाक़ी है${r.deadline ? ` — आख़िरी तारीख़ ${fmtD(r.deadline)}` : ''}। कृपया ज़रूरी कागज़ात (आधार, फ़ोटो) लेकर शोरूम आएँ ताकि पेनल्टी न लगे।\n🏍️ वी.पी. होंडा, भोपाल · 📞 9713394738`)}`}
          target="_blank" rel="noreferrer" style={btn('#25D366')}>💬 ग्राहक को याद</a>}
        {r.stage === 'noins' ? <button onClick={onIns} style={btn(C.green)}>🛡️ बीमा हो गया</button> : !r.done && <button onClick={onDone} style={btn(C.green)}>✅ RTO हो गया</button>}
        {r.doneInApp && isOwner() && <button onClick={undo} style={btn('#fff', C.sub, C.line)}>↩️ ग़लती से</button>}
      </div>
    </div>
  );
}

function DoneSheet({ r, user, close, reload }) {
  const [date, setDate] = useState(istToday());
  const [regNo, setRegNo] = useState(/^[A-Z]{2}/i.test(r.regNo || '') ? r.regNo : '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true); setErr('');
    if (r.ins) { try { await jfetch(`/api/rto/${r.id}/insured`, { method: 'POST', body: JSON.stringify({ date }) }); reload(); close(); } catch (e) { setErr(e.message); } setBusy(false); return; }
    try { await jfetch(`/api/rto/${r.id}/done`, { method: 'POST', body: JSON.stringify({ date, regNo, note, by: user?.name || '' }) }); reload(); close(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={e => e.target === e.currentTarget && close()}>
      <div style={{ background: '#fff', width: '100%', maxWidth: 480, borderRadius: '18px 18px 0 0', padding: 16 }}>
        <b style={{ fontSize: 16 }}>{r.ins ? `🛡️ ${r.name} — बीमा हो गया` : `✅ ${r.name} — RTO हो गया`}</b>
        <label style={{ display: 'block', fontSize: 13, fontWeight: 800, marginTop: 10 }}>{r.ins ? 'बीमा किस तारीख़ को हुआ?' : 'RTO की तारीख़'}<input type="date" value={date} max={istToday()} onChange={e => setDate(e.target.value)} style={{ ...fld, width: '100%', marginTop: 3 }} /></label>
        {!r.ins && <><label style={{ display: 'block', fontSize: 13, fontWeight: 800, marginTop: 8 }}>गाड़ी नंबर (आ गया हो तो)<input value={regNo} onChange={e => setRegNo(e.target.value.toUpperCase())} placeholder="MP04XX1234" style={{ ...fld, width: '100%', marginTop: 3 }} /></label>
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="नोट (वैकल्पिक)" style={{ ...fld, width: '100%', marginTop: 8 }} /></>}
        <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>Excel में भी {r.ins ? '"Insu Date"' : '"Date of RTO"'} भर दें — अगले import में वही रहेगा।</div>
        {err && <div style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13, marginTop: 6 }}>⚠️ {err}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button onClick={close} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>रद्द</button>
          <button onClick={save} disabled={busy} style={{ ...btn(C.green), flex: 1.5 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
        </div>
      </div>
    </div>
  );
}

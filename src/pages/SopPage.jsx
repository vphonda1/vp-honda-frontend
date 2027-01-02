// ════════════════════════════════════════════════════════════════════════════
// SopPage.jsx — 📘 SOP व दैनिक रिपोर्ट 🆕   (route: /sop?tab=…)
//
// कर्मचारी:  📋 आज की रिपोर्ट (अपने पद का फॉर्म — Excel वाला ही, online) · 🆕 🎯 मेरा टारगेट, रिज़ल्ट (components/StaffMonth.jsx)
//            📖 मेरा SOP (व्यक्तिगत पत्रक + सबके नियम + "पढ़ लिया" घोषणा)
//            📅 कैलेंडर (बैठक हर सोमवार, स्टॉक मिलान अंतिम शनिवार)
//            🛠️ मैकेनिक रिपोर्ट (सिर्फ़ सर्विस मैनेजर — "सर्विस मैनेजर जाँच")
// मालिक:     👥 टीम का दिन · 🆕 🏆 स्टाफ़ का रिज़ल्ट (components/StaffResult.jsx) · 📅 लेखा-जोखा · 👑 मालिक मॉनिटरिंग · 🗓️ बैठक ·
//            📦 स्टॉक मिलान · ⚙️ पद व लक्ष्य   (components/SopOwner.jsx — सिर्फ़ मालिक के लिए load)
// ════════════════════════════════════════════════════════════════════════════
import { pageBg } from '../utils/ui3d';      // 🆕 🎨
import { useEffect, useState, useCallback, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getAssistSession } from '../utils/assistantSession';
import {
  ROLES, ROLE_KEYS, ROLE_SOP, GENERAL_SOP, DECLARATION, SOP_VERSION,
  todayIST, isMonday, lastSaturday, nextMonday, nextAudit, fmtDay, MONTHS_HI, ymd,
} from '../utils/sopData';
import { C, btn, fld, card, pill, tFetch, post, Msg, Loading, PinCard, ReportForm, ReportView } from '../components/SopCommon';

const SopOwner = lazy(() => import('../components/SopOwner')), StaffResult = lazy(() => import('../components/StaffResult')), MyMonth = lazy(() => import('../components/StaffMonth').then(m => ({ default: m.MyMonth })));      // 🆕 🏆 🎯

export default function SopPage({ user }) {
  const [sp, setSp] = useSearchParams();
  const [me, setMe] = useState(null);
  const [needPin, setNeedPin] = useState(!getAssistSession());
  const [err, setErr] = useState('');
  const isOwner = user?.role === 'admin';

  const load = useCallback(async () => {
    setErr('');
    if (!getAssistSession()) { setNeedPin(true); return; }
    try { setMe(await tFetch('/api/sop/me')); setNeedPin(false); }
    catch (e) { if (e.status === 401) setNeedPin(true); else setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const staffTabs = [['report', '📋 आज की रिपोर्ट'], ['month', '🎯 मेरा टारगेट, रिज़ल्ट'], ['sop', '📖 मेरा SOP'], ['calendar', '📅 कैलेंडर'], ...(me?.role === 'service' ? [['mech', '🛠️ मैकेनिक रिपोर्ट']] : [])];
  const ownerTabs = [['team', '👥 टीम का दिन'], ['result', '🏆 स्टाफ़ का रिज़ल्ट'], ['ledger', '📅 लेखा-जोखा'], ['owner', '👑 मालिक मॉनिटरिंग'], ['meeting', '🗓️ साप्ताहिक बैठक'],
    ['audit', '📦 स्टॉक मिलान'], ['mech', '🛠️ मैकेनिक'], ['sop', '📖 SOP'], ['calendar', '📅 कैलेंडर'], ['settings', '⚙️ पद व लक्ष्य']];
  const tabs = isOwner ? ownerTabs : staffTabs;
  const tab = tabs.some(t => t[0] === sp.get('tab')) ? sp.get('tab') : tabs[0][0];
  const setTab = (t) => setSp(p => { const n = new URLSearchParams(p); n.set('tab', t); return n; }, { replace: true });

  return (
    <div style={{ minHeight: '100vh', background: pageBg('#2563eb'), color: C.ink, padding: '14px 12px 110px' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: '12px 14px', marginBottom: 10 }}>
          <div style={{ fontSize: 19, fontWeight: 900 }}>📘 SOP व दैनिक रिपोर्ट</div>
          <div style={{ fontSize: 12, opacity: .9 }}>
            VP Honda SOP संस्करण {SOP_VERSION}
            {me && !isOwner && (me.role ? ` · आपका पद: ${ROLES[me.role]?.icon} ${ROLES[me.role]?.full}` : ' · पद अभी तय नहीं')}
            {isOwner && ' · मालिक'}
          </div>
        </div>

        {needPin ? <PinCard user={user} onDone={load} /> : (
          <>
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 6, marginRight: 52 }}>
              {tabs.map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} style={{ ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink, tab === k ? C.red : C.line), whiteSpace: 'nowrap', padding: '7px 11px', fontSize: 12.5 }}>{l}</button>
              ))}
            </div>
            <Msg m={err && '⚠️ ' + err} />
            {!me ? (!err && <Loading />) : (
              <>
                {tab === 'report' && !isOwner && <StaffReport me={me} />}
                {tab === 'month' && !isOwner && <Suspense fallback={<Loading />}><MyMonth /></Suspense>}
                {tab === 'result' && isOwner && <Suspense fallback={<Loading />}><StaffResult /></Suspense>}
                {tab === 'sop' && <SopRead me={me} isOwner={isOwner} reload={load} />}
                {tab === 'calendar' && <SopCalendar />}
                {tab === 'mech' && <MechReports me={me} />}
                {isOwner && !['sop', 'calendar', 'mech', 'result'].includes(tab) && (
                  <Suspense fallback={<Loading />}><SopOwner tab={tab} me={me} /></Suspense>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📋 कर्मचारी — आज की रिपोर्ट
// ════════════════════════════════════════════════════════════════════════════
export function StaffReport({ me }) {
  const [pick, setPick] = useState(() => { try { return localStorage.getItem('vpSopForm') || ''; } catch { return ''; } });
  const formKey = me.role || pick;
  if (!formKey) {
    return (
      <div style={card}>
        <div style={{ fontWeight: 900, fontSize: 15 }}>आपका SOP पद अभी तय नहीं है</div>
        <div style={{ fontSize: 13, color: C.sub, margin: '4px 0 10px' }}>मालिक "⚙️ पद व लक्ष्य" में तय करेंगे। तब तक अपना फॉर्म चुनें:</div>
        <div style={{ display: 'grid', gap: 6 }}>
          {ROLE_KEYS.map(k => (
            <button key={k} onClick={() => { setPick(k); try { localStorage.setItem('vpSopForm', k); } catch { /* ignore */ } }}
              style={{ ...btn('#fff', C.ink, C.line), justifyContent: 'flex-start' }}>{ROLES[k].icon} {ROLES[k].full}</button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <>
      {!me.ack && (
        <div style={{ ...card, background: '#eff6ff', borderColor: '#bfdbfe', fontSize: 13 }}>
          📖 आपने अभी SOP पढ़कर "पढ़ लिया" नहीं दबाया — ऊपर "मेरा SOP" खोलें।
        </div>
      )}
      <ReportForm formKey={formKey} me={me} targets={me.targets} />
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📖 SOP पढ़ना
// ════════════════════════════════════════════════════════════════════════════
const PDF = { sales: 'SOP_1_Sales_Manager.pdf', reception: 'SOP_2_Receptionist.pdf', service: 'SOP_3_Service_Manager.pdf', parts: 'SOP_4_Parts_Manager.pdf', mechanic: 'SOP_5_Mechanic.pdf' };

function SopRead({ me, isOwner, reload }) {
  const [role, setRole] = useState(me.role && ROLES[me.role] ? me.role : 'sales');
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const secs = ROLE_SOP[role] || [];
  const ack = async () => {
    setBusy(true);
    try { await post('/api/sop/ack', { version: SOP_VERSION }); setMsg('✅ धन्यवाद — मालिक को दिख जाएगा कि आपने SOP पढ़ लिया।'); reload(); }
    catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  return (
    <>
      {(isOwner || !me.role) && (
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 8 }}>
          {ROLE_KEYS.map(k => (
            <button key={k} onClick={() => setRole(k)} style={{ ...btn(role === k ? ROLES[k].color : '#fff', role === k ? '#fff' : C.ink, role === k ? ROLES[k].color : C.line), padding: '6px 10px', fontSize: 12 }}>
              {ROLES[k].icon} {ROLES[k].label}
            </button>
          ))}
        </div>
      )}
      <div style={{ ...card, borderLeft: `5px solid ${ROLES[role].color}` }}>
        <div style={{ fontWeight: 900, fontSize: 16 }}>{ROLES[role].icon} व्यक्तिगत जिम्मेदारी पत्रक — {ROLES[role].full}</div>
        <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>हर काम का रिकॉर्ड रखें। पूर्ण SOP के नियम नीचे भी हैं।</div>
        {secs.map((s, i) => (
          <div key={i} style={{ marginTop: 8 }}>
            <div style={{ fontWeight: 900, fontSize: 14, color: ROLES[role].color }}>{i + 1}. {s.h}</div>
            {s.p && <div style={{ fontSize: 13.5, marginTop: 2 }}>{s.p}</div>}
            {s.b?.length > 0 && <ul style={{ margin: '3px 0 0', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.6 }}>{s.b.map((b, j) => <li key={j}>{b}</li>)}</ul>}
          </div>
        ))}
        <a href={`/sop/${PDF[role]}`} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 10, fontSize: 12.5, fontWeight: 800, color: C.blue }}>📄 यह पत्रक PDF में खोलें</a>
      </div>

      <div style={{ fontWeight: 900, fontSize: 15, margin: '14px 0 6px' }}>📚 सबके लिए नियम (पूर्ण SOP)</div>
      {GENERAL_SOP.map((s, i) => (
        <div key={i} style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <button onClick={() => setOpen(open === i ? null : i)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '11px 12px', fontWeight: 800, fontSize: 14, cursor: 'pointer', color: C.ink, display: 'flex', justifyContent: 'space-between' }}>
            <span>{s.h}</span><span>{open === i ? '▲' : '▼'}</span>
          </button>
          {open === i && (
            <div style={{ padding: '0 12px 12px', fontSize: 13.5, lineHeight: 1.6 }}>
              {s.b && <ul style={{ margin: 0, paddingLeft: 18 }}>{s.b.map((b, j) => <li key={j}>{b}</li>)}</ul>}
              {s.n && <ol style={{ margin: 0, paddingLeft: 20 }}>{s.n.map((b, j) => <li key={j}>{b}</li>)}</ol>}
              {s.table && (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <tbody>{s.table.map((r, j) => (
                    <tr key={j} style={{ borderTop: `1px solid ${C.line}` }}><td style={{ padding: '5px 4px', fontWeight: 700 }}>{r[0]}</td><td style={{ padding: '5px 4px', color: C.sub }}>{r[1]}</td></tr>
                  ))}</tbody>
                </table>
              )}
              {s.p && <p style={{ margin: '6px 0 0', color: C.sub }}>{s.p}</p>}
            </div>
          )}
        </div>
      ))}
      <a href="/sop/VP_Honda_SOP_5_Employees_v1.2.pdf" target="_blank" rel="noreferrer" style={{ display: 'block', margin: '6px 0 12px', fontSize: 12.5, fontWeight: 800, color: C.blue }}>📄 पूरी SOP (सभी 19 भाग) PDF में खोलें</a>

      {!isOwner && (
        <div style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <div style={{ fontWeight: 900, fontSize: 14 }}>✍️ कर्मचारी घोषणा</div>
          <div style={{ fontSize: 13, margin: '4px 0 8px' }}>{DECLARATION}</div>
          {me.ack
            ? <div style={{ fontWeight: 800, color: C.green, fontSize: 13 }}>✅ आपने {fmtDay(me.ack.date)} को स्वीकार किया (संस्करण {me.ack.version || SOP_VERSION})</div>
            : <button onClick={ack} disabled={busy} style={btn(C.green)}>{busy ? '⏳' : '✅ मैंने SOP पढ़ और समझ लिया'}</button>}
          <Msg m={msg} />
        </div>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📅 कैलेंडर — नीला = साप्ताहिक बैठक (सोमवार), नारंगी = मासिक स्टॉक मिलान (अंतिम शनिवार)
// ════════════════════════════════════════════════════════════════════════════
function SopCalendar() {
  const today = todayIST();
  const [done, setDone] = useState({ meetings: [], audits: [] });
  useEffect(() => { tFetch('/api/sop/calendar').then(setDone).catch(() => {}); }, []);
  const start = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1, 12);
  const months = Array.from({ length: 13 }, (_, i) => new Date(start.getFullYear(), start.getMonth() + i, 1, 12));
  const meet = new Set(done.meetings), aud = new Set(done.audits);
  return (
    <>
      <div style={{ ...card, display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 13.5 }}>
        <div>🔵 अगली बैठक: <b>{fmtDay(nextMonday(today))}</b> <span style={{ color: C.sub }}>(20–30 मिनट, सब + मालिक)</span></div>
        <div>🟠 अगला स्टॉक मिलान: <b>{fmtDay(nextAudit(today))}</b> <span style={{ color: C.sub }}>(पार्ट्स मैनेजर + मालिक)</span></div>
      </div>
      <div style={{ fontSize: 12, color: C.sub, margin: '0 0 8px' }}>छुट्टी हो तो अगले कार्य दिवस पर। ✓ = हो चुका (ऐप में दर्ज)।</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))', gap: 10 }}>
        {months.map(m => {
          const y = m.getFullYear(), mo = m.getMonth();
          const ls = lastSaturday(y, mo + 1);
          const first = (new Date(y, mo, 1).getDay() + 6) % 7;     // सोम = 0
          const days = new Date(y, mo + 1, 0).getDate();
          const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
          return (
            <div key={`${y}-${mo}`} style={{ ...card, marginBottom: 0 }}>
              <div style={{ fontWeight: 900, marginBottom: 6 }}>{MONTHS_HI[mo]} {y}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, fontSize: 12, textAlign: 'center' }}>
                {['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'].map(d => <div key={d} style={{ color: C.sub, fontWeight: 800 }}>{d}</div>)}
                {cells.map((d, i) => {
                  if (!d) return <div key={i} />;
                  const s = ymd(new Date(y, mo, d, 12));
                  const isMeet = isMonday(s), isAud = s === ls;
                  const ok = (isMeet && meet.has(s)) || (isAud && aud.has(s));
                  return (
                    <div key={i} title={isAud ? 'मासिक स्टॉक मिलान' : isMeet ? 'साप्ताहिक बैठक' : ''} style={{
                      padding: '4px 0', borderRadius: 6, fontWeight: isMeet || isAud ? 900 : 500,
                      background: isAud ? '#fed7aa' : isMeet ? '#bfdbfe' : 'transparent',
                      outline: s === today ? `2px solid ${C.red}` : 'none', color: s < today && !ok && (isMeet || isAud) ? C.sub : C.ink,
                    }}>{d}{ok ? '✓' : ''}</div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 🛠️ मैकेनिक रिपोर्ट — सर्विस मैनेजर (और मालिक) "सर्विस मैनेजर जाँच" लिखें
// ════════════════════════════════════════════════════════════════════════════
function MechReports({ me }) {
  const [date, setDate] = useState(me.today || todayIST());
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    setErr('');
    tFetch(`/api/sop/mechanics?date=${date}`).then(setData).catch(e => setErr(e.message));
  }, [date]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <b>🛠️ मैकेनिक दैनिक कार्य रिपोर्ट</b>
        <input type="date" value={date} max={me.today} onChange={e => setDate(e.target.value)} style={fld} aria-label="तारीख़" />
      </div>
      <Msg m={err && '⚠️ ' + err} />
      {!data ? (!err && <Loading />) : data.mechanics.length === 0 ? (
        <div style={card}>कोई मैकेनिक नहीं मिला — मालिक "⚙️ पद व लक्ष्य" में पद तय करें।</div>
      ) : data.mechanics.map(m => <MechCard key={m.id} m={m} reload={load} />)}
    </>
  );
}

function MechCard({ m, reload }) {
  const [note, setNote] = useState(m.report?.smCheck?.note || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const save = async () => {
    setBusy(true);
    try { await post(`/api/sop/smcheck/${m.report.id}`, { note }); setMsg('✅ जाँच दर्ज'); reload(); }
    catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  return (
    <div style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
        <b>🛠️ {m.name}</b>
        <span style={pill(m.report?.status === 'submitted' ? '#dcfce7' : m.report ? '#fef9c3' : '#fee2e2', m.report?.status === 'submitted' ? '#166534' : m.report ? '#854d0e' : '#b91c1c')}>
          {m.report?.status === 'submitted' ? '✅ जमा' : m.report ? '💾 अधूरी' : '❌ नहीं भरी'}
        </span>
      </div>
      {m.report && (
        <>
          <ReportView report={m.report} />
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="सर्विस मैनेजर जाँच — टिप्पणी" style={{ ...fld, flex: 1 }} />
            <button onClick={save} disabled={busy} style={btn(C.amber)}>{busy ? '⏳' : '✔ जाँचा'}</button>
          </div>
          {m.report.smCheck && <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>✔ {m.report.smCheck.by} · {new Date(m.report.smCheck.at).toLocaleString('hi-IN')}</div>}
          <Msg m={msg} />
        </>
      )}
    </div>
  );
}

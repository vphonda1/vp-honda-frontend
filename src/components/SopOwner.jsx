// ════════════════════════════════════════════════════════════════════════════
// SopOwner.jsx — SOP पेज के मालिक वाले हिस्से 🆕 (सिर्फ़ मालिक के लिए load होता है)
//   👥 टीम का दिन     — हर कर्मचारी: हाज़िरी · रिपोर्ट (लक्ष्य %) · चेकलिस्ट · काम · फ़ीडबैक · समीक्षा
//   📅 लेखा-जोखा      — एक कर्मचारी का पूरा महीना, दिन-ब-दिन + महीने का जोड़
//   👑 मालिक मॉनिटरिंग — Excel शीट 6, स्टाफ़ रिपोर्ट से अपने-आप भरी
//   🗓️ साप्ताहिक बैठक  — Excel शीट 8; एक्शन आइटम → रिमाइंडर में काम
//   📦 स्टॉक मिलान     — Excel शीट 7; बुक स्टॉक Parts से अपने-आप
//   ⚙️ पद व लक्ष्य     — किसका कौन-सा फॉर्म, दिन के लक्ष्य
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ROLES, ROLE_KEYS, FORMS, KEY_ITEMS, OWNER_DAY, MEETING_AGENDA,
  fillStats, pct, money, todayIST, addDaysYmd, fmtDay, isMonday, nextMonday, lastSaturday,
} from '../utils/sopData';
import { C, btn, fld, card, pill, tFetch, post, Msg, Loading, Stars, ReportForm, ReportView, SopPaper } from './SopCommon';
import { teamPaper } from '../utils/paperForms';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप
const PaperSheet = lazy(() => import('./PaperSheet')), BlankForms = lazy(() => import('./PaperSheet').then(m => ({ default: m.BlankForms })));      // 🆕 📄

export default function SopOwner({ tab, me }) {
  if (tab === 'team') return <TeamDay me={me} />;
  if (tab === 'ledger') return <Ledger me={me} />;
  if (tab === 'owner') return <OwnerDay me={me} />;
  if (tab === 'meeting') return <Meeting me={me} />;
  if (tab === 'audit') return <StockAudit me={me} />;
  if (tab === 'settings') return <Settings />;
  return null;
}

const hhmm = t => (t ? String(t).slice(0, 5) : '');
const itemLabel = (f, k) => FORMS[f]?.items.find(i => i.k === k)?.l || k;
const valTxt = (f, k, v) => {
  const it = FORMS[f]?.items.find(i => i.k === k);
  if (v === undefined || v === '' || v === null) return '—';
  return it?.t === 'money' ? money(v) : v;
};

function DateBar({ date, setDate, today, children }) {
  return (
    <div style={{ ...card, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      <button onClick={() => setDate(addDaysYmd(date, -1))} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 10px' }} aria-label="पिछला दिन">◀</button>
      <input type="date" value={date} max={today} onChange={e => e.target.value && setDate(e.target.value)} style={fld} aria-label="तारीख़" />
      <button onClick={() => date < today && setDate(addDaysYmd(date, 1))} disabled={date >= today} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 10px' }} aria-label="अगला दिन">▶</button>
      <b style={{ fontSize: 13.5 }}>{fmtDay(date)}{date === today ? ' (आज)' : ''}</b>
      {children}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 👥 टीम का दिन
// ════════════════════════════════════════════════════════════════════════════
function TeamDay({ me }) {
  const today = me.today || todayIST();
  const [sp] = useSearchParams(), asked = /^\d{4}-\d\d-\d\d$/.test(sp.get('date') || '') && sp.get('date') <= today ? sp.get('date') : today;      // 🆕 7 बजे की सूचना से उसी दिन का पन्ना खुले
  const [sheet, setSheet] = useState(sp.get('sheet') ? 'team' : '');
  const [date, setDate] = useState(asked);
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const make = useCallback(fs => teamPaper(d, fs), [d]);
  const load = useCallback(() => {
    setErr('');
    tFetch(`/api/sop/day?date=${date}`).then(setD).catch(e => setErr(e.message));
  }, [date]);
  useEffect(() => { setD(null); load(); }, [load]);
  useFresh(load);

  const team = d?.team || [];
  const present = team.filter(s => s.attendance?.in).length;
  const submitted = team.filter(s => s.reports.some(r => r.status === 'submitted')).length;
  const tasksAll = team.reduce((t, s) => t + s.tasks.length, 0);
  const tasksDone = team.reduce((t, s) => t + s.tasks.filter(x => x.status === 'completed').length, 0);

  return (
    <>
      <DateBar date={date} setDate={setDate} today={today}>
        {d?.meeting && <span style={pill('#dbeafe', C.blue)}>🗓️ बैठक दर्ज</span>}
        {isMonday(date) && !d?.meeting && <span style={pill('#fef9c3', '#854d0e')}>🔵 आज बैठक का दिन</span>}
      </DateBar>
      <Msg m={err && '⚠️ ' + err} />
      {!d ? (!err && <Loading />) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8, marginBottom: 10 }}>
            {[
              ['🕘 हाज़िर', `${present} / ${team.length}`, present === team.length ? C.green : C.amber],
              ['📋 रिपोर्ट जमा', `${submitted} / ${team.length}`, submitted === team.length ? C.green : C.red],
              ['✅ काम पूरे', `${tasksDone} / ${tasksAll}`, C.blue],
              ['👑 मालिक मॉनिटरिंग', d.ownerDay ? 'भरी ✓' : 'बाक़ी', d.ownerDay ? C.green : C.amber],
            ].map(([l, v, c]) => (
              <div key={l} style={{ ...card, marginBottom: 0, borderTop: `4px solid ${c}` }}>
                <div style={{ fontSize: 12, color: C.sub, fontWeight: 700 }}>{l}</div>
                <div style={{ fontSize: 20, fontWeight: 900, color: c }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <button type="button" onClick={() => setSheet('team')} style={{ ...btn(C.green), flex: 1.5, padding: 12 }}>📄 पूरी टीम एक पन्ने पर</button>
            <button type="button" onClick={() => setSheet('blank')} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>🖨️ ख़ाली फ़ॉर्म</button>
          </div>
          <Suspense fallback={null}>
            {sheet === 'team' && <PaperSheet title={`📄 टीम का दिन, ${fmtDay(d.date)}`} name={`VP_Honda_Team_${d.date}`} make={make} from={12} close={() => setSheet('')} />}
            {sheet === 'blank' && <BlankForms close={() => setSheet('')} />}
          </Suspense>
          {team.length === 0 && <div style={card}>स्टाफ़ सूची ख़ाली है।</div>}
          {team.map(s => <StaffDayCard key={s.id} s={s} date={date} me={me} targets={d.targets} reload={load} />)}
        </>
      )}
    </>
  );
}

function StaffDayCard({ s, date, me, targets, reload }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false), [paper, setPaper] = useState(false);
  const role = s.role;
  const rep = s.reports.find(r => r.formKey === role) || s.reports[0] || null;
  const fk = rep?.formKey || role;
  const tg = targets?.[fk] || {};
  const st = rep ? fillStats(fk, rep.data) : null;
  const a = s.attendance;
  const [rating, setRating] = useState(rep?.review?.rating || 0);
  const [note, setNote] = useState(rep?.review?.note || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { setRating(rep?.review?.rating || 0); setNote(rep?.review?.note || ''); }, [rep?.id, rep?.review?.at]);   // eslint-disable-line react-hooks/exhaustive-deps

  const review = async () => {
    setBusy(true); setMsg('');
    try { await post(`/api/sop/review/${rep.id}`, { rating, note }); setMsg('✅ समीक्षा सेव'); reload(); }
    catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  const helpTxt = rep ? ['owner_help', 'no_sale_reasons', 'pending_reason', 'remarks', 'parts_short', 'stock_diff', 'tools_issue']
    .map(k => rep.data?.items?.[k]?.v).filter(v => v && String(v).trim()) : [];

  return (
    <div style={{ ...card, borderLeft: `5px solid ${ROLES[role]?.color || C.line}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 15 }}>{ROLES[role]?.icon || '👤'} {s.name}</div>
          <div style={{ fontSize: 12, color: C.sub }}>{ROLES[role]?.full || `${s.position || ''} — SOP पद तय नहीं`}</div>
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {a?.in
            ? <span style={pill(a.late ? '#fef9c3' : '#dcfce7', a.late ? '#854d0e' : '#166534')}>🕘 {hhmm(a.in)}{a.out ? `–${hhmm(a.out)}` : ''}{a.hours ? ` · ${a.hours}घं` : ''}{a.late ? ' · देर' : ''}{a.gpsOk ? '' : ' · 📍?'}</span>
            : <span style={pill('#fee2e2', '#b91c1c')}>❌ हाज़िरी नहीं{a?.status && a.status !== 'Present' ? ` (${a.status})` : ''}</span>}
          <span style={pill(rep?.status === 'submitted' ? '#dcfce7' : rep ? '#fef9c3' : '#fee2e2', rep?.status === 'submitted' ? '#166534' : rep ? '#854d0e' : '#b91c1c')}>
            📋 {rep?.status === 'submitted' ? `जमा ${new Date(rep.submittedAt).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}` : rep ? 'अधूरी' : 'रिपोर्ट नहीं'}
          </span>
          {rep?.review && <span style={pill('#fffbeb', '#92400e')}>{'★'.repeat(rep.review.rating || 0) || '✔'} जाँची</span>}
        </div>
      </div>

      {/* मुख्य आँकड़े vs लक्ष्य */}
      {rep && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {(KEY_ITEMS[fk] || []).map(k => {
            const v = rep.data?.items?.[k]?.v;
            const p = pct(v, tg[k]);
            return (
              <div key={k} style={{ background: C.soft, borderRadius: 9, padding: '5px 9px', minWidth: 86 }}>
                <div style={{ fontSize: 10.5, color: C.sub, fontWeight: 700 }}>{itemLabel(fk, k)}</div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>{valTxt(fk, k, v)}
                  {tg[k] ? <span style={{ fontSize: 11, color: p >= 100 ? C.green : C.amber }}> /{FORMS[fk].items.find(i => i.k === k)?.t === 'money' ? money(tg[k]) : tg[k]}{p !== null ? ` ${p}%` : ''}</span> : null}
                </div>
              </div>
            );
          })}
          <div style={{ background: C.soft, borderRadius: 9, padding: '5px 9px' }}>
            <div style={{ fontSize: 10.5, color: C.sub, fontWeight: 700 }}>चेकलिस्ट</div>
            <div style={{ fontSize: 15, fontWeight: 900, color: st.checks === st.checksTotal ? C.green : C.amber }}>{st.checks}/{st.checksTotal}</div>
          </div>
        </div>
      )}
      {helpTxt.length > 0 && <div style={{ fontSize: 12.5, marginTop: 6, color: '#9a3412' }}>⚠️ {helpTxt.join(' · ')}</div>}
      {rep?.data?.extra?.work && <div style={{ fontSize: 12.5, marginTop: 4 }}>📝 {rep.data.extra.work}</div>}

      {/* काम और फ़ीडबैक */}
      {(s.tasks.length > 0 || s.feedback.length > 0) && (
        <div style={{ marginTop: 8, fontSize: 12.5 }}>
          {s.tasks.map(t => (
            <div key={t.id}>{t.status === 'completed' ? '✅' : '⏳'} {t.title}{t.last ? <span style={{ color: C.sub }}> — {t.last}</span> : ''}</div>
          ))}
          {s.feedback.map((f, i) => <div key={i} style={{ color: C.blue }}>💬 {f.text}</div>)}
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        {rep && <button onClick={() => setOpen(o => !o)} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 10px', fontSize: 12 }}>{open ? '▲ बंद' : '▼ पूरी रिपोर्ट + समीक्षा'}</button>}
        {rep && <button onClick={() => setPaper(true)} style={{ ...btn('#fff', C.blue, C.line), padding: '6px 10px', fontSize: 12 }}>📤 PDF</button>}{paper && <SopPaper formKey={fk} report={rep} name={s.name} targets={tg} close={() => setPaper(false)} />}
        {(role || rep) && <button onClick={() => setEdit(e => !e)} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 10px', fontSize: 12 }}>✏️ {rep ? 'बदलें' : 'उसकी ओर से भरें'}</button>}
        <button onClick={() => navigate(`/sop?tab=ledger&staff=${encodeURIComponent(s.id)}`)} style={{ ...btn('#fff', C.blue, C.line), padding: '6px 10px', fontSize: 12 }}>📅 महीने का लेखा-जोखा</button>
        <button onClick={() => navigate(`/sop?tab=result&staff=${encodeURIComponent(s.id)}&m=${date.slice(0, 7)}`)} style={{ ...btn('#fff', '#7e22ce', C.line), padding: '6px 10px', fontSize: 12 }}>🏆 महीने का रिज़ल्ट</button>
      </div>

      {open && rep && (
        <div style={{ marginTop: 8, borderTop: `1px solid ${C.line}`, paddingTop: 8 }}>
          <ReportView report={rep} targets={tg} />
          {rep.smCheck && <div style={{ fontSize: 12.5, marginTop: 6, color: C.amber }}>🔧 सर्विस मैनेजर जाँच ({rep.smCheck.by}): {rep.smCheck.note || '✔'}</div>}
          <div style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', marginTop: 8, marginBottom: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 13 }}>👑 मालिक/मैनेजर समीक्षा <Stars value={rating} onChange={setRating} /></div>
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input value={note} onChange={e => setNote(e.target.value)} placeholder="टिप्पणी / निर्देश" style={{ ...fld, flex: 1 }} />
              <button onClick={review} disabled={busy} style={btn(C.green)}>{busy ? '⏳' : '✔ सेव'}</button>
            </div>
            <Msg m={msg} />
          </div>
        </div>
      )}
      {edit && (role || rep) && (
        <div style={{ marginTop: 8, borderTop: `1px solid ${C.line}`, paddingTop: 8 }}>
          <ReportForm formKey={fk} me={me} staffId={s.id} date={date} targets={tg} compact onSaved={() => reload()} />
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📅 एक कर्मचारी का लेखा-जोखा (महीना)
// ════════════════════════════════════════════════════════════════════════════
function Ledger({ me }) {
  const today = me.today || todayIST();
  const params = new URLSearchParams(window.location.search);
  const [staff, setStaff] = useState([]);
  const [sid, setSid] = useState(params.get('staff') || '');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    tFetch('/api/sop/config').then(c => { setStaff(c.staff); if (!sid && c.staff[0]) setSid(c.staff[0].id); }).catch(e => setErr(e.message));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sid) return;
    setD(null); setErr('');
    tFetch(`/api/sop/ledger?staffId=${encodeURIComponent(sid)}&month=${month}`).then(setD).catch(e => setErr(e.message));
  }, [sid, month]);

  const fk = d?.staff?.role;
  const tg = (fk && d?.targets?.[fk]) || {};
  const sums = (fk && d?.totals?.sums?.[fk]?.items) || {};
  const nRep = (fk && d?.totals?.sums?.[fk]?.count) || 0;
  return (
    <>
      <div style={{ ...card, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={sid} onChange={e => setSid(e.target.value)} style={{ ...fld, flex: 1, minWidth: 160 }} aria-label="कर्मचारी">
          {staff.map(s => <option key={s.id} value={s.id}>{ROLES[s.role || s.guess]?.icon || '👤'} {s.name}</option>)}
        </select>
        <input type="month" value={month} max={today.slice(0, 7)} onChange={e => e.target.value && setMonth(e.target.value)} style={fld} aria-label="महीना" />
      </div>
      <Msg m={err && '⚠️ ' + err} />
      {!d ? (!err && sid && <Loading />) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8, marginBottom: 10 }}>
            {[['🕘 हाज़िर दिन', d.totals.present], ['⏰ देर', d.totals.late], ['⌛ कुल घंटे', d.totals.hours], ['📋 रिपोर्ट जमा', d.totals.reports],
              ['✅ काम पूरे', d.totals.tasksDone], ['⭐ औसत समीक्षा', d.totals.avgRating || '—']].map(([l, v]) => (
              <div key={l} style={{ ...card, marginBottom: 0 }}>
                <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 700 }}>{l}</div>
                <div style={{ fontSize: 19, fontWeight: 900 }}>{v}</div>
              </div>
            ))}
          </div>

          {fk && (
            <div style={card}>
              <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>{ROLES[fk].icon} महीने का जोड़ — {FORMS[fk].title}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {FORMS[fk].items.filter(i => i.t === 'num' || i.t === 'money').map(i => {
                  const goal = tg[i.k] ? tg[i.k] * nRep : 0;
                  const p = goal ? Math.round((sums[i.k] || 0) / goal * 100) : null;
                  return (
                    <div key={i.k} style={{ background: C.soft, borderRadius: 9, padding: '5px 9px' }}>
                      <div style={{ fontSize: 10.5, color: C.sub, fontWeight: 700 }}>{i.l}</div>
                      <div style={{ fontWeight: 900 }}>{i.t === 'money' ? money(sums[i.k] || 0) : sums[i.k] || 0}
                        {p !== null && <span style={{ fontSize: 11, color: p >= 100 ? C.green : C.amber }}> · लक्ष्य {p}%</span>}</div>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>लक्ष्य % = (महीने का जोड़) ÷ (दिन का लक्ष्य × जमा रिपोर्ट वाले दिन)</div>
            </div>
          )}

          <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 620 }}>
              <thead>
                <tr style={{ background: C.soft, color: C.sub }}>
                  {['दिन', 'हाज़िरी', 'रिपोर्ट', 'मुख्य आँकड़े', 'काम', 'समीक्षा'].map(h => <th key={h} style={{ textAlign: 'left', padding: '7px 8px' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {d.days.length === 0 && <tr><td colSpan={6} style={{ padding: 12, color: C.sub }}>इस महीने कोई रिकॉर्ड नहीं।</td></tr>}
                {d.days.map(day => {
                  const r = day.reports.find(x => x.formKey === fk) || day.reports[0];
                  const rk = r?.formKey;
                  return (
                    <tr key={day.date} style={{ borderTop: `1px solid ${C.line}`, verticalAlign: 'top' }}>
                      <td style={{ padding: '6px 8px', fontWeight: 800, whiteSpace: 'nowrap' }}>{fmtDay(day.date)}</td>
                      <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>
                        {day.attendance?.in ? <>{hhmm(day.attendance.in)}–{hhmm(day.attendance.out) || '…'}{day.attendance.late ? ' ⏰' : ''}<div style={{ color: C.sub }}>{day.attendance.hours || 0} घं</div></> : <span style={{ color: C.red }}>{day.attendance?.status || '—'}</span>}
                      </td>
                      <td style={{ padding: '6px 8px' }}>{r ? (r.status === 'submitted' ? '✅' : '💾') : '❌'}</td>
                      <td style={{ padding: '6px 8px' }}>
                        {r ? (KEY_ITEMS[rk] || []).map(k => `${itemLabel(rk, k).split(' ')[0]} ${valTxt(rk, k, r.data?.items?.[k]?.v)}`).join(' · ') : '—'}
                        {r?.data?.extra?.work && <div style={{ color: C.sub }}>📝 {r.data.extra.work}</div>}
                      </td>
                      <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{day.tasksDone}/{day.tasksDue || day.tasksDone}{day.feedback ? ` · 💬${day.feedback}` : ''}</td>
                      <td style={{ padding: '6px 8px', whiteSpace: 'nowrap', color: '#f59e0b' }}>{r?.review ? '★'.repeat(r.review.rating || 0) || '✔' : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 👑 मालिक एक-पेज दैनिक मॉनिटरिंग
// ════════════════════════════════════════════════════════════════════════════
function OwnerDay({ me }) {
  const today = me.today || todayIST();
  const [date, setDate] = useState(today);
  const [d, setD] = useState(null);
  const [v, setV] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    setD(null); setMsg('');
    tFetch(`/api/sop/owner-day?date=${date}`).then(x => { setD(x); setV(x.saved || {}); }).catch(e => setMsg('⚠️ ' + e.message));
  }, [date]);
  const set = (k, val) => setV(x => ({ ...x, [k]: val }));
  const save = async () => {
    setBusy(true); setMsg('');
    try { await post('/api/sop/owner-day', { date, data: v }); setMsg('✅ आज की मॉनिटरिंग सेव'); }
    catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  const sums = d?.auto?.sums || {};
  const auto = (f, k) => { const n = sums[f]?.items?.[k]; return n === undefined ? '—' : (FORMS[f]?.items.find(i => i.k === k)?.t === 'money' ? money(n) : n); };
  const T = (k, ph, rows = 1) => rows > 1
    ? <textarea value={v[k] || ''} rows={rows} onChange={e => set(k, e.target.value)} placeholder={ph} style={{ ...fld, width: '100%', resize: 'vertical' }} />
    : <input value={v[k] || ''} onChange={e => set(k, e.target.value)} placeholder={ph} style={{ ...fld, width: '100%' }} />;
  return (
    <>
      <DateBar date={date} setDate={setDate} today={today} />
      {!d ? <Loading /> : (
        <>
          <div style={{ fontSize: 12.5, color: C.sub, margin: '0 0 8px' }}>आँकड़े स्टाफ़ की आज की रिपोर्ट से अपने-आप ({d.auto.submitted} जमा) — टिप्पणी, वित्त और शिकायत आप भरें।</div>
          {OWNER_DAY.map(sec => (
            <div key={sec.k} style={card}>
              <div style={{ fontWeight: 900, fontSize: 14 }}>{sec.l}</div>
              {sec.auto && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '6px 0' }}>
                  {sec.auto.map(([f, k, l]) => (
                    <div key={k} style={{ background: C.soft, borderRadius: 9, padding: '5px 9px' }}>
                      <div style={{ fontSize: 10.5, color: C.sub, fontWeight: 700 }}>{l}</div>
                      <div style={{ fontWeight: 900 }}>{auto(f, k)}</div>
                    </div>
                  ))}
                </div>
              )}
              {sec.fields && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 6, margin: '6px 0' }}>
                  {sec.fields.map(([k, l]) => (
                    <label key={k} style={{ fontSize: 12, color: C.sub, fontWeight: 700 }}>{l}
                      <input type="number" inputMode="decimal" value={v[k] || ''} onChange={e => set(k, e.target.value)} style={{ ...fld, width: '100%', marginTop: 2 }} />
                    </label>
                  ))}
                </div>
              )}
              {T(`${sec.k}_note`, 'आज की स्थिति / टिप्पणी')}
            </div>
          ))}
          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14 }}>स्टाफ</div>
            <div style={{ fontSize: 14, margin: '4px 0 6px' }}>उपस्थित: <b>{d.auto.staff.present} / {d.auto.staff.total}</b> · अनुपस्थित: <b>{d.auto.staff.absent}</b> · देरी: <b>{d.auto.staff.late}</b></div>
            {T('staff_note', 'टिप्पणी')}
          </div>
          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>कल की प्राथमिकता</div>
            <div style={{ display: 'grid', gap: 6 }}>{T('p1', '1.')}{T('p2', '2.')}</div>
          </div>
          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>आज की कुल महत्वपूर्ण समस्या</div>
            {T('problem', '', 2)}
            <div style={{ fontWeight: 900, fontSize: 14, margin: '8px 0 6px' }}>मालिक/अधिकृत प्रमुख के निर्देश</div>
            {T('instructions', '', 2)}
          </div>
          <Msg m={msg} />
          <button onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%' }}>{busy ? '⏳' : '✅ सेव करें'}</button>
        </>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 🗓️ साप्ताहिक बैठक
// ════════════════════════════════════════════════════════════════════════════
const lastMonday = (s) => { let d = s; while (!isMonday(d)) d = addDaysYmd(d, -1); return d; };

function Meeting({ me }) {
  const today = me.today || todayIST();
  const [date, setDate] = useState(lastMonday(today));
  const [d, setD] = useState(null);
  const [staff, setStaff] = useState([]);
  const [att, setAtt] = useState([]);
  const [time, setTime] = useState('');
  const [points, setPoints] = useState({});
  const [actions, setActions] = useState([]);
  const [ownerNote, setOwnerNote] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [mk, setMk] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [hist, setHist] = useState([]);

  useEffect(() => {
    tFetch('/api/sop/config').then(c => setStaff(c.staff)).catch(() => {});
    tFetch('/api/sop/meetings').then(setHist).catch(() => {});
  }, []);
  useEffect(() => {
    setD(null); setMsg('');
    tFetch(`/api/sop/meeting?date=${date}`).then(x => {
      setD(x);
      const s = x.saved || {};
      setAtt(s.attendees || []); setTime(s.time || ''); setPoints(s.points || {});
      setActions(s.actions?.length ? s.actions : [{ text: '', who: '', whoName: '', due: '' }]);
      setOwnerNote(s.ownerNote || ''); setNextDate(s.nextDate || nextMonday(addDaysYmd(date, 1)));
    }).catch(e => setMsg('⚠️ ' + e.message));
  }, [date]);

  const setAct = (i, patch) => setActions(a => a.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = async () => {
    setBusy(true); setMsg('');
    try {
      const out = await post('/api/sop/meeting', { date, createTasks: mk, data: { attendees: att, time, points, actions, ownerNote, nextDate } });
      setActions(out.actions.length ? out.actions : [{ text: '', who: '', whoName: '', due: '' }]);
      setMsg(`✅ बैठक सेव${out.created ? ` · ${out.created} काम रिमाइंडर में बने (जिम्मेदार को popup में दिखेंगे)` : ''}`);
      tFetch('/api/sop/meetings').then(setHist).catch(() => {});
    } catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  const W = d?.week?.sums || {};
  const w = (f, k) => W[f]?.items?.[k] ?? 0;

  return (
    <>
      <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <b>🗓️ बैठक दिनांक</b>
        <input type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} style={fld} aria-label="बैठक दिनांक" />
        <input value={time} onChange={e => setTime(e.target.value)} placeholder="समय (जैसे 10:00)" style={{ ...fld, width: 130 }} aria-label="समय" />
        {!isMonday(date) && <span style={pill('#fef9c3', '#854d0e')}>सोमवार नहीं है</span>}
        <span style={{ fontSize: 12, color: C.sub }}>हर सोमवार · 20–30 मिनट</span>
      </div>
      {!d ? <Loading /> : (
        <>
          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>📊 पिछला सप्ताह ({fmtDay(d.week.from)} – {fmtDay(d.week.to)}) · {d.week.reports} रिपोर्ट से</div>
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div>🏍️ <b>सेल्स:</b> विजिटर {w('sales', 'visitors')} · लीड {w('sales', 'leads')} · टेस्ट ड्राइव {w('sales', 'test_drives')} · बुकिंग {w('sales', 'bookings')} · डिलीवरी {w('sales', 'deliveries')} · बिक्री {money(w('sales', 'sales_amount'))}</div>
              <div>📞 <b>कॉलिंग:</b> कॉल {w('reception', 'calls')} · संपर्क {w('reception', 'connected')} · विजिट तय {w('reception', 'visit_confirmed')} · सर्विस रिमाइंडर {w('reception', 'service_reminders')} · शिकायत फॉलोअप {w('reception', 'complaint_followups')}</div>
              <div>🔧 <b>सर्विस:</b> वाहन {w('service', 'received')} · डिलीवरी {w('service', 'delivered')} · रीवर्क {w('service', 'rework')} · नई शिकायत {w('service', 'new_complaints')} · बिलिंग {money(w('service', 'billing'))}</div>
              <div>📦 <b>पार्ट्स:</b> रिटेल {money(w('parts', 'retail_amount'))} · जारी {w('parts', 'issued')} · खराब/रिटर्न {w('parts', 'faulty')}</div>
              <div>🛠️ <b>मैकेनिक:</b> जॉब पूरे {w('mechanic', 'jobs_done')} · रीवर्क {w('mechanic', 'rework')}</div>
            </div>
          </div>

          {d.prev?.actions?.length > 0 && (
            <div style={card}>
              <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 4 }}>↩️ पिछली बैठक ({fmtDay(d.prev.date)}) के एक्शन आइटम</div>
              {d.prev.actions.map((a, i) => (
                <div key={i} style={{ fontSize: 13 }}>{a.status === 'completed' ? '✅' : '⏳'} {a.text} <span style={{ color: C.sub }}>— {a.whoName || '—'}{a.due ? `, ${fmtDay(a.due)}` : ''}</span></div>
              ))}
            </div>
          )}

          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>👥 उपस्थित</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {staff.map(s => (
                <label key={s.id} style={{ ...pill(att.includes(s.id) ? '#dcfce7' : C.soft, att.includes(s.id) ? '#166534' : C.ink), padding: '5px 10px', fontSize: 12.5, cursor: 'pointer' }}>
                  <input type="checkbox" checked={att.includes(s.id)} onChange={e => setAtt(a => e.target.checked ? [...a, s.id] : a.filter(x => x !== s.id))} style={{ marginRight: 4 }} />{s.name}
                </label>
              ))}
            </div>
          </div>

          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>📌 एजेंडा / चर्चा बिंदु</div>
            {MEETING_AGENDA.map((a, i) => (
              <div key={i} style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 13, fontWeight: 800 }}>{i + 1}. {a}</label>
                <textarea value={points[i + 1] || ''} rows={2} onChange={e => setPoints(p => ({ ...p, [i + 1]: e.target.value }))} style={{ ...fld, width: '100%', marginTop: 3, resize: 'vertical' }} />
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>✅ निर्णय / एक्शन आइटम (जिम्मेदार + डेडलाइन)</div>
            {actions.map((a, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 5, padding: '6px 0', borderTop: i ? `1px dashed ${C.line}` : 'none' }}>
                <input value={a.text} onChange={e => setAct(i, { text: e.target.value })} placeholder={`${i + 1}. एक्शन आइटम`} style={fld} />
                <div style={{ display: 'flex', gap: 5 }}>
                  <select value={a.who} onChange={e => setAct(i, { who: e.target.value, whoName: staff.find(s => s.id === e.target.value)?.name || '' })} style={{ ...fld, flex: 1 }} aria-label="जिम्मेदार">
                    <option value="">जिम्मेदार चुनें</option>
                    {staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <input type="date" value={a.due} onChange={e => setAct(i, { due: e.target.value })} style={fld} aria-label="पूरा करने की तारीख़" />
                  {a.taskId ? <span style={pill('#dbeafe', C.blue)}>📌 काम बना</span>
                    : <button onClick={() => setActions(x => x.filter((_, j) => j !== i))} style={{ ...btn('#fff', C.red, C.line), padding: '6px 9px' }} aria-label="हटाएँ">✕</button>}
                </div>
              </div>
            ))}
            {actions.length < 20 && <button onClick={() => setActions(a => [...a, { text: '', who: '', whoName: '', due: '' }])} style={{ ...btn('#fff', C.ink, C.line), marginTop: 6 }}>➕ और जोड़ें</button>}
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, marginTop: 8 }}>
              <input type="checkbox" checked={mk} onChange={e => setMk(e.target.checked)} /> सेव करते समय हर आइटम का काम रिमाइंडर में बनाएँ (जिम्मेदार के popup में दिखेगा)
            </label>
          </div>

          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 6 }}>मालिक के निर्देश / टिप्पणी</div>
            <textarea value={ownerNote} rows={3} onChange={e => setOwnerNote(e.target.value)} style={{ ...fld, width: '100%', resize: 'vertical' }} />
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, marginTop: 6 }}>अगली बैठक:
              <input type="date" value={nextDate} onChange={e => setNextDate(e.target.value)} style={fld} />
            </label>
          </div>
          <Msg m={msg} />
          <button onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%' }}>{busy ? '⏳' : '✅ बैठक सेव करें'}</button>

          {hist.length > 0 && (
            <div style={{ ...card, marginTop: 12 }}>
              <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 4 }}>📚 पिछली बैठकें</div>
              {hist.map(h => (
                <button key={h.date} onClick={() => setDate(h.date)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '5px 0', fontSize: 13, cursor: 'pointer', color: C.ink }}>
                  🗓️ {fmtDay(h.date)} · {h.attendees} उपस्थित · {h.actions} एक्शन आइटम
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📦 मासिक फिजिकल स्टॉक मिलान
// ════════════════════════════════════════════════════════════════════════════
function StockAudit({ me }) {
  const today = me.today || todayIST();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [d, setD] = useState(null);
  const [rows, setRows] = useState([]);
  const [date, setDate] = useState('');
  const [present, setPresent] = useState('');
  const [summary, setSummary] = useState('');
  const [q, setQ] = useState('');
  const [found, setFound] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const timer = useRef(null);

  useEffect(() => {
    setD(null); setMsg('');
    tFetch(`/api/sop/stock-audit?month=${month}`).then(x => {
      setD(x);
      const s = x.saved || {};
      setRows(s.rows || []); setPresent(s.present || 'पार्ट्स मैनेजर + मालिक'); setSummary(s.summary || '');
      setDate(s.date || lastSaturday(Number(month.slice(0, 4)), Number(month.slice(5, 7))));
    }).catch(e => setMsg('⚠️ ' + e.message));
  }, [month]);
  useEffect(() => {
    clearTimeout(timer.current);
    if (q.trim().length < 2) { setFound([]); return; }
    timer.current = setTimeout(() => tFetch(`/api/sop/parts?q=${encodeURIComponent(q.trim())}`).then(setFound).catch(() => setFound([])), 350);
    return () => clearTimeout(timer.current);
  }, [q]);

  const add = (p) => {
    if (rows.some(r => r.partNo && r.partNo === p.partNo)) { setMsg('⚠️ यह पार्ट पहले से सूची में है'); return; }
    setRows(r => [...r, { partNo: p.partNo, description: p.description, book: p.stock, physical: '', note: '' }]);
    setQ(''); setFound([]); setMsg('');
  };
  const setRow = (i, patch) => setRows(r => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const diffOf = r => (r.physical === '' || r.physical === null || r.physical === undefined ? null : Number(r.physical) - Number(r.book || 0));
  const totalDiff = rows.reduce((t, r) => t + (diffOf(r) || 0), 0);
  const mismatch = rows.filter(r => diffOf(r)).length;
  const save = async () => {
    setBusy(true); setMsg('');
    try { const o = await post('/api/sop/stock-audit', { month, data: { date, present, rows, summary } }); setMsg(`✅ ${o.rows} पार्ट्स का मिलान सेव`); }
    catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  return (
    <>
      <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <b>📦 महीना</b>
        <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} style={fld} aria-label="महीना" />
        <span>मिलान दिनांक</span>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} style={fld} aria-label="मिलान दिनांक" />
        <span style={{ fontSize: 12, color: C.sub }}>फिक्स: अंतिम शनिवार ({fmtDay(lastSaturday(Number(month.slice(0, 4)), Number(month.slice(5, 7))))})</span>
      </div>
      {!d ? <Loading /> : (
        <>
          <div style={card}>
            <label style={{ fontSize: 13, fontWeight: 800 }}>उपस्थित
              <input value={present} onChange={e => setPresent(e.target.value)} style={{ ...fld, width: '100%', marginTop: 3 }} />
            </label>
            <div style={{ position: 'relative', marginTop: 8 }}>
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 पार्ट नंबर / नाम लिखें — बुक स्टॉक अपने-आप आएगा" style={{ ...fld, width: '100%' }} aria-label="पार्ट खोजें" />
              {found.length > 0 && (
                <div style={{ position: 'absolute', zIndex: 5, left: 0, right: 0, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, maxHeight: 260, overflowY: 'auto', boxShadow: '0 8px 24px rgba(0,0,0,.12)' }}>
                  {found.map(p => (
                    <button key={p.partNo + p.description} onClick={() => add(p)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderBottom: `1px solid ${C.line}`, padding: '8px 10px', cursor: 'pointer', fontSize: 13 }}>
                      <b>{p.partNo}</b> — {p.description} <span style={{ color: C.sub }}>(बुक: {p.stock})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => setRows(r => [...r, { partNo: '', description: '', book: 0, physical: '', note: '' }])} style={{ ...btn('#fff', C.ink, C.line), marginTop: 6, fontSize: 12 }}>➕ हाथ से पंक्ति / श्रेणी जोड़ें</button>
          </div>

          <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 640 }}>
              <thead>
                <tr style={{ background: C.soft, color: C.sub }}>
                  {['क्र.', 'पार्ट नंबर / श्रेणी', 'विवरण', 'बुक स्टॉक', 'फिजिकल काउंट', 'अंतर (+/-)', 'टिप्पणी', ''].map(h => <th key={h} style={{ textAlign: 'left', padding: '7px 6px' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={8} style={{ padding: 12, color: C.sub }}>ऊपर से पार्ट खोजकर जोड़ें।</td></tr>}
                {rows.map((r, i) => {
                  const df = diffOf(r);
                  return (
                    <tr key={i} style={{ borderTop: `1px solid ${C.line}` }}>
                      <td style={{ padding: '5px 6px' }}>{i + 1}</td>
                      <td style={{ padding: '5px 6px' }}><input value={r.partNo} onChange={e => setRow(i, { partNo: e.target.value })} style={{ ...fld, width: 120, padding: '5px 7px' }} /></td>
                      <td style={{ padding: '5px 6px' }}><input value={r.description} onChange={e => setRow(i, { description: e.target.value })} style={{ ...fld, width: 170, padding: '5px 7px' }} /></td>
                      <td style={{ padding: '5px 6px' }}><input type="number" value={r.book} onChange={e => setRow(i, { book: e.target.value })} style={{ ...fld, width: 70, padding: '5px 7px' }} /></td>
                      <td style={{ padding: '5px 6px' }}><input type="number" inputMode="numeric" value={r.physical} onChange={e => setRow(i, { physical: e.target.value })} style={{ ...fld, width: 70, padding: '5px 7px', borderColor: df ? '#fca5a5' : C.line }} /></td>
                      <td style={{ padding: '5px 6px', fontWeight: 900, color: df > 0 ? C.blue : df < 0 ? C.red : C.green }}>{df === null ? '—' : df > 0 ? `+${df}` : df}</td>
                      <td style={{ padding: '5px 6px' }}><input value={r.note} onChange={e => setRow(i, { note: e.target.value })} style={{ ...fld, width: 140, padding: '5px 7px' }} /></td>
                      <td style={{ padding: '5px 6px' }}><button onClick={() => setRows(x => x.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 15 }} aria-label="हटाएँ">✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={card}>
            <div style={{ fontSize: 14, fontWeight: 800 }}>कुल: {rows.length} पार्ट्स · अंतर वाले {mismatch} · कुल अंतर <span style={{ color: totalDiff ? C.red : C.green }}>{totalDiff > 0 ? `+${totalDiff}` : totalDiff}</span></div>
            <textarea value={summary} rows={3} onChange={e => setSummary(e.target.value)} placeholder="कुल अंतर सारांश / मुख्य अवलोकन" style={{ ...fld, width: '100%', marginTop: 6, resize: 'vertical' }} />
            <div style={{ fontSize: 11.5, color: C.sub, marginTop: 4 }}>सेव करने से Parts का stock नहीं बदलता — अंतर ठीक करना हो तो मालिक की स्वीकृति से Parts पेज पर करें (SOP: स्टॉक एडजस्टमेंट = मालिक)।</div>
          </div>
          <Msg m={msg} />
          <button onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%' }}>{busy ? '⏳' : '✅ मिलान सेव करें'}</button>
          {d.history.length > 0 && (
            <div style={{ ...card, marginTop: 12 }}>
              <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 4 }}>📚 पिछले मिलान</div>
              {d.history.map(h => (
                <button key={h.month} onClick={() => setMonth(h.month)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '5px 0', fontSize: 13, cursor: 'pointer', color: C.ink }}>
                  📦 {h.month} · {fmtDay(h.date)} · {h.rows} पार्ट्स · अंतर {h.diff}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// ⚙️ पद व लक्ष्य
// ════════════════════════════════════════════════════════════════════════════
function Settings() {
  const [staff, setStaff] = useState(null);
  const [roles, setRoles] = useState({});
  const [targets, setTargets] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    tFetch('/api/sop/config').then(c => {
      setStaff(c.staff); setTargets(c.targets || {});
      setRoles(Object.fromEntries(c.staff.map(s => [s.id, s.role || s.guess || ''])));
    }).catch(e => setMsg('⚠️ ' + e.message));
  }, []);
  const save = async () => {
    setBusy(true); setMsg('');
    try { await tFetch('/api/sop/config', { method: 'PUT', body: JSON.stringify({ roles, targets }) }); setMsg('✅ सेव — कर्मचारियों को अपने फॉर्म में लक्ष्य दिखेंगे'); }
    catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  if (!staff) return msg ? <Msg m={msg} /> : <Loading />;
  return (
    <>
      <div style={card}>
        <div style={{ fontWeight: 900, fontSize: 15 }}>👤 किसका कौन-सा SOP पद (फॉर्म)</div>
        <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>पद/विभाग से अंदाज़ा लगाया है — ग़लत हो तो बदलें।</div>
        {staff.map(s => (
          <div key={s.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0', borderTop: `1px dashed ${C.line}`, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 140 }}>
              <b>{s.name}</b> <span style={{ fontSize: 12, color: C.sub }}>{s.position}{s.department ? ` · ${s.department}` : ''}</span>
              <div style={{ fontSize: 11.5, color: s.ack ? C.green : C.amber }}>{s.ack ? `✅ SOP पढ़ा — ${fmtDay(s.ack)}` : '📖 SOP अभी "पढ़ लिया" नहीं'}</div>
            </div>
            <select value={roles[s.id] || ''} onChange={e => setRoles(r => ({ ...r, [s.id]: e.target.value }))} style={{ ...fld, minWidth: 180 }} aria-label={`${s.name} का पद`}>
              <option value="">— तय नहीं —</option>
              {ROLE_KEYS.map(k => <option key={k} value={k}>{ROLES[k].icon} {ROLES[k].full}</option>)}
            </select>
          </div>
        ))}
      </div>

      <div style={card}>
        <div style={{ fontWeight: 900, fontSize: 15 }}>🎯 दिन के लक्ष्य</div>
        <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>ख़ाली = लक्ष्य नहीं। फॉर्म, टीम का दिन और लेखा-जोखा में % दिखेगा। (SOP: रिसेप्शन 30–40 उपयोगी कॉल/दिन — असली लक्ष्य आप तय करें)</div>
        {ROLE_KEYS.map(k => (
          <div key={k} style={{ marginTop: 8 }}>
            <div style={{ fontWeight: 800, fontSize: 13.5, color: ROLES[k].color }}>{ROLES[k].icon} {ROLES[k].label}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6, marginTop: 4 }}>
              {FORMS[k].items.filter(i => i.goal).map(i => (
                <label key={i.k} style={{ fontSize: 12, color: C.sub, fontWeight: 700 }}>{i.l}
                  <input type="number" min="0" inputMode="decimal" value={targets?.[k]?.[i.k] ?? ''} placeholder={i.t === 'money' ? '₹' : '—'}
                    onChange={e => setTargets(t => ({ ...t, [k]: { ...(t[k] || {}), [i.k]: e.target.value } }))} style={{ ...fld, width: '100%', marginTop: 2 }} />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Msg m={msg} />
      <button onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%' }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </>
  );
}

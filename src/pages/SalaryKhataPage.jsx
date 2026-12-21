// ════════════════════════════════════════════════════════════════════════════
// SalaryKhataPage.jsx — 💵 स्टाफ़ सैलरी व किराया — सरल खाता 🆕   (route: /salary-management)
//
// एक नज़र में हर व्यक्ति का: अभी का वेतन · पूरे महीनों का बना · दिया (वेतन + एडवांस)
// · 👉 अभी कितना देना है (या कितना ज़्यादा दे दिया) · चालू महीने का हाल.
// बटन: 💵 पैसे दें · 📒 पूरा खाता · 📈 वेतन बढ़ाएँ (किस महीने से) · 🌴 छुट्टी
//       · 🚪 काम छोड़ा · 🗑️ हटाएँ (पुराना हिसाब सुरक्षित)
// हिसाब का नियम: utils/salaryLedger.js  ·  पुराना पेज: /salary-management/old
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import { ledger, khataText, historyOf, addMonths, addDays, istToday, fmtD, fmtFull, rs, PER_DAY_DIV } from '../utils/salaryLedger';

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', bg: '#f1f5f9', red: '#DC0000', green: '#16a34a', amber: '#b45309', blue: '#2563eb', navy: '#1e1b4b' };
const btn = (bg, fg = '#fff', bd) => ({ background: bg, color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '9px 12px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 });
const fld = { border: `1px solid ${C.line}`, borderRadius: 9, padding: '9px 10px', fontSize: 15, background: '#fff', color: C.ink, boxSizing: 'border-box', width: '100%' };
const card = { background: '#fff', border: `1px solid ${C.line}`, borderRadius: 14, padding: 12, marginBottom: 10 };
const TYPES = [['salary', '💵 वेतन'], ['advance', '🤝 एडवांस'], ['bonus', '🎁 बोनस / इंसेंटिव'], ['deduction', '✂️ जुर्माना / कटौती']];
const TYPE_LABEL = { salary: 'वेतन', advance: 'एडवांस', bonus: 'बोनस', incentive: 'इंसेंटिव', deduction: 'जुर्माना/कटौती' };

async function jfetch(path, opts) {
  const r = await fetch(api(path), { headers: { 'Content-Type': 'application/json' }, ...opts });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `गड़बड़ी (${r.status})`);
  return d;
}

export default function SalaryKhataPage() {
  const navigate = useNavigate();
  const [ents, setEnts] = useState(null);
  const [pays, setPays] = useState([]);
  const [att, setAtt] = useState([]);
  const [staff, setStaff] = useState([]);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('staff');
  const [open, setOpen] = useState(null);          // पूरा खाता (entity id)
  const [modal, setModal] = useState(null);        // { kind, e }
  const today = istToday();

  const load = useCallback(async () => {
    setErr('');
    try {
      const [e, p, a, s] = await Promise.all([
        jfetch('/api/salary-entities'), jfetch('/api/salaries'),
        jfetch('/api/attendance').catch(() => []), jfetch('/api/staff').catch(() => []),
      ]);
      setEnts(Array.isArray(e) ? e : []); setPays(Array.isArray(p) ? p : []);
      setAtt(Array.isArray(a) ? a : []); setStaff(Array.isArray(s) ? s : []);
    } catch (x) { setErr(x.message); setEnts([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const books = useMemo(() => (ents || []).map(e => ledger(e, pays, att, today)), [ents, pays, att, today]);
  const active = books.filter(L => !L.e.hidden && !L.e.endDate);
  const list = tab === 'old' ? books.filter(L => L.e.hidden || L.e.endDate) : active.filter(L => L.e.type === tab);
  const sumPos = arr => arr.reduce((t, L) => t + Math.max(0, L.totals.due), 0);
  const sumNeg = arr => arr.reduce((t, L) => t + Math.max(0, -L.totals.due), 0);
  const curMonthPaid = pays.filter(p => !p.cancelled && String(p.paymentDate || '').slice(0, 7) === today.slice(0, 7))
    .reduce((t, p) => t + (p.type === 'deduction' ? 0 : Number(p.amount) || 0), 0);
  // Staff (login) सूची में हैं, पर सैलरी खाता नहीं
  const noBook = staff.filter(s => !(ents || []).some(e => e.type === 'staff' && String(e.name).trim().toLowerCase() === String(s.name || '').trim().toLowerCase()));
  // पुराने (बंद) खातों में बाक़ी — भूल न जाएँ
  const oldDue = books.filter(L => (L.e.hidden || L.e.endDate) && Math.abs(L.totals.due) >= 1);
  const openL = books.find(L => L.e._id === open);

  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.ink, padding: '14px 12px 110px' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: '12px 14px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 19, fontWeight: 900 }}>💵 सैलरी व किराया — खाता</div>
            <div style={{ fontSize: 12, opacity: .9 }}>किसका कितना बना · कितना दिया · कितना देना है</div>
          </div>
          <button onClick={() => setModal({ kind: 'add' })} style={btn('#fff', C.ink)}>➕ नया</button>
        </div>

        {err && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>⚠️ {err}</div>}
        {!ents ? <div style={{ textAlign: 'center', color: C.sub, padding: 30 }}>⏳ खुल रहा है…</div> : (
          <>
            {/* ऊपर का जोड़ */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginBottom: 10 }}>
              {[
                ['👉 अभी कुल देना है', rs(sumPos(active)), C.red, 'पूरे हुए महीनों तक'],
                ['🤝 ज़्यादा दिया / एडवांस बाहर', rs(sumNeg(active)), C.amber, 'जिनसे वसूलना है'],
                ['📅 हर महीने कुल', rs(active.reduce((t, L) => t + L.rateNow, 0)), C.blue, `${active.filter(L => L.e.type === 'staff').length} स्टाफ़ · ${active.filter(L => L.e.type === 'rent').length} किराया`],
                ['💵 इस महीने दिया', rs(curMonthPaid), C.green, MON_LABEL(today)],
              ].map(([l, v, c, s]) => (
                <div key={l} style={{ ...card, marginBottom: 0, borderTop: `4px solid ${c}` }}>
                  <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 800 }}>{l}</div>
                  <div style={{ fontSize: 21, fontWeight: 900, color: c }}>{v}</div>
                  <div style={{ fontSize: 11, color: C.sub }}>{s}</div>
                </div>
              ))}
            </div>

            {noBook.length > 0 && tab === 'staff' && (
              <div style={{ ...card, background: '#eff6ff', borderColor: '#bfdbfe' }}>
                <div style={{ fontWeight: 800, fontSize: 13.5 }}>👷 स्टाफ़ सूची में हैं, पर सैलरी खाता नहीं बना:</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {noBook.map(s => (
                    <button key={s.id} onClick={() => setModal({ kind: 'add', from: s })} style={{ ...btn('#fff', C.blue, '#bfdbfe'), padding: '6px 10px', fontSize: 12.5 }}>➕ {s.name} ({rs(s.monthlySalary)})</button>
                  ))}
                </div>
                <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>जो अब काम नहीं करते, उन्हें खाता बनाकर "🚪 काम छोड़ा" करें — या स्टाफ़ पेज से हटाएँ।</div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              {[['staff', `👷 स्टाफ़ (${active.filter(L => L.e.type === 'staff').length})`], ['rent', `🏠 किराया (${active.filter(L => L.e.type === 'rent').length})`], ['old', `🗄️ पुराने (${books.length - active.length})`]].map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} style={{ ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink, tab === k ? C.red : C.line), flex: 1, padding: '8px 6px', fontSize: 12.5 }}>{l}</button>
              ))}
            </div>
            {tab !== 'old' && oldDue.length > 0 && (
              <div style={{ fontSize: 12.5, color: C.amber, margin: '0 0 8px', fontWeight: 700 }}>
                ⚠️ पुराने (बंद) खातों में अभी हिसाब बाक़ी: {oldDue.map(L => `${L.e.name} ${L.totals.due > 0 ? rs(L.totals.due) + ' देना' : rs(-L.totals.due) + ' लेना'}`).join(' · ')}
              </div>
            )}

            {list.length === 0 && <div style={{ ...card, color: C.sub }}>यहाँ कोई नहीं।</div>}
            {list.map(L => <PersonCard key={L.e._id} L={L} today={today} onOpen={() => setOpen(L.e._id)} onAct={(kind) => setModal({ kind, e: L.e, L })} />)}

            <div style={{ fontSize: 11.5, color: C.sub, marginTop: 10, lineHeight: 1.6 }}>
              ℹ️ वेतन-महीना काम शुरू करने की तारीख़ से गिना जाता है (जैसे 20 तारीख़ से 19 तारीख़). "अभी देना है" में सिर्फ़ पूरे हुए महीने हैं; चालू महीना पूरा होने पर उसका वेतन जुड़ता है।
              बिना-वेतन छुट्टी की कटौती = वेतन ÷ {PER_DAY_DIV} × दिन। <button onClick={() => navigate('/salary-management/old')} style={{ background: 'none', border: 'none', color: C.blue, cursor: 'pointer', fontSize: 11.5, padding: 0 }}>पुराना पेज देखें →</button>
            </div>
          </>
        )}
      </div>

      {openL && <Khata L={openL} today={today} onClose={() => setOpen(null)} onAct={(kind, extra) => setModal({ kind, e: openL.e, L: openL, ...extra })} reload={load} />}
      {modal && <Modal m={modal} today={today} close={() => setModal(null)} reload={load} ents={ents || []} />}
    </div>
  );
}
const MON_LABEL = s => ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'][Number(s.slice(5, 7)) - 1];

// ════════════════════════════════════════════════════════════════════════════
// एक व्यक्ति का कार्ड
// ════════════════════════════════════════════════════════════════════════════
function PersonCard({ L, onOpen, onAct }) {
  const { e, totals: t, run } = L;
  const ended = e.hidden || e.endDate;
  const dueColor = t.due > 0 ? C.red : t.due < 0 ? C.amber : C.green;
  return (
    <div style={{ ...card, borderLeft: `5px solid ${dueColor}`, opacity: ended ? .85 : 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 16 }}>{e.type === 'rent' ? '🏠' : '👤'} {e.name}{e.hidden ? ' · 🗑️ हटाया' : e.endDate ? ' · 🚪 छोड़ा' : ''}</div>
          <div style={{ fontSize: 12.5, color: C.sub }}>
            {rs(L.rateNow)}/महीना{L.hist.length > 1 ? ` (${fmtD(L.hist[L.hist.length - 1].from)} से)` : ''} · {fmtFull(e.startDate)} से{e.endDate ? ` ${fmtFull(e.endDate)} तक` : ''}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 800 }}>{t.due > 0 ? '👉 अभी देना है' : t.due < 0 ? '🤝 ज़्यादा दे दिया' : '✅ हिसाब बराबर'}</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: dueColor }}>{rs(Math.abs(t.due))}</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, fontSize: 12.5 }}>
        <span style={chip}>✅ बना ({t.months} महीने): <b>{rs(t.earnedDone)}</b></span>
        <span style={chip}>💵 दिया: <b>{rs(t.paid)}</b></span>
        {t.advance > 0 && <span style={chip}>🤝 कुल एडवांस: <b>{rs(t.advance)}</b></span>}
        {t.fines > 0 && <span style={chip}>✂️ कटौती: <b>{rs(t.fines)}</b></span>}
      </div>
      {run && !ended && (
        <div style={{ background: C.soft, borderRadius: 10, padding: '7px 9px', marginTop: 8, fontSize: 12.5 }}>
          ⏳ <b>चालू महीना</b> {fmtD(run.start)} – {fmtD(run.end)}: पूरा होने पर <b>{rs(run.earned)}</b> जुड़ेगा
          {run.leave ? ` (छुट्टी ${run.leave} दिन कटी)` : ''}
          {run.payAdvance ? <> · इस महीने एडवांस <b>{rs(run.payAdvance)}</b></> : ''}
          {run.paySalary ? <> · वेतन दिया <b>{rs(run.paySalary)}</b></> : ''}
          {e.type === 'staff' && run.workDays > 0 && <> · app हाज़िरी {run.present}/{run.workDays} दिन</>}
          <div style={{ color: C.sub, marginTop: 2 }}>महीने के अंत पर कुल देना होगा: <b style={{ color: C.ink }}>{rs(t.dueWithRun)}</b></div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
        <button onClick={() => onAct('pay')} style={{ ...btn(C.green), flex: 1 }}>💵 पैसे दें</button>
        <button onClick={onOpen} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>📒 पूरा खाता</button>
        {!ended && <button onClick={() => onAct('revise')} style={{ ...btn('#fff', C.blue, C.line), flex: 1 }}>📈 वेतन बदलें</button>}
      </div>
    </div>
  );
}
const chip = { background: C.soft, border: `1px solid ${C.line}`, borderRadius: 999, padding: '3px 9px' };

// ════════════════════════════════════════════════════════════════════════════
// 📒 पूरा खाता — महीने-दर-महीने
// ════════════════════════════════════════════════════════════════════════════
function Khata({ L, today, onClose, onAct, reload }) {
  const { e, totals: t, hist } = L;
  const [msg, setMsg] = useState('');
  const ended = e.hidden || e.endDate;
  const cancelPay = async (p) => {
    if (!window.confirm(`यह भुगतान हटाएँ?\n${TYPE_LABEL[p.type] || p.type} ${rs(p.amount)} · ${fmtFull(p.day)}`)) return;
    try { await jfetch(`/api/salaries/${p._id}`, { method: 'DELETE' }); reload(); } catch (x) { setMsg('⚠️ ' + x.message); }
  };
  const share = () => {
    const txt = khataText(L);
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else window.open(`https://wa.me/${e.phone ? '91' + String(e.phone).replace(/\D/g, '').slice(-10) : ''}?text=${encodeURIComponent(txt)}`, '_blank');
  };
  const removeRev = async (from) => {
    if (!window.confirm(`${fmtFull(from)} वाला वेतन बदलाव हटाएँ?`)) return;
    try { await jfetch(`/api/salary-entities/${e._id}/revise/remove`, { method: 'POST', body: JSON.stringify({ from }) }); reload(); } catch (x) { setMsg('⚠️ ' + x.message); }
  };
  const rows = [...L.cycles].reverse();
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.55)', overflowY: 'auto', padding: '14px 8px 90px' }} onClick={ev => ev.target === ev.currentTarget && onClose()}>
      <div style={{ maxWidth: 860, margin: '0 auto', background: C.bg, borderRadius: 16, padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div style={{ fontWeight: 900, fontSize: 17 }}>📒 {e.name} का खाता</div>
          <button onClick={onClose} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 11px' }} aria-label="बंद करें">✕</button>
        </div>

        <div style={{ ...card, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
          {[['✅ पूरे महीनों का बना', rs(t.earnedDone), C.ink], ['💵 वेतन दिया', rs(t.salaryPaid), C.green], ['🤝 एडवांस दिया', rs(t.advance), C.amber],
            ['✂️ जुर्माना/कटौती', rs(t.fines), C.sub], ['🎁 बोनस दिया', rs(t.bonus), C.blue],
            [t.due >= 0 ? '👉 अभी देना है' : '🤝 ज़्यादा दे दिया', rs(Math.abs(t.due)), t.due > 0 ? C.red : t.due < 0 ? C.amber : C.green]].map(([l, v, c]) => (
            <div key={l}><div style={{ fontSize: 11.5, color: C.sub, fontWeight: 700 }}>{l}</div><div style={{ fontSize: 18, fontWeight: 900, color: c }}>{v}</div></div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          <button onClick={() => onAct('pay')} style={btn(C.green)}>💵 पैसे दें</button>
          {!ended && <button onClick={() => onAct('revise')} style={btn(C.blue)}>📈 वेतन बदलें</button>}
          <button onClick={share} style={btn('#25D366')}>📤 हिसाब भेजें</button>
          <button onClick={() => onAct('edit')} style={btn('#fff', C.ink, C.line)}>✏️ सुधारें</button>
          {!ended && e.type === 'staff' && <button onClick={() => onAct('left')} style={btn('#fff', C.amber, C.line)}>🚪 काम छोड़ा</button>}
          {!ended && e.type === 'rent' && <button onClick={() => onAct('left')} style={btn('#fff', C.amber, C.line)}>🚪 किराया बंद</button>}
          {ended && <button onClick={() => onAct('rejoin')} style={btn('#fff', C.green, C.line)}>↩️ वापस चालू</button>}
          {!e.hidden && <button onClick={() => onAct('hide')} style={btn('#fff', C.red, C.line)}>🗑️ हटाएँ</button>}
        </div>
        {msg && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>{msg}</div>}

        {/* वेतन का इतिहास */}
        <div style={card}>
          <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 4 }}>📈 {e.type === 'rent' ? 'किराये' : 'वेतन'} का इतिहास</div>
          {hist.map((h, i) => (
            <div key={h.from} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, padding: '5px 0', borderTop: i ? `1px dashed ${C.line}` : 'none', fontSize: 13.5 }}>
              <span>{fmtFull(h.from)} से <b>{rs(h.amount)}</b>/महीना{h.note ? <span style={{ color: C.sub }}> — {h.note}</span> : ''}
                {i > 0 && <span style={{ color: C.green }}> (+{rs(h.amount - hist[i - 1].amount)})</span>}</span>
              {i > 0 && <button onClick={() => removeRev(h.from)} style={{ background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 12 }}>हटाएँ</button>}
            </div>
          ))}
          <div style={{ fontSize: 11.5, color: C.sub, marginTop: 4 }}>बढ़ा हुआ वेतन सिर्फ़ उसी महीने से आगे गिना जाता है — पुराने महीने नहीं बदलते।</div>
        </div>

        {/* महीने-दर-महीने */}
        <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 640 }}>
            <thead>
              <tr style={{ background: C.soft, color: C.sub }}>
                {['वेतन-महीना', 'वेतन', e.type === 'staff' ? 'छुट्टी' : '', 'बना', 'इस अवधि में दिया', 'बाक़ी (अंत तक)'].filter(Boolean).map(h => <th key={h} style={{ textAlign: 'left', padding: '7px 8px' }}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.start} style={{ borderTop: `1px solid ${C.line}`, verticalAlign: 'top', background: c.running ? '#fffbeb' : '#fff' }}>
                  <td style={{ padding: '6px 8px', whiteSpace: 'nowrap', fontWeight: 800 }}>
                    {fmtD(c.start)} – {fmtD(c.partial ? c.effEnd : c.end)}
                    {c.running && <div style={{ color: C.amber, fontWeight: 700 }}>⏳ चालू</div>}
                    {c.partial && <div style={{ color: C.sub, fontWeight: 500 }}>आधा महीना</div>}
                  </td>
                  <td style={{ padding: '6px 8px' }}>{rs(c.rate)}</td>
                  {e.type === 'staff' && (
                    <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>
                      <button onClick={() => onAct('leave', { cycle: c })} style={{ background: 'none', border: `1px dashed ${C.line}`, borderRadius: 7, padding: '2px 7px', cursor: 'pointer', fontSize: 12.5, color: c.leave ? C.red : C.sub }}>
                        {c.leave ? `${c.leave} दिन −${rs(c.cut)}` : '0 ✏️'}
                      </button>
                      {c.workDays > 0 && <div style={{ color: C.sub, fontSize: 11 }}>app: {c.present}/{c.workDays}</div>}
                    </td>
                  )}
                  <td style={{ padding: '6px 8px', fontWeight: 800 }}>{c.notStarted ? '—' : rs(c.earned)}{c.running && <div style={{ color: C.sub, fontWeight: 500, fontSize: 11 }}>महीने के अंत पर</div>}</td>
                  <td style={{ padding: '6px 8px' }}>
                    {c.items.length === 0 ? <span style={{ color: C.sub }}>—</span> : c.items.map(p => (
                      <div key={p._id} style={{ whiteSpace: 'nowrap' }}>
                        <span style={{ color: p.type === 'advance' ? C.amber : p.type === 'deduction' ? C.red : C.green }}>{TYPE_LABEL[p.type] || p.type}</span> {rs(p.amount)} <span style={{ color: C.sub }}>{fmtD(p.day)}</span>
                        <button onClick={() => cancelPay(p)} title="हटाएँ" style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', fontSize: 12 }}>✕</button>
                      </div>
                    ))}
                  </td>
                  <td style={{ padding: '6px 8px', fontWeight: 900, color: c.closing > 0 ? C.red : c.closing < 0 ? C.amber : C.green, whiteSpace: 'nowrap' }}>
                    {c.closing >= 0 ? rs(c.closing) : `−${rs(-c.closing)}`}
                    <div style={{ fontWeight: 500, fontSize: 11, color: C.sub }}>{c.closing > 0 ? 'देना' : c.closing < 0 ? 'ज़्यादा दिया' : 'बराबर'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 11.5, color: C.sub }}>"बाक़ी (अंत तक)" = उस महीने के अंत तक का कुल बना − कुल दिया (उसी महीने का वेतन जोड़कर)। वेतन अक्सर अगले महीने दिया जाता है, इसलिए यहाँ आम तौर पर एक महीने का वेतन बाक़ी दिखेगा।</div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// छोटे फ़ॉर्म
// ════════════════════════════════════════════════════════════════════════════
function Modal({ m, today, close, reload, ents }) {
  const { kind, e, L } = m;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = async (fn) => {
    setBusy(true); setMsg('');
    try { await fn(); await reload(); close(); } catch (x) { setMsg('⚠️ ' + x.message); }
    setBusy(false);
  };
  const Box = ({ title, children }) => (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={ev => ev.target === ev.currentTarget && close()}>
      <div style={{ background: '#fff', width: '100%', maxWidth: 520, borderRadius: '18px 18px 0 0', padding: 16, maxHeight: '92vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <b style={{ fontSize: 16 }}>{title}</b>
          <button onClick={close} style={{ ...btn('#fff', C.ink, C.line), padding: '5px 10px' }} aria-label="बंद करें">✕</button>
        </div>
        {children}
        {msg && <div style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13, marginTop: 8 }}>{msg}</div>}
      </div>
    </div>
  );
  if (kind === 'pay') return <PayForm L={L} today={today} busy={busy} run={run} Box={Box} />;
  if (kind === 'revise') return <ReviseForm L={L} today={today} busy={busy} run={run} Box={Box} />;
  if (kind === 'leave') return <LeaveForm e={e} cycle={m.cycle} busy={busy} run={run} Box={Box} />;
  if (kind === 'left') return <LeftForm L={L} today={today} busy={busy} run={run} Box={Box} />;
  if (kind === 'add' || kind === 'edit') return <EntityForm e={kind === 'edit' ? e : null} from={m.from} today={today} busy={busy} run={run} Box={Box} ents={ents} />;
  if (kind === 'rejoin') {
    return (
      <Box title={`↩️ ${e.name} — वापस चालू`}>
        <p style={{ fontSize: 14 }}>"छोड़ा / हटाया" हटाकर फिर से चालू करें? हिसाब पहले जैसा आगे चलेगा।</p>
        <button disabled={busy} onClick={() => run(() => jfetch(`/api/salary-entities/${e._id}/rejoin`, { method: 'POST' }))} style={{ ...btn(C.green), width: '100%' }}>{busy ? '⏳' : '✅ हाँ, चालू करें'}</button>
      </Box>
    );
  }
  if (kind === 'hide') {
    const t = L.totals;
    return (
      <Box title={`🗑️ ${e.name} — हटाएँ`}>
        <p style={{ fontSize: 14, lineHeight: 1.6 }}>
          {e.name} अब किसी सूची में नहीं दिखेंगे{e.type === 'staff' ? ' (स्टाफ़ लॉगिन, हाज़िरी, पॉप-अप से भी हटेंगे)' : ''}।
          पुराना हिसाब और {L.pays.length} भुगतान <b>सुरक्षित</b> रहेंगे — "🗄️ पुराने" में से कभी भी वापस ला सकते हैं।
        </p>
        {Math.abs(t.due) >= 1 && <p style={{ fontSize: 13.5, color: C.amber, fontWeight: 800 }}>⚠️ अभी हिसाब बाक़ी है: {t.due > 0 ? `${rs(t.due)} देना है` : `${rs(-t.due)} ज़्यादा दिया है`}</p>}
        <button disabled={busy} onClick={() => run(() => jfetch(`/api/salary-entities/${e._id}/hide`, { method: 'POST', body: JSON.stringify({ hidden: true }) }))} style={{ ...btn(C.red), width: '100%' }}>{busy ? '⏳' : '🗑️ हाँ, हटाएँ'}</button>
      </Box>
    );
  }
  return null;
}

function PayForm({ L, today, busy, run, Box }) {
  const { e, totals: t, run: cur } = L;
  const [type, setType] = useState(t.due > 0 ? 'salary' : 'advance');
  const [amount, setAmount] = useState(t.due > 0 ? String(Math.round(t.due)) : '');
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState('CASH');
  const [note, setNote] = useState('');
  const n = Number(amount) || 0;
  const after = type === 'deduction' ? t.due - n : type === 'bonus' ? t.due : t.due - n;
  const save = () => run(async () => {
    if (!(n > 0)) throw new Error('रक़म भरें');
    await jfetch('/api/salaries', { method: 'POST', body: JSON.stringify({
      staffName: e.name, staffId: e.staffRef || String(e.name).toLowerCase().replace(/\s+/g, '_'), staffPosition: e.type === 'rent' ? 'Rent' : '',
      type, amount: n, paymentDate: date, forMonth: Number(date.slice(5, 7)), forYear: Number(date.slice(0, 4)),
      paymentMode: mode, notes: note, paidBy: 'मालिक',
    }) });
  });
  return (
    <Box title={`💵 ${e.name} — पैसे दें`}>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>
        {t.due > 0 ? <>👉 अभी देना है <b style={{ color: C.red }}>{rs(t.due)}</b> (पूरे हुए महीने)</> : t.due < 0 ? <>🤝 पहले से <b style={{ color: C.amber }}>{rs(-t.due)}</b> ज़्यादा दिया है</> : '✅ अभी हिसाब बराबर है'}
        {cur && !e.endDate && <div style={{ color: C.sub }}>चालू महीना ({fmtD(cur.start)} – {fmtD(cur.end)}) पूरा होने पर {rs(cur.earned)} और बनेगा</div>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
        {TYPES.map(([k, l]) => (
          <button key={k} onClick={() => setType(k)} style={{ ...btn(type === k ? C.ink : '#fff', type === k ? '#fff' : C.ink, type === k ? C.ink : C.line), padding: '8px 6px', fontSize: 12.5 }}>{l}</button>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: C.sub, marginBottom: 8 }}>
        {type === 'salary' ? 'बने हुए वेतन का भुगतान' : type === 'advance' ? 'आगे के वेतन से पहले दिया पैसा — अगले वेतन से अपने-आप कटेगा' : type === 'bonus' ? 'अलग से इनाम — बाक़ी पर असर नहीं' : 'जुर्माना / नुकसान — देने वाली रक़म से घटेगा (पैसा नहीं दिया जाता)'}
      </div>
      <label style={{ fontSize: 13, fontWeight: 800 }}>रक़म (₹)
        <input type="number" inputMode="numeric" value={amount} onChange={ev => setAmount(ev.target.value)} style={{ ...fld, fontSize: 20, fontWeight: 900, marginTop: 3 }} autoFocus />
      </label>
      {t.due > 0 && type === 'salary' && Number(amount) !== Math.round(t.due) && (
        <button onClick={() => setAmount(String(Math.round(t.due)))} style={{ ...btn('#fff', C.blue, C.line), padding: '4px 9px', fontSize: 12, marginTop: 5 }}>पूरा {rs(t.due)} भरें</button>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 800 }}>तारीख़<input type="date" value={date} max={today} onChange={ev => setDate(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
        <label style={{ fontSize: 13, fontWeight: 800 }}>कैसे
          <select value={mode} onChange={ev => setMode(ev.target.value)} style={{ ...fld, marginTop: 3 }}>
            <option value="CASH">नकद</option><option value="UPI">UPI</option><option value="BANK">बैंक</option>
          </select>
        </label>
      </div>
      <input value={note} onChange={ev => setNote(ev.target.value)} placeholder="नोट (वैकल्पिक)" style={{ ...fld, marginTop: 8 }} />
      {n > 0 && <div style={{ fontSize: 13, marginTop: 8, fontWeight: 700 }}>इसके बाद: {after > 0 ? <span style={{ color: C.red }}>{rs(after)} देना बाक़ी</span> : after < 0 ? <span style={{ color: C.amber }}>{rs(-after)} ज़्यादा दिया (अगले वेतन से कटेगा)</span> : <span style={{ color: C.green }}>हिसाब बराबर ✅</span>}</div>}
      <button disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Box>
  );
}

function ReviseForm({ L, today, busy, run, Box }) {
  const { e, cycles } = L;
  // विकल्प: चालू वेतन-महीना और अगले 3 — पुराने महीने भी चुने जा सकते हैं (बक़ाया/arrear)
  const runIdx = cycles.findIndex(c => c.running);
  const base = runIdx >= 0 ? cycles[runIdx].start : addMonths(e.startDate, cycles.length);
  const opts = [];
  for (let k = -3; k <= 3; k++) { const s = addMonths(base, k); if (s >= e.startDate) opts.push(s); }
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState(addMonths(base, 1));
  const [note, setNote] = useState('');
  const n = Number(amount) || 0;
  const past = from <= today;
  const arrears = past ? cycles.filter(c => c.start >= from && !c.running && !c.notStarted).length : 0;
  return (
    <Box title={`📈 ${e.name} — ${e.type === 'rent' ? 'किराया' : 'वेतन'} बदलें`}>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>अभी: <b>{rs(L.rateNow)}</b>/महीना</div>
      <label style={{ fontSize: 13, fontWeight: 800 }}>नया {e.type === 'rent' ? 'किराया' : 'वेतन'} (₹/महीना)
        <input type="number" inputMode="numeric" value={amount} onChange={ev => setAmount(ev.target.value)} style={{ ...fld, fontSize: 20, fontWeight: 900, marginTop: 3 }} autoFocus />
      </label>
      {n > 0 && <div style={{ fontSize: 13, color: n >= L.rateNow ? C.green : C.red, fontWeight: 800, marginTop: 4 }}>{n >= L.rateNow ? '⬆️ बढ़ोतरी' : '⬇️ कमी'} {rs(Math.abs(n - L.rateNow))}</div>}
      <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginTop: 10 }}>किस वेतन-महीने से लागू
        <select value={from} onChange={ev => setFrom(ev.target.value)} style={{ ...fld, marginTop: 3 }}>
          {opts.map(s => <option key={s} value={s}>{fmtFull(s)} – {fmtFull(addDays(addMonths(s, 1), -1))}{s === base ? ' (चालू)' : s > base ? '' : ' (पुराना)'}</option>)}
        </select>
      </label>
      <div style={{ fontSize: 12.5, marginTop: 6, color: arrears ? C.amber : C.sub }}>
        {arrears ? `⚠️ ${arrears} पुराने महीने भी नए वेतन से गिने जाएँगे — उनका फ़र्क़ (बक़ाया) "अभी देना है" में जुड़ जाएगा।` : `✅ ${fmtFull(from)} से पहले के सारे महीने पुराने वेतन से ही रहेंगे।`}
      </div>
      <input value={note} onChange={ev => setNote(ev.target.value)} placeholder="कारण (जैसे सालाना बढ़ोतरी)" style={{ ...fld, marginTop: 8 }} />
      <button disabled={busy || !(n >= 0) || amount === ''} onClick={() => run(() => jfetch(`/api/salary-entities/${e._id}/revise`, { method: 'POST', body: JSON.stringify({ amount: n, from, note }) }))}
        style={{ ...btn(C.blue), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Box>
  );
}

function LeaveForm({ e, cycle, busy, run, Box }) {
  const [days, setDays] = useState(String(cycle.leave || ''));
  const hint = Math.max(0, cycle.workDays - cycle.present);
  const n = Math.max(0, Number(days) || 0);
  return (
    <Box title={`🌴 ${e.name} — बिना-वेतन छुट्टी`}>
      <div style={{ fontSize: 13.5, marginBottom: 8 }}>वेतन-महीना: <b>{fmtFull(cycle.start)} – {fmtFull(cycle.end)}</b> · वेतन {rs(cycle.rate)}</div>
      {cycle.workDays > 0 && (
        <div style={{ background: C.soft, borderRadius: 10, padding: '7px 10px', fontSize: 12.5, marginBottom: 8 }}>
          app की हाज़िरी: {cycle.present} दिन आए / {cycle.workDays} काम के दिन (रविवार छोड़कर)
          {hint > 0 && <button onClick={() => setDays(String(hint))} style={{ ...btn('#fff', C.blue, C.line), padding: '3px 8px', fontSize: 12, marginLeft: 6 }}>{hint} दिन भरें</button>}
          <div style={{ color: C.sub }}>हाज़िरी सिर्फ़ जानकारी है — छुट्टी आप तय करें (जिनकी छुट्टी माफ़ है, वे न गिनें)।</div>
        </div>
      )}
      <label style={{ fontSize: 13, fontWeight: 800 }}>कितने दिन की कटौती
        <input type="number" inputMode="numeric" min="0" max="31" value={days} onChange={ev => setDays(ev.target.value)} style={{ ...fld, fontSize: 18, fontWeight: 900, marginTop: 3 }} autoFocus />
      </label>
      <div style={{ fontSize: 13, marginTop: 6 }}>कटौती: {rs(cycle.rate)} ÷ {PER_DAY_DIV} × {n} = <b style={{ color: C.red }}>{rs(Math.round(cycle.rate / PER_DAY_DIV * n))}</b></div>
      <button disabled={busy} onClick={() => run(() => jfetch(`/api/salary-entities/${e._id}/leave`, { method: 'POST', body: JSON.stringify({ cycle: cycle.start, days: n }) }))}
        style={{ ...btn(C.blue), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Box>
  );
}

function LeftForm({ L, today, busy, run, Box }) {
  const { e } = L;
  const [date, setDate] = useState(today);
  const tmp = ledger({ ...e, endDate: date }, L.pays, [], today);
  return (
    <Box title={`🚪 ${e.name} — ${e.type === 'rent' ? 'किराया बंद' : 'काम छोड़ दिया'}`}>
      <label style={{ fontSize: 13, fontWeight: 800 }}>आख़िरी दिन
        <input type="date" value={date} min={e.startDate} max={today} onChange={ev => setDate(ev.target.value)} style={{ ...fld, marginTop: 3 }} />
      </label>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 13.5, marginTop: 10, lineHeight: 1.6 }}>
        आख़िरी (आधे) महीने का वेतन सिर्फ़ उतने दिन का गिना जाएगा।<br />
        <b>पूरा हिसाब: {tmp.totals.due > 0 ? <span style={{ color: C.red }}>{rs(tmp.totals.due)} देना है</span> : tmp.totals.due < 0 ? <span style={{ color: C.amber }}>{rs(-tmp.totals.due)} ज़्यादा दिया — वसूलना है</span> : <span style={{ color: C.green }}>बराबर ✅</span>}</b>
        {e.type === 'staff' && <div style={{ color: C.sub, fontSize: 12 }}>स्टाफ़ लॉगिन, हाज़िरी और पॉप-अप सूची से भी हट जाएँगे। हिसाब "🗄️ पुराने" में रहेगा।</div>}
      </div>
      <button disabled={busy} onClick={() => run(() => jfetch(`/api/salary-entities/${e._id}/left`, { method: 'POST', body: JSON.stringify({ endDate: date }) }))}
        style={{ ...btn(C.amber), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Box>
  );
}

function EntityForm({ e, from, today, busy, run, Box, ents }) {
  const [name, setName] = useState(e?.name || from?.name || '');
  const [type, setType] = useState(e?.type || 'staff');
  const [amount, setAmount] = useState(String(e ? historyOf(e)[0].amount : from?.monthlySalary || ''));
  const [start, setStart] = useState(e?.startDate || (from?.joinDate && /^\d{4}-\d{2}-\d{2}/.test(from.joinDate) ? from.joinDate.slice(0, 10) : today));
  const [phone, setPhone] = useState(e?.phone || from?.phone || '');
  const [notes, setNotes] = useState(e?.notes || '');
  const [replaces, setReplaces] = useState('');
  const save = () => run(async () => {
    if (!name.trim()) throw new Error('नाम भरें');
    if (e) {
      await jfetch(`/api/salary-entities/${e._id}`, { method: 'PUT', body: JSON.stringify({ name: name.trim(), monthlyAmount: Number(amount) || 0, startDate: start, phone, notes }) });
    } else {
      await jfetch('/api/salary-entities', { method: 'POST', body: JSON.stringify({ name: name.trim(), type, monthlyAmount: Number(amount) || 0, startDate: start, phone, notes, staffRef: from?.id || '', replaces: replaces || null }) });
    }
  });
  return (
    <Box title={e ? `✏️ ${e.name} — सुधारें` : '➕ नया खाता'}>
      {!e && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          {[['staff', '👤 स्टाफ़'], ['rent', '🏠 किराया']].map(([k, l]) => (
            <button key={k} onClick={() => setType(k)} style={{ ...btn(type === k ? C.ink : '#fff', type === k ? '#fff' : C.ink, type === k ? C.ink : C.line), flex: 1 }}>{l}</button>
          ))}
        </div>
      )}
      <label style={{ fontSize: 13, fontWeight: 800 }}>नाम<input value={name} onChange={ev => setName(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 800 }}>{e ? 'शुरुआती' : ''} {type === 'rent' ? 'किराया' : 'वेतन'} ₹<input type="number" inputMode="numeric" value={amount} onChange={ev => setAmount(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
        <label style={{ fontSize: 13, fontWeight: 800 }}>शुरू की तारीख़<input type="date" value={start} max={today} onChange={ev => setStart(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
      </div>
      {e && historyOf(e).length > 1 && <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>यह पहला (शुरुआती) वेतन है — बाद के बदलाव "📈 वेतन बदलें" में हैं।</div>}
      <input value={phone} onChange={ev => setPhone(ev.target.value)} placeholder="फ़ोन (हिसाब भेजने के लिए)" inputMode="tel" style={{ ...fld, marginTop: 8 }} />
      <input value={notes} onChange={ev => setNotes(ev.target.value)} placeholder="नोट" style={{ ...fld, marginTop: 8 }} />
      {!e && (
        <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginTop: 8 }}>किसकी जगह आया (वैकल्पिक)
          <select value={replaces} onChange={ev => setReplaces(ev.target.value)} style={{ ...fld, marginTop: 3 }}>
            <option value="">— किसी की जगह नहीं —</option>
            {ents.filter(x => x.type === type && !x.endDate && !x.hidden).map(x => <option key={x._id} value={x.name}>{x.name} (उनका खाता इसी तारीख़ से बंद होगा)</option>)}
          </select>
        </label>
      )}
      <button disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', marginTop: 12, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Box>
  );
}

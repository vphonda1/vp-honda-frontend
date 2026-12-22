// ════════════════════════════════════════════════════════════════════════════
// SalaryKhataPage.jsx — 💵 सैलरी व किराया — एक ही खाता (v2) 🆕   (route: /salary-management)
//
// सब आपस में जुड़ा:
//   • स्टाफ़ सूची (Staff पेज) — हर कर्मचारी अपने-आप दिखता है (खाता न हो तो भी)
//   • हाज़िरी (/api/attendance) — हर महीने: आए, छुट्टी, आधा दिन, देरी → कटौती (Staff पेज वाले नियम)
//   • भुगतान (/api/salaries) — इस पेज से हो या Staff पेज से: वेतन, एडवांस, इंसेंटिव,
//     बोनस, insurance, जुर्माना, TDS — सब एक ही जगह
//   • 🧾 सैलरी पर्ची (हर महीने) और 📄 Form 16 / Form 130 (वित्त-वर्ष) — इसी हिसाब से
// हिसाब का नियम: utils/salaryLedger.js  ·  यही अकेला सैलरी पेज है (पुराना /salary-management/old अब यहीं आता है)
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import {
  ledger, khataText, historyOf, yearSummary, istToday, fmtD, fmtFull, fmtMonth, rs, nextMonth, STD_DEDUCTION,
  PF_RATE, ESI_EMP, ESI_ER, ESI_LIMIT, pfCeiling, ptMP, fmtRange, switchRow, showSwitch,
} from '../utils/salaryLedger';

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', bg: '#f1f5f9', red: '#DC0000', green: '#16a34a', amber: '#b45309', blue: '#2563eb', navy: '#1e1b4b', purple: '#7c3aed' };
const btn = (bg, fg = '#fff', bd) => ({ background: bg, color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '9px 12px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 });
const fld = { border: `1px solid ${C.line}`, borderRadius: 9, padding: '9px 10px', fontSize: 15, background: '#fff', color: C.ink, boxSizing: 'border-box', width: '100%' };
const card = { background: '#fff', border: `1px solid ${C.line}`, borderRadius: 14, padding: 12, marginBottom: 10 };
const chip = { background: C.soft, border: `1px solid ${C.line}`, borderRadius: 999, padding: '3px 9px' };
const SHOP = { name: 'VP HONDA', sub: 'Authorised Honda Two-Wheeler Dealer', addr: 'Narsinghgarh Road, Parwaliya Sadak, Bhopal (M.P.)' };

// भुगतान के प्रकार — Staff पेज वाले भी
const TYPES = [
  ['salary', '💵 वेतन दिया', 'बने हुए वेतन का भुगतान'],
  ['advance', '🤝 एडवांस दिया', 'पहले दिया पैसा — बाक़ी में से अपने-आप घटेगा'],
  ['incentive', '⭐ इंसेंटिव', 'उस महीने के वेतन में जुड़ेगा (देना बढ़ेगा)'],
  ['bonus', '🎁 बोनस', 'उस महीने के वेतन में जुड़ेगा'],
  ['insurance', '🛡️ Insurance (कटेगा)', 'उस महीने के वेतन से कटेगा'],
  ['deduction', '✂️ जुर्माना / नुकसान', 'उस महीने के वेतन से कटेगा'],
  ['tds', '🏛️ TDS काटा', 'टैक्स काटकर सरकार को जमा — Form 16/130 में दिखेगा'],
];
// 🏠 किराये के प्रकार — सिक्योरिटी जमा अलग गिनी जाती है (किराये में नहीं)
const RENT_TYPES = [
  ['salary', '🏠 किराया दिया', 'उस महीने का किराया दिया'],
  ['deposit', '🔐 सिक्योरिटी जमा दी', 'मकान लेते समय दी — किराये में नहीं गिनेगी, अलग "जमा" में दिखेगी'],
  ['deposit_adjust', '🔄 जमा से किराया काटा', 'जमा में से किराया चुकाया — बाक़ी किराया घटेगा, जमा भी घटेगी'],
  ['deposit_back', '↩️ जमा वापस मिली', 'मकान-मालिक ने जमा लौटा दी'],
  ['bonus', '➕ बिल / बक़ाया जोड़ें', 'बिजली, पानी, मरम्मत या छूटा किराया — देना बढ़ेगा'],
  ['deduction', '➖ छूट / कटौती', 'किराये में छूट मिली — देना घटेगा'],
  ['advance', '🤝 एडवांस किराया', 'आगे के महीनों का किराया पहले दिया'],
];
const TYPE_LABEL = { salary: 'वेतन', advance: 'एडवांस', incentive: 'इंसेंटिव', bonus: 'बोनस', insurance: 'Insurance', deduction: 'जुर्माना', tds: 'TDS',
  deposit: 'सिक्योरिटी जमा दी', deposit_back: 'जमा वापस मिली', deposit_adjust: 'जमा से किराया काटा' };
const RENT_LABEL = { ...TYPE_LABEL, salary: 'किराया दिया', bonus: 'बिल/बक़ाया जोड़ा', deduction: 'छूट', advance: 'एडवांस किराया' };
const labelOf = (t, e) => (e?.type === 'rent' ? RENT_LABEL : TYPE_LABEL)[t] || t;
const typesFor = e => (e?.type === 'rent' ? RENT_TYPES : TYPES);
// देना (due) पर असर: +1 बढ़ाता, −1 घटाता, 0 कुछ नहीं
const dueEffect = t => (t === 'incentive' || t === 'bonus' ? 1 : t === 'deposit' || t === 'deposit_back' ? 0 : -1);
const PER_MONTH_TYPES = ['incentive', 'bonus', 'insurance', 'deduction'];

async function jfetch(path, opts) {
  const r = await fetch(api(path), { headers: { 'Content-Type': 'application/json' }, ...opts });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `गड़बड़ी (${r.status})`);
  return d;
}
const lc = s => String(s || '').trim().toLowerCase();

export default function SalaryKhataPage() {
  const [sp] = useSearchParams();
  const [ents, setEnts] = useState(null);
  const [pays, setPays] = useState([]);
  const [att, setAtt] = useState([]);
  const [staff, setStaff] = useState([]);
  const [shop, setShop] = useState({});
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('staff');
  const [open, setOpen] = useState(null);
  const [modal, setModal] = useState(null);
  const today = istToday();

  const load = useCallback(async () => {
    setErr('');
    try {
      const [e, p, a, s, sh] = await Promise.all([
        jfetch('/api/salary-entities'), jfetch('/api/salaries'),
        jfetch('/api/attendance').catch(() => []), jfetch('/api/staff').catch(() => []),
        jfetch('/api/attendance/shop/settings').catch(() => ({})),
      ]);
      setEnts(Array.isArray(e) ? e : []); setPays(Array.isArray(p) ? p : []);
      setAtt(Array.isArray(a) ? a : []); setStaff(Array.isArray(s) ? s : []);
      setShop((Array.isArray(sh) ? sh[0] : sh) || {});
    } catch (x) { setErr(x.message); setEnts([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // स्टाफ़ सूची के वे लोग जिनका खाता नहीं — अपने-आप (आभासी) खाते से दिखें, कुछ न छूटे
  const allEnts = useMemo(() => {
    const list = [...(ents || [])];
    for (const s of staff) {
      if (list.some(e => e.type === 'staff' && (lc(e.name) === lc(s.name) || (e.staffRef && String(e.staffRef) === String(s.id))))) continue;
      list.push({ _id: `staff:${s.id}`, virtual: true, name: s.name, type: 'staff', monthlyAmount: Number(s.monthlySalary) || 0,
        startDate: /^\d{4}-\d{2}-\d{2}/.test(s.joinDate || '') ? s.joinDate.slice(0, 10) : today, staffRef: String(s.id), phone: s.phone || '' });
    }
    return list;
  }, [ents, staff, today]);
  const staffOf = e => staff.find(s => (e.staffRef && String(s.id) === String(e.staffRef)) || lc(s.name) === lc(e.name)) || null;

  const books = useMemo(() => allEnts.map(e => ledger(e, pays, att, today, shop)), [allEnts, pays, att, today, shop]);
  const active = books.filter(L => !L.e.hidden && !L.e.endDate);
  const list = tab === 'old' ? books.filter(L => L.e.hidden || L.e.endDate) : active.filter(L => L.e.type === tab);
  const sumPos = arr => arr.reduce((t, L) => t + Math.max(0, L.totals.netToday), 0);
  const sumNeg = arr => arr.reduce((t, L) => t + Math.max(0, -L.totals.netToday), 0);
  const sumEnd = active.reduce((t, L) => t + Math.max(0, L.totals.netMonthEnd), 0);
  const monthLast = active.find(L => L.run && !L.run.notStarted)?.run.monthEnd || today;
  const curMk = today.slice(0, 7);
  const curPaid = active.reduce((t, L) => t + (L.months.find(m => m.mk === curMk)?.paid || 0), 0);
  const oldDue = books.filter(L => (L.e.hidden || L.e.endDate) && Math.abs(L.totals.net) >= 1);
  const openL = books.find(L => L.e._id === open);
  const rulesTxt = shop.attendanceRulesStartDate ? `हाज़िरी की कटौती ${fmtMonth(shop.attendanceRulesStartDate.slice(0, 7))} से लागू · देरी ${shop.lateAfter || '09:30'} के बाद ₹${shop.latePenalty ?? 50}` : '🕊️ हाज़िरी की कटौती अभी लागू नहीं (Staff पेज → सेटिंग में "नियम कब से" तय करें)';

  // ?staff=नाम — Staff पेज से सीधा खाता
  useEffect(() => {
    const q = sp.get('staff');
    if (q && books.length && !open) { const L = books.find(x => lc(x.e.name) === lc(q) || String(x.e.staffRef) === q); if (L) setOpen(L.e._id); }
  }, [sp, books]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.ink, padding: '14px 12px 110px' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: '12px 14px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 19, fontWeight: 900 }}>💵 सैलरी व किराया — खाता</div>
            <div style={{ fontSize: 12, opacity: .9 }}>हाज़िरी · भुगतान · पर्ची · Form 16 — सब एक जगह</div>
          </div>
          <button onClick={() => setModal({ kind: 'add' })} style={btn('#fff', C.ink)}>➕ नया</button>
        </div>

        {err && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>⚠️ {err}</div>}
        {!ents ? <div style={{ textAlign: 'center', color: C.sub, padding: 30 }}>⏳ खुल रहा है…</div> : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginBottom: 8 }}>
              {[
                ['👉 आज तक कुल देना है', rs(sumPos(active)), C.red, `${fmtFull(today)} तक के दिनों का`],
                ['📌 महीना पूरा होने पर', rs(sumEnd), C.red, `${fmtFull(monthLast)} तक कुल देना होगा`],
                ['🤝 ज़्यादा दिया / जमा', rs(sumNeg(active)), C.amber, 'जिनसे वापस लेना है'],
                ['📅 हर महीने कुल', rs(active.reduce((t, L) => t + L.rateNow, 0)), C.blue, `${active.filter(L => L.e.type === 'staff').length} स्टाफ़ · ${active.filter(L => L.e.type === 'rent').length} किराया`],
                ['💵 इस महीने दिया', rs(curPaid), C.green, fmtMonth(curMk)],
              ].map(([l, v, c, s]) => (
                <div key={l} style={{ ...card, marginBottom: 0, borderTop: `4px solid ${c}` }}>
                  <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 800 }}>{l}</div>
                  <div style={{ fontSize: 21, fontWeight: 900, color: c }}>{v}</div>
                  <div style={{ fontSize: 11, color: C.sub }}>{s}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 12, color: C.sub, margin: '0 0 8px' }}>{rulesTxt}</div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              {[['staff', `👷 स्टाफ़ (${active.filter(L => L.e.type === 'staff').length})`], ['rent', `🏠 किराया (${active.filter(L => L.e.type === 'rent').length})`], ['old', `🗄️ पुराने (${books.length - active.length})`]].map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} style={{ ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink, tab === k ? C.red : C.line), flex: 1, padding: '8px 6px', fontSize: 12.5 }}>{l}</button>
              ))}
            </div>
            {tab !== 'old' && oldDue.length > 0 && (
              <div style={{ fontSize: 12.5, color: C.amber, margin: '0 0 8px', fontWeight: 700 }}>
                ⚠️ पुराने (बंद) खातों में अभी हिसाब बाक़ी: {oldDue.map(L => `${L.e.name} ${L.totals.net > 0 ? rs(L.totals.net) + ' देना' : rs(-L.totals.net) + ' लेना'}`).join(' · ')}
              </div>
            )}
            {tab !== 'old' && showSwitch(today) && <SwitchCard books={active} today={today} onOpen={id => setOpen(id)} />}
            {list.length === 0 && <div style={{ ...card, color: C.sub }}>यहाँ कोई नहीं।</div>}
            {list.map(L => <PersonCard key={L.e._id} L={L} onOpen={() => setOpen(L.e._id)} onAct={kind => setModal({ kind, e: L.e, L })} />)}

            <div style={{ ...card, marginTop: 10, fontSize: 12.5, lineHeight: 1.7, color: C.ink }}>
              <b>📘 कैसे चलाएँ — सिर्फ़ 3 काम</b>
              <div>1️⃣ <b>एक बार:</b> कर्मचारी का "📒 खाता खोलें" → <b>⚙️ ढाँचा</b> में Basic / DA / HRA / PF भरें।</div>
              <div>2️⃣ <b>पैसे देते समय:</b> "💵 भुगतान" — वेतन, एडवांस, इंसेंटिव सब यहीं।</div>
              <div>3️⃣ <b>पर्ची / Form 16:</b> खाता → <b>🧾 पर्ची</b> (महीना चुनें) या <b>📄 Form 16</b> (साल चुनें) → PDF।</div>
              <div style={{ color: C.sub, fontSize: 11.5, marginTop: 4 }}>हाज़िरी अपने-आप जुड़ती है (रविवार पैसे वाली छुट्टी) · Staff पेज पर दिया भुगतान भी यहीं दिखता है।</div>
            </div>
          </>
        )}
      </div>

      {openL && <Khata L={openL} st={staffOf(openL.e)} today={today} onClose={() => setOpen(null)} onAct={(kind, extra) => setModal({ kind, e: openL.e, L: openL, ...extra })} reload={load} />}
      {modal && <Modal m={modal} st={modal.e ? staffOf(modal.e) : null} today={today} close={() => setModal(null)} reload={load} ents={ents || []} />}
    </div>
  );
}

// आभासी (स्टाफ़ सूची वाला) खाता पहली बार किसी काम पर पक्का बनाओ
async function ensureEntity(e) {
  if (!e.virtual) return e;
  return jfetch('/api/salary-entities', { method: 'POST', body: JSON.stringify({
    name: e.name, type: 'staff', monthlyAmount: e.monthlyAmount, startDate: e.startDate, staffRef: e.staffRef, phone: e.phone,
  }) });
}

// ════════════════════════════════════════════════════════════════════════════
function AttLine({ m, isStaff }) {
  if (!isStaff || !m || m.notStarted) return null;
  return (
    <span>
      🕘 हाज़िरी <b>{m.present}</b>/{m.elapsed} दिन{m.half ? ` (${m.half} आधे)` : ''}
      {m.absent ? <> · छुट्टी <b style={{ color: C.red }}>{m.absent}</b> (−{rs(m.absentCut)})</> : ''}
      {m.lateCount ? <> · देरी <b style={{ color: C.amber }}>{m.lateCount}</b> (−{rs(m.lateCut)})</> : ''}
      {!m.rulesOn && !m.overridden ? <span style={{ color: C.sub }}> · कटौती लागू नहीं</span> : ''}
      {m.overridden ? <span style={{ color: C.purple }}> · ✏️ बदला गया</span> : ''}
    </span>
  );
}

function PersonCard({ L, onOpen, onAct }) {
  const { e, totals: t, run } = L;
  const ended = e.hidden || e.endDate;
  const net = t.netToday;                                // आज तक का, जमा (security) गिनकर
  const dueColor = net > 0 ? C.red : net < 0 ? C.amber : C.green;
  const isStaff = e.type !== 'rent';
  return (
    <div style={{ ...card, borderLeft: `5px solid ${dueColor}` }}>
      <button onClick={onOpen} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: C.ink }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 16 }}>{isStaff ? '👤' : '🏠'} {e.name}{e.hidden ? ' · 🗑️ हटाया' : e.endDate ? ' · 🚪 छोड़ा' : ''}</div>
          <div style={{ fontSize: 12.5, color: C.sub }}>
            {rs(L.rateNow)}/महीना{isStaff && e.structure ? ' · ढाँचा ✓' : ''}{isStaff && t.pf ? ' · PF' : ''}
          </div>
          <div style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>अब तक दिया {rs(t.paid)}{t.depositHeld ? ` · जमा ${rs(t.depositHeld)}` : ''}</div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 800 }}>{fmtD(t.todayTo)} तक {net > 0 ? 'देना है' : net < 0 ? (t.depositHeld > 0 ? 'वापस लेना' : 'ज़्यादा दिया') : 'बराबर ✅'}</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: dueColor }}>{rs(Math.abs(net))}</div>
        </div>
      </button>
      {run && !run.notStarted && !ended && (
        <div style={{ background: C.soft, borderRadius: 9, padding: '6px 9px', fontSize: 12.5, marginTop: 7, lineHeight: 1.6 }}>
          📌 <b>{fmtFull(t.monthTo)} तक</b> (पूरा महीना): <b style={{ color: t.netMonthEnd > 0 ? C.red : C.amber }}>{t.netMonthEnd >= 0 ? `${rs(t.netMonthEnd)} देना होगा` : `${rs(-t.netMonthEnd)} ${t.depositHeld > 0 ? 'वापस लेना' : 'ज़्यादा दिया'}`}</b>
          {isStaff && <div style={{ color: C.sub, fontSize: 12 }}><AttLine m={run} isStaff /></div>}
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>
        <button onClick={() => onAct('pay')} style={{ ...btn(C.green), flex: 1 }}>{isStaff ? '💵 भुगतान' : '💵 किराया / जमा'}</button>
        <button onClick={onOpen} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>📒 खाता खोलें</button>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📒 खाता — ऊपर 4 बटन: 📊 हिसाब · 🧾 पर्ची · 📄 Form 16 · ⚙️ वेतन ढाँचा
// ════════════════════════════════════════════════════════════════════════════
function Khata({ L, st, today, onClose, onAct, reload }) {
  const { e, totals: t } = L;
  const isStaff = e.type !== 'rent';
  const [tab, setTab] = useState(isStaff && !e.structure && !e.endDate ? 'setup' : 'hisab');
  const [msg, setMsg] = useState('');
  const tabs = isStaff ? [['hisab', '📊 हिसाब'], ['slip', '🧾 पर्ची'], ['f16', '📄 Form 16/130'], ['setup', '⚙️ ढाँचा']] : [['hisab', '📊 हिसाब'], ['setup', '⚙️ किराया']];
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 205, background: 'rgba(15,23,42,.55)', overflowY: 'auto', padding: '14px 8px 90px' }} onClick={ev => ev.target === ev.currentTarget && onClose()}>
      <div style={{ maxWidth: 860, margin: '0 auto', background: C.bg, borderRadius: 16, padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: 17 }}>📒 {e.name}</div>
            <div style={{ fontSize: 12, color: C.sub }}>{rs(L.rateNow)}/महीना{st?.position ? ` · ${st.position}` : ''}{e.endDate ? ` · ${fmtFull(e.endDate)} को छोड़ा` : ''}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: C.sub, fontWeight: 800 }}>{fmtD(t.todayTo)} तक {t.netToday > 0 ? 'देना है' : t.netToday < 0 ? (t.depositHeld > 0 ? 'वापस लेना' : 'ज़्यादा दिया') : 'बराबर'}</div>
            <div style={{ fontSize: 19, fontWeight: 900, color: t.netToday > 0 ? C.red : t.netToday < 0 ? C.amber : C.green }}>{rs(Math.abs(t.netToday))}</div>
          </div>
          <button onClick={onClose} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 11px' }} aria-label="बंद करें">✕</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tabs.length}, 1fr)`, gap: 5, marginBottom: 10 }}>
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{ ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink, tab === k ? C.red : C.line), padding: '9px 4px', fontSize: 12.5 }}>{l}</button>
          ))}
        </div>
        {msg && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>{msg}</div>}
        {tab === 'hisab' && <HisabTab L={L} st={st} today={today} onAct={onAct} reload={reload} setMsg={setMsg} />}
        {tab === 'slip' && <SlipTab L={L} st={st} today={today} />}
        {tab === 'f16' && <Form16Tab L={L} st={st} today={today} />}
        {tab === 'setup' && <SetupTab L={L} today={today} onAct={onAct} reload={reload} setMsg={setMsg} />}
      </div>
    </div>
  );
}

// 📅 तीन तारीख़ें, तीन आँकड़े — "कितना देना है" में कोई शक न रहे
function DueBox({ L }) {
  const t = L.totals, m = L.run && !L.run.notStarted ? L.run : null;
  const line = (l, sub, v, bold) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderTop: `1px dashed ${C.line}` }}>
      <span style={{ fontSize: 13.5, fontWeight: bold ? 900 : 600 }}>{l}<div style={{ fontSize: 11.5, color: C.sub, fontWeight: 500 }}>{sub}</div></span>
      <b style={{ fontSize: bold ? 17 : 14.5, whiteSpace: 'nowrap', color: v > 0 ? C.red : v < 0 ? C.amber : C.green }}>{v > 0 ? `${rs(v)} देना` : v < 0 ? `${rs(-v)} ज़्यादा दिया` : 'बराबर ✅'}</b>
    </div>
  );
  if (!m) return null;
  return (
    <div style={{ ...card, borderLeft: `5px solid ${C.red}` }}>
      <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 4 }}>📅 किस तारीख़ तक कितना</div>
      {t.doneTo && line(`${fmtFull(t.doneTo)} तक`, 'पिछला पूरा महीना', t.due)}
      {line(`आज ${fmtFull(t.todayTo)} तक`, `इस महीने के ${m.daysTill} दिन का ${rs(m.earnedTill)} जुड़ा`, t.dueToday, true)}
      {line(`${fmtFull(t.monthTo)} तक`, `पूरे महीने का ${rs(m.earned)} जुड़ा`, t.dueMonthEnd, true)}
      {t.depositHeld !== 0 && <div style={{ fontSize: 12, color: C.purple, fontWeight: 700, borderTop: `1px dashed ${C.line}`, paddingTop: 5 }}>🔐 इसमें जमा {rs(t.depositHeld)} नहीं गिनी</div>}
    </div>
  );
}

// 🗓️ 1 जनवरी 2027 से सबका महीना 1 तारीख़ से — 31 दिसंबर तक किसको कितने दिन का कितना
function SwitchCard({ books, today, onOpen }) {
  const rows = books.map(L => ({ L, r: switchRow(L) })).filter(x => x.r);
  const [show, setShow] = useState(true);
  if (!rows.length) return null;
  const inJan = today >= '2027-01-01';
  const sum = t => rows.filter(x => !t || x.L.e.type === t).reduce((a, x) => a + Math.max(0, x.r.left), 0);
  const left = v => (v > 0 ? `${rs(v)} देना` : v < 0 ? `${rs(-v)} ज़्यादा दिया` : 'बराबर ✅');
  const print = () => openPrint('31 दिसंबर 2026 तक का हिसाब', `${header('31 दिसंबर 2026 तक का हिसाब — 1 जनवरी 2027 से सबका महीना 1 तारीख़ से')}
<table><tr><th>नाम</th><th>पुराना महीना</th><th>बचे दिन</th><th class="r">इन दिनों का</th><th class="r">उससे पहले का</th><th class="r">31 दिस तक कुल</th></tr>
${rows.map(({ r }) => `<tr><td><b>${esc(r.e.name)}</b>${r.e.type === 'rent' ? ' (किराया)' : ''}<br>${inr(r.rate)}/महीना</td><td>${r.oldCycle || '1 तारीख़ से'}</td><td>${fmtD(r.from)} – ${fmtD(r.to)}<br><b>${r.days} दिन</b></td><td class="r">${inr(r.amount)}</td><td class="r">${r.before >= 0 ? inr(r.before) : `− ${inr(-r.before)}`}</td><td class="r"><b>${left(r.left)}</b></td></tr>`).join('')}
<tr class="tot"><td colspan="5">कुल देना (स्टाफ़ ${inr(sum('staff'))} + किराया ${inr(sum('rent'))})</td><td class="r">${inr(sum())}</td></tr></table>
<div class="note">बचे दिनों का = मासिक रक़म ÷ 31 × दिन। ${fmtFull(today)} तक की entries से बना।</div>`);
  return (
    <div style={{ ...card, border: `2px solid ${C.blue}` }}>
      <button onClick={() => setShow(!show)} aria-expanded={show} style={{ width: '100%', background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: C.ink, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span><b style={{ fontSize: 15 }}>🗓️ 1 जनवरी 2027 से सबका महीना 1 तारीख़ से</b>
          <div style={{ fontSize: 12, color: C.sub }}>31 दिसंबर 2026 तक का {inJan ? 'बचा हुआ' : 'पूरा'} हिसाब चुकाना है</div></span>
        <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b style={{ fontSize: 18, color: C.red }}>{rs(sum())}</b><div style={{ fontSize: 11, color: C.sub }}>{show ? '▲' : '▼'}</div></span>
      </button>
      {show && (
        <>
          {rows.map(({ L, r }) => (
            <button key={r.e._id} onClick={() => onOpen(r.e._id)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: `1px dashed ${C.line}`, padding: '8px 0', marginTop: 4, cursor: 'pointer', color: C.ink }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b style={{ fontSize: 14 }}>{L.e.type === 'rent' ? '🏠' : '👤'} {r.e.name}</b>
                <b style={{ fontSize: 14.5, color: r.left > 0 ? C.red : r.left < 0 ? C.amber : C.green }}>{left(r.left)}</b>
              </div>
              <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.6 }}>
                {r.oldCycle ? `पुराना महीना ${r.oldCycle} · ` : ''}<b style={{ color: C.ink }}>{fmtD(r.from)} – {fmtD(r.to)} = {r.days} दिन</b> का {rs(r.amount)}
                <div>{fmtD(r.beforeTo)} तक का: {r.before >= 0 ? `${rs(r.before)} बाक़ी` : `${rs(-r.before)} ज़्यादा दिया (घटाया)`}{r.paidAfter > 0 ? ` · जनवरी में दिया ${rs(r.paidAfter)} घटाया` : ''}</div>
              </div>
            </button>
          ))}
          <div style={{ fontSize: 12, color: C.sub, borderTop: `1px dashed ${C.line}`, paddingTop: 6 }}>स्टाफ़ {rs(sum('staff'))} + किराया {rs(sum('rent'))}. यह चुकाने के बाद 1 जनवरी से हर महीना 1 से 30/31 तारीख़ का चलेगा।</div>
          <button onClick={print} style={{ ...btn(C.navy), width: '100%', marginTop: 8 }}>🖨️ सबकी सूची (PDF)</button>
        </>
      )}
    </div>
  );
}

function HisabTab({ L, st, today, onAct, reload, setMsg }) {
  const { e, totals: t } = L;
  const [openMk, setOpenMk] = useState(today.slice(0, 7));
  const [more, setMore] = useState(false);
  const ended = e.hidden || e.endDate;
  const isStaff = e.type !== 'rent';
  const cancelPay = async (p) => {
    if (!window.confirm(`यह entry हटाएँ?\n${labelOf(p.type, e)} ${rs(p.amount)} · ${fmtFull(p.day)}`)) return;
    try { await jfetch(`/api/salaries/${p._id}`, { method: 'DELETE' }); reload(); } catch (x) { setMsg('⚠️ ' + x.message); }
  };
  const share = () => {
    const txt = khataText(L);
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else window.open(`https://wa.me/${e.phone ? '91' + String(e.phone).replace(/\D/g, '').slice(-10) : ''}?text=${encodeURIComponent(txt)}`, '_blank');
  };
  const settleDeposit = async () => {
    const amt = Math.round(Math.min(t.depositHeld, t.due));
    if (!window.confirm(`जमा ${rs(t.depositHeld)} में से बाक़ी किराया ${rs(amt)} काटें?\nइसके बाद जमा ${rs(t.depositHeld - amt)} बचेगी।`)) return;
    try {
      const day = e.endDate && e.endDate < today ? e.endDate : today;
      await jfetch('/api/salaries', { method: 'POST', body: JSON.stringify({ staffName: e.name, staffId: e.staffRef || String(e.name).toLowerCase().replace(/\s+/g, '_'), staffPosition: 'Rent',
        type: 'deposit_adjust', amount: amt, paymentDate: day, forMonth: Number(day.slice(5, 7)), forYear: Number(day.slice(0, 4)), notes: 'जमा से किराया काटा', paidBy: 'मालिक' }) });
      reload();
    } catch (x) { setMsg('⚠️ ' + x.message); }
  };
  const tiles = isStaff
    ? [[`✅ ${fmtFull(t.todayTo)} तक बना`, rs(t.earnedDone + (t.dueToday - t.due)), C.ink], ['💵 अब तक दिया', rs(t.paid), C.green], ...(t.advance ? [['🤝 इसमें एडवांस', rs(t.advance), C.amber]] : []),
       ...(t.pf || t.esi || t.pt ? [['🏛️ PF/ESI/PT कटा', rs(t.pf + t.esi + t.pt), C.purple]] : [])]
    : [[`✅ ${fmtFull(t.todayTo)} तक किराया`, rs(t.earnedDone + (t.dueToday - t.due)), C.ink], ['🏠 अब तक दिया', rs(t.paid), C.green], ...(t.depositGiven ? [['🔐 जमा अभी', rs(t.depositHeld), C.purple], [t.dueToday >= 0 ? '🏠 किराया बाक़ी' : '🏠 किराया ज़्यादा', rs(Math.abs(t.dueToday)), t.dueToday > 0 ? C.red : C.amber]] : [])];
  const rows = [...L.months].reverse();
  return (
    <>
      <div style={{ ...card, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
        {tiles.map(([l, v, c]) => <div key={l}><div style={{ fontSize: 11.5, color: C.sub, fontWeight: 700 }}>{l}</div><div style={{ fontSize: 18, fontWeight: 900, color: c }}>{v}</div></div>)}
      </div>
      <DueBox L={L} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        <button onClick={() => onAct('pay')} style={{ ...btn(C.green), flex: 1 }}>{isStaff ? '💵 भुगतान / इंसेंटिव' : '💵 किराया / जमा'}</button>
        <button onClick={share} style={{ ...btn('#25D366'), flex: 1 }}>📤 हिसाब भेजें</button>
        {t.depositHeld > 0 && t.due > 0 && <button onClick={settleDeposit} style={btn(C.purple)}>🔄 जमा से बराबर करें</button>}
        <button onClick={() => setMore(!more)} style={btn('#fff', C.ink, C.line)} aria-expanded={more}>⋯ और</button>
      </div>
      {more && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {!e.virtual && <button onClick={() => onAct('edit')} style={btn('#fff', C.ink, C.line)}>✏️ नाम/तारीख़ सुधारें</button>}
          {!ended && <button onClick={() => onAct('left')} style={btn('#fff', C.amber, C.line)}>🚪 {isStaff ? 'काम छोड़ा' : 'किराया बंद'}</button>}
          {ended && !e.virtual && <button onClick={() => onAct('rejoin')} style={btn('#fff', C.green, C.line)}>↩️ वापस चालू</button>}
          {!e.hidden && <button onClick={() => onAct('hide')} style={btn('#fff', C.red, C.line)}>🗑️ हटाएँ</button>}
        </div>
      )}
      <div style={{ fontWeight: 900, fontSize: 14, margin: '4px 2px 6px' }}>🗓️ महीने-दर-महीने (दबाकर पूरा देखें)</div>
      {rows.map(m => {
        const isOpen = openMk === m.mk;
        return (
          <div key={m.mk} style={{ ...card, padding: 0, overflow: 'hidden', borderColor: m.running ? '#fcd34d' : C.line }}>
            <button onClick={() => setOpenMk(isOpen ? '' : m.mk)} style={{ width: '100%', textAlign: 'left', background: m.running ? '#fffbeb' : '#fff', border: 'none', padding: '10px 12px', cursor: 'pointer', color: C.ink }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'baseline' }}>
                <b style={{ fontSize: 14 }}>{fmtRange(m)}{m.running ? ' ⏳' : ''}</b>
                <span style={{ fontWeight: 900, color: m.closing > 0 ? C.red : m.closing < 0 ? C.amber : C.green, fontSize: 13.5, textAlign: 'right' }}>{fmtD(m.end)} तक {m.closing >= 0 ? `बाक़ी ${rs(m.closing)}` : `${rs(-m.closing)} ज़्यादा दिया`}</span>
              </div>
              <div style={{ fontSize: 12.5, color: C.sub, marginTop: 2 }}>
                बना <b style={{ color: C.ink }}>{m.notStarted ? '—' : rs(m.earned)}</b> · दिया <b style={{ color: C.ink }}>{rs(m.paid)}</b>
                {isStaff && !m.notStarted ? <> · आए {m.present}/{m.elapsed}{m.absent ? `, छुट्टी ${m.absent}` : ''}{m.lateCount ? `, देरी ${m.lateCount}` : ''}</> : ''}
              </div>
            </button>
            {isOpen && <MonthDetail m={m} L={L} isStaff={isStaff} onAct={onAct} cancelPay={cancelPay} st={st} />}
          </div>
        );
      })}
      <div style={{ fontSize: 11.5, color: C.sub }}>हर महीना 1 तारीख़ से गिना है (जिस महीने काम शुरू हुआ, उसमें उतने ही दिन)। "31 दिस तक बाक़ी" = उस तारीख़ तक कुल बना − उस तारीख़ तक कुल दिया।</div>
    </>
  );
}

// 🧾 पर्ची — महीना चुनो, झलक देखो, PDF बनाओ
function SlipTab({ L, st, today }) {
  const done = L.months.filter(m => !m.notStarted);
  const lastDone = [...done].reverse().find(m => !m.running) || done[done.length - 1];
  const [mk, setMk] = useState(lastDone?.mk || today.slice(0, 7));
  const m = done.find(x => x.mk === mk);
  if (!done.length) return <div style={{ ...card, color: C.sub }}>अभी कोई महीना नहीं।</div>;
  const row = (l, v, c) => <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 13.5 }}><span style={{ color: C.sub }}>{l}</span><b style={{ color: c || C.ink }}>{v}</b></div>;
  return (
    <div style={card}>
      <label style={{ fontSize: 13, fontWeight: 800 }}>किस महीने की पर्ची
        <select value={mk} onChange={ev => setMk(ev.target.value)} style={{ ...fld, marginTop: 4, fontWeight: 800 }}>
          {[...done].reverse().map(x => <option key={x.mk} value={x.mk}>{fmtMonth(x.mk)}{x.running ? ' (चालू — अभी तक)' : ''}</option>)}
        </select>
      </label>
      {m && (
        <div style={{ marginTop: 10 }}>
          {!L.e.structure && <div style={{ fontSize: 12.5, color: C.amber, fontWeight: 700, marginBottom: 6 }}>💡 पर्ची में Basic / HRA / DA / PF अलग दिखाने के लिए पहले "⚙️ ढाँचा" भरें। अभी पूरा वेतन "Basic" में दिखेगा।</div>}
          {row('कुल कमाई (Gross)', rs(m.gross))}
          {m.absentCut + m.lateCut > 0 && row(`छुट्टी ${m.absent} / देरी ${m.lateCount} कटौती`, `− ${rs(m.absentCut + m.lateCut)}`, C.red)}
          {m.pf > 0 && row('PF (12%)', `− ${rs(m.pf)}`, C.red)}
          {m.esi > 0 && row('ESI (0.75%)', `− ${rs(m.esi)}`, C.red)}
          {m.pt > 0 && row('व्यवसाय कर (PT)', `− ${rs(m.pt)}`, C.red)}
          {m.insurance + m.fine > 0 && row('Insurance / जुर्माना', `− ${rs(m.insurance + m.fine)}`, C.red)}
          <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 4 }}>{row('👉 हाथ में (Net)', rs(m.earned), C.green)}</div>
          {row('इस महीने दिया', rs(m.paid))}
          <button onClick={() => printSlip(L, m, st)} style={{ ...btn(C.navy), width: '100%', marginTop: 10, fontSize: 15 }}>🖨️ {fmtMonth(m.mk)} की पर्ची बनाएँ (PDF)</button>
          <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>नई खिड़की खुलेगी → "🖨️ प्रिंट / PDF" → "Save as PDF" चुनें। फिर WhatsApp पर भेज सकते हैं।</div>
        </div>
      )}
    </div>
  );
}

// 📄 Form 16 / Form 130 — वित्त-वर्ष चुनो, झलक, PDF
function Form16Tab({ L, st, today }) {
  const e = L.e;
  const fyNow = Number(today.slice(5, 7)) >= 4 ? Number(today.slice(0, 4)) : Number(today.slice(0, 4)) - 1;
  const fyFirst = Number(e.startDate.slice(5, 7)) >= 4 ? Number(e.startDate.slice(0, 4)) : Number(e.startDate.slice(0, 4)) - 1;
  const [fy, setFy] = useState(fyFirst < fyNow ? fyNow - 1 : fyNow);      // पहले पिछला पूरा साल — फ़ॉर्म उसी का बनता है
  const Y = yearSummary(L, fy);
  const has = Y.from !== '';
  const row = (l, v, c) => <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 13.5 }}><span style={{ color: C.sub }}>{l}</span><b style={{ color: c || C.ink }}>{v}</b></div>;
  return (
    <div style={card}>
      <label style={{ fontSize: 13, fontWeight: 800 }}>वित्त-वर्ष
        <select value={fy} onChange={ev => setFy(Number(ev.target.value))} style={{ ...fld, marginTop: 4, fontWeight: 800 }}>
          {Array.from({ length: Math.max(1, fyNow - fyFirst + 1) }, (_, i) => fyNow - i).map(y => <option key={y} value={y}>{y}-{String(y + 1).slice(2)} (अप्रैल {y} – मार्च {y + 1}) · {y >= 2026 ? 'Form 130 (नया Form 16)' : 'Form 16'}</option>)}
        </select>
      </label>
      <div style={{ marginTop: 10 }}>
        <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 4 }}>{has ? `📅 ${fmtFull(Y.from)} से ${fmtFull(Y.to)} तक का वेतन` : 'इस साल का अभी कोई पूरा महीना नहीं'}</div>
        {Y.partialYear && <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 9, padding: '7px 9px', fontSize: 12.5, marginBottom: 6 }}>⏳ यह साल 31 मार्च {fy + 1} को पूरा होगा — अभी यह सिर्फ़ <b>अब तक का विवरण</b> है। असली {Y.formName} उसके बाद बनेगा (15 जून {fy + 1} तक)।</div>}
        {row('Basic', rs(Y.basic))}{Y.da > 0 && row('DA', rs(Y.da))}{Y.hra > 0 && row('HRA', rs(Y.hra))}{Y.other > 0 && row('अन्य भत्ते', rs(Y.other))}
        {Y.incentive > 0 && row('इंसेंटिव / बोनस', rs(Y.incentive))}
        {Y.lop > 0 && row('छुट्टी / देरी कटौती', `− ${rs(Y.lop)}`, C.red)}
        <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 3 }}>{row('कुल वेतन (Gross)', rs(Y.gross))}</div>
        {row('मानक कटौती', `− ${rs(Math.min(STD_DEDUCTION, Y.gross))}`)}
        {row('कर-योग्य आय', rs(Y.taxable))}
        {row('देय टैक्स (नई व्यवस्था)', rs(Y.tax.total), Y.tax.total ? C.red : C.green)}
        {Y.pf + Y.pt > 0 && row('PF / PT कटा (जानकारी)', rs(Y.pf + Y.pt))}
        {row('TDS काटा', rs(Y.tds))}
      </div>
      <button disabled={!has} onClick={() => printForm16(L, st, fy)} style={{ opacity: has ? 1 : .5, ...btn(C.purple), width: '100%', marginTop: 10, fontSize: 15 }}>🖨️ {Y.formName} {Y.partialYear ? '— अब तक का विवरण' : 'विवरण'} (PDF)</button>
      <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6, lineHeight: 1.5 }}>
        {has && Y.tax.total === 0 ? '✅ इस वेतन पर कोई टैक्स नहीं बनता — ₹12 लाख तक की आय पर नई व्यवस्था में टैक्स शून्य। ' : ''}
        {fy >= 2026 ? 'अप्रैल 2026 से Form 16 का नाम Form 130 हो गया है — काग़ज़ वही है। ' : ''}असली {Y.formName} (TRACES वाला Part A) तभी ज़रूरी है जब TDS काटा गया हो। यह उसके {Y.part} जैसा वेतन विवरण है।
      </div>
    </div>
  );
}

// ⚙️ वेतन ढाँचा — Basic / DA / HRA / भत्ता + PF / ESI / PT, PAN / UAN; वेतन बदलना और इतिहास
function SetupTab({ L, today, onAct, reload, setMsg }) {
  const { e, hist } = L;
  const isStaff = e.type !== 'rent';
  const rate = L.rateNow;
  const s0 = e.structure || {};
  const scale = (() => { const sum = ['basic', 'da', 'hra', 'other'].reduce((t, k) => t + (Number(s0[k]) || 0), 0); return sum > 0 ? rate / sum : 0; })();
  const pre = k => (scale ? String(Math.round((Number(s0[k]) || 0) * scale)) : '');
  const [basic, setBasic] = useState(pre('basic') || String(Math.round(rate * 0.5)));
  const [da, setDa] = useState(pre('da') || '0');
  const [hra, setHra] = useState(pre('hra') || String(Math.round(rate * 0.2)));
  const [pf, setPf] = useState(!!s0.pf);
  const [esi, setEsi] = useState(!!s0.esi);
  const [pt, setPt] = useState(s0.pt === 'off' ? 'off' : 'auto');
  const thisMk = today.slice(0, 7);
  const [dedFrom, setDedFrom] = useState(s0.dedFrom || (s0.at ? String(s0.at).slice(0, 7) : thisMk < '2027-01' ? '2027-01' : thisMk));
  const [pan, setPan] = useState(s0.pan || '');
  const [uan, setUan] = useState(s0.uan || '');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState('');
  const b = Number(basic) || 0, d = Number(da) || 0, h = Number(hra) || 0;
  const other = rate - b - d - h;
  const mk = dedFrom;
  const dedOpts = (() => { const o = []; let k = e.startDate.slice(0, 7); for (let i = 0; i < 200 && k <= '2099-12'; i++) { o.push(k); if (k >= nextMonth(nextMonth(thisMk))) break; k = nextMonth(k); } if (!o.includes(dedFrom)) o.push(dedFrom); return o.reverse(); })();
  const pfWage = Math.min(rate * Math.max((b + d) / (rate || 1), 0.5), pfCeiling(mk));
  const pfAmt = pf ? Math.round(pfWage * PF_RATE) : 0;
  const esiOk = rate <= ESI_LIMIT;
  const esiAmt = esi && esiOk ? Math.ceil(rate * ESI_EMP) : 0;
  const ptAmt = pt === 'auto' ? ptMP(rate * 12, mk) : 0;
  const removeRev = async (from) => {
    if (!window.confirm(`${fmtMonth(from.slice(0, 7))} वाला वेतन बदलाव हटाएँ?`)) return;
    try { await jfetch(`/api/salary-entities/${e._id}/revise/remove`, { method: 'POST', body: JSON.stringify({ from }) }); reload(); } catch (x) { setMsg('⚠️ ' + x.message); }
  };
  const save = async () => {
    if (other < 0) { setMsg('⚠️ Basic + DA + HRA कुल वेतन से ज़्यादा है।'); return; }
    setBusy(true); setMsg(''); setOk('');
    try {
      const x = await ensureEntity(e);
      await jfetch(`/api/salary-entities/${x._id}/structure`, { method: 'POST', body: JSON.stringify({ basic: b, da: d, hra: h, other, pf, esi: esi && esiOk, pt, pan, uan, dedFrom }) });
      setOk('✅ ढाँचा सेव हो गया — पर्ची और Form 16 अब इसी से बनेंगे।');
      reload();
    } catch (x) { setMsg('⚠️ ' + x.message); }
    setBusy(false);
  };
  const inp = (label, val, set, hint) => (
    <label style={{ fontSize: 13, fontWeight: 800 }}>{label}
      <input type="number" inputMode="numeric" value={val} onChange={ev => set(ev.target.value)} style={{ ...fld, marginTop: 3, fontWeight: 800 }} />
      {hint && <span style={{ fontSize: 11, color: C.sub, fontWeight: 500 }}>{hint}</span>}
    </label>
  );
  const pct = v => (rate ? `${Math.round(v / rate * 100)}%` : '');
  return (
    <>
      {isStaff && (
        <div style={card}>
          <div style={{ fontWeight: 900, fontSize: 14 }}>💰 {rs(rate)}/महीना का ढाँचा</div>
          <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>कुल वेतन को हिस्सों में बाँटें — "अन्य भत्ता" अपने-आप बचा हुआ बनेगा।</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {inp('Basic ₹', basic, setBasic, pct(b))}
            {inp('DA (महँगाई भत्ता) ₹', da, setDa, pct(d))}
            {inp('HRA (मकान भत्ता) ₹', hra, setHra, pct(h))}
            <div style={{ fontSize: 13, fontWeight: 800 }}>अन्य भत्ता ₹
              <div style={{ ...fld, marginTop: 3, fontWeight: 900, background: C.soft, color: other < 0 ? C.red : C.ink }}>{other.toLocaleString('en-IN')}</div>
              <span style={{ fontSize: 11, color: C.sub, fontWeight: 500 }}>{pct(Math.max(0, other))} · बचा हुआ</span>
            </div>
          </div>
          {b + d < rate * 0.5 && <div style={{ fontSize: 12, color: C.amber, marginTop: 6, fontWeight: 700 }}>⚠️ नए श्रम क़ानून में Basic + DA कुल वेतन का कम से कम आधा होना चाहिए — PF उसी हिसाब से गिना जाएगा।</div>}

          <div style={{ fontWeight: 900, fontSize: 14, marginTop: 12 }}>🏛️ सरकारी कटौती</div>
          {[
            ['PF काटें (12%)', pf, setPf, `कर्मचारी ₹${pfAmt} + आपका (employer) ₹${pfAmt} · सीमा ₹${pfCeiling(mk).toLocaleString('en-IN')} तक`, true],
            ['ESI काटें (0.75%)', esi && esiOk, setEsi, esiOk ? `कर्मचारी ₹${esiAmt} + आपका ₹${Math.ceil(rate * ESI_ER)} (3.25%)` : '₹21,000 से ज़्यादा वेतन पर ESI लागू नहीं', esiOk],
          ].map(([l, v, set, hint, enabled]) => (
            <label key={l} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 8, opacity: enabled ? 1 : .5 }}>
              <input type="checkbox" checked={v} disabled={!enabled} onChange={ev => set(ev.target.checked)} style={{ width: 20, height: 20, marginTop: 1 }} />
              <span><b style={{ fontSize: 13.5 }}>{l}</b><div style={{ fontSize: 11.5, color: C.sub }}>{hint}</div></span>
            </label>
          ))}
          <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 8 }}>
            <input type="checkbox" checked={pt === 'auto'} onChange={ev => setPt(ev.target.checked ? 'auto' : 'off')} style={{ width: 20, height: 20, marginTop: 1 }} />
            <span><b style={{ fontSize: 13.5 }}>व्यवसाय कर (MP Professional Tax)</b><div style={{ fontSize: 11.5, color: C.sub }}>सालाना वेतन {rs(rate * 12)} → {ptAmt ? `₹${ptAmt}/महीना` : '₹2.25 लाख तक कुछ नहीं'}</div></span>
          </label>
          <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginTop: 10 }}>PF / ESI / PT किस महीने से काटें
            <select value={dedFrom} onChange={ev => setDedFrom(ev.target.value)} style={{ ...fld, marginTop: 3, fontWeight: 800 }}>
              {dedOpts.map(k => <option key={k} value={k}>1 {fmtMonth(k)} से</option>)}
            </select>
            <span style={{ fontSize: 11, color: C.sub, fontWeight: 500 }}>इससे पहले के महीनों का हिसाब नहीं बदलेगा</span>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
            <label style={{ fontSize: 13, fontWeight: 800 }}>PAN<input value={pan} onChange={ev => setPan(ev.target.value.toUpperCase())} maxLength={10} placeholder="ABCDE1234F" style={{ ...fld, marginTop: 3 }} /></label>
            <label style={{ fontSize: 13, fontWeight: 800 }}>UAN (PF नंबर)<input value={uan} onChange={ev => setUan(ev.target.value.replace(/\D/g, ''))} maxLength={12} inputMode="numeric" style={{ ...fld, marginTop: 3 }} /></label>
          </div>
          <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', marginTop: 10, fontSize: 13.5, lineHeight: 1.7 }}>
            पूरी हाज़िरी पर हर महीने: कमाई <b>{rs(rate)}</b> − PF {rs(pfAmt)} − ESI {rs(esiAmt)} − PT {rs(ptAmt)} = <b style={{ color: C.green }}>हाथ में {rs(rate - pfAmt - esiAmt - ptAmt)}</b>
            {(pfAmt || esiAmt) ? <div style={{ fontSize: 12, color: C.sub }}>आपका कुल ख़र्च (CTC): {rs(rate + pfAmt + (esi && esiOk ? Math.ceil(rate * ESI_ER) : 0))}/महीना · PF/ESI की रक़म सरकार को जमा करनी होती है</div> : null}
          </div>
          <button disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ ढाँचा सेव करें'}</button>
          {ok && <div style={{ color: C.green, fontWeight: 800, fontSize: 13, marginTop: 6 }}>{ok}</div>}
          <div style={{ fontSize: 11, color: C.sub, marginTop: 6 }}>ढाँचा अनुपात में लगता है: वेतन बढ़ने पर Basic/HRA/DA भी उसी अनुपात में बढ़ेंगे।</div>
        </div>
      )}

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <b style={{ fontSize: 14 }}>📈 {isStaff ? 'वेतन' : 'किराये'} का इतिहास</b>
          {!(e.hidden || e.endDate) && <button onClick={() => onAct('revise')} style={btn(C.blue)}>📈 {isStaff ? 'वेतन' : 'किराया'} बदलें</button>}
        </div>
        {hist.map((h, i) => (
          <div key={h.from} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, padding: '6px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13.5, marginTop: i ? 0 : 6 }}>
            <span>{i === 0 ? fmtFull(h.from) : fmtMonth(h.from.slice(0, 7))} से <b>{rs(h.amount)}</b>/महीना{h.note ? <span style={{ color: C.sub }}> — {h.note}</span> : ''}
              {i > 0 && <span style={{ color: h.amount >= hist[i - 1].amount ? C.green : C.red }}> ({h.amount >= hist[i - 1].amount ? '+' : ''}{rs(h.amount - hist[i - 1].amount)})</span>}</span>
            {i > 0 && <button onClick={() => removeRev(h.from)} style={{ background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 12 }}>हटाएँ</button>}
          </div>
        ))}
        <div style={{ fontSize: 11.5, color: C.sub, marginTop: 4 }}>बदला हुआ वेतन सिर्फ़ उसी महीने से आगे गिना जाता है — पुराने महीने नहीं बदलते।</div>
      </div>
    </>
  );
}

function MonthDetail({ m, L, isStaff, onAct, cancelPay, st }) {
  const row = (l, v, c) => <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 13 }}><span style={{ color: C.sub }}>{l}</span><b style={{ color: c || C.ink }}>{v}</b></div>;
  return (
    <div style={{ padding: '4px 12px 12px', borderTop: `1px solid ${C.line}` }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
        <div>
          {row(`${fmtD(m.start)} से पहले का`, m.opening >= 0 ? `बाक़ी ${rs(m.opening)}` : `${rs(-m.opening)} ज़्यादा दिया`)}
          {row(`${isStaff ? 'वेतन' : 'किराया'} ${rs(m.rate)}${m.partial ? ` × ${m.active}/${m.dim} दिन` : ''}`, rs(m.base))}
          {isStaff && m.absent > 0 && row(`छुट्टी ${m.absent} दिन × ${rs(m.perDay)}`, `− ${rs(m.absentCut)}`, C.red)}
          {isStaff && m.lateCount > 0 && row(`देरी ${m.lateCount} बार`, `− ${rs(m.lateCut)}`, C.red)}
          {m.incentive > 0 && row('इंसेंटिव', `+ ${rs(m.incentive)}`, C.green)}
          {m.bonus > 0 && row(isStaff ? 'बोनस' : 'बिल / बक़ाया जोड़ा', `+ ${rs(m.bonus)}`, C.green)}
          {m.insurance > 0 && row('Insurance', `− ${rs(m.insurance)}`, C.red)}
          {m.fine > 0 && row(isStaff ? 'जुर्माना/नुकसान' : 'छूट', `− ${rs(m.fine)}`, C.red)}
          {m.pf > 0 && row('PF (12%)', `− ${rs(m.pf)}`, C.red)}
          {m.esi > 0 && row('ESI (0.75%)', `− ${rs(m.esi)}`, C.red)}
          {m.pt > 0 && row('व्यवसाय कर (PT)', `− ${rs(m.pt)}`, C.red)}
          <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 3 }}>{row(`${fmtRange(m)} का ${m.running ? 'बनेगा' : 'बना'}`, rs(m.earned), C.ink)}</div>
          {row(m.depAdjust ? `इन तारीख़ों में दिया (जमा से ${rs(m.depAdjust)} सहित)` : 'इन तारीख़ों में दिया', `− ${rs(m.paid)}`, C.green)}
          {(m.depGiven > 0 || m.depBack > 0) && row('🔐 जमा (किराये में नहीं गिनी)', `${m.depGiven ? `दी ${rs(m.depGiven)}` : ''}${m.depBack ? ` वापस ${rs(m.depBack)}` : ''}`, C.purple)}
          <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 3 }}>{row(`👉 ${fmtFull(m.end)} तक`, m.closing >= 0 ? `${rs(m.closing)} देना` : `${rs(-m.closing)} ज़्यादा दिया`, m.closing > 0 ? C.red : C.amber)}</div>
        </div>
        <div>
          {isStaff && !m.notStarted && (
            <>
              <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 4 }}>🕘 हाज़िरी — काम के दिन {m.workMonth}, अब तक {m.elapsed}</div>
              <AttCalendar m={m} />
              <div style={{ fontSize: 11.5, color: C.sub, margin: '4px 0' }}>
                {m.rulesOn ? `app से: छुट्टी ${m.autoAbsent}, देरी ${m.late}` : 'इस महीने हाज़िरी कटौती लागू नहीं (नियम बाद में शुरू हुए)'}{m.overridden ? ` · ✏️ आपने बदला: छुट्टी ${m.absent}, देरी ${m.lateCount}` : ''}
              </div>
              <button onClick={() => onAct('attfix', { month: m })} style={{ ...btn('#fff', C.purple, C.line), padding: '5px 10px', fontSize: 12 }}>✏️ छुट्टी / देरी बदलें या माफ़ करें</button>
            </>
          )}
        </div>
      </div>
      <div style={{ marginTop: 10 }}>
        <div style={{ fontSize: 12.5, fontWeight: 800 }}>💵 इस महीने की entries</div>
        {[...m.items, ...m.extras].length === 0 && <div style={{ fontSize: 12.5, color: C.sub }}>कोई नहीं</div>}
        {[...m.items, ...m.extras].sort((a, b) => a.day.localeCompare(b.day)).map(p => (
          <div key={p._id} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 13, padding: '3px 0', borderTop: `1px dashed ${C.line}` }}>
            <span><b style={{ color: ['advance'].includes(p.type) ? C.amber : ['insurance', 'deduction'].includes(p.type) ? C.red : ['incentive', 'bonus'].includes(p.type) ? C.blue : String(p.type).startsWith('deposit') ? C.purple : C.green }}>{labelOf(p.type, L.e)}</b> {rs(p.amount)} · {fmtD(p.day)}
              {p.paymentMode && p.paymentMode !== 'CASH' ? ` · ${p.paymentMode}` : ''}{p.notes ? <span style={{ color: C.sub }}> · {p.notes}</span> : ''}</span>
            <span style={{ whiteSpace: 'nowrap' }}>
              <button onClick={() => onAct('retype', { pay: p })} title="प्रकार बदलें" aria-label="entry का प्रकार बदलें" style={{ background: 'none', border: 'none', color: C.blue, cursor: 'pointer', fontSize: 12 }}>🔁 बदलें</button>
              <button onClick={() => cancelPay(p)} title="हटाएँ" aria-label="entry हटाएँ" style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>✕</button>
            </span>
          </div>
        ))}
      </div>
      {!m.notStarted && <button onClick={() => printSlip(L, m, st)} style={{ ...btn(C.navy), marginTop: 10, width: '100%' }}>🧾 {fmtMonth(m.mk)} की {isStaff ? 'सैलरी' : 'किराया'} पर्ची</button>}
    </div>
  );
}

function AttCalendar({ m }) {
  const first = new Date(`${m.mk}-01T12:00:00Z`).getUTCDay();          // 0 = रवि
  const offset = (first + 6) % 7;                                        // सोम से
  const dim = Number(m.monthEnd.slice(8, 10));
  const byDay = Object.fromEntries(m.days.map(x => [x.d, x]));
  const cells = [...Array(offset).fill(null), ...Array.from({ length: dim }, (_, i) => `${m.mk}-${String(i + 1).padStart(2, '0')}`)];
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, fontSize: 11, textAlign: 'center' }}>
        {['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'].map(d => <div key={d} style={{ color: C.sub, fontWeight: 800 }}>{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const x = byDay[d];
          const sun = new Date(`${d}T12:00:00Z`).getUTCDay() === 0;
          let bg = '#f1f5f9', fg = '#94a3b8', tip = 'अभी नहीं / काम से बाहर';
          if (x) {
            if (sun) { bg = '#e0e7ff'; fg = '#3730a3'; tip = 'रविवार (पैसे वाली छुट्टी)'; }
            else if (!x.a || x.a.v === 0) { bg = '#fee2e2'; fg = '#b91c1c'; tip = 'छुट्टी'; }
            else if (x.a.v === 0.5) { bg = '#fef9c3'; fg = '#854d0e'; tip = 'आधा दिन'; }
            else if (x.a.late) { bg = '#ffedd5'; fg = '#c2410c'; tip = `देर से ${String(x.a.in).slice(0, 5)}`; }
            else { bg = '#dcfce7'; fg = '#166534'; tip = `आए ${String(x.a.in).slice(0, 5)}${x.a.out ? '–' + String(x.a.out).slice(0, 5) : ''}`; }
          }
          return <div key={i} title={tip} style={{ background: bg, color: fg, borderRadius: 5, padding: '3px 0', fontWeight: 800 }}>{Number(d.slice(8))}</div>;
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 10.5, color: C.sub, marginTop: 4 }}>
        <span>🟩 आए</span><span>🟧 देर</span><span>🟨 आधा</span><span>🟥 छुट्टी</span><span>🟦 रविवार</span>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 🧾 सैलरी पर्ची और 📄 Form 16 / Form 130 — प्रिंट / PDF (फ़ोन के "Print → Save as PDF")
// ════════════════════════════════════════════════════════════════════════════
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inr = n => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
function openPrint(title, body) {
  const w = window.open('', '_blank');
  if (!w) { alert('Pop-up रुका हुआ है — इस साइट के लिए pop-up चालू करें।'); return; }
  w.document.write(`<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{font-family:'Noto Sans Devanagari','Segoe UI',Arial,sans-serif;color:#0f172a;margin:0;padding:18px;font-size:13px}
.h{border-bottom:3px solid #DC0000;padding-bottom:8px;margin-bottom:10px}.h b{font-size:20px;color:#DC0000}
table{width:100%;border-collapse:collapse;margin:6px 0}td,th{border:1px solid #cbd5e1;padding:5px 7px;text-align:left}th{background:#f1f5f9}
.r{text-align:right}.tot td{font-weight:800;background:#f8fafc}.note{font-size:11px;color:#475569;margin-top:10px;line-height:1.5}
.sig{display:flex;justify-content:space-between;margin-top:40px}.sig div{border-top:1px solid #0f172a;padding-top:4px;width:40%;text-align:center}
.btn{position:fixed;top:10px;right:10px;padding:8px 14px;background:#16a34a;color:#fff;border:0;border-radius:8px;font-weight:800}
.sm{font-size:10.5px}.sm td,.sm th{padding:4px 3px}@media print{.btn{display:none}body{padding:0}.sm{font-size:11.5px}}</style></head><body>
<button class="btn" onclick="window.print()">🖨️ प्रिंट / PDF</button>${body}</body></html>`);
  w.document.close();
}
const header = (title) => `<div class="h"><b>${SHOP.name}</b><div>${SHOP.sub}</div><div style="font-size:12px;color:#475569">${SHOP.addr}</div>
<div style="margin-top:6px;font-size:16px;font-weight:800">${esc(title)}</div></div>`;
const empTable = (L, st, extra = '') => `<table><tr><td>नाम</td><td><b>${esc(L.e.name)}</b></td><td>पद</td><td>${esc(st?.position || '—')}</td></tr>
<tr><td>काम शुरू</td><td>${fmtFull(L.e.startDate)}</td><td>मोबाइल</td><td>${esc(st?.phone || L.e.phone || '—')}</td></tr>
${extra}</table>`;

function printSlip(L, m, st) {
  const isStaff = L.e.type !== 'rent';
  const S = L.e.structure || {};
  const t = L.totals;
  const cutOn = m.rulesOn || m.overridden;                       // हाज़िरी से कटौती इस महीने लागू है?
  const bal = v => (v >= 0 ? inr(v) : `${inr(-v)} ज़्यादा दिया`);
  const c = m.comp || { basic: m.base, da: 0, hra: 0, other: 0 };
  const earn = [[`${isStaff ? 'Basic' : 'किराया'}${m.partial ? ` (${m.active}/${m.dim} दिन)` : ''}`, c.basic]];
  if (c.da) earn.push(['DA (महँगाई भत्ता)', c.da]);
  if (c.hra) earn.push(['HRA (मकान भत्ता)', c.hra]);
  if (c.other) earn.push(['अन्य भत्ता', c.other]);
  if (m.incentive) earn.push(['इंसेंटिव', m.incentive]);
  if (m.bonus) earn.push([isStaff ? 'बोनस' : 'बिल / बक़ाया', m.bonus]);
  const ded = [];
  if (m.absentCut) ded.push([`छुट्टी (LOP) ${m.absent} दिन`, m.absentCut]);
  if (m.lateCut) ded.push([`देरी ${m.lateCount} बार`, m.lateCut]);
  if (m.pf) ded.push(['PF (कर्मचारी 12%)', m.pf]);
  if (m.esi) ded.push(['ESI (0.75%)', m.esi]);
  if (m.pt) ded.push(['व्यवसाय कर (PT)', m.pt]);
  if (m.insurance) ded.push(['Insurance', m.insurance]);
  if (m.fine) ded.push([isStaff ? 'जुर्माना / नुकसान' : 'छूट', m.fine]);
  const n = Math.max(earn.length, ded.length, 1);
  let rows = '';
  for (let i = 0; i < n; i++) rows += `<tr><td>${esc(earn[i]?.[0] || '')}</td><td class="r">${earn[i] ? inr(earn[i][1]) : ''}</td><td>${esc(ded[i]?.[0] || '')}</td><td class="r">${ded[i] ? inr(ded[i][1]) : ''}</td></tr>`;
  const gross = earn.reduce((t, x) => t + x[1], 0), dsum = ded.reduce((t, x) => t + x[1], 0);
  const payRows = m.items.map(p => `<tr><td>${fmtFull(p.day)}</td><td>${esc(labelOf(p.type, L.e))}</td><td>${esc(p.paymentMode || 'CASH')}</td><td class="r">${inr(p.amount)}</td></tr>`).join('') || `<tr><td colspan="4">${fmtRange(m)} में कोई भुगतान नहीं</td></tr>`;
  const ids = `<tr><td>PAN</td><td>${esc(S.pan || st?.panNo || '—')}</td><td>UAN</td><td>${esc(S.uan || '—')}</td></tr><tr><td>बैंक खाता</td><td>${esc(st?.bankAccount || '—')}</td><td>IFSC</td><td>${esc(st?.ifscCode || '—')}</td></tr>`;
  const body = `${header(`${isStaff ? 'सैलरी पर्ची (Pay Slip)' : 'किराया पर्ची'} — ${fmtRange(m)}`)}
${m.running ? `<div class="note" style="font-size:12px;margin:0 0 6px">⏳ महीना अभी चल रहा है — नीचे ${fmtFull(m.end)} तक पूरे महीने का हिसाब है।</div>` : ''}
${empTable(L, st, isStaff ? ids : '')}
${isStaff ? `<table><tr><th>तारीख़</th><th>कुल दिन</th><th>काम के दिन (रविवार छोड़कर)</th><th>हाज़िरी लगी</th><th>छुट्टी कटी</th><th>देरी कटी</th></tr>
<tr><td>${fmtRange(m)}</td><td>${m.active}</td><td>${m.workMonth}${m.running ? ` (${fmtD(t.todayTo)} तक ${m.elapsed})` : ''}</td><td>${m.present}${m.half ? ` (${m.half} आधे)` : ''}</td><td>${cutOn ? `${m.absent} दिन` : 'लागू नहीं'}</td><td>${cutOn ? `${m.lateCount} बार` : 'लागू नहीं'}</td></tr></table>` : ''}
<table><tr><th>कमाई (Earnings)</th><th class="r">₹</th><th>कटौती (Deductions)</th><th class="r">₹</th></tr>${rows}
<tr class="tot"><td>कुल कमाई</td><td class="r">${inr(gross)}</td><td>कुल कटौती</td><td class="r">${inr(dsum)}</td></tr>
<tr class="tot"><td colspan="3">👉 ${fmtRange(m)} का ${isStaff ? 'शुद्ध वेतन (Net Pay)' : 'किराया'}</td><td class="r">${inr(m.earned)}</td></tr></table>
${m.pfEr || m.esiEr ? `<div class="note">आपके नाम जमा — नियोक्ता (employer) का हिस्सा: ${m.pfEr ? `PF ${inr(m.pfEr)}` : ''}${m.pfEr && m.esiEr ? ' · ' : ''}${m.esiEr ? `ESI ${inr(m.esiEr)}` : ''} (वेतन से नहीं कटा)</div>` : ''}
<table><tr><th>भुगतान की तारीख़</th><th>प्रकार</th><th>तरीका</th><th class="r">रक़म</th></tr>${payRows}</table>
<table><tr><th colspan="2">लेन-देन का हिसाब (तारीख़ के साथ)</th></tr>
<tr><td>${fmtFull(m.start)} से पहले का ${m.opening >= 0 ? 'बाक़ी' : '— पहले ही ज़्यादा दिया (घटेगा)'}</td><td class="r">${m.opening >= 0 ? inr(m.opening) : `− ${inr(-m.opening)}`}</td></tr>
<tr><td>+ ${fmtRange(m)} का ${isStaff ? 'वेतन' : 'किराया'}</td><td class="r">${inr(m.earned)}</td></tr>
<tr><td>− ${fmtRange(m)} में दिया</td><td class="r">${inr(m.paid)}</td></tr>
<tr class="tot"><td>👉 ${fmtFull(m.end)} तक ${m.closing >= 0 ? 'देना है' : 'ज़्यादा दिया (आगे कटेगा)'}</td><td class="r">${inr(Math.abs(m.closing))}</td></tr>
${m.running ? `<tr><td>आज ${fmtFull(t.todayTo)} तक (${m.daysTill} दिन का ${inr(m.earnedTill)} बना)</td><td class="r">${bal(t.dueToday)}${t.dueToday >= 0 ? ' देना' : ''}</td></tr>` : ''}</table>
<div class="note">${isStaff ? (cutOn ? `रविवार पैसे वाली छुट्टी है। छुट्टी की कटौती = मासिक वेतन ÷ काम के दिन (${m.workMonth}) × छुट्टी के दिन। ` : 'इस महीने हाज़िरी से कोई कटौती नहीं की गई। ') : ''}कंप्यूटर से बनी पर्ची।</div>
<div class="sig"><div>${isStaff ? 'कर्मचारी' : 'मकान-मालिक'} के हस्ताक्षर</div><div>${SHOP.name} (अधिकृत हस्ताक्षर)</div></div>`;
  openPrint(`Salary Slip ${L.e.name} ${m.mk}`, body);
}

function printForm16(L, st, fyStart) {
  const Y = yearSummary(L, fyStart);
  const S = L.e.structure || {};
  const rows = Y.keys.map((mk, i) => {
    const m = Y.rows[i];
    if (!m) return `<tr><td>${fmtMonth(mk)}</td><td colspan="7" style="color:#94a3b8">${Y.to && `${mk}-01` > Y.to && Y.partialYear ? 'अभी बाक़ी' : '—'}</td></tr>`;
    const c = m.comp || {};
    return `<tr><td>${fmtMonth(mk)}</td><td class="r">${inr(c.basic)}</td><td class="r">${inr((c.da || 0) + (c.hra || 0) + (c.other || 0))}</td><td class="r">${inr(m.incentive + m.bonus)}</td><td class="r">${inr(m.base - m.fixed)}</td><td class="r">${inr(m.gross)}</td><td class="r">${inr(m.pf + m.esi + m.pt)}</td><td class="r">${inr(m.tds)}</td></tr>`;
  }).join('');
  const tx = Y.tax;
  const body = `${header(`वार्षिक वेतन विवरण — ${Y.formName}${fyStart >= 2026 ? ' (पुराना नाम Form 16)' : ''} के ${Y.part} जैसा · ${Y.yearWord} ${Y.label}`)}
<div style="margin:0 0 6px"><b>अवधि:</b> ${fmtFull(Y.from)} से ${fmtFull(Y.to)}${Y.partialYear ? ` — <b style="color:#b45309">साल अधूरा (31 मार्च ${fyStart + 1} को पूरा होगा), यह अब तक का विवरण है</b>` : ''}</div>
${empTable(L, st, `<tr><td>PAN</td><td>${esc(S.pan || st?.panNo || '—')}</td><td>UAN</td><td>${esc(S.uan || '—')}</td></tr><tr><td>Employer</td><td>${SHOP.name}</td><td>TAN</td><td>__________</td></tr>`)}
<table class="sm"><tr><th>महीना</th><th class="r">Basic</th><th class="r">DA + HRA + भत्ते</th><th class="r">इंसेंटिव / बोनस</th><th class="r">छुट्टी कटौती</th><th class="r">कुल वेतन</th><th class="r">PF / ESI / PT</th><th class="r">TDS</th></tr>${rows}
<tr class="tot"><td>कुल</td><td class="r">${inr(Y.basic)}</td><td class="r">${inr(Y.da + Y.hra + Y.other)}</td><td class="r">${inr(Y.incentive)}</td><td class="r">${inr(Y.lop)}</td><td class="r">${inr(Y.gross)}</td><td class="r">${inr(Y.pf + Y.esi + Y.pt)}</td><td class="r">${inr(Y.tds)}</td></tr></table>
<table><tr><th colspan="2">टैक्स का हिसाब — नई कर-व्यवस्था (default)</th></tr>
<tr><td>1. वेतन${fyStart >= 2026 ? '' : ' — Section 17(1)'}: Basic ${inr(Y.basic)}${Y.da ? `, DA ${inr(Y.da)}` : ''}${Y.hra ? `, HRA ${inr(Y.hra)}` : ''}${Y.other ? `, भत्ते ${inr(Y.other)}` : ''}${Y.incentive ? `, इंसेंटिव/बोनस ${inr(Y.incentive)}` : ''}${Y.lop ? `, घटा छुट्टी ${inr(Y.lop)}` : ''}</td><td class="r">${inr(Y.gross)}</td></tr>
<tr><td>2. मानक कटौती (Standard Deduction${fyStart >= 2026 ? ' — Section 19(1)' : ' — Section 16(ia)'})</td><td class="r">− ${inr(Math.min(STD_DEDUCTION, Y.gross))}</td></tr>
<tr><td>3. कर-योग्य वेतन आय</td><td class="r">${inr(Y.taxable)}</td></tr>
<tr><td>4. स्लैब से टैक्स</td><td class="r">${inr(tx.tax)}</td></tr>
<tr><td>5. छूट / Rebate${fyStart >= 2026 ? '' : ' (87A)'}, marginal relief सहित</td><td class="r">− ${inr(tx.rebate)}</td></tr>
<tr><td>6. स्वास्थ्य व शिक्षा सेस 4%</td><td class="r">${inr(tx.cess)}</td></tr>
<tr class="tot"><td>7. कुल देय टैक्स</td><td class="r">${inr(tx.total)}</td></tr>
<tr><td>8. वेतन से काटा TDS</td><td class="r">${inr(Y.tds)}</td></tr>
<tr class="tot"><td>9. ${tx.total - Y.tds >= 0 ? 'बाक़ी टैक्स' : 'ज़्यादा कटा (रिफ़ंड)'}</td><td class="r">${inr(Math.abs(tx.total - Y.tds))}</td></tr></table>
${Y.pf || Y.esi || Y.pt ? `<table><tr><th colspan="2">जानकारी: वेतन से कटी सरकारी रक़म (नई व्यवस्था में इन पर टैक्स छूट नहीं)</th></tr>
${Y.pf ? `<tr><td>PF — कर्मचारी का हिस्सा (नियोक्ता ने भी ${inr(Y.pfEr)} जमा किया)</td><td class="r">${inr(Y.pf)}</td></tr>` : ''}${Y.esi ? `<tr><td>ESI</td><td class="r">${inr(Y.esi)}</td></tr>` : ''}${Y.pt ? `<tr><td>व्यवसाय कर (PT)</td><td class="r">${inr(Y.pt)}</td></tr>` : ''}</table>` : ''}
<div class="note">• यह app में दर्ज वेतन-ढाँचे, हाज़िरी और भुगतान से बना विवरण है, सरकारी प्रमाणपत्र नहीं। ${fyStart >= 2026 ? 'Tax Year 2026-27 से Form 16 की जगह Form 130 है (Income-tax Act, 2025 — Section 395)।' : 'वित्त-वर्ष 2025-26 तक यह Form 16 कहलाता है।'}<br>
• असली ${Y.formName} तभी ज़रूरी है जब वेतन से TDS काटा गया हो; उसका Part A (TDS जमा का ब्योरा) TRACES पोर्टल से ही निकलता है — CA से मिलाएँ।<br>
• टैक्स नई कर-व्यवस्था, मानक कटौती ₹75,000 और ₹12 लाख तक की छूट मानकर; पुरानी व्यवस्था (HRA छूट आदि) और दूसरी आय नहीं गिनी।</div>
<div class="sig"><div>कर्मचारी के हस्ताक्षर</div><div>${SHOP.name} (अधिकृत हस्ताक्षर)</div></div>`;
  openPrint(`${Y.formName} ${L.e.name} ${Y.label}`, body);
}

// ════════════════════════════════════════════════════════════════════════════
// छोटे फ़ॉर्म
// ════════════════════════════════════════════════════════════════════════════
function Sheet({ title, close, msg, children }) {
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 215, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={ev => ev.target === ev.currentTarget && close()}>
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
}

function Modal({ m, st, today, close, reload, ents }) {
  const { kind, e, L } = m;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = async (fn) => {
    setBusy(true); setMsg('');
    try { await fn(); await reload(); close(); } catch (x) { setMsg('⚠️ ' + x.message); }
    setBusy(false);
  };
  const P = { busy, run, close, msg, today, L, e };
  if (kind === 'pay') return <PayForm {...P} st={st} />;
  if (kind === 'revise') return <ReviseForm {...P} />;
  if (kind === 'attfix') return <AttFixForm {...P} month={m.month} />;
  if (kind === 'retype') return <RetypeForm {...P} pay={m.pay} />;
  if (kind === 'left') return <LeftForm {...P} />;
  if (kind === 'add' || kind === 'edit') return <EntityForm {...P} edit={kind === 'edit'} ents={ents} />;
  if (kind === 'rejoin') {
    return (
      <Sheet title={`↩️ ${e.name} — वापस चालू`} close={close} msg={msg}>
        <p style={{ fontSize: 14 }}>"छोड़ा / हटाया" हटाकर फिर से चालू करें? हिसाब पहले जैसा आगे चलेगा। (स्टाफ़ लॉगिन Staff पेज से चालू करें)</p>
        <button disabled={busy} onClick={() => run(() => jfetch(`/api/salary-entities/${e._id}/rejoin`, { method: 'POST' }))} style={{ ...btn(C.green), width: '100%' }}>{busy ? '⏳' : '✅ हाँ, चालू करें'}</button>
      </Sheet>
    );
  }
  if (kind === 'hide') {
    const t = L.totals;
    return (
      <Sheet title={`🗑️ ${e.name} — हटाएँ`} close={close} msg={msg}>
        <p style={{ fontSize: 14, lineHeight: 1.6 }}>
          {e.name} अब किसी सूची में नहीं दिखेंगे{e.type !== 'rent' ? ' (स्टाफ़ लॉगिन, हाज़िरी, पॉप-अप से भी हटेंगे)' : ''}।
          पुराना हिसाब और {L.pays.length} entries <b>सुरक्षित</b> रहेंगी — "🗄️ पुराने" से वापस ला सकते हैं।
        </p>
        {Math.abs(t.due) >= 1 && <p style={{ fontSize: 13.5, color: C.amber, fontWeight: 800 }}>⚠️ अभी हिसाब बाक़ी है: {t.due > 0 ? `${rs(t.due)} देना है` : `${rs(-t.due)} ज़्यादा दिया है`}</p>}
        <button disabled={busy} onClick={() => run(async () => { const x = await ensureEntity(e); await jfetch(`/api/salary-entities/${x._id}/hide`, { method: 'POST', body: JSON.stringify({ hidden: true }) }); })} style={{ ...btn(C.red), width: '100%' }}>{busy ? '⏳' : '🗑️ हाँ, हटाएँ'}</button>
      </Sheet>
    );
  }
  return null;
}

const monthOptions = (L, today, back = 6, fwd = 0) => {
  const out = [];
  let mk = today.slice(0, 7);
  for (let i = 0; i < back; i++) { const [y, mo] = mk.split('-').map(Number); mk = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`; }
  for (let i = 0; i < back + 1 + fwd; i++) { if (mk >= L.e.startDate.slice(0, 7)) out.push(mk); mk = nextMonth(mk); }
  return out.reverse();
};

// 🔁 पहले से डाली entry का प्रकार बदलें (जैसे "किराया दिया" को "सिक्योरिटी जमा दी" बनाना)
function RetypeForm({ L, e, busy, run, close, msg, pay }) {
  const [type, setType] = useState(pay.type || 'salary');
  const list = typesFor(e);
  const known = list.some(x => x[0] === pay.type);
  return (
    <Sheet title={`🔁 entry का प्रकार बदलें`} close={close} msg={msg}>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>
        {fmtFull(pay.day)} · <b>{rs(pay.amount)}</b> · अभी: <b>{labelOf(pay.type, e)}</b>{pay.notes ? ` · ${pay.notes}` : ''}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {(known ? list : [[pay.type, labelOf(pay.type, e), ''], ...list]).map(([k, l]) => (
          <button key={k} onClick={() => setType(k)} style={{ ...btn(type === k ? C.ink : '#fff', type === k ? '#fff' : C.ink, type === k ? C.ink : C.line), padding: '8px 6px', fontSize: 12.5 }}>{l}</button>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: C.sub, margin: '6px 0' }}>{list.find(x => x[0] === type)?.[2]}</div>
      <button disabled={busy || type === pay.type} onClick={() => run(() => jfetch(`/api/salaries/${pay._id}`, { method: 'PUT', body: JSON.stringify({ type }) }))}
        style={{ ...btn(C.blue), width: '100%', marginTop: 6, fontSize: 15, opacity: type === pay.type ? .5 : 1 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Sheet>
  );
}

function PayForm({ L, today, busy, run, close, msg, st }) {
  const { e, totals: t } = L;
  const [type, setType] = useState(t.dueMonthEnd > 0 || e.type === 'rent' ? 'salary' : 'advance');
  const [amount, setAmount] = useState(t.due > 0 ? String(Math.round(t.due)) : '');
  const [date, setDate] = useState(today);
  const [forMk, setForMk] = useState(today.slice(0, 7));
  const [mode, setMode] = useState('CASH');
  const [note, setNote] = useState('');
  const n = Number(amount) || 0;
  const perMonth = PER_MONTH_TYPES.includes(type);
  const eff = dueEffect(type);
  const after = t.dueMonthEnd + eff * n;                               // महीने की आख़िरी तारीख़ तक बाक़ी
  const held = t.depositHeld + (type === 'deposit' ? n : type === 'deposit_back' || type === 'deposit_adjust' ? -n : 0);
  const isRent = e.type === 'rent';
  const save = () => run(async () => {
    if (!(n > 0)) throw new Error('रक़म भरें');
    const x = await ensureEntity(e);
    const fm = perMonth ? forMk : date.slice(0, 7);
    await jfetch('/api/salaries', { method: 'POST', body: JSON.stringify({
      staffName: x.name, staffId: x.staffRef || st?.id || String(x.name).toLowerCase().replace(/\s+/g, '_'), staffPosition: e.type === 'rent' ? 'Rent' : (st?.position || ''),
      type, amount: n, paymentDate: date, forMonth: Number(fm.slice(5, 7)), forYear: Number(fm.slice(0, 4)),
      paymentMode: perMonth ? '' : mode, notes: note, paidBy: 'मालिक',
    }) });
  });
  return (
    <Sheet title={`💵 ${e.name} — ${e.type === 'rent' ? 'किराया / जमा' : 'पैसे / इंसेंटिव'}`} close={close} msg={msg}>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>
        <div>👉 {fmtFull(t.todayTo)} तक: {t.dueToday >= 0 ? <b style={{ color: C.red }}>{rs(t.dueToday)} देना है</b> : <b style={{ color: C.amber }}>{rs(-t.dueToday)} ज़्यादा दिया</b>}</div>
        {t.monthTo !== t.todayTo && <div>📌 {fmtFull(t.monthTo)} तक: {t.dueMonthEnd >= 0 ? <b style={{ color: C.red }}>{rs(t.dueMonthEnd)} देना होगा</b> : <b style={{ color: C.amber }}>{rs(-t.dueMonthEnd)} ज़्यादा दिया</b>}</div>}
        {t.depositGiven > 0 && <div>🔐 जमा अभी: <b style={{ color: C.purple }}>{rs(t.depositHeld)}</b></div>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
        {typesFor(e).map(([k, l]) => (
          <button key={k} onClick={() => {
            setType(k);
            // किराये में बिल/छूट अक्सर पुराने हिसाब की होती है — पिछला पूरा महीना चुनो ताकि असर तुरंत दिखे
            if (isRent && PER_MONTH_TYPES.includes(k)) { const done = L.months.filter(m => !m.running && !m.notStarted); if (done.length) setForMk(done[done.length - 1].mk); }
            if (k === 'deposit_adjust' && t.due > 0 && t.depositHeld > 0) setAmount(String(Math.round(Math.min(t.due, t.depositHeld))));
          }} style={{ ...btn(type === k ? C.ink : '#fff', type === k ? '#fff' : C.ink, type === k ? C.ink : C.line), padding: '8px 6px', fontSize: 12.5 }}>{l}</button>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: C.sub, marginBottom: 8 }}>{typesFor(e).find(x => x[0] === type)?.[2]}</div>
      <label style={{ fontSize: 13, fontWeight: 800 }}>रक़म (₹)
        <input type="number" inputMode="numeric" value={amount} onChange={ev => setAmount(ev.target.value)} style={{ ...fld, fontSize: 20, fontWeight: 900, marginTop: 3 }} autoFocus />
      </label>
      {type === 'salary' && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          {[[t.todayTo, t.dueToday], ...(t.monthTo !== t.todayTo ? [[t.monthTo, t.dueMonthEnd]] : [])].filter(x => x[1] >= 1).map(([d, v]) => (
            <button key={d} onClick={() => setAmount(String(Math.round(v)))} style={{ ...btn('#fff', C.blue, C.line), padding: '5px 10px', fontSize: 12 }}>{fmtD(d)} तक का {rs(v)} भरें</button>
          ))}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
        {perMonth ? (
          <label style={{ fontSize: 13, fontWeight: 800 }}>किस महीने का
            <select value={forMk} onChange={ev => setForMk(ev.target.value)} style={{ ...fld, marginTop: 3 }}>
              {monthOptions(L, today, 12).map(mk => <option key={mk} value={mk}>{fmtMonth(mk)}</option>)}
            </select>
          </label>
        ) : (
          <label style={{ fontSize: 13, fontWeight: 800 }}>कैसे
            <select value={mode} onChange={ev => setMode(ev.target.value)} style={{ ...fld, marginTop: 3 }}>
              <option value="CASH">नकद</option><option value="UPI">UPI</option><option value="BANK">बैंक</option>
            </select>
          </label>
        )}
        <label style={{ fontSize: 13, fontWeight: 800 }}>तारीख़<input type="date" value={date} max={today} onChange={ev => setDate(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
      </div>
      <input value={note} onChange={ev => setNote(ev.target.value)} placeholder="नोट / कारण (वैकल्पिक)" style={{ ...fld, marginTop: 8 }} />
      {n > 0 && <div style={{ fontSize: 13, marginTop: 8, fontWeight: 700 }}>इसके बाद {fmtFull(t.monthTo)} तक: {after > 0 ? <span style={{ color: C.red }}>{rs(after)} {isRent ? 'किराया' : 'देना'} बाक़ी</span> : after < 0 ? <span style={{ color: C.amber }}>{rs(-after)} ज़्यादा दिया{isRent ? '' : ' (आगे के वेतन से कटेगा)'}</span> : <span style={{ color: C.green }}>हिसाब बराबर ✅</span>}
        {(held !== 0 || t.depositGiven > 0) && <span style={{ color: C.purple }}> · 🔐 जमा {rs(held)}</span>}</div>}
      <button disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Sheet>
  );
}

function ReviseForm({ L, e, today, busy, run, close, msg }) {
  const opts = monthOptions(L, today, 6, 3);
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState(nextMonth(today.slice(0, 7)));
  const [note, setNote] = useState('');
  const n = Number(amount) || 0;
  const pastMonths = L.months.filter(m => m.mk >= from && !m.running && !m.notStarted).length;
  return (
    <Sheet title={`📈 ${e.name} — ${e.type === 'rent' ? 'किराया' : 'वेतन'} बदलें`} close={close} msg={msg}>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 13, marginBottom: 10 }}>अभी: <b>{rs(L.rateNow)}</b>/महीना</div>
      <label style={{ fontSize: 13, fontWeight: 800 }}>नया {e.type === 'rent' ? 'किराया' : 'वेतन'} (₹/महीना)
        <input type="number" inputMode="numeric" value={amount} onChange={ev => setAmount(ev.target.value)} style={{ ...fld, fontSize: 20, fontWeight: 900, marginTop: 3 }} autoFocus />
      </label>
      {n > 0 && <div style={{ fontSize: 13, color: n >= L.rateNow ? C.green : C.red, fontWeight: 800, marginTop: 4 }}>{n >= L.rateNow ? '⬆️ बढ़ोतरी' : '⬇️ कमी'} {rs(Math.abs(n - L.rateNow))}/महीना</div>}
      <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginTop: 10 }}>किस महीने से लागू
        <select value={from} onChange={ev => setFrom(ev.target.value)} style={{ ...fld, marginTop: 3 }}>
          {opts.map(mk => <option key={mk} value={mk}>{fmtMonth(mk)}{mk === today.slice(0, 7) ? ' (यह महीना)' : mk > today.slice(0, 7) ? '' : ' (पुराना)'}</option>)}
        </select>
      </label>
      <div style={{ fontSize: 12.5, marginTop: 6, color: pastMonths ? C.amber : C.green, fontWeight: 700 }}>
        {pastMonths ? `⚠️ ${pastMonths} पूरे हो चुके महीने भी नए वेतन से गिने जाएँगे — फ़र्क़ (बक़ाया) "देना है" में जुड़ जाएगा।` : `✅ ${fmtMonth(from)} से पहले के सारे महीने पुराने वेतन से ही रहेंगे।`}
      </div>
      <input value={note} onChange={ev => setNote(ev.target.value)} placeholder="कारण (जैसे सालाना बढ़ोतरी)" style={{ ...fld, marginTop: 8 }} />
      <button disabled={busy || amount === ''} onClick={() => run(async () => { const x = await ensureEntity(e); await jfetch(`/api/salary-entities/${x._id}/revise`, { method: 'POST', body: JSON.stringify({ amount: n, from, note }) }); })}
        style={{ ...btn(C.blue), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Sheet>
  );
}

function AttFixForm({ e, month: m, busy, run, close, msg }) {
  const [absent, setAbsent] = useState(String(m.absent));
  const [late, setLate] = useState(String(m.lateCount));
  const a = Math.max(0, Number(absent) || 0), l = Math.max(0, Number(late) || 0);
  const save = (body) => run(async () => { const x = await ensureEntity(e); await jfetch(`/api/salary-entities/${x._id}/leave`, { method: 'POST', body: JSON.stringify({ month: m.mk, ...body }) }); });
  return (
    <Sheet title={`✏️ ${e.name} — ${fmtMonth(m.mk)} की छुट्टी / देरी`} close={close} msg={msg}>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 12.5, marginBottom: 10, lineHeight: 1.6 }}>
        app की हाज़िरी: आए {m.present}/{m.elapsed} काम के दिन · छुट्टी {m.autoAbsent} · देरी {m.late}
        <div style={{ color: C.sub }}>{m.rulesOn ? 'नियम लागू — ऊपर वाली गिनती से कटौती होती है।' : 'इस महीने नियम लागू नहीं — कटौती तभी होगी जब आप यहाँ भरें।'} जो छुट्टी माफ़ है उसे घटा दें; 0 = पूरी माफ़।</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 800 }}>कटने वाली छुट्टी (दिन)
          <input type="number" inputMode="decimal" step="0.5" min="0" value={absent} onChange={ev => setAbsent(ev.target.value)} style={{ ...fld, fontSize: 18, fontWeight: 900, marginTop: 3 }} />
        </label>
        <label style={{ fontSize: 13, fontWeight: 800 }}>देरी (बार)
          <input type="number" inputMode="numeric" min="0" value={late} onChange={ev => setLate(ev.target.value)} style={{ ...fld, fontSize: 18, fontWeight: 900, marginTop: 3 }} />
        </label>
      </div>
      <div style={{ fontSize: 13, marginTop: 8 }}>कटौती: छुट्टी {a} × {rs(m.perDay)} = <b style={{ color: C.red }}>{rs(Math.round(a * m.perDay))}</b>{l ? <> · देरी {l} × जुर्माना</> : ''}</div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button disabled={busy} onClick={() => save({ absent: null, late: null })} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>↺ हाज़िरी से अपने-आप</button>
        <button disabled={busy} onClick={() => save({ absent: a, late: l })} style={{ ...btn(C.purple), flex: 1.4 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
      </div>
    </Sheet>
  );
}

function LeftForm({ L, e, today, busy, run, close, msg }) {
  const [date, setDate] = useState(today);
  const tmp = ledger({ ...e, endDate: date }, L.pays, [], today);     // आज छोड़ा तो भी यह महीना गिना जाता है
  return (
    <Sheet title={`🚪 ${e.name} — ${e.type === 'rent' ? 'किराया बंद' : 'काम छोड़ दिया'}`} close={close} msg={msg}>
      <label style={{ fontSize: 13, fontWeight: 800 }}>आख़िरी दिन
        <input type="date" value={date} min={e.startDate} max={today} onChange={ev => setDate(ev.target.value)} style={{ ...fld, marginTop: 3 }} />
      </label>
      <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', fontSize: 13.5, marginTop: 10, lineHeight: 1.6 }}>
        आख़िरी महीने का वेतन सिर्फ़ उतने दिन का गिना जाएगा।<br />
        <b>लगभग पूरा हिसाब: {tmp.totals.due > 0 ? <span style={{ color: C.red }}>{rs(tmp.totals.due)} देना है</span> : tmp.totals.due < 0 ? <span style={{ color: C.amber }}>{rs(-tmp.totals.due)} ज़्यादा दिया — वसूलना है</span> : <span style={{ color: C.green }}>बराबर ✅</span>}</b>
        <div style={{ color: C.sub, fontSize: 12 }}>(हाज़िरी कटौती बाद में खाते में दिखेगी){e.type !== 'rent' ? ' · स्टाफ़ लॉगिन, हाज़िरी और पॉप-अप सूची से भी हटेंगे।' : ''}</div>
      </div>
      <button disabled={busy} onClick={() => run(async () => { const x = await ensureEntity(e); await jfetch(`/api/salary-entities/${x._id}/left`, { method: 'POST', body: JSON.stringify({ endDate: date }) }); })}
        style={{ ...btn(C.amber), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Sheet>
  );
}

function EntityForm({ e, edit, today, busy, run, close, msg, ents }) {
  const [name, setName] = useState(edit ? e.name : '');
  const [type, setType] = useState(edit ? e.type : 'staff');
  const [amount, setAmount] = useState(edit ? String(historyOf(e)[0].amount) : '');
  const [start, setStart] = useState(edit ? e.startDate : today);
  const [phone, setPhone] = useState(edit ? e.phone || '' : '');
  const [notes, setNotes] = useState(edit ? e.notes || '' : '');
  const [replaces, setReplaces] = useState('');
  const save = () => run(async () => {
    if (!name.trim()) throw new Error('नाम भरें');
    if (edit) await jfetch(`/api/salary-entities/${e._id}`, { method: 'PUT', body: JSON.stringify({ name: name.trim(), monthlyAmount: Number(amount) || 0, startDate: start, phone, notes }) });
    else await jfetch('/api/salary-entities', { method: 'POST', body: JSON.stringify({ name: name.trim(), type, monthlyAmount: Number(amount) || 0, startDate: start, phone, notes, replaces: replaces || null }) });
  });
  return (
    <Sheet title={edit ? `✏️ ${e.name} — सुधारें` : '➕ नया खाता'} close={close} msg={msg}>
      {!edit && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          {[['staff', '👤 स्टाफ़'], ['rent', '🏠 किराया']].map(([k, l]) => (
            <button key={k} onClick={() => setType(k)} style={{ ...btn(type === k ? C.ink : '#fff', type === k ? '#fff' : C.ink, type === k ? C.ink : C.line), flex: 1 }}>{l}</button>
          ))}
        </div>
      )}
      {!edit && type === 'staff' && <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>💡 Staff पेज पर जोड़ा गया कर्मचारी यहाँ अपने-आप दिखता है — वहाँ से जोड़ें तो लॉगिन/हाज़िरी भी बनती है।</div>}
      <label style={{ fontSize: 13, fontWeight: 800 }}>नाम<input value={name} onChange={ev => setName(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 800 }}>{edit ? 'शुरुआती ' : ''}{type === 'rent' ? 'किराया' : 'वेतन'} ₹<input type="number" inputMode="numeric" value={amount} onChange={ev => setAmount(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
        <label style={{ fontSize: 13, fontWeight: 800 }}>शुरू की तारीख़<input type="date" value={start} max={today} onChange={ev => setStart(ev.target.value)} style={{ ...fld, marginTop: 3 }} /></label>
      </div>
      {edit && historyOf(e).length > 1 && <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>यह पहला (शुरुआती) वेतन है — बाद के बदलाव "📈 वेतन बदलें" में हैं।</div>}
      <input value={phone} onChange={ev => setPhone(ev.target.value)} placeholder="फ़ोन (हिसाब भेजने के लिए)" inputMode="tel" style={{ ...fld, marginTop: 8 }} />
      <input value={notes} onChange={ev => setNotes(ev.target.value)} placeholder="नोट" style={{ ...fld, marginTop: 8 }} />
      {!edit && (
        <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginTop: 8 }}>किसकी जगह आया (वैकल्पिक)
          <select value={replaces} onChange={ev => setReplaces(ev.target.value)} style={{ ...fld, marginTop: 3 }}>
            <option value="">— किसी की जगह नहीं —</option>
            {ents.filter(x => x.type === type && !x.endDate && !x.hidden).map(x => <option key={x._id} value={x.name}>{x.name} (उनका खाता इसी तारीख़ से बंद होगा)</option>)}
          </select>
        </label>
      )}
      <button disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', marginTop: 12, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
    </Sheet>
  );
}

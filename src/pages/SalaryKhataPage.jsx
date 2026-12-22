// ════════════════════════════════════════════════════════════════════════════
// SalaryKhataPage.jsx — 💵 सैलरी व किराया — एक ही खाता (v2) 🆕   (route: /salary-management)
//
// सब आपस में जुड़ा:
//   • स्टाफ़ सूची (Staff पेज) — हर कर्मचारी अपने-आप दिखता है (खाता न हो तो भी)
//   • हाज़िरी (/api/attendance) — हर महीने: आए, छुट्टी, आधा दिन, देरी → कटौती (Staff पेज वाले नियम)
//   • भुगतान (/api/salaries) — इस पेज से हो या Staff पेज से: वेतन, एडवांस, इंसेंटिव,
//     बोनस, insurance, जुर्माना, TDS — सब एक ही जगह
//   • 🧾 सैलरी पर्ची (हर महीने) और 📄 Form 16 / Form 130 (वित्त-वर्ष) — इसी हिसाब से
// हिसाब का नियम: utils/salaryLedger.js  ·  पुराना पेज: /salary-management/old
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import {
  ledger, khataText, historyOf, yearSummary, istToday, fmtD, fmtFull, fmtMonth, rs, nextMonth, STD_DEDUCTION,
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
  const navigate = useNavigate();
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
  const sumPos = arr => arr.reduce((t, L) => t + Math.max(0, L.totals.net), 0);
  const sumNeg = arr => arr.reduce((t, L) => t + Math.max(0, -L.totals.net), 0);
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
                ['👉 अभी कुल देना है', rs(sumPos(active)), C.red, 'पूरे हुए महीनों तक'],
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
            {list.length === 0 && <div style={{ ...card, color: C.sub }}>यहाँ कोई नहीं।</div>}
            {list.map(L => <PersonCard key={L.e._id} L={L} onOpen={() => setOpen(L.e._id)} onAct={kind => setModal({ kind, e: L.e, L })} />)}

            <div style={{ fontSize: 11.5, color: C.sub, marginTop: 10, lineHeight: 1.6 }}>
              ℹ️ महीना = 1 से 30/31 तारीख़। "अभी देना है" में सिर्फ़ पूरे हुए महीने; चालू महीना अलग दिखता है। रविवार की छुट्टी पैसे वाली; बाक़ी छुट्टी = वेतन ÷ काम के दिन × दिन।
              Staff पेज पर दिया भुगतान/इंसेंटिव भी यहीं जुड़ता है। <button onClick={() => navigate('/salary-management/old')} style={{ background: 'none', border: 'none', color: C.blue, cursor: 'pointer', fontSize: 11.5, padding: 0 }}>पुराना पेज →</button>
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
  const net = t.net;                                     // जमा (security) गिनकर — बिना जमा के यही due है
  const dueColor = net > 0 ? C.red : net < 0 ? C.amber : C.green;
  return (
    <div style={{ ...card, borderLeft: `5px solid ${dueColor}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 16 }}>{e.type === 'rent' ? '🏠' : '👤'} {e.name}{e.hidden ? ' · 🗑️ हटाया' : e.endDate ? ' · 🚪 छोड़ा' : ''}</div>
          <div style={{ fontSize: 12.5, color: C.sub }}>
            {rs(L.rateNow)}/महीना{L.hist.length > 1 ? ` (${fmtMonth(L.hist[L.hist.length - 1].from.slice(0, 7))} से)` : ''} · {fmtFull(e.startDate)} से{e.endDate ? ` ${fmtFull(e.endDate)} तक` : ''}
            {e.virtual && <span style={{ color: C.blue }}> · स्टाफ़ सूची से</span>}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 800 }}>{net > 0 ? '👉 अभी देना है' : net < 0 ? (t.depositHeld > 0 ? '🤝 वापस लेना है' : '🤝 ज़्यादा दे दिया') : '✅ हिसाब बराबर'}</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: dueColor }}>{rs(Math.abs(net))}</div>
          {t.depositHeld !== 0 && <div style={{ fontSize: 11, color: C.sub }}>जमा {rs(t.depositHeld)} गिनकर</div>}
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, fontSize: 12.5 }}>
        <span style={chip}>✅ बना ({t.months} महीने): <b>{rs(t.earnedDone)}</b></span>
        <span style={chip}>💵 दिया: <b>{rs(t.paid)}</b></span>
        {t.advance > 0 && <span style={chip}>🤝 एडवांस: <b>{rs(t.advance)}</b></span>}
        {t.incentive > 0 && <span style={chip}>{e.type === 'rent' ? '➕ बिल/बक़ाया' : '⭐ इंसेंटिव/बोनस'}: <b>{rs(t.incentive)}</b></span>}
        {t.cuts > 0 && <span style={chip}>{e.type === 'rent' ? '➖ छूट' : '✂️ कटौती'}: <b>{rs(t.cuts)}</b></span>}
        {t.depositGiven > 0 && <span style={chip}>🔐 जमा अभी: <b>{rs(t.depositHeld)}</b></span>}
        {t.depositGiven > 0 && <span style={chip}>{t.due >= 0 ? '🏠 किराया बाक़ी' : '🏠 किराया ज़्यादा दिया'}: <b>{rs(Math.abs(t.due))}</b></span>}
      </div>
      {run && !run.notStarted && !ended && (
        <div style={{ background: C.soft, borderRadius: 10, padding: '7px 9px', marginTop: 8, fontSize: 12.5, lineHeight: 1.6 }}>
          ⏳ <b>{fmtMonth(run.mk)}</b> (चालू): <AttLine m={run} isStaff={e.type !== 'rent'} />
          {run.payAdvance ? <> · एडवांस <b>{rs(run.payAdvance)}</b></> : ''}{run.paySalary ? <> · वेतन दिया <b>{rs(run.paySalary)}</b></> : ''}
          <div>अभी तक के हिसाब से इस महीने <b>{rs(run.earned)}</b> बनेगा · महीने के अंत पर कुल देना: <b>{rs(t.dueWithRun)}</b></div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
        <button onClick={() => onAct('pay')} style={{ ...btn(C.green), flex: 1 }}>{e.type === 'rent' ? '💵 किराया / जमा' : '💵 पैसे / इंसेंटिव'}</button>
        <button onClick={onOpen} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>📒 खाता · पर्ची</button>
        {!ended && <button onClick={() => onAct('revise')} style={{ ...btn('#fff', C.blue, C.line), flex: 1 }}>📈 वेतन बदलें</button>}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📒 पूरा खाता — महीने-दर-महीने, हाज़िरी, पर्ची, Form 16
// ════════════════════════════════════════════════════════════════════════════
function Khata({ L, st, today, onClose, onAct, reload }) {
  const { e, totals: t, hist } = L;
  const [msg, setMsg] = useState('');
  const [openMk, setOpenMk] = useState(today.slice(0, 7));
  const ended = e.hidden || e.endDate;
  const isStaff = e.type !== 'rent';
  const fyNow = Number(today.slice(5, 7)) >= 4 ? Number(today.slice(0, 4)) : Number(today.slice(0, 4)) - 1;
  const fyFirst = Number(e.startDate.slice(5, 7)) >= 4 ? Number(e.startDate.slice(0, 4)) : Number(e.startDate.slice(0, 4)) - 1;
  const [fy, setFy] = useState(fyNow);
  const cancelPay = async (p) => {
    if (!window.confirm(`यह entry हटाएँ?\n${labelOf(p.type, e)} ${rs(p.amount)} · ${fmtFull(p.day)}`)) return;
    try { await jfetch(`/api/salaries/${p._id}`, { method: 'DELETE' }); reload(); } catch (x) { setMsg('⚠️ ' + x.message); }
  };
  const share = () => {
    const txt = khataText(L);
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else window.open(`https://wa.me/${e.phone ? '91' + String(e.phone).replace(/\D/g, '').slice(-10) : ''}?text=${encodeURIComponent(txt)}`, '_blank');
  };
  const removeRev = async (from) => {
    if (!window.confirm(`${fmtMonth(from.slice(0, 7))} वाला वेतन बदलाव हटाएँ?`)) return;
    try { await jfetch(`/api/salary-entities/${e._id}/revise/remove`, { method: 'POST', body: JSON.stringify({ from }) }); reload(); } catch (x) { setMsg('⚠️ ' + x.message); }
  };
  const rows = [...L.months].reverse();
  // 🔄 जमा में से बाक़ी किराया काटो (जितना हो सके)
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
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.55)', overflowY: 'auto', padding: '14px 8px 90px' }} onClick={ev => ev.target === ev.currentTarget && onClose()}>
      <div style={{ maxWidth: 860, margin: '0 auto', background: C.bg, borderRadius: 16, padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 17 }}>📒 {e.name} का खाता</div>
            {st && <div style={{ fontSize: 12, color: C.sub }}>{st.position || ''}{st.phone ? ` · 📞 ${st.phone}` : ''}</div>}
          </div>
          <button onClick={onClose} style={{ ...btn('#fff', C.ink, C.line), padding: '6px 11px' }} aria-label="बंद करें">✕</button>
        </div>

        <div style={{ ...card, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: 8 }}>
          {(isStaff ? [['✅ पूरे महीनों का बना', rs(t.earnedDone), C.ink], ['💵 वेतन दिया', rs(t.salaryPaid), C.green], ['🤝 एडवांस दिया', rs(t.advance), C.amber],
            ['⭐ इंसेंटिव/बोनस', rs(t.incentive), C.blue], ['✂️ कटौती', rs(t.cuts), C.sub], ...(t.tds ? [['🏛️ TDS', rs(t.tds), C.purple]] : []),
            [t.due >= 0 ? '👉 अभी देना है' : '🤝 ज़्यादा दे दिया', rs(Math.abs(t.due)), t.due > 0 ? C.red : t.due < 0 ? C.amber : C.green]]
          : [['✅ पूरे महीनों का किराया', rs(t.earnedDone), C.ink], ['🏠 किराया दिया', rs(t.salaryPaid + t.advance), C.green],
            ...(t.incentive ? [['➕ बिल/बक़ाया', rs(t.incentive), C.blue]] : []), ...(t.cuts ? [['➖ छूट', rs(t.cuts), C.sub]] : []),
            ...(t.depositGiven ? [['🔐 जमा दी', rs(t.depositGiven), C.purple], ['🔄 जमा से कटा', rs(t.depositAdjusted), C.sub], ...(t.depositBack ? [['↩️ जमा वापस मिली', rs(t.depositBack), C.sub]] : []), ['🔐 जमा अभी बाक़ी', rs(t.depositHeld), C.purple]] : []),
            [t.due >= 0 ? '🏠 किराया बाक़ी' : '🏠 किराया ज़्यादा दिया', rs(Math.abs(t.due)), t.due > 0 ? C.red : C.amber],
            [t.net > 0 ? '👉 अंतिम: देना है' : t.net < 0 ? '👉 अंतिम: वापस लेना है' : '✅ अंतिम: बराबर', rs(Math.abs(t.net)), t.net > 0 ? C.red : t.net < 0 ? C.amber : C.green]]).map(([l, v, c]) => (
            <div key={l}><div style={{ fontSize: 11.5, color: C.sub, fontWeight: 700 }}>{l}</div><div style={{ fontSize: 18, fontWeight: 900, color: c }}>{v}</div></div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          <button onClick={() => onAct('pay')} style={btn(C.green)}>{isStaff ? '💵 पैसे / इंसेंटिव' : '💵 किराया / जमा'}</button>
          {!ended && <button onClick={() => onAct('revise')} style={btn(C.blue)}>📈 वेतन बदलें</button>}
          <button onClick={share} style={btn('#25D366')}>📤 हिसाब भेजें</button>
          {t.depositHeld > 0 && t.due > 0 && <button onClick={settleDeposit} style={btn(C.purple)}>🔄 जमा से किराया बराबर करें</button>}
          {!e.virtual && <button onClick={() => onAct('edit')} style={btn('#fff', C.ink, C.line)}>✏️ सुधारें</button>}
          {!ended && <button onClick={() => onAct('left')} style={btn('#fff', C.amber, C.line)}>🚪 {isStaff ? 'काम छोड़ा' : 'किराया बंद'}</button>}
          {ended && !e.virtual && <button onClick={() => onAct('rejoin')} style={btn('#fff', C.green, C.line)}>↩️ वापस चालू</button>}
          {!e.hidden && <button onClick={() => onAct('hide')} style={btn('#fff', C.red, C.line)}>🗑️ हटाएँ</button>}
        </div>
        {msg && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>{msg}</div>}

        {/* 📄 Form 16 / Form 130 */}
        {isStaff && (
          <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <b style={{ fontSize: 14 }}>📄 वार्षिक वेतन विवरण</b>
            <select value={fy} onChange={ev => setFy(Number(ev.target.value))} style={{ ...fld, width: 'auto', padding: '6px 8px', fontSize: 13 }} aria-label="वित्त-वर्ष">
              {Array.from({ length: Math.max(1, fyNow - fyFirst + 1) }, (_, i) => fyNow - i).map(y => <option key={y} value={y}>वित्त-वर्ष {y}-{String(y + 1).slice(2)} ({y >= 2026 ? 'Form 130' : 'Form 16'})</option>)}
            </select>
            <button onClick={() => printForm16(L, st, fy)} style={btn(C.purple)}>🖨️ {fy >= 2026 ? 'Form 130' : 'Form 16'} बनाएँ</button>
          </div>
        )}

        {/* 📈 वेतन का इतिहास */}
        <div style={card}>
          <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 4 }}>📈 {isStaff ? 'वेतन' : 'किराये'} का इतिहास</div>
          {hist.map((h, i) => (
            <div key={h.from} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, padding: '5px 0', borderTop: i ? `1px dashed ${C.line}` : 'none', fontSize: 13.5 }}>
              <span>{i === 0 ? fmtFull(h.from) : fmtMonth(h.from.slice(0, 7))} से <b>{rs(h.amount)}</b>/महीना{h.note ? <span style={{ color: C.sub }}> — {h.note}</span> : ''}
                {i > 0 && <span style={{ color: h.amount >= hist[i - 1].amount ? C.green : C.red }}> ({h.amount >= hist[i - 1].amount ? '+' : ''}{rs(h.amount - hist[i - 1].amount)})</span>}</span>
              {i > 0 && <button onClick={() => removeRev(h.from)} style={{ background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 12 }}>हटाएँ</button>}
            </div>
          ))}
          <div style={{ fontSize: 11.5, color: C.sub, marginTop: 4 }}>बदला हुआ वेतन सिर्फ़ उसी महीने से आगे गिना जाता है — पुराने महीने नहीं बदलते।</div>
        </div>

        {/* 🗓️ महीने-दर-महीने */}
        <div style={{ fontWeight: 900, fontSize: 14, margin: '4px 2px 6px' }}>🗓️ महीने-दर-महीने (दबाकर पूरा देखें)</div>
        {rows.map(m => {
          const isOpen = openMk === m.mk;
          return (
            <div key={m.mk} style={{ ...card, padding: 0, overflow: 'hidden', borderColor: m.running ? '#fcd34d' : C.line }}>
              <button onClick={() => setOpenMk(isOpen ? '' : m.mk)} style={{ width: '100%', textAlign: 'left', background: m.running ? '#fffbeb' : '#fff', border: 'none', padding: '10px 12px', cursor: 'pointer', color: C.ink }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'baseline' }}>
                  <b style={{ fontSize: 14 }}>{fmtMonth(m.mk)}{m.running ? ' ⏳' : ''}{m.partial ? ` (${fmtD(m.start)}–${fmtD(m.end)})` : ''}</b>
                  <span style={{ fontWeight: 900, color: m.closing > 0 ? C.red : m.closing < 0 ? C.amber : C.green, fontSize: 14 }}>
                    बाक़ी {m.closing >= 0 ? rs(m.closing) : `${rs(-m.closing)} ज़्यादा`}
                  </span>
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
        <div style={{ fontSize: 11.5, color: C.sub }}>"बाक़ी" = उस महीने के अंत तक का कुल बना − कुल दिया। वेतन अक्सर अगले महीने दिया जाता है, इसलिए आम तौर पर एक महीने का वेतन बाक़ी दिखेगा।</div>
      </div>
    </div>
  );
}

function MonthDetail({ m, L, isStaff, onAct, cancelPay, st }) {
  const row = (l, v, c) => <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 13 }}><span style={{ color: C.sub }}>{l}</span><b style={{ color: c || C.ink }}>{v}</b></div>;
  return (
    <div style={{ padding: '4px 12px 12px', borderTop: `1px solid ${C.line}` }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
        <div>
          {row('पिछला बाक़ी', m.opening >= 0 ? rs(m.opening) : `${rs(-m.opening)} ज़्यादा दिया`)}
          {row(`${isStaff ? 'वेतन' : 'किराया'} ${rs(m.rate)}${m.partial ? ` × ${m.active}/${m.dim} दिन` : ''}`, rs(m.base))}
          {isStaff && m.absent > 0 && row(`छुट्टी ${m.absent} दिन × ${rs(m.perDay)}`, `− ${rs(m.absentCut)}`, C.red)}
          {isStaff && m.lateCount > 0 && row(`देरी ${m.lateCount} बार`, `− ${rs(m.lateCut)}`, C.red)}
          {m.incentive > 0 && row('इंसेंटिव', `+ ${rs(m.incentive)}`, C.green)}
          {m.bonus > 0 && row(isStaff ? 'बोनस' : 'बिल / बक़ाया जोड़ा', `+ ${rs(m.bonus)}`, C.green)}
          {m.insurance > 0 && row('Insurance', `− ${rs(m.insurance)}`, C.red)}
          {m.fine > 0 && row(isStaff ? 'जुर्माना/नुकसान' : 'छूट', `− ${rs(m.fine)}`, C.red)}
          <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 3 }}>{row(m.running ? 'इस महीने बनेगा (अभी तक के हिसाब से)' : 'इस महीने बना', rs(m.earned), C.ink)}</div>
          {row(m.depAdjust ? `इस महीने दिया (जमा से ${rs(m.depAdjust)} सहित)` : 'इस महीने दिया', `− ${rs(m.paid)}`, C.green)}
          {(m.depGiven > 0 || m.depBack > 0) && row('🔐 जमा (किराये में नहीं गिनी)', `${m.depGiven ? `दी ${rs(m.depGiven)}` : ''}${m.depBack ? ` वापस ${rs(m.depBack)}` : ''}`, C.purple)}
          <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 3 }}>{row('महीने के अंत में बाक़ी', m.closing >= 0 ? rs(m.closing) : `${rs(-m.closing)} ज़्यादा दिया`, m.closing > 0 ? C.red : C.amber)}</div>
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
      {!m.notStarted && <button onClick={() => printSlip(L, m, st)} style={{ ...btn(C.navy), marginTop: 10, width: '100%' }}>🧾 {fmtMonth(m.mk)} की सैलरी पर्ची</button>}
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
@media print{.btn{display:none}body{padding:0}}</style></head><body>
<button class="btn" onclick="window.print()">🖨️ प्रिंट / PDF</button>${body}</body></html>`);
  w.document.close();
}
const header = (title) => `<div class="h"><b>${SHOP.name}</b><div>${SHOP.sub}</div><div style="font-size:12px;color:#475569">${SHOP.addr}</div>
<div style="margin-top:6px;font-size:16px;font-weight:800">${esc(title)}</div></div>`;
const empTable = (L, st, extra = '') => `<table><tr><td>नाम</td><td><b>${esc(L.e.name)}</b></td><td>पद</td><td>${esc(st?.position || '—')}</td></tr>
<tr><td>काम शुरू</td><td>${fmtFull(L.e.startDate)}</td><td>मोबाइल</td><td>${esc(st?.phone || L.e.phone || '—')}</td></tr>
<tr><td>PAN</td><td>${esc(st?.pan || st?.panNo || '—')}</td><td>बैंक / UPI</td><td>${esc(st?.bankAccount || st?.upi || '—')}</td></tr>${extra}</table>`;

function printSlip(L, m, st) {
  const isStaff = L.e.type !== 'rent';
  const earn = [[`मूल वेतन ${inr(m.rate)}${m.partial ? ` × ${m.active}/${m.dim} दिन` : ''}`, m.base]];
  if (m.incentive) earn.push(['इंसेंटिव', m.incentive]);
  if (m.bonus) earn.push(['बोनस', m.bonus]);
  const ded = [];
  if (m.absentCut) ded.push([`छुट्टी ${m.absent} दिन × ${inr(m.perDay)}`, m.absentCut]);
  if (m.lateCut) ded.push([`देरी ${m.lateCount} बार`, m.lateCut]);
  if (m.insurance) ded.push(['Insurance', m.insurance]);
  if (m.fine) ded.push(['जुर्माना / नुकसान', m.fine]);
  const n = Math.max(earn.length, ded.length, 1);
  let rows = '';
  for (let i = 0; i < n; i++) rows += `<tr><td>${esc(earn[i]?.[0] || '')}</td><td class="r">${earn[i] ? inr(earn[i][1]) : ''}</td><td>${esc(ded[i]?.[0] || '')}</td><td class="r">${ded[i] ? inr(ded[i][1]) : ''}</td></tr>`;
  const gross = earn.reduce((t, x) => t + x[1], 0), dsum = ded.reduce((t, x) => t + x[1], 0);
  const payRows = m.items.map(p => `<tr><td>${fmtFull(p.day)}</td><td>${esc(labelOf(p.type, L.e))}</td><td>${esc(p.paymentMode || 'CASH')}</td><td class="r">${inr(p.amount)}</td></tr>`).join('') || '<tr><td colspan="4">इस महीने कोई भुगतान नहीं</td></tr>';
  const body = `${header(`सैलरी पर्ची — ${fmtMonth(m.mk)}${m.running ? ' (महीना चालू — अभी तक का)' : ''}`)}
${empTable(L, st)}
${isStaff ? `<table><tr><th>महीने के दिन</th><th>काम के दिन</th><th>अब तक</th><th>आए</th><th>छुट्टी (कटी)</th><th>आधे दिन</th><th>देरी</th></tr>
<tr><td>${m.dim}</td><td>${m.workMonth}</td><td>${m.elapsed}</td><td>${m.present}</td><td>${m.absent}</td><td>${m.half}</td><td>${m.lateCount}</td></tr></table>` : ''}
<table><tr><th>कमाई</th><th class="r">₹</th><th>कटौती</th><th class="r">₹</th></tr>${rows}
<tr class="tot"><td>कुल कमाई</td><td class="r">${inr(gross)}</td><td>कुल कटौती</td><td class="r">${inr(dsum)}</td></tr>
<tr class="tot"><td colspan="3">👉 इस महीने का शुद्ध वेतन (Net)</td><td class="r">${inr(m.earned)}</td></tr></table>
<table><tr><th>भुगतान की तारीख़</th><th>प्रकार</th><th>तरीका</th><th class="r">रक़म</th></tr>${payRows}</table>
<table><tr><td>पिछला बाक़ी</td><td class="r">${inr(m.opening)}</td></tr><tr><td>+ इस महीने का वेतन</td><td class="r">${inr(m.earned)}</td></tr>
<tr><td>− इस महीने दिया</td><td class="r">${inr(m.paid)}</td></tr>
<tr class="tot"><td>${m.closing >= 0 ? 'महीने के अंत में देना बाक़ी' : 'ज़्यादा दिया (आगे के वेतन से कटेगा)'}</td><td class="r">${inr(Math.abs(m.closing))}</td></tr></table>
<div class="note">रविवार पैसे वाली छुट्टी है। छुट्टी की कटौती = मासिक वेतन ÷ महीने के काम के दिन (${m.workMonth}) × छुट्टी के दिन। ${m.rulesOn || m.overridden ? '' : 'इस महीने हाज़िरी की कटौती लागू नहीं।'} कंप्यूटर से बनी पर्ची।</div>
<div class="sig"><div>कर्मचारी के हस्ताक्षर</div><div>${SHOP.name} (अधिकृत हस्ताक्षर)</div></div>`;
  openPrint(`Salary Slip ${L.e.name} ${m.mk}`, body);
}

function printForm16(L, st, fyStart) {
  const Y = yearSummary(L, fyStart);
  const rows = Y.keys.map((mk, i) => {
    const m = Y.rows[i];
    return `<tr><td>${fmtMonth(mk)}</td><td class="r">${m ? inr(m.base) : '—'}</td><td class="r">${m ? inr(m.incentive + m.bonus) : '—'}</td><td class="r">${m ? inr(m.absentCut + m.lateCut + m.insurance + m.fine) : '—'}</td><td class="r">${m ? inr(m.earned) : '—'}</td><td class="r">${m ? inr(m.tds) : '—'}</td></tr>`;
  }).join('');
  const tx = Y.tax;
  const body = `${header(`${Y.formName} — Part B जैसा वार्षिक वेतन विवरण · वित्त-वर्ष ${Y.label} (1 अप्रैल ${fyStart} – 31 मार्च ${fyStart + 1})`)}
${empTable(L, st, `<tr><td>Employer</td><td>${SHOP.name}</td><td>TAN</td><td>__________</td></tr>`)}
<table><tr><th>महीना</th><th class="r">मूल वेतन</th><th class="r">इंसेंटिव/बोनस</th><th class="r">कटौती</th><th class="r">कुल वेतन (बना)</th><th class="r">TDS</th></tr>${rows}
<tr class="tot"><td>कुल</td><td class="r">${inr(Y.base)}</td><td class="r">${inr(Y.incentive)}</td><td class="r">${inr(Y.cuts)}</td><td class="r">${inr(Y.gross)}</td><td class="r">${inr(Y.tds)}</td></tr></table>
<table><tr><th colspan="2">टैक्स का हिसाब — नई कर-व्यवस्था (default)</th></tr>
<tr><td>1. कुल वेतन (Gross Salary)</td><td class="r">${inr(Y.gross)}</td></tr>
<tr><td>2. मानक कटौती (Standard Deduction)</td><td class="r">− ${inr(Math.min(STD_DEDUCTION, Y.gross))}</td></tr>
<tr><td>3. कर-योग्य वेतन आय</td><td class="r">${inr(Y.taxable)}</td></tr>
<tr><td>4. स्लैब से टैक्स</td><td class="r">${inr(tx.tax)}</td></tr>
<tr><td>5. छूट (87A / marginal relief)</td><td class="r">− ${inr(tx.rebate)}</td></tr>
<tr><td>6. स्वास्थ्य व शिक्षा सेस 4%</td><td class="r">${inr(tx.cess)}</td></tr>
<tr class="tot"><td>7. कुल देय टैक्स</td><td class="r">${inr(tx.total)}</td></tr>
<tr><td>8. वेतन से काटा TDS</td><td class="r">${inr(Y.tds)}</td></tr>
<tr class="tot"><td>9. ${tx.total - Y.tds >= 0 ? 'बाक़ी टैक्स' : 'ज़्यादा कटा (रिफ़ंड)'}</td><td class="r">${inr(Math.abs(tx.total - Y.tds))}</td></tr></table>
<div class="note">• यह app में दर्ज वेतन, हाज़िरी और भुगतान से बना विवरण है (Part B जैसा)। ${fyStart >= 2026 ? 'Tax Year 2026-27 से Form 16 का नाम Form 130 है (Income-tax Act, 2025)।' : 'वित्त-वर्ष 2025-26 तक यह Form 16 कहलाता है।'}<br>
• असली ${Y.formName} तभी ज़रूरी है जब वेतन से TDS काटा गया हो; उसका Part A (TDS जमा का ब्योरा) TRACES पोर्टल से ही निकलता है — CA से मिलाएँ।<br>
• टैक्स नई कर-व्यवस्था, मानक कटौती ₹75,000 और 87A छूट (marginal relief सहित) मानकर; पुरानी व्यवस्था और दूसरी आय नहीं गिनी।</div>
<div class="sig"><div>कर्मचारी के हस्ताक्षर</div><div>${SHOP.name} (अधिकृत हस्ताक्षर)</div></div>`;
  openPrint(`${Y.formName} ${L.e.name} ${Y.label}`, body);
}

// ════════════════════════════════════════════════════════════════════════════
// छोटे फ़ॉर्म
// ════════════════════════════════════════════════════════════════════════════
function Sheet({ title, close, msg, children }) {
  return (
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
  const { e, totals: t, run: cur } = L;
  const [type, setType] = useState(t.due > 0 || e.type === 'rent' ? 'salary' : 'advance');
  const [amount, setAmount] = useState(t.due > 0 ? String(Math.round(t.due)) : '');
  const [date, setDate] = useState(today);
  const [forMk, setForMk] = useState(today.slice(0, 7));
  const [mode, setMode] = useState('CASH');
  const [note, setNote] = useState('');
  const n = Number(amount) || 0;
  const perMonth = PER_MONTH_TYPES.includes(type);
  const eff = dueEffect(type);
  const after = t.due + eff * n;                                       // किराया/वेतन बाक़ी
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
        {t.due > 0 ? <>👉 अभी देना है <b style={{ color: C.red }}>{rs(t.due)}</b> (पूरे हुए महीने)</> : t.due < 0 ? <>🤝 पहले से <b style={{ color: C.amber }}>{rs(-t.due)}</b> ज़्यादा दिया है</> : '✅ अभी हिसाब बराबर है'}
        {t.depositGiven > 0 && <div>🔐 जमा अभी: <b style={{ color: C.purple }}>{rs(t.depositHeld)}</b></div>}
        {cur && !cur.notStarted && !e.endDate && <div style={{ color: C.sub }}>{fmtMonth(cur.mk)} (चालू) — अभी तक के हिसाब से {rs(cur.earned)} बनेगा</div>}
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
      {t.due > 0 && type === 'salary' && n !== Math.round(t.due) && (
        <button onClick={() => setAmount(String(Math.round(t.due)))} style={{ ...btn('#fff', C.blue, C.line), padding: '4px 9px', fontSize: 12, marginTop: 5 }}>पूरा {rs(t.due)} भरें</button>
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
      {n > 0 && <div style={{ fontSize: 13, marginTop: 8, fontWeight: 700 }}>इसके बाद: {after > 0 ? <span style={{ color: C.red }}>{rs(after)} {isRent ? 'किराया' : 'देना'} बाक़ी</span> : after < 0 ? <span style={{ color: C.amber }}>{rs(-after)} ज़्यादा दिया{isRent ? '' : ' (आगे के वेतन से कटेगा)'}</span> : <span style={{ color: C.green }}>हिसाब बराबर ✅</span>}
        {(held !== 0 || t.depositGiven > 0) && <span style={{ color: C.purple }}> · 🔐 जमा {rs(held)}</span>}
        {perMonth && forMk === today.slice(0, 7) && <span style={{ color: C.sub, fontWeight: 500 }}> (चालू महीना पूरा होने पर)</span>}</div>}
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
        {pastMonths ? `⚠️ ${pastMonths} पूरे हो चुके महीने भी नए वेतन से गिने जाएँगे — फ़र्क़ (बक़ाया) "अभी देना है" में जुड़ जाएगा।` : `✅ ${fmtMonth(from)} से पहले के सारे महीने पुराने वेतन से ही रहेंगे।`}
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
  const tmp = ledger({ ...e, endDate: date }, L.pays, [], today);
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

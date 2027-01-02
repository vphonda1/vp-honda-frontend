// ════════════════════════════════════════════════════════════════════════════
// AttendanceDashboardPage.jsx — 📊 हाज़िरी डैशबोर्ड (मालिक) 🆕   (route: /attendance-dashboard)
//
//   📅 आज        — कौन आया, कौन देर से, कौन नहीं आया, कब गया, GPS, काम की रिपोर्ट
//   🗓️ रजिस्टर   — पूरे महीने का हाज़िरी रजिस्टर (हर कर्मचारी × हर दिन) + वेतन कटौती
//   👤 कर्मचारी  — एक कर्मचारी का दिन-दर-दिन पूरा रिकॉर्ड (हाज़िरी + रिपोर्ट + काम)
//   🖨️ तीनों की PDF (फ़ोन में Print → Save as PDF)
//
// डेटा: /api/staff (सिर्फ़ चालू कर्मचारी) · /api/attendance · /api/attendance/shop/settings
//       /api/salary-entities + /api/salaries (वेतन कटौती — utils/salaryLedger.js वाला ही नियम)
//       /api/sop/day, /api/sop/ledger (काम की रिपोर्ट — मालिक की पहचान से)
// ════════════════════════════════════════════════════════════════════════════
import { b3, pageBg } from '../utils/ui3d';      // 🆕 3D बटन
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import { ledger, leavesOf, istToday, fmtFull, fmtMonth, rs, nextMonth, MON } from '../utils/salaryLedger';
import { getAssistSession } from '../utils/assistantSession';
import { tFetch, PinCard } from '../components/SopCommon';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', bg: '#f1f5f9', red: '#DC0000', green: '#16a34a', amber: '#c2410c', blue: '#2563eb', navy: '#1e1b4b', purple: '#7c3aed' };
const btn = (bg, fg = '#fff', bd) => ({ ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 });
const card = { background: '#fff', border: `1px solid ${C.line}`, borderRadius: 14, padding: 12, marginBottom: 10 };
const fld = { border: `1px solid ${C.line}`, borderRadius: 9, padding: '7px 9px', fontSize: 14, background: '#fff', color: C.ink };
const lc = s => String(s || '').trim().toLowerCase();
const WD = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
const wd = d => new Date(`${d}T12:00:00Z`).getUTCDay();
const t5 = t => (t ? String(t).slice(0, 5) : '');
const nowHM = () => new Date(Date.now() + 330 * 60000).toISOString().slice(11, 16);
const SHOP = { name: 'VP HONDA', addr: 'Narsinghgarh Road, Parwaliya Sadak, Bhopal (M.P.)' };

// एक कर्मचारी का एक दिन — क्या हुआ
const ST = {
  P: { t: 'आए', s: 'P', bg: '#dcfce7', fg: '#166534' },
  L: { t: 'देर से', s: 'L', bg: '#ffedd5', fg: '#c2410c' },
  H: { t: 'आधा दिन', s: '½', bg: '#fef9c3', fg: '#854d0e' },
  A: { t: 'नहीं आए', s: 'A', bg: '#fee2e2', fg: '#b91c1c' },
  V: { t: 'छुट्टी (मंज़ूर)', s: 'छु', bg: '#fce7f3', fg: '#9d174d' },
  W: { t: 'अभी नहीं आए', s: '…', bg: '#f1f5f9', fg: '#475569' },
  S: { t: 'रविवार', s: 'र', bg: '#e0e7ff', fg: '#3730a3' },
  N: { t: '', s: '', bg: 'transparent', fg: '#cbd5e1' },
};
const cutOf = m => m.absentCut + m.lateCut + m.penCut;              // 🆕 छुट्टी + देरी + बिना मंज़ूरी छुट्टी का जुर्माना
function dayStatus(rec, d, today, join, endDate, lateAfter, lv) {
  if ((join && d < join) || (endDate && d > endDate) || d > today) return 'N';
  if (rec?.checkInTime) return rec.status === 'Half Day' ? 'H' : (rec.isLate || t5(rec.checkInTime) > lateAfter) ? 'L' : 'P';
  if (wd(d) === 0 && !(rec && rec.status === 'Leave')) return 'S';
  if (lv || (rec && rec.status === 'Leave')) return 'V';            // 🆕 छुट्टी पेज पर मंज़ूर
  if (d === today && nowHM() <= '19:00') return 'W';
  return 'A';
}

export default function AttendanceDashboardPage() {
  const navigate = useNavigate();
  const today = istToday();
  const [tab, setTab] = useState('today');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [day, setDay] = useState(today);
  const [mk, setMk] = useState(today.slice(0, 7));
  const [who, setWho] = useState('');

  const loaded = useRef(false);
  const load = useCallback(async () => {
    setErr('');
    const j = async (p, def) => { try { const r = await fetch(api(p)); return r.ok ? await r.json() : def; } catch { return def; } };
    const [staff, att, sh, ents, pays, leaves] = await Promise.all([
      j('/api/staff', null), j('/api/attendance', []), j('/api/attendance/shop/settings', {}), j('/api/salary-entities', []), j('/api/salaries', []),
      j('/api/leaves', []),                                             // 🆕 छुट्टी के आवेदन
    ]);
    if (!staff) setErr('⚠️ Server से कर्मचारी सूची नहीं मिली — internet जाँचें / थोड़ी देर बाद खोलें।');
    if (staff || !loaded.current) { loaded.current = !!staff; setData({ staff: (staff || []).filter(s => s.active !== false), att: Array.isArray(att) ? att : [], shop: (Array.isArray(sh) ? sh[0] : sh) || {}, ents: Array.isArray(ents) ? ents : [], pays: Array.isArray(pays) ? pays : [], leaves: Array.isArray(leaves) ? leaves : [] }); }      // net गया तो पहले वाला ही दिखे
  }, []);
  useEffect(() => { load(); }, [load]);
  useFresh(load);

  // हर चालू कर्मचारी + उसका सैलरी खाता (न हो तो Staff सूची से) + उसकी हाज़िरी (तारीख़ → record)
  const people = useMemo(() => {
    if (!data) return [];
    return data.staff.map(s => {
      const ent = data.ents.find(e => e.type === 'staff' && !e.hidden && (lc(e.name) === lc(s.name) || (e.staffRef && String(e.staffRef) === String(s.id))));
      const joinRaw = ent?.startDate || (/^\d{4}-\d{2}-\d{2}/.test(s.joinDate || '') ? s.joinDate.slice(0, 10) : '');
      const e = ent ? { ...ent, staffRef: ent.staffRef || String(s.id) }
        : { _id: `staff:${s.id}`, name: s.name, type: 'staff', monthlyAmount: Number(s.monthlySalary) || 0, startDate: joinRaw || today, staffRef: String(s.id) };
      const byDay = {};
      for (const a of data.att) {
        if (!(String(a.staffId) === String(s.id) || lc(a.staffName) === lc(s.name))) continue;
        const d = String(a.date || '').slice(0, 10);
        if (!byDay[d] || (a.checkInTime && !byDay[d].checkInTime)) byDay[d] = a;
      }
      const off = {};                                                  // 🆕 मंज़ूर छुट्टी — तारीख़ → आवेदन
      for (const l of leavesOf(e, data.leaves)) if (l.status === 'approved') for (let d = l.from, i = 0; d <= l.to && i < 100; d = addDay(d, 1), i++) off[d] = l;
      return { s, e, off, join: joinRaw, end: ent?.endDate || '', byDay, L: ledger(e, data.pays, data.att, today, data.shop, data.leaves) };
    }).sort((a, b) => a.s.name.localeCompare(b.s.name));
  }, [data, today]);

  const lateAfter = t5(data?.shop?.lateAfter || '09:30');

  return (
    <div style={{ minHeight: '100vh', background: pageBg('#0f766e'), color: C.ink, padding: '14px 10px 110px' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, #4338ca)`, color: '#fff', borderRadius: 16, padding: '12px 14px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 19, fontWeight: 900 }}>📊 हाज़िरी डैशबोर्ड</div>
            <div style={{ fontSize: 12, opacity: .9 }}>{data ? `${people.length} चालू कर्मचारी · देर = ${lateAfter} के बाद · दायरा ${Math.max(100, Number(data.shop.allowedRadius) || 0)}m` : 'खुल रहा है…'}</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={load} style={btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.3)')} aria-label="ताज़ा करें">🔄</button>
            <button onClick={() => navigate('/leave')} style={btn('#fff', C.ink)}>🌴 छुट्टी</button>
            <button onClick={() => navigate('/salary-management')} style={btn('#fff', C.ink)}>💵 सैलरी</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 10, marginRight: 52 }}>
          {[['today', '📅 आज'], ['reg', '🗓️ रजिस्टर'], ['one', '👤 कर्मचारी']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{ ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink, tab === k ? C.red : C.line), flex: '1 1 auto', padding: '9px 8px', fontSize: 13.5 }}>{l}</button>
          ))}
        </div>

        {err && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>{err}</div>}
        {!data ? <div style={{ textAlign: 'center', color: C.sub, padding: 30 }}>⏳ खुल रहा है…</div>
          : tab === 'today' ? <TodayTab people={people} day={day} setDay={setDay} today={today} lateAfter={lateAfter} openOne={id => { setWho(id); setMk(day.slice(0, 7)); setTab('one'); }} />
          : tab === 'reg' ? <RegisterTab people={people} mk={mk} setMk={setMk} today={today} lateAfter={lateAfter} openOne={id => { setWho(id); setTab('one'); }} />
          : <OneTab people={people} who={who} setWho={setWho} mk={mk} setMk={setMk} today={today} lateAfter={lateAfter} />}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📅 आज
// ════════════════════════════════════════════════════════════════════════════
function useOwnerWork(path) {
  const [state, setState] = useState({ loading: true, data: null, need: false, err: '' });
  const run = useCallback(async () => {
    if (!getAssistSession()) { setState({ loading: false, data: null, need: true, err: '' }); return; }
    setState(s => ({ ...s, loading: true }));
    try { setState({ loading: false, data: await tFetch(path), need: false, err: '' }); }
    catch (x) { setState({ loading: false, data: null, need: x.status === 401 || x.status === 403, err: x.status === 401 || x.status === 403 ? '' : x.message }); }
  }, [path]);
  useEffect(() => { run(); }, [run]);
  return [state, run];
}

function TodayTab({ people, day, setDay, today, lateAfter, openOne }) {
  const [work, reloadWork] = useOwnerWork(`/api/sop/day?date=${day}`);
  const team = work.data?.team || [];
  const rows = people.map(p => {
    const rec = p.byDay[day];
    const st = dayStatus(rec, day, today, p.join, p.end, lateAfter, p.off[day]);
    const w = team.find(t => String(t.id) === String(p.s.id));
    return { p, rec, st, w };
  }).filter(r => r.st !== 'N');
  const cnt = k => rows.filter(r => (Array.isArray(k) ? k.includes(r.st) : r.st === k)).length;
  const out = rows.filter(r => r.rec?.checkOutTime).length;
  const order = { A: 0, W: 1, L: 2, H: 3, V: 4, P: 5, S: 6 };
  rows.sort((a, b) => order[a.st] - order[b.st] || a.p.s.name.localeCompare(b.p.s.name));
  const sunday = wd(day) === 0;

  return (
    <>
      <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button onClick={() => setDay(addDay(day, -1))} style={btn('#fff', C.ink, C.line)} aria-label="पिछला दिन">◀</button>
        <input type="date" value={day} max={today} onChange={e => e.target.value && setDay(e.target.value)} style={{ ...fld, flex: 1, minWidth: 140 }} aria-label="तारीख़" />
        <button onClick={() => setDay(addDay(day, 1))} disabled={day >= today} style={{ ...btn('#fff', C.ink, C.line), opacity: day >= today ? .4 : 1 }} aria-label="अगला दिन">▶</button>
        <button onClick={() => printDay(rows, day, lateAfter)} style={btn(C.navy)}>🖨️ PDF</button>
      </div>
      <div style={{ fontWeight: 800, fontSize: 14, margin: '0 2px 8px' }}>{WD[wd(day)]}वार, {fmtFull(day)}{day === today ? ' (आज)' : ''}{sunday ? ' — रविवार की छुट्टी' : ''}</div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))', gap: 8, marginBottom: 10 }}>
        {[['✅ आए', cnt(['P', 'L', 'H']), C.green], ['⏰ देर से', cnt('L'), C.amber], [day === today ? '⏳ अभी नहीं आए' : '❌ नहीं आए', cnt(['A', 'W']), C.red],
          ['🌴 छुट्टी', cnt('V'), '#9d174d'], ['🏁 चले गए', out, C.blue], ['👥 कुल', rows.length, C.ink]].map(([l, v, c]) => (
          <div key={l} style={{ ...card, marginBottom: 0, padding: '9px 10px', borderTop: `4px solid ${c}` }}>
            <div style={{ fontSize: 11.5, color: C.sub, fontWeight: 800 }}>{l}</div>
            <div style={{ fontSize: 24, fontWeight: 900, color: c }}>{v}</div>
          </div>
        ))}
      </div>

      {rows.map(({ p, rec, st, w }) => {
        const S = ST[st];
        const rep = w?.reports?.[0];
        const tDone = (w?.tasks || []).filter(t => t.status === 'completed').length;
        return (
          <div key={p.s.id} style={{ ...card, borderLeft: `5px solid ${S.fg}`, padding: '10px 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <button onClick={() => openOne(String(p.s.id))} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: C.ink, minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: 15 }}>{p.s.name}</div>
                <div style={{ fontSize: 12, color: C.sub }}>{p.s.position || ''}</div>
              </button>
              <span style={{ background: S.bg, color: S.fg, borderRadius: 999, padding: '3px 10px', fontSize: 12.5, fontWeight: 900, whiteSpace: 'nowrap' }}>{S.t}</span>
            </div>
            {rec?.checkInTime ? (
              <div style={{ fontSize: 13, marginTop: 6, lineHeight: 1.6 }}>
                🟢 आए <b>{t5(rec.checkInTime)}</b>{rec.checkOutTime ? <> · 🔴 गए <b>{t5(rec.checkOutTime)}</b> · ⏱️ {Number(rec.hoursWorked || 0).toFixed(1)} घंटे</> : <span style={{ color: C.sub }}> · अभी दुकान पर</span>}
                {rec.checkInDistance != null && <span style={{ color: C.sub }}> · 📍 {rec.checkInDistance}m{rec.checkInAccuracy ? ` (±${rec.checkInAccuracy})` : ''}</span>}
              </div>
            ) : (st === 'A' || st === 'W') && p.s.phone ? (
              <a href={`tel:${p.s.phone}`} style={{ ...btn('#fff', C.blue, C.line), marginTop: 6, padding: '5px 10px', fontSize: 12.5, textDecoration: 'none' }}>📞 फ़ोन करें</a>
            ) : null}
            {w && (
              <div style={{ fontSize: 12.5, marginTop: 5, color: C.sub }}>
                📝 रिपोर्ट: {rep ? <b style={{ color: rep.status === 'submitted' ? C.green : C.amber }}>{rep.status === 'submitted' ? 'जमा' : 'अधूरी'}</b> : <b style={{ color: C.red }}>नहीं भरी</b>}
                {(w.tasks || []).length > 0 && <> · ✅ काम {tDone}/{w.tasks.length}</>}
                {(w.feedback || []).length > 0 && <> · 💬 फ़ीडबैक {w.feedback.length}</>}
              </div>
            )}
          </div>
        );
      })}
      {rows.length === 0 && <div style={{ ...card, color: C.sub }}>इस दिन कोई कर्मचारी नहीं।</div>}
      <WorkGate work={work} reload={reloadWork} />
    </>
  );
}

function WorkGate({ work, reload }) {
  if (work.need) return (
    <div>
      <div style={{ fontSize: 12.5, color: C.sub, textAlign: 'center', marginTop: 6 }}>काम की रिपोर्ट और काम भी साथ देखने के लिए मालिक की पहचान दें:</div>
      <PinCard user={{ role: 'admin' }} onDone={reload} />
    </div>
  );
  if (work.err) return <div style={{ fontSize: 12, color: C.sub, textAlign: 'center' }}>📝 काम की रिपोर्ट नहीं खुली: {work.err}</div>;
  return null;
}

// ════════════════════════════════════════════════════════════════════════════
// 🗓️ महीने का रजिस्टर
// ════════════════════════════════════════════════════════════════════════════
function monthDays(mk) {
  const [y, m] = mk.split('-').map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${mk}-${String(i + 1).padStart(2, '0')}`);
}
const prevMonth = mk => { const [y, m] = mk.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
function addDay(d, n) { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

function monthRow(p, mk, today, lateAfter) {
  const days = monthDays(mk);
  const cells = days.map(d => ({ d, st: dayStatus(p.byDay[d], d, today, p.join, p.end, lateAfter, p.off[d]), rec: p.byDay[d], lv: p.off[d] }));
  const c = k => cells.filter(x => k.includes(x.st)).length;
  const hours = cells.reduce((t, x) => t + (Number(x.rec?.hoursWorked) || 0), 0);
  const m = p.L.months.find(x => x.mk === mk);
  return { cells, present: c('PLH') - c('H') * 0.5, late: c('L'), half: c('H'), absent: c('A'), leave: c('V'), hours: Math.round(hours * 10) / 10, m };
}

function MonthPicker({ mk, setMk, today }) {
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <button onClick={() => setMk(prevMonth(mk))} style={btn('#fff', C.ink, C.line)} aria-label="पिछला महीना">◀</button>
      <b style={{ minWidth: 120, textAlign: 'center', fontSize: 14 }}>{fmtMonth(mk)}</b>
      <button onClick={() => setMk(nextMonth(mk))} disabled={mk >= today.slice(0, 7)} style={{ ...btn('#fff', C.ink, C.line), opacity: mk >= today.slice(0, 7) ? .4 : 1 }} aria-label="अगला महीना">▶</button>
    </div>
  );
}

function RegisterTab({ people, mk, setMk, today, lateAfter, openOne }) {
  const days = monthDays(mk);
  const rows = people.map(p => ({ p, r: monthRow(p, mk, today, lateAfter) })).filter(x => x.r.cells.some(c => c.st !== 'N'));
  const cell = { padding: 0, width: 24, minWidth: 24, height: 26, textAlign: 'center', fontSize: 11, fontWeight: 900, borderRight: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}` };
  return (
    <>
      <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <MonthPicker mk={mk} setMk={setMk} today={today} />
        <button onClick={() => printRegister(rows, mk, lateAfter)} style={btn(C.navy)}>🖨️ रजिस्टर PDF</button>
      </div>
      <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 0, fontSize: 12 }}>
          <thead>
            <tr>
              <th style={{ position: 'sticky', left: 0, background: '#fff', zIndex: 2, textAlign: 'left', padding: '6px 8px', minWidth: 96, borderBottom: `1px solid ${C.line}`, borderRight: `2px solid ${C.line}` }}>कर्मचारी</th>
              {days.map(d => <th key={d} style={{ ...cell, height: 'auto', padding: '4px 0', color: wd(d) === 0 ? '#3730a3' : C.sub, fontWeight: 800 }}>{Number(d.slice(8))}<div style={{ fontSize: 9, fontWeight: 600 }}>{WD[wd(d)].slice(0, 2)}</div></th>)}
              {['आए', 'देर', 'छुट्टी', 'घंटे', 'कटौती'].map(h => <th key={h} style={{ padding: '4px 6px', background: C.soft, borderBottom: `1px solid ${C.line}`, whiteSpace: 'nowrap' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, r }) => (
              <tr key={p.s.id}>
                <td style={{ position: 'sticky', left: 0, background: '#fff', zIndex: 1, padding: '4px 8px', borderBottom: `1px solid ${C.line}`, borderRight: `2px solid ${C.line}`, fontWeight: 800, whiteSpace: 'nowrap' }}>
                  <button onClick={() => openOne(String(p.s.id))} style={{ background: 'none', border: 'none', padding: 0, color: C.blue, fontWeight: 800, cursor: 'pointer', fontSize: 12 }}>{p.s.name.split(' ')[0]}</button>
                </td>
                {r.cells.map(c => {
                  const S = ST[c.st];
                  return <td key={c.d} title={`${fmtFull(c.d)} — ${S.t}${c.rec?.checkInTime ? ` ${t5(c.rec.checkInTime)}${c.rec.checkOutTime ? '–' + t5(c.rec.checkOutTime) : ''}` : ''}`} style={{ ...cell, background: S.bg, color: S.fg }}>{S.s}</td>;
                })}
                <td style={{ padding: '4px 6px', textAlign: 'center', fontWeight: 900, color: C.green, borderBottom: `1px solid ${C.line}` }}>{r.present}</td>
                <td style={{ padding: '4px 6px', textAlign: 'center', fontWeight: 900, color: C.amber, borderBottom: `1px solid ${C.line}` }}>{r.late}</td>
                <td style={{ padding: '4px 6px', textAlign: 'center', fontWeight: 900, color: C.red, borderBottom: `1px solid ${C.line}` }}>{r.absent + r.leave}</td>
                <td style={{ padding: '4px 6px', textAlign: 'center', borderBottom: `1px solid ${C.line}` }}>{r.hours}</td>
                <td style={{ padding: '4px 6px', textAlign: 'right', whiteSpace: 'nowrap', borderBottom: `1px solid ${C.line}`, color: r.m && cutOf(r.m) ? C.red : C.sub }}>{r.m ? rs(cutOf(r.m)) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <div style={{ padding: 14, color: C.sub }}>इस महीने कोई रिकॉर्ड नहीं।</div>}
      </div>
      <Legend />
      <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6, lineHeight: 1.6 }}>
        "कटौती" सैलरी खाते वाले नियम से (छुट्टी × प्रति-दिन वेतन + देरी × जुर्माना + बिना मंज़ूरी छुट्टी का जुर्माना), और सिर्फ़ उन महीनों में जिनमें हाज़िरी नियम लागू हैं।
        किसी की छुट्टी माफ़ करनी हो तो 💵 सैलरी खाते में उस महीने पर "✏️ छुट्टी / देरी बदलें" दबाएँ।
      </div>
    </>
  );
}

function Legend() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 11.5, color: C.sub }}>
      {['P', 'L', 'H', 'A', 'V', 'S', 'W'].map(k => (
        <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <span style={{ background: ST[k].bg, color: ST[k].fg, borderRadius: 4, width: 20, textAlign: 'center', fontWeight: 900 }}>{ST[k].s}</span>{ST[k].t}
        </span>
      ))}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 👤 एक कर्मचारी — दिन-दर-दिन
// ════════════════════════════════════════════════════════════════════════════
function OneTab({ people, who, setWho, mk, setMk, today, lateAfter }) {
  const p = people.find(x => String(x.s.id) === String(who)) || people[0];
  const [work, reloadWork] = useOwnerWork(p ? `/api/sop/ledger?staffId=${encodeURIComponent(p.s.id)}&month=${mk}` : '/api/sop/ledger');
  if (!p) return <div style={{ ...card, color: C.sub }}>कोई कर्मचारी नहीं।</div>;
  const r = monthRow(p, mk, today, lateAfter);
  const wdays = Object.fromEntries((work.data?.days || []).map(d => [d.date, d]));
  const list = [...r.cells].reverse().filter(c => c.st !== 'N');
  const m = r.m;
  return (
    <>
      <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <select value={String(p.s.id)} onChange={e => setWho(e.target.value)} style={{ ...fld, flex: 1, minWidth: 150, fontWeight: 800 }} aria-label="कर्मचारी">
          {people.map(x => <option key={x.s.id} value={String(x.s.id)}>{x.s.name}</option>)}
        </select>
        <MonthPicker mk={mk} setMk={setMk} today={today} />
      </div>
      <div style={{ ...card }}>
        <div style={{ fontWeight: 900, fontSize: 16 }}>{p.s.name} <span style={{ fontSize: 12.5, color: C.sub, fontWeight: 600 }}>{p.s.position || ''}{p.join ? ` · ${fmtFull(p.join)} से` : ''}</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8, marginTop: 8 }}>
          {[['✅ आए', r.present, C.green], ['⏰ देर', r.late, C.amber], ['❌ नहीं आए', r.absent, C.red], ['🌴 छुट्टी', r.leave, '#9d174d'], ['⏱️ घंटे', r.hours, C.blue],
            ['📝 रिपोर्ट', work.data ? work.data.totals?.reports ?? '—' : '—', C.purple]].map(([l, v, c]) => (
            <div key={l}><div style={{ fontSize: 11.5, color: C.sub, fontWeight: 700 }}>{l}</div><div style={{ fontSize: 19, fontWeight: 900, color: c }}>{v}</div></div>
          ))}
        </div>
        {m && !m.notStarted && (
          <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', marginTop: 8, fontSize: 13, lineHeight: 1.6 }}>
            💵 वेतन {rs(m.rate)} · कटौती {rs(cutOf(m))}{m.penCut ? ` (इसमें बिना मंज़ूरी छुट्टी का जुर्माना ${rs(m.penCut)})` : ''}{m.rulesOn || m.overridden ? '' : ' (इस महीने नियम लागू नहीं)'} · इंसेंटिव {rs(m.incentive + m.bonus)}
            <div>👉 इस महीने {m.running ? 'अभी तक' : ''} बना <b>{rs(m.earned)}</b> · दिया <b>{rs(m.paid)}</b></div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <button onClick={() => printStaff(p, r, mk, wdays)} style={{ ...btn(C.navy), flex: 1 }}>🖨️ {fmtMonth(mk)} का पूरा रिकॉर्ड PDF</button>
        </div>
      </div>

      {list.map(c => {
        const S = ST[c.st];
        const w = wdays[c.d];
        const rep = w?.reports?.[0];
        return (
          <div key={c.d} style={{ ...card, padding: '8px 12px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ textAlign: 'center', minWidth: 42 }}>
              <div style={{ fontSize: 18, fontWeight: 900 }}>{Number(c.d.slice(8))}</div>
              <div style={{ fontSize: 11, color: C.sub }}>{WD[wd(c.d)]}</div>
            </div>
            <div style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.55 }}>
              <span style={{ background: S.bg, color: S.fg, borderRadius: 999, padding: '1px 9px', fontWeight: 900, fontSize: 12 }}>{S.t}</span>
              {c.rec?.checkInTime && <> {t5(c.rec.checkInTime)}{c.rec.checkOutTime ? ` – ${t5(c.rec.checkOutTime)} · ${Number(c.rec.hoursWorked || 0).toFixed(1)} घं` : ''}{c.rec.checkInDistance != null ? <span style={{ color: C.sub }}> · 📍{c.rec.checkInDistance}m</span> : ''}</>}
              {c.st === 'V' && c.lv && <span style={{ color: C.sub }}> {c.lv.category || ''}{c.lv.reason ? ` — ${c.lv.reason}` : ''} · {c.lv.pay === 'paid' ? 'वेतन नहीं कटा' : 'वेतन कटा'}</span>}
              {w && (
                <div style={{ color: C.sub, fontSize: 12.5 }}>
                  {rep ? <>📝 रिपोर्ट <b style={{ color: rep.status === 'submitted' ? C.green : C.amber }}>{rep.status === 'submitted' ? 'जमा' : 'अधूरी'}</b>{rep.review?.rating ? ` · ${'★'.repeat(rep.review.rating)}` : ''}</> : c.st !== 'S' && c.st !== 'A' ? <>📝 रिपोर्ट <b style={{ color: C.red }}>नहीं</b></> : null}
                  {w.tasksDue || w.tasksDone ? <> · ✅ काम {w.tasksDone}/{w.tasksDue || w.tasksDone}</> : null}
                  {w.feedback ? <> · 💬 {w.feedback}</> : null}
                </div>
              )}
            </div>
          </div>
        );
      })}
      <WorkGate work={work} reload={reloadWork} />
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 🖨️ PDF (फ़ोन के Print → Save as PDF)
// ════════════════════════════════════════════════════════════════════════════
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function openPrint(title, body, landscape) {
  const w = window.open('', '_blank');
  if (!w) { alert('Pop-up रुका हुआ है — इस साइट के लिए pop-up चालू करें।'); return; }
  w.document.write(`<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:10mm}body{font-family:'Noto Sans Devanagari','Segoe UI',Arial,sans-serif;color:#0f172a;margin:0;padding:14px;font-size:12px}
.h{border-bottom:3px solid #DC0000;padding-bottom:6px;margin-bottom:8px}.h b{font-size:18px;color:#DC0000}
table{width:100%;border-collapse:collapse;margin:6px 0}td,th{border:1px solid #cbd5e1;padding:4px 5px;text-align:left}th{background:#f1f5f9}
.c{text-align:center;padding:2px 0}.r{text-align:right}.tot td{font-weight:800;background:#f8fafc}.note{font-size:10.5px;color:#475569;margin-top:8px}
.P{background:#dcfce7;color:#166534}.L{background:#ffedd5;color:#c2410c}.H{background:#fef9c3;color:#854d0e}.A{background:#fee2e2;color:#b91c1c}.V{background:#fce7f3;color:#9d174d}.S{background:#e0e7ff;color:#3730a3}.W{background:#f1f5f9}
.sig{display:flex;justify-content:space-between;margin-top:34px}.sig div{border-top:1px solid #0f172a;padding-top:4px;width:38%;text-align:center}
.btn{position:fixed;top:10px;right:10px;padding:8px 14px;background:#16a34a;color:#fff;border:0;border-radius:8px;font-weight:800}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}@media print{.btn{display:none}body{padding:0}}</style></head><body>
<button class="btn" onclick="window.print()">🖨️ प्रिंट / PDF</button>${body}</body></html>`);
  w.document.close();
}
const head = t => `<div class="h"><b>${SHOP.name}</b> <span style="font-size:11px;color:#475569">${SHOP.addr}</span><div style="font-size:15px;font-weight:800;margin-top:4px">${esc(t)}</div></div>`;
const legendTxt = 'P = आए · L = देर से · ½ = आधा दिन · A = नहीं आए · छु = मंज़ूर छुट्टी · र = रविवार';

function printDay(rows, day, lateAfter) {
  const tr = rows.map(({ p, rec, st, w }, i) => `<tr><td>${i + 1}</td><td><b>${esc(p.s.name)}</b><br><span style="color:#64748b">${esc(p.s.position || '')}</span></td>
<td class="c ${st}">${ST[st].t}</td><td>${t5(rec?.checkInTime) || '—'}</td><td>${t5(rec?.checkOutTime) || '—'}</td><td>${rec?.hoursWorked ? Number(rec.hoursWorked).toFixed(1) : '—'}</td>
<td>${rec?.checkInDistance != null ? `${rec.checkInDistance}m` : '—'}</td><td>${w ? (w.reports?.[0] ? (w.reports[0].status === 'submitted' ? 'जमा' : 'अधूरी') : 'नहीं') : '—'}</td>
<td>${w && (w.tasks || []).length ? `${w.tasks.filter(t => t.status === 'completed').length}/${w.tasks.length}` : '—'}</td></tr>`).join('');
  const n = k => rows.filter(r => k.includes(r.st)).length;
  openPrint(`Attendance ${day}`, `${head(`दैनिक हाज़िरी — ${WD[wd(day)]}वार, ${fmtFull(day)}`)}
<div>आए: <b>${n('PLH')}</b> · देर से: <b>${n('L')}</b> · नहीं आए: <b>${n('AW')}</b> · छुट्टी: <b>${n('V')}</b> · कुल: <b>${rows.length}</b> · देर = ${lateAfter} के बाद</div>
<table><tr><th>#</th><th>कर्मचारी</th><th>स्थिति</th><th>आए</th><th>गए</th><th>घंटे</th><th>GPS दूरी</th><th>रिपोर्ट</th><th>काम</th></tr>${tr}</table>
<div class="note">app की GPS हाज़िरी से बना · भारत का समय (IST)</div><div class="sig"><div>तैयार करने वाला</div><div>${SHOP.name} (मालिक)</div></div>`);
}

function printRegister(rows, mk, lateAfter) {
  const days = monthDays(mk);
  const th = days.map(d => `<th class="c" style="${wd(d) === 0 ? 'color:#3730a3' : ''}">${Number(d.slice(8))}</th>`).join('');
  const tr = rows.map(({ p, r }) => `<tr><td style="white-space:nowrap"><b>${esc(p.s.name)}</b></td>${r.cells.map(c => `<td class="c ${c.st === 'N' ? '' : c.st}">${ST[c.st].s}</td>`).join('')}
<td class="c"><b>${r.present}</b></td><td class="c">${r.late}</td><td class="c">${r.absent + r.leave}</td><td class="c">${r.hours}</td><td class="r">${r.m ? rs(cutOf(r.m)) : '—'}</td></tr>`).join('');
  openPrint(`Register ${mk}`, `${head(`हाज़िरी रजिस्टर — ${fmtMonth(mk)}`)}
<table style="font-size:10px"><tr><th>कर्मचारी</th>${th}<th>आए</th><th>देर</th><th>छुट्टी</th><th>घंटे</th><th>कटौती</th></tr>${tr}</table>
<div class="note">${legendTxt} · देर = ${lateAfter} के बाद · कटौती सैलरी खाते के नियम से</div><div class="sig"><div>तैयार करने वाला</div><div>${SHOP.name} (मालिक)</div></div>`, true);
}

function printStaff(p, r, mk, wdays) {
  const tr = r.cells.filter(c => c.st !== 'N').map(c => {
    const w = wdays[c.d]; const rep = w?.reports?.[0];
    return `<tr><td>${Number(c.d.slice(8))} ${MON[Number(c.d.slice(5, 7)) - 1]}</td><td>${WD[wd(c.d)]}</td><td class="c ${c.st}">${ST[c.st].t}</td>
<td>${t5(c.rec?.checkInTime) || '—'}</td><td>${t5(c.rec?.checkOutTime) || '—'}</td><td>${c.rec?.hoursWorked ? Number(c.rec.hoursWorked).toFixed(1) : '—'}</td>
<td>${c.rec?.checkInDistance != null ? `${c.rec.checkInDistance}m` : '—'}</td><td>${w ? (rep ? (rep.status === 'submitted' ? 'जमा' : 'अधूरी') : '—') : '—'}</td><td>${w && (w.tasksDue || w.tasksDone) ? `${w.tasksDone}/${w.tasksDue || w.tasksDone}` : '—'}</td></tr>`;
  }).join('');
  const m = r.m;
  openPrint(`${p.s.name} ${mk}`, `${head(`कर्मचारी हाज़िरी व काम का रिकॉर्ड — ${fmtMonth(mk)}`)}
<table><tr><td>नाम</td><td><b>${esc(p.s.name)}</b></td><td>पद</td><td>${esc(p.s.position || '—')}</td></tr><tr><td>काम शुरू</td><td>${fmtFull(p.join)}</td><td>मोबाइल</td><td>${esc(p.s.phone || '—')}</td></tr></table>
<table><tr><th>आए</th><th>देर से</th><th>आधे दिन</th><th>नहीं आए</th><th>छुट्टी</th><th>कुल घंटे</th></tr><tr><td>${r.present}</td><td>${r.late}</td><td>${r.half}</td><td>${r.absent}</td><td>${r.leave}</td><td>${r.hours}</td></tr></table>
${m && !m.notStarted ? `<table><tr><td>मासिक वेतन</td><td class="r">${rs(m.rate)}</td><td>छुट्टी कटौती</td><td class="r">${rs(m.absentCut)}</td><td>देरी + बिना मंज़ूरी छुट्टी जुर्माना</td><td class="r">${rs(m.lateCut + m.penCut)}</td></tr>
<tr class="tot"><td>इंसेंटिव/बोनस</td><td class="r">${rs(m.incentive + m.bonus)}</td><td>इस महीने बना</td><td class="r">${rs(m.earned)}</td><td>दिया</td><td class="r">${rs(m.paid)}</td></tr></table>` : ''}
<table><tr><th>तारीख़</th><th>दिन</th><th>स्थिति</th><th>आए</th><th>गए</th><th>घंटे</th><th>GPS</th><th>रिपोर्ट</th><th>काम</th></tr>${tr}</table>
<div class="note">${legendTxt}</div><div class="sig"><div>कर्मचारी के हस्ताक्षर</div><div>${SHOP.name} (मालिक)</div></div>`);
}

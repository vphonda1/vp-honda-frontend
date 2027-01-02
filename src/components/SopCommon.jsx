// ════════════════════════════════════════════════════════════════════════════
// SopCommon.jsx — SOP पेज के साझा हिस्से 🆕
//   tFetch (login वाले token से /api/sop), रंग/बटन, PIN कार्ड,
//   ReportForm (दैनिक रिपोर्ट भरना — ओपनिंग चेकलिस्ट → आँकड़े + टिप्पणी → क्लोजिंग),
//   ReportView (पढ़ने के लिए), Stars (समीक्षा)
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState, useCallback, lazy, Suspense } from 'react';
import { api } from '../utils/apiConfig';
import { getAssistSession, clearAssistSession, requestAssistSession } from '../utils/assistantSession';
import { b3, cardLook, fldLook, TONES, toneBox } from '../utils/ui3d';      // 🆕 🎨
import { ROLES, FORMS, CHECKS, FEEL, YN, fillStats, pct, money, todayIST, addDaysYmd, fmtDay } from '../utils/sopData';

const PaperSheet = lazy(() => import('./PaperSheet'));      // 🆕 📄 A4 PDF
/** 📄 एक कर्मचारी की रिपोर्ट का A4 पन्ना (report न हो तो ख़ाली फ़ॉर्म) */
export function SopPaper({ formKey, report, name, targets, close }) {
  const [mod, setMod] = useState(null);
  useEffect(() => { import('../utils/paperForms').then(m => setMod(() => fs => m.sopPaper(formKey, fs, { report, name: name || report?.staffName || '', date: report?.date || '', targets }))); }, [formKey, report, name, targets]);
  return mod && <Suspense fallback={null}><PaperSheet title={report ? `📄 ${name || report.staffName || ''} की रिपोर्ट` : '🖨️ ख़ाली फ़ॉर्म'} name={`VP_Honda_SOP_${formKey}_${report?.date || 'Khali'}`} make={mod} blank={!report} close={close} /></Suspense>;
}
export const C = { ink: '#0f172a', sub: '#475569', line: '#e2e8f0', soft: '#f8fafc', red: '#DC0000', navy: '#1e1b4b', blue: '#2563eb', green: '#16a34a', amber: '#b45309', bg: '#f1f5f9' };
export const btn = (bg, fg = '#fff', bd) => ({
  ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 11, padding: '9px 13px',
  fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
});
export const fld = { ...fldLook, padding: '8px 10px', fontSize: 14, color: C.ink, boxSizing: 'border-box', minWidth: 0 };
export const card = { ...cardLook, padding: 12, marginBottom: 10 };
/** 🆕 रंगीन पट्टी वाला शीर्षक */
export const Band = ({ t = 0, children, ...p }) => <div {...p} style={{ display: 'block', margin: '-12px -12px 10px', padding: '9px 13px', borderRadius: '15px 15px 0 0', color: '#fff', fontWeight: 900, fontSize: 15, background: `linear-gradient(120deg, ${TONES[t][0]}, ${TONES[t][1]})`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35), inset 0 -2px 0 rgba(0,0,0,.16)' }}>{children}</div>;
export const pill = (bg, fg) => ({ background: bg, color: fg, borderRadius: 999, padding: '2px 9px', fontSize: 11.5, fontWeight: 800, whiteSpace: 'nowrap', display: 'inline-block' });

/** /api/sop… — login वाला token साथ जाता है */
export async function tFetch(path, opts = {}) {
  const s = getAssistSession();
  if (!s) { const e = new Error('पहचान चाहिए'); e.status = 401; throw e; }
  const res = await fetch(api(path), {
    ...opts,
    headers: { Authorization: `Bearer ${s.token}`, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
  }).catch(() => { throw new Error('Server से connection नहीं हुआ — थोड़ी देर बाद फिर खोलें।'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) clearAssistSession();
    const e = new Error(data.error || (res.status === 404 ? 'Render पर नया backend (routes/sop.js) deploy करें।' : `गड़बड़ी (${res.status})`));
    e.status = res.status; throw e;
  }
  return data;
}
export const post = (path, body) => tFetch(path, { method: 'POST', body: JSON.stringify(body || {}) });

export function Msg({ m }) {
  if (!m) return null;
  const bad = /^⚠️|^❌/.test(m);
  return <div style={{ background: bad ? '#fef2f2' : '#f0fdf4', color: bad ? '#b91c1c' : C.green, borderRadius: 10, padding: '8px 10px', fontSize: 13, fontWeight: 700, margin: '8px 0' }}>{m}</div>;
}
export const Loading = () => <div style={{ textAlign: 'center', color: C.sub, padding: 24 }}>⏳ खुल रहा है…</div>;

export function PinCard({ user, onDone }) {
  const isAdmin = user?.role === 'admin';
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!val) return;
    setBusy(true); setErr('');
    try { await requestAssistSession(isAdmin ? { mode: 'admin', password: val } : { mode: 'staff', staffId: user?.staffId, pin: val }); setVal(''); await onDone(); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} style={{ ...card, maxWidth: 420, margin: '20px auto' }}>
      <div style={{ fontWeight: 900, fontSize: 15 }}>🔐 एक बार पहचान</div>
      <div style={{ fontSize: 12.5, color: C.sub, margin: '3px 0 8px' }}>{isAdmin ? 'मालिक का password डालें' : 'अपना login password (या पुराना PIN) डालें'}।</div>
      <div style={{ display: 'flex', gap: 6 }}>
        <input type="password" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Password"
          aria-label="Password" autoComplete="current-password" style={{ ...fld, flex: 1 }} />
        <button type="submit" disabled={busy} style={btn(C.blue)}>{busy ? '⏳' : 'खोलें'}</button>
      </div>
      {err && <div style={{ fontSize: 12.5, color: '#b91c1c', marginTop: 5 }}>{err}</div>}
    </form>
  );
}

export function Stars({ value, onChange, size = 20 }) {
  return (
    <span style={{ display: 'inline-flex', gap: 2 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" onClick={() => onChange?.(n === value ? 0 : n)} aria-label={`${n} स्टार`}
          style={{ background: 'none', border: 'none', padding: 0, fontSize: size, cursor: onChange ? 'pointer' : 'default', color: n <= value ? '#f59e0b' : '#cbd5e1' }}>★</button>
      ))}
    </span>
  );
}

const showVal = (it, v) => {
  if (v === undefined || v === null || String(v).trim() === '') return '—';
  if (it.t === 'money') return money(v);
  if (it.t === 'yn') return v === 'yes' ? 'हाँ' : v === 'no' ? 'नहीं' : v;
  return v;
};

/** 🆕 हाँ / ठीक-ठाक / नहीं — दोबारा दबाने पर हटे */
export function Tap3({ v, onChange, label, off }) {
  return <span role="group" aria-label={label} style={{ display: 'inline-flex', gap: 5, flexShrink: 0 }}>{Object.entries(YN).map(([k, [ic, t, c]]) => <button key={k} type="button" disabled={off} aria-pressed={v === k} onClick={() => onChange(v === k ? '' : k)} style={{ background: v === k ? c : '#fff', color: v === k ? '#fff' : C.ink, border: `1px solid ${v === k ? c : '#cbd5e1'}`, borderRadius: 9, padding: '7px 9px', fontSize: 12.5, fontWeight: 800, cursor: off ? 'default' : 'pointer', whiteSpace: 'nowrap' }}>{ic} {t}</button>)}</span>;
}

// ════════════════════════════════════════════════════════════════════════════
// 📋 ReportForm — दैनिक रिपोर्ट भरना
//   props: formKey, me (/me), staffId+staffName (मालिक किसी की ओर से भरे), date, onSaved
// ════════════════════════════════════════════════════════════════════════════
export function ReportForm({ formKey, me, staffId, date: date0, targets = {}, onSaved, compact }) {
  const today = me?.today || todayIST();
  const [date, setDate] = useState(date0 || today);
  const [rep, setRep] = useState(null);          // server वाली
  const [items, setItems] = useState({});
  const [checks, setChecks] = useState({});
  const [extra, setExtra] = useState({});
  const [free, setFree] = useState([]), [feel, setFeel] = useState({}), [app, setApp] = useState({});      // 🆕 ख़ुद के जोड़े काम · हाँ/ठीक/नहीं · ऐप में दर्ज गिनती
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [paper, setPaper] = useState('');        // 🆕 📄 full | blank
  const f = FORMS[formKey];
  const ck = CHECKS[formKey] || { open: [], close: [] };
  const locked = !me?.owner && !!rep?.review;
  const owner = !!me?.owner;

  const load = useCallback(async () => {
    setLoading(true); setMsg('');
    try {
      const q = new URLSearchParams({ date, formKey, ...(staffId ? { staffId } : {}) });
      const { report } = await tFetch(`/api/sop/report?${q}`);
      setRep(report);
      setItems(report?.data?.items || {}); setChecks(report?.data?.checks || {}); setExtra(report?.data?.extra || {}); setFree(report?.data?.free || []); setFeel(report?.data?.feel || {});
    } catch (e) { setMsg('⚠️ ' + e.message); }
    setLoading(false);
  }, [date, formKey, staffId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { let on = true; setApp({}); tFetch(`/api/sop/app?date=${date}${staffId ? `&staffId=${encodeURIComponent(staffId)}` : ''}`).then(r => { if (on && r.role === formKey) setApp(r.v || {}); }).catch(() => {}); return () => { on = false; }; }, [date, formKey, staffId]);      // 🆕 मदद भर है, न आए तो फ़ॉर्म वैसा ही

  const setItem = (k, part, v) => setItems(x => ({ ...x, [k]: { ...(x[k] || {}), [part]: v } }));
  const save = async (submit) => {
    if (submit) {
      const st = fillStats(formKey, { items });
      if (st.filled < Math.ceil(st.total / 2) && !window.confirm(`अभी ${st.total} में से सिर्फ़ ${st.filled} खाने भरे हैं। फिर भी जमा करें?`)) return;
    }
    setBusy(true); setMsg('');
    try {
      const { report } = await post('/api/sop/report', { date, formKey, staffId, data: { items, checks, extra, free: free.filter(x => x.l?.trim() || x.v?.trim()), feel }, submit });
      setRep(report);
      setMsg(submit ? '✅ रिपोर्ट मालिक को जमा हो गई।' : '💾 सेव हो गई — शाम को पूरी करके "जमा करें" दबाएँ।');
      onSaved?.(report);
    } catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };

  if (!f) return <div style={card}>फॉर्म नहीं मिला।</div>;
  const st = fillStats(formKey, { items, checks });
  const canPickDate = !owner ? [today, addDaysYmd(today, -1)] : null;

  const CheckList = ({ title, list, t }) => (
    <div style={{ ...card, ...toneBox(TONES[t]) }}>
      <Band t={t}>{title}</Band>
      {list.map(c => (
        <label key={c.k} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '5px 0', fontSize: 13.5, cursor: locked ? 'default' : 'pointer' }}>
          <input type="checkbox" disabled={locked} checked={!!checks[c.k]} onChange={e => setChecks(x => ({ ...x, [c.k]: e.target.checked }))} style={{ width: 18, height: 18, marginTop: 1, flexShrink: 0 }} />
          <span style={{ color: checks[c.k] ? C.green : C.ink }}>{c.l}</span>
        </label>
      ))}
    </div>
  );

  return (
    <div>
      {!compact && (
        <div style={{ ...card, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 16 }}>{ROLES[formKey]?.icon} {f.title}</div>
            <div style={{ fontSize: 12, color: C.sub }}>Excel शीट: {f.sheet}{f.note ? ` · ${f.note}` : ''}</div>
          </div>
          {canPickDate ? (
            <div style={{ display: 'flex', gap: 5 }}>
              {canPickDate.map(d => (
                <button key={d} onClick={() => setDate(d)} style={{ ...btn(date === d ? C.ink : '#fff', date === d ? '#fff' : C.ink, C.line), padding: '6px 10px', fontSize: 12 }}>
                  {d === today ? 'आज' : 'कल'} · {fmtDay(d)}
                </button>
              ))}
            </div>
          ) : (
            <input type="date" value={date} max={today} onChange={e => setDate(e.target.value)} style={fld} aria-label="तारीख़" />
          )}
        </div>
      )}

      {loading ? <Loading /> : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            <span style={pill(rep?.status === 'submitted' ? '#dcfce7' : rep ? '#fef9c3' : '#f1f5f9', rep?.status === 'submitted' ? '#166534' : rep ? '#854d0e' : C.sub)}>
              {rep?.status === 'submitted' ? `✅ जमा — ${new Date(rep.submittedAt).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}` : rep ? '💾 अधूरी (सेव)' : '📝 अभी नहीं भरी'}
            </span>
            <span style={pill('#eff6ff', C.blue)}>खाने {st.filled}/{st.total}</span>
            <span style={pill('#f0fdf4', C.green)}>चेकलिस्ट {st.checks}/{st.checksTotal}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            {rep && <button type="button" onClick={() => setPaper('full')} style={{ ...btn('#fff', C.blue, C.line), flex: 1 }}>📤 PDF देखें, भेजें</button>}
          </div>
          {paper && <SopPaper formKey={formKey} report={paper === 'full' ? rep : null} targets={targets} close={() => setPaper('')} />}

          {rep?.review && (
            <div style={{ ...card, borderColor: '#fcd34d', background: '#fffbeb' }}>
              <div style={{ fontWeight: 800, fontSize: 13 }}>👑 मालिक की समीक्षा <Stars value={rep.review.rating} size={16} /></div>
              {rep.review.note && <div style={{ fontSize: 13, marginTop: 3 }}>{rep.review.note}</div>}
              {!owner && <div style={{ fontSize: 11.5, color: C.sub, marginTop: 3 }}>जाँची हुई रिपोर्ट अब बदली नहीं जा सकती।</div>}
            </div>
          )}
          {rep?.smCheck && (
            <div style={{ ...card, background: '#fff7ed', borderColor: '#fed7aa' }}>
              <div style={{ fontWeight: 800, fontSize: 13 }}>🔧 सर्विस मैनेजर जाँच — {rep.smCheck.by}</div>
              <div style={{ fontSize: 13 }}>{rep.smCheck.note || '✔ देख लिया'}</div>
            </div>
          )}

          <CheckList t={2} title="🌅 ओपनिंग चेकलिस्ट (दिन की शुरुआत)" list={ck.open} />

          <div style={{ ...card, ...toneBox(TONES[0]) }}>
            <Band t={0}>📊 आज का आंकड़ा · टिप्पणी / कारण</Band>
            {f.items.map((it, i) => {
              const v = items[it.k]?.v ?? '';
              const tgt = targets?.[it.k];
              const p = it.t === 'num' || it.t === 'money' ? pct(v, tgt) : null;
              return (
                <div key={it.k} style={{ padding: '8px 0', borderTop: i ? `1px dashed ${C.line}` : 'none' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'baseline' }}>
                    <label htmlFor={`sop-${it.k}`} style={{ fontSize: 13.5, fontWeight: 800 }}>{i + 1}. {it.l}</label>
                    {tgt ? <span style={pill(p >= 100 ? '#dcfce7' : p >= 60 ? '#fef9c3' : '#fee2e2', p >= 100 ? '#166534' : p >= 60 ? '#854d0e' : '#b91c1c')}>
                      🎯 {it.t === 'money' ? money(tgt) : tgt}{p !== null ? ` · ${p}%` : ''}
                    </span> : null}
                  </div>
                  {it.hint && <div style={{ fontSize: 11.5, color: C.sub }}>{it.hint}</div>}
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    {it.t === 'yn' ? (
                      <select id={`sop-${it.k}`} disabled={locked} value={v} onChange={e => setItem(it.k, 'v', e.target.value)} style={{ ...fld, width: 110 }}>
                        <option value="">—</option><option value="yes">हाँ</option><option value="no">नहीं</option>
                      </select>
                    ) : it.t === 'text' ? (
                      <textarea id={`sop-${it.k}`} disabled={locked} value={v} rows={2} onChange={e => setItem(it.k, 'v', e.target.value)} style={{ ...fld, flex: 1, resize: 'vertical' }} />
                    ) : (
                      <input id={`sop-${it.k}`} disabled={locked} type="number" inputMode="decimal" min="0" value={v} placeholder={it.t === 'money' ? '₹' : '0'}
                        onChange={e => setItem(it.k, 'v', e.target.value)} style={{ ...fld, width: 110 }} />
                    )}
                    {it.t !== 'text' && (
                      <input disabled={locked} value={items[it.k]?.note || ''} placeholder="टिप्पणी / कारण" aria-label={`${it.l} — टिप्पणी`}
                        onChange={e => setItem(it.k, 'note', e.target.value)} style={{ ...fld, flex: 1 }} />
                    )}
                  </div>
                  {app[it.k] > 0 && Number(v || 0) !== app[it.k] && !locked && <button type="button" onClick={() => setItem(it.k, 'v', String(app[it.k]))} style={{ background: '#eff6ff', color: C.blue, border: '1px dashed #93c5fd', borderRadius: 8, padding: '5px 9px', fontSize: 12.5, fontWeight: 700, marginTop: 5, cursor: 'pointer' }}>📲 ऐप में {it.t === 'money' ? money(app[it.k]) : app[it.k]} दर्ज है, दबाकर भरें</button>}
                </div>
              );
            })}
          </div>

          {/* 🆕 ➕ जो ऊपर नहीं है, ख़ुद लिखें */}
          <div style={{ ...card, ...toneBox(TONES[1]) }}>
            <Band t={1}>➕ और क्या-क्या किया (अपने हिसाब से जोड़ें)</Band>
            {free.map((x, i) => (
              <div key={i} style={{ borderTop: i ? `1px dashed ${C.line}` : 'none', padding: '7px 0' }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input disabled={locked} value={x.l || ''} maxLength={160} placeholder="कौन सा काम" aria-label={`काम ${i + 1}`} onChange={e => setFree(l => l.map((y, j) => (j === i ? { ...y, l: e.target.value } : y)))} style={{ ...fld, flex: 1 }} />
                  {!locked && <button type="button" aria-label={`काम ${i + 1} हटाएँ`} onClick={() => setFree(l => l.filter((_, j) => j !== i))} style={{ ...btn('#fff', '#b91c1c', C.line), padding: '6px 10px' }}>✕</button>}
                </div>
                <input disabled={locked} value={x.v || ''} maxLength={300} placeholder="क्या हुआ, कितना हुआ" aria-label={`काम ${i + 1} में क्या हुआ`} onChange={e => setFree(l => l.map((y, j) => (j === i ? { ...y, v: e.target.value } : y)))} style={{ ...fld, width: '100%', margin: '5px 0' }} />
                <Tap3 off={locked} label={`काम ${i + 1} हुआ`} v={x.st} onChange={v => setFree(l => l.map((y, j) => (j === i ? { ...y, st: v } : y)))} />
              </div>
            ))}
            {!locked && free.length < 12 && <button type="button" onClick={() => setFree(l => [...l, { l: '', v: '', st: '' }])} style={{ ...btn('#fff', C.ink, '#94a3b8'), width: '100%', marginTop: 6 }}>➕ काम जोड़ें</button>}
          </div>

          <div style={{ ...card, ...toneBox(TONES[2]) }}>
            <Band t={2}>👍 दिन कैसा रहा</Band>
            {FEEL.map(([k, l], i) => <div key={k} style={{ display: 'flex', flexWrap: 'wrap', gap: '5px 8px', alignItems: 'center', justifyContent: 'space-between', padding: '7px 0', borderTop: i ? `1px dashed ${C.line}` : 'none' }}><span style={{ fontSize: 13.5, fontWeight: 700 }}>{l}</span><Tap3 off={locked} label={l} v={feel[k]} onChange={v => setFeel(x => { const n = { ...x }; if (v) n[k] = v; else delete n[k]; return n; })} /></div>)}
          </div>

          <CheckList t={3} title="🌙 क्लोजिंग चेकलिस्ट (दिन का अंत)" list={ck.close} />

          <div style={{ ...card, ...toneBox(TONES[1]) }}>
            <Band t={1}><label htmlFor="sop-extra">📝 आज का पूरा काम / ख़ास बात (वैकल्पिक)</label></Band>
            <textarea id="sop-extra" disabled={locked} rows={3} value={extra.work || ''} onChange={e => setExtra(x => ({ ...x, work: e.target.value }))}
              placeholder="आज क्या-क्या किया, कोई ख़ास ग्राहक, कोई समस्या…" style={{ ...fld, width: '100%', marginTop: 5, resize: 'vertical' }} />
          </div>

          <Msg m={msg} />
          {!locked && (
            <div style={{ display: 'flex', gap: 8, position: 'sticky', bottom: 70, background: 'rgba(255,255,255,.72)', borderRadius: 14, padding: 6 }}>
              <button onClick={() => save(false)} disabled={busy} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>💾 सेव (अधूरी)</button>
              <button onClick={() => save(true)} disabled={busy} style={{ ...btn(C.green), flex: 1.4 }}>{busy ? '⏳…' : rep?.status === 'submitted' ? '✅ बदलाव जमा करें' : '✅ मालिक को जमा करें'}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── पढ़ने के लिए (मालिक / सर्विस मैनेजर) ─────────────────────────────────────
export function ReportView({ report, targets = {} }) {
  const f = FORMS[report?.formKey];
  if (!f) return null;
  const d = report.data || {};
  const ck = CHECKS[report.formKey] || { open: [], close: [] };
  return (
    <div style={{ fontSize: 13 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {f.items.map(it => {
            const x = d.items?.[it.k] || {};
            const p = pct(x.v, targets[it.k]);
            return (
              <tr key={it.k} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: '5px 4px', color: C.sub, width: '45%' }}>{it.l}</td>
                <td style={{ padding: '5px 4px', fontWeight: 800 }}>
                  {showVal(it, x.v)}{p !== null ? <span style={{ color: p >= 100 ? C.green : C.amber, fontSize: 11.5 }}> ({p}%)</span> : ''}
                  {x.note ? <div style={{ fontWeight: 400, color: C.sub, fontSize: 12 }}>{x.note}</div> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {(d.free || []).map((x, i) => <div key={i} style={{ marginTop: 5 }}>➕ <b>{x.l}</b>{x.v ? `: ${x.v}` : ''}{x.st && <span style={{ color: YN[x.st][2], fontWeight: 800 }}> {YN[x.st][0]} {YN[x.st][1]}</span>}</div>)}
      {FEEL.some(([k]) => d.feel?.[k]) && <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: '3px 10px' }}>{FEEL.filter(([k]) => d.feel?.[k]).map(([k, l]) => <span key={k}>{YN[d.feel[k]][0]} {l}</span>)}</div>}
      <div style={{ marginTop: 6, fontSize: 12, color: C.sub }}>
        ओपनिंग: {ck.open.filter(c => d.checks?.[c.k]).length}/{ck.open.length} · क्लोजिंग: {ck.close.filter(c => d.checks?.[c.k]).length}/{ck.close.length}
        {[...ck.open, ...ck.close].filter(c => !d.checks?.[c.k]).length > 0 && (
          <div style={{ color: C.amber }}>नहीं हुआ: {[...ck.open, ...ck.close].filter(c => !d.checks?.[c.k]).map(c => c.l.split(';')[0]).join(' · ')}</div>
        )}
      </div>
      {d.extra?.work && <div style={{ marginTop: 6, background: C.soft, borderRadius: 8, padding: '6px 8px' }}>📝 {d.extra.work}</div>}
    </div>
  );
}

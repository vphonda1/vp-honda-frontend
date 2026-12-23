// ════════════════════════════════════════════════════════════════════════════
// src/components/HelpAssistant.jsx — 🆕 "कुछ भी मदद" सहायक (पैनल)
// ════════════════════════════════════════════════════════════════════════════
// Navbar इसे lazy खोलता है (सिर्फ़ बटन दबाने पर download) — main bundle नहीं बढ़ता.
// मदद पन्ना इसे `inline` रूप में सबसे ऊपर दिखाता है.
//
// हर सवाल तीन छलनियों से: रिपोर्ट → एक ग्राहक → गाइड (helpKnowledge.routeQuestion).
// समझ न आए और सर्वर पर AI चालू हो → /understand (सिर्फ़ सवाल का पाठ जाता है).
// आँकड़े हमेशा अपने सर्वर से; कौन क्या देखे — सर्वर तय करता है.
//
// पैनल के तीन आकार: आधा (डिफ़ॉल्ट) · पूरा · छोटी पट्टी. ऊपर की ग्रिप खींचकर
// ऊँचाई बदलें. नीचे की पट्टियाँ (BottomNav, फ़ॉर्म के आगे/पीछे) हर 1.5 सेकंड
// नापी जाती हैं ताकि पैनल उन्हें कभी न ढके.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import { getAssistSession, requestAssistSession, clearAssistSession } from '../utils/assistantSession';
import {
  routeQuestion, searchHelp, helpContext, GUIDE_BY_KEY, EXAMPLES, HELP_PHONE, REPORT_TYPES,
} from '../utils/helpKnowledge';

// ── बातचीत पन्ना बदलने पर भी बची रहे (आख़िरी 30) ─────────────────────────────
let HISTORY = [];
let ACCESS = null;                        // { tier, allowed, cardParts, ai, name }
const remember = (list) => { HISTORY = list.slice(-30); return HISTORY; };

const PANEL_KEY = 'vpAssistPanel';        // localStorage: सिर्फ़ आकार और ऊँचाई
const MINI_H = 50;
const PAGE = 12;                          // सूची में एक बार में

const C = {
  ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', red: '#DC0000',
  blue: '#2563eb', green: '#16a34a', grad: 'linear-gradient(135deg,#f97316,#ec4899 55%,#8b5cf6)',
};
const chip = (bg = '#fff', fg = C.ink, bd = C.line) => ({
  background: bg, color: fg, border: `1px solid ${bd}`, borderRadius: 999, padding: '6px 11px',
  fontSize: 12.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', textDecoration: 'none',
  display: 'inline-flex', alignItems: 'center', gap: 5,
});

// ── सर्वर से बात — token के साथ ────────────────────────────────────────────────
async function aFetch(path, { signal, method = 'GET', body } = {}) {
  const s = getAssistSession();
  if (!s) { const e = new Error('unlock'); e.status = 401; throw e; }
  let res;
  try {
    res = await fetch(api(path), {
      method, signal,
      headers: { Authorization: `Bearer ${s.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error('Server से connection नहीं हुआ — सुबह पहली बार 30–50 सेकंड लग सकते हैं।');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) clearAssistSession();
    const e = new Error(data.error || `गड़बड़ी (${res.status})`); e.status = res.status; throw e;
  }
  return data;
}
const qs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

// ── बोलना (🔊) ────────────────────────────────────────────────────────────────
function speak(text) {
  try {
    const ss = window.speechSynthesis;
    if (!ss || !text) return;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/[*_#]/g, ''));
    u.lang = 'hi-IN';
    const v = ss.getVoices().find(x => /^hi/i.test(x.lang));
    if (v) u.voice = v;
    u.rate = 1;
    ss.speak(u);
  } catch {}
}

// ── नीचे की पट्टियाँ कहाँ से शुरू होती हैं (fixed और दिखती हुई) ────────────────
function measureBottom(panelEl) {
  const H = window.innerHeight, W = window.innerWidth;
  let top = H;
  for (const x of [W * 0.3, W * 0.5]) {
    const els = document.elementsFromPoint ? document.elementsFromPoint(x, H - 3) : [];
    for (const el of els) {
      if (panelEl && panelEl.contains(el)) continue;
      let n = el, depth = 0;
      while (n && n !== document.body && depth < 6) {
        const cs = getComputedStyle(n);
        if (cs.position === 'fixed' || cs.position === 'sticky') {
          const r = n.getBoundingClientRect();
          if (r.bottom >= H - 6 && r.height > 0 && r.height < H * 0.4 && cs.visibility !== 'hidden') top = Math.min(top, r.top);
          break;
        }
        n = n.parentElement; depth++;
      }
    }
  }
  return top;
}

function readPanel() {
  try { const p = JSON.parse(localStorage.getItem(PANEL_KEY) || '{}'); return { size: p.size || 'half', h: p.h || 0 }; }
  catch { return { size: 'half', h: 0 }; }
}

// ════════════════════════════════════════════════════════════════════════════
export default function HelpAssistant({ open = true, onClose, user, inline = false, anchorRef }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isOwnerUi = user?.role === 'admin';

  const [msgs, setMsgs] = useState(HISTORY);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [access, setAccess] = useState(ACCESS);
  const [, setNeedUnlock] = useState(false);          // डेटा-सवाल पर ही पहचान माँगते हैं
  const [panel, setPanel] = useState(readPanel);
  const [bounds, setBounds] = useState({ top: 48, bottom: typeof window !== 'undefined' ? window.innerHeight : 800 });
  const [dragH, setDragH] = useState(null);

  const panelRef = useRef(null);
  const listRef = useRef(null);
  const abortRef = useRef(null);
  const recRef = useRef(null);

  // नया संदेश — पुराना अधूरा "⏳" हटाकर
  const push = useCallback((m) => setMsgs(prev => remember([...prev.filter(x => x.kind !== 'wait'), m])), []);
  // "⏳" की जगह जवाब
  const replaceLast = useCallback((m) => setMsgs(prev => {
    const i = prev.map(x => x.kind).lastIndexOf('wait');
    return remember(i < 0 ? [...prev, m] : [...prev.slice(0, i), m, ...prev.slice(i + 1)]);
  }), []);

  // ── पहचान / पहुँच ──────────────────────────────────────────────────────────
  const loadAccess = useCallback(async () => {
    if (!getAssistSession()) { setNeedUnlock(true); return null; }
    try {
      const a = await aFetch('/api/assistant/access');
      ACCESS = a; setAccess(a); setNeedUnlock(false);
      return a;
    } catch (e) {
      if (e.status === 401) { ACCESS = null; setAccess(null); setNeedUnlock(true); }
      return null;
    }
  }, []);
  useEffect(() => { if (open && !ACCESS) loadAccess(); }, [open, loadAccess]);

  // ── नाप (सिर्फ़ खुला हो तब, हर 1.5 सेकंड) ─────────────────────────────────
  useEffect(() => {
    if (!open || inline) return undefined;
    const m = () => {
      const top = anchorRef?.current ? Math.max(0, anchorRef.current.getBoundingClientRect().bottom) : 48;
      const bottom = measureBottom(panelRef.current);
      setBounds(b => (b.top === top && b.bottom === bottom ? b : { top, bottom }));
    };
    m();
    const t = setInterval(m, 1500);
    window.addEventListener('resize', m);
    return () => { clearInterval(t); window.removeEventListener('resize', m); };
  }, [open, inline, anchorRef]);

  // ── बंद होते ही mic, आवाज़, चलता सवाल सब बंद ────────────────────────────────
  useEffect(() => () => {
    try { recRef.current?.abort?.(); } catch {}
    try { window.speechSynthesis?.cancel(); } catch {}
    try { abortRef.current?.abort(); } catch {}
  }, []);

  // Esc से बंद
  useEffect(() => {
    if (inline || !open) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [inline, open, onClose]);

  // नया संदेश → नीचे scroll
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs.length, busy]);

  const savePanel = useCallback((p) => { setPanel(p); try { localStorage.setItem(PANEL_KEY, JSON.stringify(p)); } catch {} }, []);

  // ════════════════════════════════════════════════════════════════════════
  // सवाल पूछो
  // ════════════════════════════════════════════════════════════════════════
  const guideAllowed = useCallback((k) => !GUIDE_BY_KEY[k]?.admin || isOwnerUi, [isOwnerUi]);

  const doReport = useCallback(async (rep, signal, acc) => {
    if (!acc) return { role: 'bot', kind: 'unlock' };
    if (!acc.allowed?.includes(rep.type)) return { role: 'bot', kind: 'locked', say: '🔒 यह जानकारी आपकी भूमिका में नहीं है।' };
    const data = await aFetch(`/api/assistant/report?${qs({ type: rep.type, range: rep.range, status: rep.status, model: rep.model, color: rep.color, q: rep.part, no: rep.no, from: rep.from })}`, { signal });
    return { role: 'bot', kind: 'report', data, say: data.say };
  }, []);

  const doLookup = useCallback(async (d, signal, acc) => {
    if (!acc) return { role: 'bot', kind: 'unlock' };
    const intents = (d.intents || []).filter(i => ['vehicle', 'phone', 'due', 'payment', 'service', 'insurance', 'rto', 'docs', 'photo', 'signature', 'salary', 'attendance'].includes(i));
    const data = await aFetch(`/api/assistant/lookup?${qs({ q: d.name, digits: d.digits, reg: d.regNo, intents: intents.join(','), pick: d.pick, range: d.range })}`, { signal });
    if (data.status === 'one') return { role: 'bot', kind: 'card', data: data.card, say: data.say };
    if (data.status === 'many') return { role: 'bot', kind: 'choose', options: data.options, intents, say: data.say };
    if (data.status === 'report') return { role: 'bot', kind: 'report', data: data.report, say: data.report.say };
    if (data.status === 'locked') return { role: 'bot', kind: 'locked', say: data.say };
    return { role: 'bot', kind: 'text', text: data.say || 'नहीं मिला।', say: data.say };
  }, []);

  const ask = useCallback(async (raw, opts = {}) => {
    const text = String(raw ?? '').trim();
    if (!text && !opts.pick) return;
    try { abortRef.current?.abort(); } catch {}
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    if (!opts.silentUser) push({ role: 'user', text: opts.label || text });
    setInput('');
    setBusy(true);
    push({ role: 'bot', kind: 'wait' });

    let acc = ACCESS;
    if (!acc && getAssistSession()) acc = await loadAccess();

    try {
      let out;
      if (opts.pick) {
        out = await doLookup({ pick: opts.pick, intents: opts.intents || [] }, ctrl.signal, acc);
      } else {
        const r = routeQuestion(text, pathname);
        if (r.route === 'report') out = await doReport(r.report, ctrl.signal, acc);
        else if (r.route === 'lookup') out = await doLookup(r.data, ctrl.signal, acc);
        else {
          const ans = searchHelp(text, pathname).filter(a => !a.guide || guideAllowed(a.guide));
          if (ans.length) out = { role: 'bot', kind: 'guide', answers: ans, say: ans[0].text };
          else if (acc?.ai) {
            // नियमों से नहीं समझा — सिर्फ़ सवाल का पाठ सर्वर के AI को
            const u = await aFetch('/api/assistant/understand', { method: 'POST', body: { q: text }, signal: ctrl.signal });
            const x = u.result;
            if (x?.action === 'report' && x.type) out = await doReport({ type: x.type, range: x.range, part: x.type === 'parts' ? x.name : '' }, ctrl.signal, acc);
            else if (x?.action === 'lookup' && x.name) out = await doLookup({ name: x.name, intents: x.intents }, ctrl.signal, acc);
            else if (x?.guide && GUIDE_BY_KEY[x.guide] && guideAllowed(x.guide)) {
              const g = GUIDE_BY_KEY[x.guide];
              out = { role: 'bot', kind: 'guide', answers: [{ kind: 'guide', icon: g.icon, guide: g.key, title: g.title, text: g.intro, steps: g.steps.map(s => s.t), link: g.link }], say: g.intro };
            }
          }
          if (!out) out = { role: 'bot', kind: 'none', say: 'समझ नहीं आया — नीचे के उदाहरण जैसे पूछें।' };
        }
      }
      if (ctrl.signal.aborted) return;
      replaceLast(out);
    } catch (e) {
      if (e?.name === 'AbortError') return;
      if (e.status === 401 || e.message === 'unlock') { ACCESS = null; setAccess(null); setNeedUnlock(true); replaceLast({ role: 'bot', kind: 'unlock' }); }
      else if (e.status === 403) replaceLast({ role: 'bot', kind: 'locked', say: e.message || '🔒 यह जानकारी आपकी भूमिका में नहीं है।' });
      else replaceLast({ role: 'bot', kind: 'text', text: `⚠️ ${e.message}`, say: e.message });
    } finally {
      if (abortRef.current === ctrl) setBusy(false);
    }
  }, [pathname, push, replaceLast, doReport, doLookup, loadAccess, guideAllowed]);

  // ── 🎤 बोलकर पूछना ─────────────────────────────────────────────────────────
  const toggleMic = () => {
    if (listening) { try { recRef.current?.stop(); } catch {} return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { push({ role: 'bot', kind: 'text', text: '🎤 इस browser में बोलकर पूछना नहीं चलता — Chrome में खोलें या लिखकर पूछें।' }); return; }
    try { window.speechSynthesis?.cancel(); } catch {}
    const rec = new SR();
    rec.lang = 'hi-IN';
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      setInput((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      const msg = e.error === 'not-allowed' ? '🎤 माइक की अनुमति नहीं मिली — browser settings में माइक चालू करें।'
        : e.error === 'no-speech' ? '🎤 कुछ सुनाई नहीं दिया — फिर से बोलें।'
        : '🎤 आवाज़ समझ नहीं आई — फिर कोशिश करें या लिखें।';
      push({ role: 'bot', kind: 'text', text: msg });
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (finalText.trim()) ask(finalText.trim());
    };
    recRef.current = rec;
    setListening(true);
    try { rec.start(); } catch { setListening(false); }
  };

  // ── पन्ने पर जाना → पैनल छोटी पट्टी ─────────────────────────────────────────
  const go = useCallback((link) => {
    if (!link) return;
    navigate(link);
    if (!inline) savePanel({ ...readPanel(), size: 'mini' });
  }, [navigate, inline, savePanel]);

  // ════════════════════════════════════════════════════════════════════════
  // आकार
  // ════════════════════════════════════════════════════════════════════════
  const avail = Math.max(160, bounds.bottom - bounds.top - 6);
  let height;
  if (inline) height = 460;
  else if (dragH !== null) height = Math.max(MINI_H, Math.min(avail, dragH));
  else if (panel.size === 'mini') height = MINI_H;
  else if (panel.size === 'full') height = avail;
  else if (panel.size === 'custom' && panel.h) height = Math.max(160, Math.min(avail, panel.h));
  else height = Math.max(200, Math.round(avail * 0.5));
  const isMini = !inline && dragH === null && panel.size === 'mini';

  const onGripDown = (e) => {
    if (inline) return;
    e.preventDefault();
    const target = e.currentTarget;
    try { target.setPointerCapture(e.pointerId); } catch {}
    document.body.style.userSelect = 'none';
    const move = (ev) => setDragH(bounds.bottom - ev.clientY);
    const up = (ev) => {
      document.body.style.userSelect = '';
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      const h = bounds.bottom - ev.clientY;
      setDragH(null);
      if (h < 110) savePanel({ size: 'mini', h: panel.h });
      else if (h >= avail - 8) savePanel({ size: 'full', h });
      else savePanel({ size: 'custom', h: Math.round(h) });
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };

  const ctx = useMemo(() => helpContext(pathname, access?.allowed || null), [pathname, access]);
  const lastBot = [...msgs].reverse().find(m => m.role === 'bot' && m.kind !== 'wait');
  const lastLine = lastBot ? (lastBot.say || lastBot.text || (lastBot.kind === 'unlock' ? 'पहचान के लिए PIN डालें' : '')) : 'कुछ भी पूछें — लिखकर या 🎤 बोलकर';

  if (!open && !inline) return null;

  const wrapStyle = inline
    ? { position: 'relative', height, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 16, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 6px 20px rgba(15,23,42,.08)', marginBottom: 14 }
    : {
        position: 'fixed', left: 0, right: 0, margin: '0 auto', maxWidth: 760,
        bottom: Math.max(0, window.innerHeight - bounds.bottom), height, zIndex: 170,
        background: '#fff', borderRadius: '16px 16px 0 0', boxShadow: '0 -10px 34px rgba(15,23,42,.28)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        transition: dragH === null ? 'height .18s ease' : 'none',
      };

  return (
    <section ref={panelRef} style={wrapStyle} role="dialog" aria-label="कुछ भी मदद सहायक">
      {/* ── ग्रिप + नीली पट्टी (खींचें) ─────────────────────────────────── */}
      <div
        onPointerDown={onGripDown}
        style={{ touchAction: 'none', cursor: inline ? 'default' : 'ns-resize', background: 'linear-gradient(90deg,#1d4ed8,#4f46e5)', color: '#fff', flexShrink: 0 }}
      >
        {!inline && <div style={{ width: 44, height: 5, borderRadius: 3, background: 'rgba(255,255,255,.7)', margin: '6px auto 0' }} />}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: isMini ? '4px 10px 7px' : '6px 10px 8px' }}>
          <span style={{ fontWeight: 900, fontSize: 13.5, whiteSpace: 'nowrap' }}>✨ कुछ भी मदद</span>
          {isMini ? (
            <span onClick={() => savePanel({ ...panel, size: 'half' })}
              style={{ flex: 1, minWidth: 0, fontSize: 12, opacity: .92, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}>
              {lastLine}
            </span>
          ) : (
            <span style={{ flex: 1, fontSize: 11, opacity: .8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {access ? `${access.name || ''} · ${access.tierLabel || ''}` : ''}
            </span>
          )}
          {!inline && (
            <>
              <HeadBtn title={isMini ? 'खोलें' : (panel.size === 'full' ? 'आधा करें' : 'पूरा करें')}
                onClick={() => savePanel({ ...panel, size: isMini ? 'half' : (panel.size === 'full' ? 'half' : 'full') })}>
                {isMini ? '▲' : panel.size === 'full' ? '▼' : '⤢'}
              </HeadBtn>
              {!isMini && <HeadBtn title="छोटी पट्टी" onClick={() => savePanel({ ...panel, size: 'mini' })}>▁</HeadBtn>}
              <HeadBtn title="बंद करें" onClick={onClose}>✕</HeadBtn>
            </>
          )}
        </div>
      </div>

      {!isMini && (
        <>
          {/* ── बातचीत ─────────────────────────────────────────────────── */}
          <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: '10px 10px 4px', background: C.soft, overscrollBehavior: 'contain' }}>
            {msgs.length === 0 && (
              <div style={{ fontSize: 13, color: C.sub, padding: '4px 2px 8px' }}>
                नमस्ते{access?.name ? ` ${access.name}` : ''}! ऐप का कोई भी काम, किसी ग्राहक की जानकारी या आज का हिसाब — लिखकर या 🎤 बोलकर पूछें।
              </div>
            )}
            {msgs.map((m, i) => (
              <Message key={i} m={m} go={go} ask={ask} speak={speak} guideAllowed={guideAllowed} user={user} onUnlocked={loadAccess} />
            ))}
          </div>

          {/* ── सुझाए सवाल ─────────────────────────────────────────────── */}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '7px 10px 2px', flexShrink: 0, scrollbarWidth: 'none' }}>
            {ctx.chips.map(q => (
              <button key={q} onClick={() => ask(q)} style={chip()}>{q}</button>
            ))}
          </div>

          {/* ── लिखें / बोलें ───────────────────────────────────────────── */}
          <form onSubmit={(e) => { e.preventDefault(); ask(input); }}
            style={{ display: 'flex', gap: 6, padding: '7px 10px 9px', flexShrink: 0, borderTop: `1px solid ${C.line}`, background: '#fff' }}>
            <button type="button" onClick={toggleMic} aria-label={listening ? 'सुनना बंद करें' : 'बोलकर पूछें'}
              style={{ width: 40, height: 40, borderRadius: '50%', border: 'none', flexShrink: 0, cursor: 'pointer', fontSize: 18,
                background: listening ? C.red : '#eef2ff', color: listening ? '#fff' : C.ink,
                boxShadow: listening ? '0 0 0 4px rgba(220,0,0,.2)' : 'none' }}>
              {listening ? '⏹' : '🎤'}
            </button>
            <input
              value={input} onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? 'सुन रहे हैं… बोलिए' : 'जैसे: आज कितनी गाड़ियाँ बिकीं'}
              aria-label="सवाल लिखें"
              style={{ flex: 1, minWidth: 0, border: `1px solid ${C.line}`, borderRadius: 12, padding: '0 12px', fontSize: 14, outline: 'none', height: 40 }}
            />
            <button type="submit" disabled={busy && !input}
              style={{ border: 'none', borderRadius: 12, padding: '0 14px', fontWeight: 900, fontSize: 13.5, color: '#fff', background: C.grad, cursor: 'pointer', height: 40, flexShrink: 0 }}>
              पूछें
            </button>
          </form>
        </>
      )}
    </section>
  );
}

const HeadBtn = ({ children, ...p }) => (
  <button type="button" {...p}
    style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid rgba(255,255,255,.35)', background: 'rgba(255,255,255,.14)', color: '#fff', fontSize: 13, fontWeight: 900, cursor: 'pointer', flexShrink: 0 }}>
    {children}
  </button>
);

// ════════════════════════════════════════════════════════════════════════════
// एक संदेश
// ════════════════════════════════════════════════════════════════════════════
function Message({ m, go, ask, speak: say, guideAllowed, user, onUnlocked }) {
  if (m.role === 'user') {
    return (
      <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '4px 0 8px' }}>
        <div style={{ background: '#1d4ed8', color: '#fff', padding: '7px 12px', borderRadius: '14px 14px 4px 14px', fontSize: 13.5, maxWidth: '85%' }}>{m.text}</div>
      </div>
    );
  }
  if (m.kind === 'wait') {
    return <Bubble><span style={{ color: C.sub, fontSize: 13 }}>⏳ देख रहे हैं…</span></Bubble>;
  }
  if (m.kind === 'unlock') return <UnlockCard user={user} onDone={onUnlocked} />;

  const listen = m.say ? (
    <button onClick={() => say(m.say)} style={{ ...chip('#f1f5f9'), padding: '4px 9px', fontSize: 11.5 }} aria-label="सुनें">🔊 सुनें</button>
  ) : null;

  if (m.kind === 'locked') {
    return <Bubble><div style={{ fontWeight: 800, fontSize: 13.5 }}>{m.say || '🔒 यह जानकारी आपकी भूमिका में नहीं है।'}</div></Bubble>;
  }
  if (m.kind === 'none') {
    return (
      <Bubble>
        <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 7 }}>🤔 समझ नहीं आया — ऐसे पूछकर देखें:</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {EXAMPLES.map(x => <button key={x} onClick={() => ask(x)} style={chip()}>{x}</button>)}
        </div>
        <Contact />
      </Bubble>
    );
  }
  if (m.kind === 'text') {
    return <Bubble><div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{m.text}</div>{listen && <div style={{ marginTop: 6 }}>{listen}</div>}</Bubble>;
  }
  if (m.kind === 'guide') {
    return (
      <Bubble>
        {m.answers.map((a, i) => (
          <div key={i} style={{ borderTop: i ? `1px dashed ${C.line}` : 'none', paddingTop: i ? 8 : 0, marginTop: i ? 8 : 0 }}>
            {a.guideTitle && a.kind !== 'guide' && <div style={{ fontSize: 11, color: C.sub, fontWeight: 700 }}>{a.icon} {a.guideTitle}</div>}
            <div style={{ fontWeight: 900, fontSize: 14 }}>{a.kind === 'guide' ? `${a.icon} ${a.title}` : a.title}</div>
            <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.55, marginTop: 3 }}>{a.text}</div>
            {a.kind === 'guide' && a.steps?.length > 0 && (
              <ol style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 13, lineHeight: 1.55 }}>{a.steps.map((s, j) => <li key={j}>{s}</li>)}</ol>
            )}
            {a.kind === 'step' && a.next && <div style={{ fontSize: 12.5, color: C.blue, fontWeight: 700, marginTop: 4 }}>→ इसके बाद: {a.next}</div>}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
              {a.guide && guideAllowed(a.guide) && <button onClick={() => go(`/help?guide=${a.guide}`)} style={chip('#eff6ff', C.blue, '#bfdbfe')}>📘 पूरी गाइड</button>}
              {a.link && <button onClick={() => go(a.link)} style={chip('#f0fdf4', C.green, '#bbf7d0')}>👉 उस पन्ने पर जाएँ</button>}
            </div>
          </div>
        ))}
        <div style={{ marginTop: 8 }}>{listen}</div>
        <Contact />
      </Bubble>
    );
  }
  if (m.kind === 'report') return <ReportView d={m.data} go={go} ask={ask} listen={listen} />;
  if (m.kind === 'card') return <CardView d={m.data} go={go} listen={listen} />;
  if (m.kind === 'choose') {
    return (
      <Bubble>
        <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>{m.say || 'कौन से?'}</div>
        {m.options.map(o => (
          <button key={o.pick} onClick={() => ask('', { pick: o.pick, intents: m.intents, label: o.name })}
            style={{ display: 'block', width: '100%', textAlign: 'left', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: '7px 10px', marginBottom: 5, cursor: 'pointer' }}>
            <div style={{ fontWeight: 800, fontSize: 13.5 }}>{o.name}</div>
            <div style={{ fontSize: 12, color: C.sub }}>{[o.sub, o.phoneMasked].filter(Boolean).join(' · ')}</div>
          </button>
        ))}
      </Bubble>
    );
  }
  return null;
}

const Bubble = ({ children }) => (
  <div style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: '14px 14px 14px 4px', padding: '9px 11px', margin: '4px 0 9px', maxWidth: '96%', boxShadow: '0 1px 4px rgba(15,23,42,.05)' }}>
    {children}
  </div>
);

function Contact() {
  return (
    <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
      <a href={`tel:+91${HELP_PHONE}`} style={chip('#fff', C.ink)}>📞 कॉल</a>
      <a href={`https://wa.me/91${HELP_PHONE}?text=${encodeURIComponent('नमस्ते, VP Honda ऐप में मदद चाहिए:')}`} target="_blank" rel="noopener noreferrer" style={chip('#fff', '#15803d')}>💬 WhatsApp</a>
    </div>
  );
}

// ── रिपोर्ट ─────────────────────────────────────────────────────────────────────
function ReportView({ d, go, ask, listen }) {
  const [shown, setShown] = useState(PAGE);
  const rows = d.rows || [];
  return (
    <Bubble>
      <div style={{ fontWeight: 900, fontSize: 14 }}>{d.title || REPORT_TYPES[d.type]?.label}</div>
      {d.say && <div style={{ fontSize: 13.5, marginTop: 3, lineHeight: 1.5 }}>{d.say}</div>}
      {d.tiles?.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(92px,1fr))', gap: 6, marginTop: 8 }}>
          {d.tiles.map((t, i) => (
            <button key={i} onClick={() => t.link && go(t.link)} disabled={!t.link}
              style={{ textAlign: 'left', background: '#f8fafc', border: `1px solid ${C.line}`, borderRadius: 10, padding: '6px 8px', cursor: t.link ? 'pointer' : 'default' }}>
              <div style={{ fontSize: 10.5, color: C.sub, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.label}</div>
              <div style={{ fontSize: 15, fontWeight: 900, color: C.ink }}>{t.value}</div>
            </button>
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div style={{ marginTop: 8 }}>
          {rows.slice(0, shown).map((r, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: `1px solid ${C.line}` }}>
              <button onClick={() => (r.pick ? ask('', { pick: r.pick, intents: [], label: r.name }) : r.link && go(r.link))}
                style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: r.pick || r.link ? 'pointer' : 'default' }}>
                <div style={{ fontWeight: 800, fontSize: 13, color: r.pick ? C.blue : C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</div>
                {(r.sub || r.phoneMasked) && <div style={{ fontSize: 11.5, color: C.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{[r.sub, r.phoneMasked].filter(Boolean).join(' · ')}</div>}
              </button>
              {r.right && <span style={{ fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap' }}>{r.right}</span>}
              {r.phone && <a href={`tel:+91${r.phone}`} aria-label="कॉल करें" style={{ textDecoration: 'none', fontSize: 16 }}>📞</a>}
            </div>
          ))}
          {rows.length > shown && (
            <button onClick={() => setShown(s => s + PAGE)} style={{ ...chip(), marginTop: 6 }}>और दिखाएँ ({rows.length - shown})</button>
          )}
          {d.total > rows.length && <div style={{ fontSize: 11.5, color: C.sub, marginTop: 4 }}>कुल {d.total} — पूरी सूची पन्ने पर देखें।</div>}
        </div>
      )}
      {d.note && <div style={{ fontSize: 11.5, color: '#92400e', background: '#fffbeb', borderRadius: 8, padding: '5px 8px', marginTop: 8 }}>ℹ️ {d.note}</div>}
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {listen}
        {d.link && <button onClick={() => go(d.link)} style={chip('#f0fdf4', C.green, '#bbf7d0')}>👉 पन्ने पर देखें</button>}
      </div>
    </Bubble>
  );
}

// ── एक ग्राहक का कार्ड ─────────────────────────────────────────────────────────
function CardView({ d, go, listen }) {
  return (
    <Bubble>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 14.5 }}>👤 {d.title}</div>
          <div style={{ fontSize: 12, color: C.sub }}>{[d.father ? `पिता: ${d.father}` : '', d.sub, d.phoneMasked].filter(Boolean).join(' · ')}</div>
        </div>
        {d.phone && <a href={`tel:+91${d.phone}`} style={chip('#eff6ff', C.blue, '#bfdbfe')}>📞 कॉल</a>}
      </div>
      {d.sections.map(s => (
        <div key={s.key} style={{ marginTop: 8, background: '#f8fafc', borderRadius: 10, padding: '7px 9px' }}>
          <div style={{ fontWeight: 800, fontSize: 13 }}>{s.icon} {s.title}</div>
          {s.lines.map(([k, v], i) => (
            <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12.5, marginTop: 3 }}>
              <span style={{ color: C.sub, minWidth: 86 }}>{k}</span><span style={{ fontWeight: 700 }}>{v}</span>
            </div>
          ))}
          {s.media && <MediaButton media={s.media} />}
          {s.files?.length > 0 && (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
              {s.files.map(f => <MediaButton key={f.id} media={{ id: f.id, kind: 'doc' }} label={`📄 ${f.label}`} />)}
            </div>
          )}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {listen}
        {(d.buttons || []).map(b => <button key={b.link} onClick={() => go(b.link)} style={chip('#f0fdf4', C.green, '#bbf7d0')}>{b.label}</button>)}
      </div>
    </Bubble>
  );
}

/** फ़ोटो / साइन / दस्तावेज़ — सिर्फ़ दबाने पर सर्वर से */
function MediaButton({ media, label }) {
  const [st, setSt] = useState({ busy: false, url: null, type: '', err: '' });
  const load = async () => {
    if (st.url) { if (st.type !== 'image') window.open(st.url, '_blank', 'noopener'); return; }
    setSt(s => ({ ...s, busy: true, err: '' }));
    try {
      const r = await aFetch(`/api/assistant/media/${media.id}?kind=${media.kind}`);
      if (!r.url) { setSt({ busy: false, url: null, type: '', err: r.note || 'फ़ाइल नहीं खुली' }); return; }
      setSt({ busy: false, url: r.url, type: r.type, err: '' });
      if (r.type !== 'image') window.open(r.url, '_blank', 'noopener');
    } catch (e) { setSt({ busy: false, url: null, type: '', err: e.message }); }
  };
  return (
    <span style={{ display: 'inline-block', marginTop: 6 }}>
      {!(st.url && st.type === 'image') && (
        <button onClick={load} style={chip('#fff', C.ink)}>{st.busy ? '⏳' : (label || (media.kind === 'photo' ? '📸 फ़ोटो दिखाएँ' : media.kind === 'signature' ? '✍️ साइन दिखाएँ' : '📄 खोलें'))}</button>
      )}
      {st.url && st.type === 'image' && (
        <img src={st.url} alt={media.kind === 'signature' ? 'साइन' : 'फ़ोटो'} loading="lazy" width={240}
          style={{ display: 'block', maxWidth: 240, width: '100%', borderRadius: 10, border: `1px solid ${C.line}` }} />
      )}
      {st.err && <span style={{ fontSize: 11.5, color: '#b91c1c', marginLeft: 6 }}>{st.err}</span>}
    </span>
  );
}

// ── पहचान: PIN / password एक बार ────────────────────────────────────────────────
function UnlockCard({ user, onDone }) {
  const sessionUser = user || (() => { try { return JSON.parse(localStorage.getItem('vpSession') || 'null'); } catch { return null; } })();
  const isAdmin = sessionUser?.role === 'admin';
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!val) return;
    setBusy(true); setErr('');
    try {
      await requestAssistSession(isAdmin ? { mode: 'admin', password: val } : { mode: 'staff', staffId: sessionUser?.staffId, pin: val });
      setVal(''); setDone(true);
      ACCESS = null;
      await onDone?.();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (done) return <Bubble><div style={{ fontWeight: 800, fontSize: 13.5 }}>✅ पहचान हो गई — अब अपना सवाल फिर पूछें।</div></Bubble>;
  return (
    <Bubble>
      <div style={{ fontWeight: 800, fontSize: 13.5 }}>🔐 डेटा देखने के लिए एक बार पहचान</div>
      <div style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>
        {isAdmin ? 'मालिक का password डालें।' : 'अपना login password (या पुराना PIN) डालें।'} यह फ़ोन 30 दिन तक याद रखेगा। "कैसे करें" वाले सवाल बिना पहचान भी चलते हैं।
      </div>
      <form onSubmit={submit} style={{ display: 'flex', gap: 6, marginTop: 7 }}>
        <input type="password" value={val} onChange={(e) => setVal(e.target.value)}
          placeholder="Password" aria-label="Password" autoComplete="current-password"
          style={{ flex: 1, minWidth: 0, border: `1px solid ${C.line}`, borderRadius: 10, padding: '0 10px', height: 38, fontSize: 14 }} />
        <button type="submit" disabled={busy} style={{ ...chip(C.blue, '#fff', C.blue), borderRadius: 10, height: 38 }}>{busy ? '⏳' : 'खोलें'}</button>
      </form>
      {err && <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 5 }}>{err}</div>}
    </Bubble>
  );
}

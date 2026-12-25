// ════════════════════════════════════════════════════════════════════════════
// src/pages/HelpSupportPage.jsx — 🆕 ❓ मदद पन्ना (/help)
// ════════════════════════════════════════════════════════════════════════════
// • सबसे ऊपर: "कुछ भी मदद" सहायक खुला (inline) — गाइड, ग्राहक, रिपोर्ट सब यहीं
// • "📘 पूरी गाइड" टैब — हर काम की कदम-दर-कदम गाइड
// • "❓ सवाल-जवाब" टैब
// • /help?guide=jobcard → सीधे वही गाइड खुलती है
// • नीचे 📞 कॉल / 💬 WhatsApp
// यह पन्ना App.jsx में lazy है — helpKnowledge.js सिर्फ़ इसी chunk में आती है.
// ════════════════════════════════════════════════════════════════════════════
import { b3 } from '../utils/ui3d';      // 🆕 3D बटन
import { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GUIDES, GUIDE_BY_KEY, FAQS, HELP_PHONE, HELP_NAME, normalize } from '../utils/helpKnowledge';
import { MORE, TOPICS } from '../utils/helpMore';      // 🆕 रोज़ के सवाल
import { PAGE_QS } from '../utils/helpPages';      // 🆕 हर पेज के सवाल
import { apiFetch, apiPost } from '../utils/apiConfig';

const HelpAssistant = lazy(() => import('../components/HelpAssistant'));

const C = {
  red: '#DC0000', navy: '#1e1b4b', ink: '#0f172a', sub: '#64748b', line: '#e2e8f0',
  soft: '#f8fafc', blue: '#2563eb', green: '#16a34a',
};

const btn = (bg, fg = '#fff') => ({
  ...b3(bg), color: fg, border: 'none', borderRadius: 10, padding: '8px 12px',
  fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex',
  alignItems: 'center', gap: 6, textDecoration: 'none', whiteSpace: 'nowrap',
});

export default function HelpSupportPage({ user }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState(params.get('tab') === 'miss' ? 'miss' : params.get('tab') === 'faq' ? 'faq' : 'guides');          // guides | faq | miss
  const openKey = params.get('guide') || '';

  // staff को मालिक वाले पन्नों की गाइड नहीं
  const guides = useMemo(() => GUIDES.filter(g => isAdmin || !g.admin), [isAdmin]);
  const allowedKeys = useMemo(() => new Set(guides.map(g => g.key)), [guides]);

  const openGuide = (key) => {
    const next = new URLSearchParams(params);
    if (key) next.set('guide', key); else next.delete('guide');
    setParams(next, { replace: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const guide = openKey && allowedKeys.has(openKey) ? GUIDE_BY_KEY[openKey] : null;

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '14px 12px 28px', color: C.ink }}>
      {/* ── सिर ─────────────────────────────────────────────────────────── */}
      <div style={{
        background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff',
        borderRadius: 16, padding: '16px 16px 14px', marginBottom: 14,
        boxShadow: '0 8px 24px rgba(30,27,75,.25)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="/logo.png" alt="VP Honda" width={36} height={36}
            style={{ width: 36, height: 36, borderRadius: '50%', background: '#fff', objectFit: 'contain' }} />
          <div>
            <div style={{ fontSize: 18, fontWeight: 900 }}>मदद और गाइड</div>
            <div style={{ fontSize: 12, opacity: .85 }}>ऐप का कोई भी काम — कदम-दर-कदम</div>
          </div>
        </div>

      </div>

      {/* ── ✨ सहायक (inline) ─────────────────────────────────────────────── */}
      <Suspense fallback={<div style={{ height: 460, borderRadius: 16, background: C.soft, marginBottom: 14 }} />}>
        <HelpAssistant inline user={user} />
      </Suspense>

      {/* ── एक गाइड खुली हो ───────────────────────────────────────────────── */}
      {guide ? (
        <GuideView g={guide} onBack={() => openGuide('')} onGo={(l) => navigate(l)} />
      ) : (
        <>
          {/* टैब */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {[['guides', '📘 पूरी गाइड'], ['faq', '❓ सवाल-जवाब'], ...(isAdmin ? [['miss', '🔍 छूटे सवाल']] : [])].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                style={{
                  ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink),
                  border: `1px solid ${tab === k ? C.red : C.line}`, flex: 1, justifyContent: 'center',
                }}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'miss' && isAdmin ? <Missed /> : tab === 'guides' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
              {guides.map(g => (
                <button key={g.key} onClick={() => openGuide(g.key)}
                  style={{
                    textAlign: 'left', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 12,
                    padding: '10px 12px', cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start',
                  }}>
                  <span style={{ fontSize: 22, lineHeight: 1 }}>{g.icon}</span>
                  <span>
                    <span style={{ display: 'block', fontWeight: 800, fontSize: 13.5, color: C.ink }}>{g.title}</span>
                    <span style={{ display: 'block', fontSize: 11.5, color: C.sub, marginTop: 2 }}>{g.steps.length} कदम</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Faqs isAdmin={isAdmin} allowed={allowedKeys} openGuide={openGuide} go={navigate} />
          )}
        </>
      )}

      <ContactBar />
    </div>
  );
}

// ── 🆕 ❓ सवाल-जवाब: खोज और विषय के साथ ─────────────────────────────────────────
const ALLQ = [...MORE, ...PAGE_QS, ...FAQS.map(f => ({ ...f, c: 'old', ask: [f.q] }))].map(f => ({ ...f, t: normalize(`${f.ask.join(' ')} ${f.a}`) }));
function Faqs({ isAdmin, allowed, openGuide, go }) {
  const [q, setQ] = useState(''), [c, setC] = useState(''), [n, setN] = useState(25), w = normalize(q).split(' ').filter(Boolean);
  const all = ALLQ.filter(f => (isAdmin || !f.own) && !(f.guide && !allowed.has(f.guide) && f.own)), l = all.filter(f => (w.length || !c || f.c === c) && w.every(x => f.t.includes(x)));
  useEffect(() => setN(25), [q, c]);
  return <div>
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 सवाल खोजें: गेट पास, excel, छुट्टी…" aria-label="सवाल खोजें" style={{ width: '100%', boxSizing: 'border-box', border: `2px solid ${C.line}`, borderRadius: 12, padding: '11px 13px', fontSize: 15, marginBottom: 8 }} />
    {!w.length && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{[['', '✨ सब'], ...Object.entries(TOPICS)].map(([k, t]) => <button key={k} type="button" aria-pressed={c === k} onClick={() => setC(k)} style={{ ...btn(c === k ? C.navy : '#fff', c === k ? '#fff' : C.ink), border: `1px solid ${c === k ? C.navy : C.line}`, padding: '7px 11px', fontSize: 13 }}>{t}</button>)}</div>}
    <div style={{ fontSize: 13, color: C.sub, margin: '0 2px 8px' }}>{l.length} सवाल</div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{l.slice(0, n).map(f => <details key={f.q} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 12, padding: '11px 13px' }}>
      <summary style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.45, cursor: 'pointer' }}>{f.q}</summary><div style={{ fontSize: 14.5, color: '#334155', marginTop: 8, lineHeight: 1.65 }}>{f.a}</div>
      <div style={{ display: 'flex', gap: 6, marginTop: 9, flexWrap: 'wrap' }}>{f.link && <button type="button" onClick={() => go(f.link)} style={btn(C.green)}>👉 उस पेज पर जाएँ</button>}{f.guide && allowed.has(f.guide) && <button type="button" onClick={() => openGuide(f.guide)} style={btn(C.blue)}>📘 पूरी गाइड</button>}</div></details>)}</div>
    {!l.length && <p style={{ textAlign: 'center', color: C.sub, fontSize: 14.5, padding: 18 }}>यह सवाल नहीं मिला। ऊपर "कुछ भी मदद" में लिखकर पूछें।</p>}
    {l.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink), border: `1px solid ${C.line}`, width: '100%', justifyContent: 'center', marginTop: 10, padding: 12 }}>और {l.length - n} दिखाएँ</button>}
  </div>;
}
// ── 🆕 🔍 जिनका जवाब नहीं मिला (सिर्फ़ मालिक) ─────────────────────────────────────
function Missed() {
  const [l, setL] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState('');
  const load = () => apiFetch('/api/assistant/misses').then(x => { setL(Array.isArray(x) ? x : []); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद दोबारा खोलें।' : e.message)); useEffect(() => { load(); }, []);
  const clear = async b => { if (b.all && !window.confirm('सारे छूटे सवाल हटाएँ?')) return; try { await apiPost('/api/assistant/misses/clear', b); load(); } catch (e) { setErr(e.message); } };
  const copy = async () => { const t = `VP Honda ऐप: इन सवालों के जवाब मदद में जोड़ें\n${l.map((x, i) => `${i + 1}. ${x.q}${x.kind === 'bad' ? ' (जवाब ग़लत आया)' : ''}`).join('\n')}`; try { await navigator.clipboard.writeText(t); setOk('✅ copy हो गया, Claude को भेज दें'); } catch { setOk('⚠️ copy नहीं हुआ, हाथ से चुनकर copy करें'); } };
  if (err) return <p style={{ color: C.red, fontSize: 14.5 }}>⚠️ {err}</p>; if (!l) return <p style={{ color: C.sub }}>⏳ आ रहे हैं…</p>;
  return <div>
    <p style={{ fontSize: 14, color: '#334155', lineHeight: 1.6, margin: '0 2px 10px' }}>आपने या स्टाफ़ ने जो पूछा और ठीक जवाब नहीं मिला, वह यहाँ जमा होता है। सूची copy करके भेज दें, उनके जवाब मदद में जुड़ जाएँगे।</p>
    {l.length > 0 && <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}><button type="button" onClick={copy} style={{ ...btn(C.green), flex: 1, justifyContent: 'center', padding: 12 }}>📋 पूरी सूची copy करें</button><button type="button" onClick={() => clear({ all: true })} style={{ ...btn('#fff', C.red), border: `1px solid ${C.line}` }}>सब हटाएँ</button></div>}
    {ok && <p role="status" style={{ fontWeight: 800, fontSize: 14, margin: '0 2px 8px' }}>{ok}</p>}
    {l.map(x => <div key={x.id} style={{ display: 'flex', gap: 10, alignItems: 'center', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 12, padding: '10px 12px', marginBottom: 7 }}><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15, overflowWrap: 'anywhere' }}>{x.q}</b><div style={{ fontSize: 12.5, color: C.sub }}>{x.kind === 'bad' ? '👎 जवाब ग़लत लगा' : 'जवाब नहीं मिला'} · {x.n} बार · {x.who} · {new Date(x.at).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' })}</div></div><button type="button" aria-label={`${x.q} हटाएँ`} onClick={() => clear({ id: x.id })} style={{ ...btn('#fff', C.sub), border: `1px solid ${C.line}` }}>✕</button></div>)}
    {!l.length && <p style={{ textAlign: 'center', color: C.sub, fontSize: 14.5, padding: 18 }}>✅ अभी कोई छूटा सवाल नहीं।</p>}
  </div>;
}

// ── पूरी गाइड ─────────────────────────────────────────────────────────────────
function GuideView({ g, onBack, onGo }) {
  return (
    <article style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 14, padding: 14 }}>
      <button onClick={onBack} style={{ ...btn(C.soft, C.ink), border: `1px solid ${C.line}`, marginBottom: 10 }}>
        ← सारी गाइड
      </button>
      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>{g.icon} {g.title}</h2>
      <p style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.55, margin: '6px 0 0' }}>{g.intro}</p>

      {g.before.length > 0 && (
        <div style={{ background: '#eff6ff', borderRadius: 10, padding: '8px 12px', marginTop: 10 }}>
          <div style={{ fontWeight: 800, fontSize: 12.5, color: C.blue }}>📝 पहले से तैयार रखें</div>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.55 }}>
            {g.before.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </div>
      )}

      <ol style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>
        {g.steps.map((s, i) => (
          <li key={i} style={{ display: 'flex', gap: 10, padding: '8px 0', borderTop: i ? `1px dashed ${C.line}` : 'none' }}>
            <span style={{
              flexShrink: 0, width: 26, height: 26, borderRadius: '50%', background: C.red, color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 13,
            }}>{i + 1}</span>
            <span>
              <span style={{ display: 'block', fontWeight: 800, fontSize: 14 }}>{s.t}</span>
              {s.d.map((d, j) => (
                <span key={j} style={{ display: 'block', fontSize: 13, color: '#334155', lineHeight: 1.55, marginTop: 2 }}>{d}</span>
              ))}
            </span>
          </li>
        ))}
      </ol>

      {g.tips.length > 0 && (
        <div style={{ background: '#fefce8', borderRadius: 10, padding: '8px 12px', marginTop: 8 }}>
          <div style={{ fontWeight: 800, fontSize: 12.5, color: '#a16207' }}>💡 काम की बात</div>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.55 }}>
            {g.tips.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </div>
      )}

      {g.link && (
        <button onClick={() => onGo(g.link)} style={{ ...btn(C.green), marginTop: 12 }}>👉 उस पन्ने पर जाएँ</button>
      )}
    </article>
  );
}

// ── 📞 / 💬 ───────────────────────────────────────────────────────────────────
function ContactBar() {
  const wa = `https://wa.me/91${HELP_PHONE}?text=${encodeURIComponent('नमस्ते, VP Honda ऐप में मदद चाहिए:')}`;
  return (
    <div style={{
      marginTop: 18, background: C.soft, border: `1px solid ${C.line}`, borderRadius: 12, padding: 12,
      display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
    }}>
      <span style={{ fontSize: 13, fontWeight: 800, flex: '1 1 160px' }}>फिर भी दिक़्क़त? {HELP_NAME} से बात करें</span>
      <a href={`tel:+91${HELP_PHONE}`} style={btn(C.blue)}>📞 कॉल</a>
      <a href={wa} target="_blank" rel="noopener noreferrer" style={btn('#25D366')}>💬 WhatsApp</a>
    </div>
  );
}

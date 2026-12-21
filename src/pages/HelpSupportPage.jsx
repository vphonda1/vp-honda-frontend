// ════════════════════════════════════════════════════════════════════════════
// src/pages/HelpSupportPage.jsx — 🆕 ❓ मदद पन्ना (/help)
// ════════════════════════════════════════════════════════════════════════════
// • ऊपर: सवाल लिखें → गाइड/FAQ से सबसे सही 1–3 जवाब (कोई API call नहीं)
// • "📘 पूरी गाइड" टैब — हर काम की कदम-दर-कदम गाइड
// • "❓ सवाल-जवाब" टैब
// • /help?guide=jobcard → सीधे वही गाइड खुलती है
// • नीचे 📞 कॉल / 💬 WhatsApp
//
// चरण 2 में इसी पन्ने के सबसे ऊपर "कुछ भी मदद" सहायक (inline) जुड़ेगा.
// यह पन्ना App.jsx में lazy है — helpKnowledge.js सिर्फ़ इसी chunk में आती है.
// ════════════════════════════════════════════════════════════════════════════
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  GUIDES, GUIDE_BY_KEY, FAQS, EXAMPLES, HELP_PHONE, HELP_NAME, searchHelp,
} from '../utils/helpKnowledge';

const C = {
  red: '#DC0000', navy: '#1e1b4b', ink: '#0f172a', sub: '#64748b', line: '#e2e8f0',
  soft: '#f8fafc', blue: '#2563eb', green: '#16a34a',
};

const btn = (bg, fg = '#fff') => ({
  background: bg, color: fg, border: 'none', borderRadius: 10, padding: '8px 12px',
  fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex',
  alignItems: 'center', gap: 6, textDecoration: 'none', whiteSpace: 'nowrap',
});

export default function HelpSupportPage({ user }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('guides');          // guides | faq
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');             // जो सवाल पूछा गया (जवाब इसी का)
  const openKey = params.get('guide') || '';

  // staff को मालिक वाले पन्नों की गाइड नहीं
  const guides = useMemo(() => GUIDES.filter(g => isAdmin || !g.admin), [isAdmin]);
  const allowedKeys = useMemo(() => new Set(guides.map(g => g.key)), [guides]);

  const answers = useMemo(() => {
    if (!asked) return [];
    return searchHelp(asked, '/help').filter(a => !a.guide || allowedKeys.has(a.guide) || a.kind === 'faq');
  }, [asked, allowedKeys]);

  const ask = (text) => {
    const t = String(text ?? q).trim();
    if (!t) return;
    setQ(t);
    setAsked(t);
  };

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

        {/* सवाल */}
        <form onSubmit={(e) => { e.preventDefault(); ask(); }}
          style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="जैसे: जॉब कार्ड कैसे बनाएँ"
            aria-label="अपना सवाल लिखें"
            style={{
              flex: 1, minWidth: 0, border: 'none', borderRadius: 10, padding: '10px 12px',
              fontSize: 14, color: C.ink, outline: 'none',
            }}
          />
          <button type="submit" style={btn('#facc15', C.ink)}>पूछें</button>
        </form>
      </div>

      {/* ── जवाब ────────────────────────────────────────────────────────── */}
      {asked && (
        <section style={{ marginBottom: 16 }}>
          {answers.length === 0 ? (
            <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 12, padding: 12 }}>
              <div style={{ fontWeight: 800, marginBottom: 8 }}>🤔 समझ नहीं आया — ऐसे पूछकर देखें:</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {EXAMPLES.filter(x => x.includes('कैसे')).concat(['रसीद कैसे बनाएँ', 'हाज़िरी कैसे लगाएँ'])
                  .map(x => (
                    <button key={x} onClick={() => ask(x)} style={{ ...btn('#fff', C.ink), border: `1px solid ${C.line}` }}>{x}</button>
                  ))}
              </div>
            </div>
          ) : answers.map((a, i) => (
            <AnswerCard key={i} a={a} onGuide={openGuide} onGo={(l) => navigate(l)} />
          ))}
        </section>
      )}

      {/* ── एक गाइड खुली हो ───────────────────────────────────────────────── */}
      {guide ? (
        <GuideView g={guide} onBack={() => openGuide('')} onGo={(l) => navigate(l)} />
      ) : (
        <>
          {/* टैब */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {[['guides', '📘 पूरी गाइड'], ['faq', '❓ सवाल-जवाब']].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                style={{
                  ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink),
                  border: `1px solid ${tab === k ? C.red : C.line}`, flex: 1, justifyContent: 'center',
                }}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'guides' ? (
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {FAQS.map((f, i) => (
                <details key={i} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 12, padding: '10px 12px' }}>
                  <summary style={{ fontWeight: 800, fontSize: 13.5, cursor: 'pointer' }}>{f.q}</summary>
                  <div style={{ fontSize: 13, color: '#334155', marginTop: 8, lineHeight: 1.55 }}>{f.a}</div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                    {f.guide && allowedKeys.has(f.guide) && (
                      <button onClick={() => openGuide(f.guide)} style={btn(C.blue)}>📘 पूरी गाइड</button>
                    )}
                    {f.link && <button onClick={() => navigate(f.link)} style={btn(C.green)}>👉 उस पन्ने पर जाएँ</button>}
                  </div>
                </details>
              ))}
            </div>
          )}
        </>
      )}

      <ContactBar />
    </div>
  );
}

// ── एक जवाब का कार्ड ─────────────────────────────────────────────────────────
function AnswerCard({ a, onGuide, onGo }) {
  return (
    <div style={{
      background: '#fff', border: `1px solid ${C.line}`, borderLeft: `4px solid ${C.red}`,
      borderRadius: 12, padding: 12, marginBottom: 8, boxShadow: '0 2px 8px rgba(15,23,42,.05)',
    }}>
      {a.guideTitle && a.kind !== 'guide' && (
        <div style={{ fontSize: 11, color: C.sub, fontWeight: 700, marginBottom: 3 }}>{a.icon} {a.guideTitle}</div>
      )}
      <div style={{ fontWeight: 900, fontSize: 14.5 }}>{a.kind === 'guide' ? `${a.icon} ${a.title}` : a.title}</div>
      <div style={{ fontSize: 13.5, color: '#334155', marginTop: 5, lineHeight: 1.55 }}>{a.text}</div>

      {a.kind === 'guide' && a.steps?.length > 0 && (
        <ol style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: 13, color: '#334155', lineHeight: 1.6 }}>
          {a.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      )}

      {a.kind === 'step' && a.next && (
        <div style={{ fontSize: 12.5, color: C.blue, fontWeight: 700, marginTop: 6 }}>→ इसके बाद: {a.next}</div>
      )}

      <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
        {a.guide && <button onClick={() => onGuide(a.guide)} style={btn(C.blue)}>📘 पूरी गाइड</button>}
        {a.link && <button onClick={() => onGo(a.link)} style={btn(C.green)}>👉 उस पन्ने पर जाएँ</button>}
      </div>
    </div>
  );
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

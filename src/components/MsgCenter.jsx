// ════════════════════════════════════════════════════════════════════════════
// components/MsgCenter.jsx — 📨 रिमाइंडर पेज के अंदर ग्राहक संदेश 🆕      /reminders?v=day|send|auto|tpl|list|log
// ════════════════════════════════════════════════════════════════════════════
// हर हिस्सा अलग से उतरता है (lazy), ताकि रोज़ वाला रिमाइंडर पेज भारी न हो.
//   DayPlan  📄 आज के काम      MsgSend  📣 सबको भेजें      MsgAuto  ⚡ अपने-आप      MsgTpl  📝 Template      ContactBook  📇 नंबर, ईमेल      MsgLog  📜 भेजे हुए
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Page, C, card } from './EntryKit';
import MsgTabs, { VIEWS } from './MsgTabs';

const PART = { day: lazy(() => import('./DayPlan')), send: lazy(() => import('./MsgSend')), auto: lazy(() => import('./MsgAuto')), tpl: lazy(() => import('./MsgTpl')), list: lazy(() => import('./ContactBook')), log: lazy(() => import('./MsgLog')) };
export default function MsgCenter({ v, owner }) {
  const [sp] = useSearchParams(), x = VIEWS.find(z => z[0] === v), Part = PART[v], pre = v === 'send' && sp.get('t') ? { t: sp.get('t'), g: (sp.get('g') || '').split(',').filter(Boolean), v: {} } : null;
  return (
    <Page icon={x[1]} title={x[2]} sub={x[3]} color="#b91c1c">
      <MsgTabs v={v} owner={owner} />
      {x[4] && !owner ? <div style={{ ...card, textAlign: 'center', padding: 26 }}><b>🔒 यह हिस्सा सिर्फ़ मालिक के लिए है।</b></div> : <Suspense fallback={<div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳ खुल रहा है…</div>}><Part pre={pre} /></Suspense>}
    </Page>
  );
}

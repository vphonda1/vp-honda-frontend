// ════════════════════════════════════════════════════════════════════════════
// DayFormPage.jsx — 📋 दाईं तरफ़ के "फ़ॉर्म" बटन में: आज का काम (SOP) और ख़ाली फ़ॉर्म 🆕   (routes: /day-form, /blank-forms)
//   कर्मचारी को अपने ही पद का फ़ॉर्म. मालिक को पूरी टीम का पन्ना और ख़ाली फ़ॉर्म.   data: /api/sop/me, /api/sop/report
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { getAssistSession } from '../utils/assistantSession';
import { Page, useFormNav } from '../components/EntryKit';
import { C, btn, card, tFetch, Msg, Loading, PinCard } from '../components/SopCommon';
import { BlankList } from '../components/PaperSheet';
import { StaffReport } from './SopPage';

export default function DayFormPage({ user, kind = 'day' }) {
  const nav = useFormNav(), owner = user?.role === 'admin', [me, setMe] = useState(null), [pin, setPin] = useState(false), [err, setErr] = useState('');
  const load = useCallback(async () => {
    setErr(''); if (!getAssistSession()) return setPin(true);
    try { setMe(await tFetch('/api/sop/me')); setPin(false); } catch (e) { if (e.status === 401) setPin(true); else setErr(e.message); }
    return undefined;
  }, []);
  useEffect(() => { if (kind === 'day' && !owner) load(); }, [kind, owner, load]);
  if (kind === 'blank') return <Page icon="🖨️" title="ख़ाली फ़ॉर्म" sub="A4 खड़ा पन्ना, छपाई या किताब के लिए" color="#1e1b4b"><div style={card}><BlankList /></div></Page>;
  return <Page icon="📋" title="आज का काम" sub="दिनभर जो किया वह यहाँ लिखें, दुकान छोड़ने से पहले जमा करें" color="#2563eb">
    {owner ? <div style={{ ...card, display: 'grid', gap: 8 }}>
      <div style={{ fontSize: 14 }}>यह फ़ॉर्म हर कर्मचारी अपने login से भरता है। भरा हुआ काम आपको यहाँ मिलेगा:</div>
      <button type="button" onClick={() => nav('/sop?tab=team&sheet=1')} style={btn(C.green)}>📄 आज पूरी टीम का एक पन्ना</button>
      <button type="button" onClick={() => nav('/sop?tab=team')} style={btn('#fff', C.ink, C.line)}>👥 टीम का दिन</button>
      <button type="button" onClick={() => nav('/blank-forms')} style={btn('#fff', C.ink, C.line)}>🖨️ ख़ाली फ़ॉर्म छापें</button>
    </div> : pin ? <PinCard user={user} onDone={load} /> : <><Msg m={err && `⚠️ ${err}`} />{me ? <StaffReport me={me} /> : !err && <Loading />}</>}
  </Page>;
}

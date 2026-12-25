// api/send-reminders.js — ⏰ Vercel Cron (रोज़ 8 बार, vercel.json; 8:30 वाली = आज के काम की PDF)
// ════════════════════════════════════════════════════════════════════════════
// v3 🆕
//   1. सीधे MongoDB से भेजता है (Render को जगाए बिना — मुफ़्त घंटे बचते हैं).
//   2. MongoDB न खुले (जैसे password बदला और यहाँ MONGODB_URI पुराना रह गया) तो
//      चुपचाप फेल नहीं होता — Render को कहता है "तुम भेज दो". वही नियम, वही सूची.
//   3. किसका रिमाइंडर, कब — src/utils/reminderEngine.js (Reminders पेज वाला ही).
//      भेजना, दोहराव रोकना, छूटा हुआ पकड़ना — api/_reminderSender.js.
//
//   जाँच:  /api/send-reminders?debug=1  → कुछ भेजता नहीं, सिर्फ़ database और फ़ोन की
//          गिनती बताता है (किसी ग्राहक का नाम/नंबर नहीं).
// ════════════════════════════════════════════════════════════════════════════
import { runReminders, countsOf, collect, activeSubs } from './_reminderSender.js';
import { istToday } from '../src/utils/reminderEngine.js';

const VAPID_PUBLIC =
  process.env.VAPID_PUBLIC_KEY ||
  'BKwecIw_aOdebFYVONRm-ZF3au68bNWU1uHPSXkwr1LvV7dIS-b-v614SMT6UgjHbcqigskmSAhFBWHxV9a__TM';
const VAPID_PRIVATE =
  process.env.VAPID_PRIVATE_KEY || 'BphjFle5WwJGYAMWYMIF2bFT1BypFyCmT35JFXsGYYI';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@vphonda.com';
const BACKEND = process.env.BACKEND_URL || 'https://vp-honda-backend.onrender.com';

let cachedClient = null;
async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI not set');
  const { MongoClient } = await import('mongodb');
  if (cachedClient) {
    try { await cachedClient.db().admin().ping(); return cachedClient.db(); } catch { cachedClient = null; }
  }
  const c = new MongoClient(uri, { serverSelectionTimeoutMS: 6000 });
  await c.connect();
  cachedClient = c;
  return c.db();
}

/** Render से भेजने को कहो. सो रहा हो तो जागते ही ख़ुद छूटा हुआ slot भेज देता है */
async function askRender(slot) {
  try {
    const r = await fetch(`${BACKEND}/api/reminder-push/run?slot=${slot || ''}&note=vercel-db`, { method: 'POST', signal: AbortSignal.timeout(48000) });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  } catch { return { mode: 'render-waking', ok: true }; }
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers?.authorization !== `Bearer ${secret}` && req.query?.key !== secret) return res.status(401).json({ error: 'Unauthorized' });
  const slot = Number(req.query?.slot) || null;
  if (req.query?.type === 'sop') return res.status(200).json({ ok: true, via: 'render', render: await askRender(null) });      // 🆕 6:45 और 7 बजे का काम Render करता है (utils/sopDay.js); यह बस उसे जगाता है

  let db;
  try { db = await getDb(); }
  catch (e) {
    const why = /auth/i.test(e.message) ? 'MongoDB का password ग़लत — Vercel → Settings → Environment Variables → MONGODB_URI को Render जैसा करें, फिर Redeploy'
      : /not set/.test(e.message) ? 'Vercel में MONGODB_URI नहीं है' : 'MongoDB नहीं खुला';
    console.error('[reminders]', e.message);
    if (req.query?.debug) return res.status(200).json({ ok: false, database: `❌ ${why}` });
    return res.status(200).json({ ok: true, via: 'render', database: why, render: await askRender(slot) });
  }

  try {
    if (req.query?.debug) {
      const [subs, live] = await Promise.all([activeSubs(db), collect(db, istToday())]);
      return res.status(200).json({ ok: true, database: '✅ खुल गया', devices: subs.length, reminders: countsOf(live) });
    }
    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
    return res.status(200).json(await runReminders(db, webpush, { slot, source: 'vercel' }));
  } catch (e) {
    console.error('[reminders]', e.message);
    return res.status(200).json({ ok: true, via: 'render', render: await askRender(slot) });
  }
}

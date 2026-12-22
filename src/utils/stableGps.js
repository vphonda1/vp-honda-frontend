// ════════════════════════════════════════════════════════════════════════════
// src/utils/stableGps.js — 📍 स्थिर GPS (हाज़िरी और दुकान की location के लिए) 🆕
//
// समस्या: फ़ोन की पहली location अक्सर WiFi/टावर से आती है — 100–200 मीटर ग़लत,
// और हर बार अलग. इसलिए एक ही बार लेने के बजाय कुछ सेकंड तक लगातार पढ़ते हैं,
// सबसे सटीक readings का औसत लेते हैं, और "±कितने मीटर" भी बताते हैं.
//
//   const p = await getStableLocation({ onProgress: t => setMsg(t) });
//   → { lat, lng, accuracy, samples }
//
// कोई नई library नहीं — सिर्फ़ browser का navigator.geolocation.watchPosition.
// ════════════════════════════════════════════════════════════════════════════

const ERR = {
  1: '❌ Location की अनुमति नहीं मिली। फ़ोन की Settings → Location में इस browser/app को "Allow" और "Precise / सटीक" चालू करें।',
  2: '❌ Location नहीं मिली। फ़ोन का GPS (Location) चालू करें।',
  3: '❌ Location में देर हो गई — खुली जगह पर आकर दोबारा कोशिश करें।',
};

/**
 * @param {object} o
 * @param {number} o.maxMs     ज़्यादा से ज़्यादा कितनी देर पढ़ें (हाज़िरी 12s, दुकान सेट 25s)
 * @param {number} o.goodAcc   इतनी accuracy (मीटर) की 3 readings मिलते ही रुक जाओ
 * @param {number} o.minSamples कम से कम readings (दुकान सेट करते समय ज़्यादा)
 * @param {(text:string)=>void} o.onProgress  हिंदी में प्रगति
 */
export function getStableLocation({ maxMs = 12000, goodAcc = 20, minSamples = 3, onProgress } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('❌ इस फ़ोन/browser में location नहीं चलती।')); return; }
    const pts = [];
    let watchId = null, timer = null, done = false;
    const t0 = Date.now();

    const finish = () => {
      if (done) return;
      done = true;
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      if (!pts.length) { reject(new Error(ERR[3])); return; }
      // सबसे सटीक आधी readings (कम से कम 1) का भारित औसत — जितनी सटीक, उतना ज़्यादा वज़न
      const best = [...pts].sort((a, b) => a.acc - b.acc);
      const keep = best.slice(0, Math.max(1, Math.ceil(best.length / 2)));
      let W = 0, la = 0, ln = 0;
      for (const p of keep) { const w = 1 / Math.max(p.acc, 3) ** 2; W += w; la += p.lat * w; ln += p.lng * w; }
      resolve({ lat: la / W, lng: ln / W, accuracy: Math.round(keep[0].acc), samples: pts.length });
    };

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        const acc = Number(accuracy) || 9999;
        pts.push({ lat, lng, acc });
        const goodOnes = pts.filter(p => p.acc <= goodAcc).length;
        const secs = Math.round((Date.now() - t0) / 1000);
        onProgress?.(`📡 GPS पकड़ रहे हैं… ±${Math.round(acc)}m (${secs}s)`);
        if (goodOnes >= minSamples) finish();
      },
      (err) => {
        // बीच में एक-आध गड़बड़ी पर readings हों तो उन्हीं से काम चला लो
        if (err.code === 1 || !pts.length) {
          if (done) return;
          done = true;
          if (watchId != null) navigator.geolocation.clearWatch(watchId);
          clearTimeout(timer);
          reject(new Error(ERR[err.code] || err.message || ERR[2]));
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: maxMs }
    );
    timer = setTimeout(finish, maxMs);
    onProgress?.('📡 GPS पकड़ रहे हैं… (कुछ सेकंड रुकें)');
  });
}

/** ±मीटर के हिसाब से छोटा हिंदी संकेत */
export function accuracyHint(acc) {
  if (acc <= 15) return '✅ बहुत सटीक';
  if (acc <= 35) return '👍 ठीक';
  if (acc <= 100) return '⚠️ कमज़ोर — खुली जगह पर बेहतर';
  return '❌ बहुत कमज़ोर — "Precise location" चालू करें';
}

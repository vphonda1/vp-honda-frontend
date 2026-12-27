// ════════════════════════════════════════════════════════════════════════════
// utils/itrYear.js — 📘 साल का हिसाब ITR के लिए: लाभ-हानि, turnover, stock, बैंक, और CA को देने वाली PDF / Excel 🆕
// ════════════════════════════════════════════════════════════════════════════
// ITR एक PAN का एक ही भरता है: VP Honda + MD Automobile + फ़ाइनेंस का ब्याज + बाक़ी आमदनी, सब साथ.
//   build(d)       d = GET /api/ca-report/year.  parts / सर्विस की बिक्री GST रिपोर्ट वाले ही हिसाब से (utils/gstReport.js), ताकि return और ITR में एक रक़म रहे
//   yearPdf / yearXlsx   CA के लिए   ·   saalXlsx / readSaal   दोनों ऐप के बीच की file (⚠️ रूप न बदलें, MD ऐप इसी को पढ़ता-बनाता है)
// सारी रक़म बिना GST. टैक्स यहाँ नहीं निकालते: वह CA का काम है.
// ════════════════════════════════════════════════════════════════════════════
import { SHOP, PDF_CSS, build as gstBuild, dmy, pdfTable } from './gstReport';
import { htmlToPdf } from './domPdf';
import { makeXlsx, xlDate } from './xlsxMake';

const n0 = v => Number(v) || 0, r2 = n => Math.round(n0(n) * 100) / 100, sum = (l, f) => r2(l.reduce((s, x) => s + n0(f(x)), 0)), p2 = v => String(v).padStart(2, '0');
export const rs = n => `${n < 0 ? '−' : ''}₹${Math.abs(n0(n)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const ME = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], mon = k => `${ME[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
/** 2026 → वित्तीय साल 2026-27 और उसकी ITR की तारीख़ें */
export function yearOf(fy) { const l = `${fy}-${p2((fy + 1) % 100)}`; return { fy, l, from: `${fy}-04-01`, to: `${fy + 1}-03-31`, file: `FY_${l}`, law: fy >= 2026 ? `Tax Year ${l}` : `AY ${fy + 1}-${p2((fy + 2) % 100)}`, due: `${fy + 1}-08-31`, late: `${fy + 1}-12-31`, audit: `${fy + 1}-10-31` }; }
export const fyNow = t => (+t.slice(5, 7) >= 4 ? +t.slice(0, 4) : +t.slice(0, 4) - 1);
/** पन्ना खुलते ही कौन सा साल: अप्रैल से अगस्त तक पिछला (उसी की ITR भरनी है), फिर चल रहा साल */
export const firstFy = t => (+t.slice(5, 7) >= 4 && +t.slice(5, 7) <= 8 ? fyNow(t) - 1 : fyNow(t));
/** ITR की हालत आज की तारीख़ से */
export function deadline(y, today) {
  if (today <= y.to) return { lv: 'info', t: `${y.l} की ITR ${dmy(y.due)} तक भरनी है`, x: `साल ${dmy(y.to)} को पूरा होगा, उसके बाद भरी जाती है। audit लगे तो ${dmy(y.audit)} तक।` };
  if (today <= y.due) return { lv: 'amber', t: `${y.l} की ITR भरने की आख़िरी तारीख़ ${dmy(y.due)} है`, x: `audit लगे तो ${dmy(y.audit)}। यह रिपोर्ट CA को अभी भेज दें।` };
  if (today <= y.late) return { lv: 'red', t: `${y.l} की ITR न भरी हो तो ${dmy(y.late)} आख़िरी मौक़ा है`, x: `असली तारीख़ ${dmy(y.due)} थी। देर से भरने पर ₹1,000 या ₹5,000 फ़ीस और बाक़ी टैक्स पर ब्याज लगता है, और घाटा अगले साल में नहीं ले जा सकते। भर चुके हों तो कुछ नहीं करना।` };
  return { lv: 'info', t: `${y.l} की ITR का समय निकल चुका है`, x: 'भर दी थी तो यह सिर्फ़ रिकॉर्ड के लिए है। न भरी हो तो CA से "updated return" के बारे में पूछें।' };
}

/** CA को यह सब चाहिए. app = ऐप ख़ुद देता है, own = आपको देना है */
export const NEED = [
  ['bank', 'सारे बैंक खातों का स्टेटमेंट, 1 अप्रैल से 31 मार्च', 'दुकान का, अपना बचत खाता, और UPI जिस खाते में आता है। यही सबसे ज़रूरी है।'],
  ['ais', 'AIS, TIS और Form 26AS', 'income tax की site पर आपके PAN में। CA ख़ुद भी निकाल लेते हैं। इसमें सरकार को पता आपकी सारी कमाई और कटा TDS होता है।'],
  ['gst', 'चारों तिमाही की GSTR-1 और GSTR-3B', 'ITR की बिक्री और GST की बिक्री मिलनी चाहिए।'],
  ['stock', '31 मार्च को गिना हुआ stock', 'parts, accessories, गाड़ियाँ। parts, accessories की रक़म ऊपर "4" में भी भरें।'],
  ['cash', '31 मार्च को गल्ले में नक़द', 'ऊपर "4" में भी भरें।'],
  ['surana', 'सुराना का साल का ledger', 'और commission या incentive पर TDS कटा हो तो उसकी पर्ची (Form 16A)।'],
  ['payout', 'finance और बीमा कंपनी से मिले payout की पर्ची', 'कितना मिला, कितना TDS कटा।'],
  ['loan', 'लोन का स्टेटमेंट और ब्याज का certificate', 'दुकान, गाड़ी, मकान, जो भी चल रहा हो।'],
  ['asset', 'साल में ख़रीदे पक्के सामान के bill', 'tools, rack, camera, गाड़ी वग़ैरह। इन पर घिसावट (depreciation) की छूट मिलती है।'],
  ['other', 'दूसरी आमदनी के काग़ज़', 'पेंशन या वेतन का Form 16, FD और बचत खाते का ब्याज, किराया, खेती।'],
  ['save', 'छूट वाले काग़ज़', 'LIC, PPF, बच्चों की फ़ीस, health insurance, मकान का लोन। पुरानी tax व्यवस्था चुनने पर काम आते हैं।'],
  ['prop', 'ज़मीन, मकान, गाड़ी या share ख़रीदे-बेचे हों तो काग़ज़', 'न हो तो छोड़ दें।'],
  ['last', 'पिछले साल की ITR और balance sheet', 'शुरू का stock और बाक़ी रक़म उसी से मिलानी होती है।'],
];

const CAT = [['बिजली, पानी', /electric|bijli|बिजली|current|water|पानी|meter/i], ['Internet, मोबाइल', /internet|wifi|recharge|mobile|jio|airtel/i], ['Petrol, आना-जाना', /petrol|diesel|पेट्रोल|bhada|भाड़ा|kiraya|transport|auto\b|travel/i], ['चाय, खाना', /\btea\b|chai|चाय|nashta|khana|food|lunch|sweet|mithai/i], ['छपाई, stationery, विज्ञापन', /print|bill\s*book|stationer|banner|flex|poster|advert|pamphlet|विज्ञापन/i], ['मरम्मत, सफ़ाई', /repair|mainten|clean|safai|मरम्मत|सफ़ाई/i], ['टैक्स, फ़ीस, licence', /\btax\b|licen|fees?\b|\bca\b|trade\s*cert|registration/i]];
export const catOf = n => (CAT.find(([, re]) => re.test(n)) || ['बाक़ी ख़र्च'])[0];

export function build(d) {
  const y = yearOf(d.fy), M = d.man || {}, G = gstBuild({ bills: d.bills, buys: d.buys, hsn: {} }, { k: `FY${d.fy}`, from: d.from, to: d.to, months: d.months, hi: y.l, en: `FY ${y.l}`, fq: y.law, file: y.file }, d.today), T = G.T, has = k => M[k] !== undefined && M[k] !== null && M[k] !== '';
  const val = b => (n0(b.gst) > 0 ? n0(b.taxable) : n0(b.total)), buyP = sum(d.buys.filter(b => b.kind !== 'acc'), val), buyA = sum(d.buys.filter(b => b.kind === 'acc'), val), itc = sum(d.buys, b => b.gst);
  const open = has('open') ? n0(M.open) : d.open.parts.v + d.open.acc, close = has('close') ? n0(M.close) : d.close.parts.v + d.close.acc, cogs = r2(open + buyP + buyA - close), v = d.veh, bk = r2(d.bikes.sale - (d.open.bikes.v + d.bikes.buy - d.close.bikes.v));
  const E = k => d.costs.filter(c => c.k === k), tot = l => sum(l, c => c.a), other = new Map(); for (const c of E('other')) { const k = catOf(c.n); other.set(k, r2((other.get(k) || 0) + c.a)); }
  const inc = [['Parts, oil, accessories और सर्विस की बिक्री', T.taxable, `${T.n} bill, बिना GST`], ['घटाएँ: उस माल की लागत', -cogs, `शुरू का stock ${rs(open)} + ख़रीद ${rs(buyP + buyA)} − बचा stock ${rs(close)}`]], vin = [['गाड़ी की बचत (margin)', r2(v.access + v.fit), `${v.n} गाड़ियाँ। साथ लगी accessories का ख़र्च ऊपर की लागत में है`], ['RTO से बचत', v.rto, ''], ['बीमा से बचत', v.ins, ''], ...(v.ew ? [['Extended Warranty से', v.ew, '']] : []), ...(d.bikes.n || d.bikes.nb ? [['पुरानी गाड़ियों से', bk, `${d.bikes.n} बिकीं (${rs(d.bikes.sale)}), ${d.bikes.nb} आईं (${rs(d.bikes.buy)})`]] : [])];
  const out = [['वेतन', tot(E('staff'))], ['दुकान का किराया', tot(E('rent'))], ['Gift', tot(E('gift'))], ...[...other].sort((a, b) => b[1] - a[1])].filter(x => x[1]);
  const gross1 = r2(T.taxable - cogs), gross2 = sum(vin, x => x[1]), exp = sum(out, x => x[1]), net = r2(gross1 + gross2 - exp), home = tot(E('home')), once = E('once');
  // turnover: गाड़ी की पूरी बिक्री गिनें या सिर्फ़ margin, यह CA तय करते हैं (गाड़ी का bill किसके नाम से है, इस पर)
  const pay = r2(v.rto + v.ins + v.ew), turn = { parts: T.taxable, bikes: d.bikes.sale, pay, veh: v.net, vehGross: v.price, margin: r2(v.access + v.fit) }; turn.low = r2(turn.parts + turn.bikes + turn.pay + turn.margin); turn.high = r2(turn.parts + turn.bikes + turn.pay + turn.veh);
  // ── MD Automobile, फ़ाइनेंस, बाक़ी ──
  const oy = d.docs.find(x => x.kind === 'oyear')?.data, md = oy ? { turn: n0(oy.turnover), profit: n0(oy.profit), src: 'file', oy } : has('mdTurn') || has('mdProfit') ? { turn: n0(M.mdTurn), profit: n0(M.mdProfit), src: 'हाथ से' } : null;
  const fin = has('fin') ? n0(M.fin) : oy && oy.finance !== undefined ? n0(oy.finance) : null;      // MD ऐप की file में "finance" अलग आता है (profit में नहीं), ताकि ब्याज दो बार न जुड़े
  const all = [{ l: 'VP Honda', turn: turn.high, profit: net }, ...(md ? [{ l: 'MD Automobile', turn: md.turn, profit: md.profit }] : []), ...(fin !== null ? [{ l: 'फ़ाइनेंस का ब्याज', turn: fin, profit: fin }] : []), ...(has('otherInc') ? [{ l: 'दूसरी आमदनी (पेंशन, ब्याज…)', turn: 0, profit: n0(M.otherInc) }] : [])], big = { turn: sum(all, x => x.turn), profit: sum(all, x => x.profit) };
  // ── बैंक ──
  const banks = d.docs.filter(x => x.kind === 'bank').map(x => ({ id: x.id, name: x.name, ...x.data })), accs = [...new Set(banks.map(b => b.acc || b.name))].map(a => { const l = banks.filter(b => (b.acc || b.name) === a).sort((p, q) => (p.from < q.from ? -1 : 1)), seen = new Set(l.flatMap(b => b.months.map(m => m.m))); return { a, l, cr: sum(l, b => b.cr), dr: sum(l, b => b.dr), cash: sum(l.flatMap(b => b.months), m => m.cash), open: l[0].open, close: l.at(-1).close, from: l[0].from, to: l.at(-1).to, gap: d.months.filter(m => !seen.has(m) && m <= d.end.slice(0, 7)), jump: l.some((b, i) => i && b.open !== null && l[i - 1].close !== null && Math.abs(b.open - l[i - 1].close) > 1), lap: l.some((b, i) => i && b.from <= l[i - 1].to), bad: l.reduce((s, b) => s + n0(b.bad), 0) }; });
  const X = { d, y, M, G, T, buyP, buyA, itc, open, close, cogs, inc, vin, out, gross1, gross2, exp, net, home, once, onceT: tot(once), homeL: E('home'), turn, md, all, big, banks, accs, tick: M.tick || {}, today: d.today, live: d.live, counted: { open: has('open'), close: has('close') } };
  X.pos = position(X); X.notes = notes(X); return X;
}

function position(X) {
  const { d, M } = X, bank = X.accs.filter(a => a.close !== null), has = k => M[k] !== undefined && M[k] !== null && M[k] !== '', when = d.live ? '' : ' (आज का)';
  return { have: [[X.counted.close ? 'Parts, accessories का stock (गिना हुआ)' : 'Parts, accessories का stock (हिसाब से, गिना नहीं)', X.close], [`नई गाड़ियाँ: ${d.close.cars.n}`, d.close.cars.v], ...(d.close.bikes.n ? [[`पुरानी गाड़ियाँ: ${d.close.bikes.n}`, d.close.bikes.v]] : []), [`ग्राहकों से लेना: ${d.due.n} लोग${when}`, d.due.v], ...bank.map(a => [`बैंक ${/^\d{4}$/.test(a.a) ? `खाता …${a.a}` : a.a}, ${dmy(a.to)} को`, a.close]), ...(has('cash') ? [['गल्ले में नक़द', n0(M.cash)]] : [])], owe: [...d.owe.map(o => [o.l + when, o.v]), ...(has('loan') ? [['लोन बाक़ी', n0(M.loan)]] : [])] };
}

function notes(X) {
  const { d, y, T, turn, G } = X, N = [], put = (lv, t, x, ca = true) => N.push({ lv, t, x, ca }), some = (l, n = 6) => l.slice(0, n).join(', ') + (l.length > n ? ` और ${l.length - n}` : '');
  if (d.live) put('amber', 'साल अभी चल रहा है', `यह ${dmy(d.today)} तक का है। आख़िरी रिपोर्ट ${dmy(y.to)} के बाद बनाएँ। अभी यह देखने के काम की है कि मुनाफ़ा कितना बन रहा है, ताकि advance tax (15 मार्च तक) CA से पूछ सकें।`, false);
  const cr = 1e7, all = X.big.turn; if (all >= cr * 0.8) put(all > cr ? 'red' : 'amber', all > cr ? `कुल बिक्री ₹1 करोड़ से ऊपर: ${rs(all)}` : `कुल बिक्री ₹1 करोड़ के पास: ${rs(all)}`, `इसमें गाड़ियाँ ${rs(turn.veh)} (GST घटाकर) की पूरी बिक्री मानकर गिनी हैं${X.md ? ' और MD Automobile भी' : ', MD Automobile अभी नहीं जुड़ा'}। ₹1 करोड़ से ऊपर tax audit लग सकता है। नक़द में लेना और देना दोनों 5% से कम हों तो सीमा ₹10 करोड़ है। audit लगेगा या नहीं, CA तय करें।`);
  put('amber', 'गाड़ी की पूरी बिक्री गिनें या सिर्फ़ margin?', `${d.veh.n} गाड़ियाँ, ex-showroom ${rs(turn.vehGross)}। margin ${rs(turn.margin)}। गाड़ी का bill किसके GSTIN से कटा और सुराना ने किसके नाम bill दिया, इसी से तय होगा।${d.vehBills.n ? ` ऐप में V P HONDA के नाम से ${d.vehBills.n} गाड़ी के Tax Invoice हैं, कुल ${rs(d.vehBills.total)}, और ये GST return वाली रिपोर्ट में नहीं भेजे गए।` : ''} CA से दोनों बातें (GST और ITR) एक साथ साफ़ करें।`);
  if (turn.pay > 0) put('amber', `RTO, बीमा, EW की बचत ${rs(turn.pay)}`, 'commission वाली कमाई पर ITR-4 (बिना खाता-बही वाला आसान तरीक़ा) नहीं चलता, और इस पर GST भी लग सकता है। CA से पूछें कि ITR-3 भरनी है या ITR-4।');
  if (X.md?.oy?.finance && X.M.fin !== undefined && X.M.fin !== null) put('amber', 'फ़ाइनेंस का ब्याज दो जगह से आया', `MD ऐप की file में ${rs(X.md.oy.finance)}, और आपने हाथ से ${rs(X.M.fin)} लिखा है। हाथ वाला ही गिना है। दोनों एक ही हों तो ठीक, अलग-अलग हों तो जोड़कर लिखें।`, false);
  if (!X.md) put('red', 'MD Automobile का हिसाब नहीं जुड़ा', 'PAN एक है, इसलिए ITR भी एक ही भरती है। MD ऐप की साल वाली file डालें या बिक्री और मुनाफ़ा हाथ से लिखें।', false);
  if (!X.accs.length) put('red', 'बैंक स्टेटमेंट नहीं डाला', 'सारे खातों का 1 अप्रैल से 31 मार्च का स्टेटमेंट CA को देना ही होता है।', false);
  for (const a of X.accs) { const n = /^\d{4}$/.test(a.a) ? `खाता …${a.a}` : a.a; if (a.gap.length) put('red', `${n}: ${a.gap.length} महीने का स्टेटमेंट नहीं है`, `${some(a.gap.map(mon), 12)}। इन महीनों में लेन-देन हुआ ही न हो तो ठीक है।`, false); if (a.lap) put('red', `${n}: दो file एक ही समय की हैं`, 'जमा और निकासी दो बार जुड़ रही है। एक file हटाएँ।', false); if (a.bad) put('amber', `${n}: ${a.bad} जगह बाक़ी रक़म का जोड़ नहीं मिला`, 'file में कोई पंक्ति छूटी या ग़लत पढ़ी गई हो सकती है। बैंक की Excel डालकर देखें।', false); if (a.jump) put('amber', `${n}: बीच का स्टेटमेंट छूटा लगता है`, 'एक file की आख़िरी बाक़ी रक़म अगली file की शुरू वाली रक़म से नहीं मिलती।', false); }
  const cash = sum(X.accs, a => a.cash); if (cash > 0) put('info', `बैंक में नक़द जमा ${rs(cash)}`, 'चालू खाते में साल में ₹50 लाख और बचत खाते में ₹10 लाख से ऊपर नक़द जमा की ख़बर बैंक income tax विभाग को देता है। यह बिक्री से मेल खाना चाहिए।');
  if (!X.counted.close) put('amber', 'साल के अंत का stock गिना हुआ नहीं है', `हिसाब से ${rs(X.close)} निकला है। ${dmy(y.to)} को parts और accessories गिनकर दाम भरें। stock ज़्यादा तो मुनाफ़ा ज़्यादा, कम तो कम।`);
  if (d.noSummary.length) put('red', `${d.noSummary.length} महीने की कमाई ऐप में नहीं है`, `${some(d.noSummary.map(mon), 12)}। नई Veh_Details Excel इंपोर्ट केंद्र में डालें।`, false);
  const xl = d.veh.xl, b = r2(T.taxable + T.cgst + T.sgst); if (xl > 1000 && Math.abs(xl - b) > xl * 0.1) put('amber', `सर्विस: Excel की Summary ${rs(xl)}, bill का जोड़ ${rs(b)}`, 'Summary सर्विस के महीने से गिनती है, bill अपनी तारीख़ से, इसलिए थोड़ा फ़र्क़ रहता है। ज़्यादा फ़र्क़ हो तो कुछ सर्विस के bill नहीं बने। यहाँ bill वाली रक़म ली है, जो GST में गई।');
  const bx = sum(d.buys, b => b.total), px = d.veh.xlBuy; if (px > 1000 && Math.abs(px - bx) > px * 0.1) put('amber', `ख़रीद: Excel की Summary ${rs(px)}, ऐप की सूची ${rs(bx)}`, 'Parts और accessories की ख़रीद दोनों जगह एक जैसी होनी चाहिए (GST समेत)। Excel की Parts, RAJ, Akash, AcS_SUR, AcS SAHU sheet पूरी हैं, यह देख लें। यहाँ सूची वाली रक़म ली है।');
  if (d.undated || G.bills.length < d.bills.length) put('red', `${d.undated + d.bills.length - G.bills.length} bill जोड़ में नहीं आए`, 'इन पर तारीख़ या असली नंबर नहीं है। "सारे bill" में ठीक करें।', false);
  if (X.itc > 0) put('info', `ख़रीद पर दिया GST ${rs(X.itc)} ख़र्च में नहीं गिना`, 'यह GST return में वापस (ITC) मिलता है। जो वापस न मिला हो वह ख़र्च में जुड़ेगा।');
  if (X.onceT > 0) put('amber', `पक्का सामान ${rs(X.onceT)}, ख़र्च में नहीं गिना`, `${some(X.once.map(c => c.n), 6)}। इन पर हर साल घिसावट (depreciation) कटती है। दर CA लगाएँगे।`);
  if (X.home > 0) put('info', `घर का ख़र्च ${rs(X.home)}, दुकान के ख़र्च में नहीं गिना`, 'ITR में यह दुकान का ख़र्च नहीं माना जाता।');
  const big = d.costs.filter(c => c.a > 10000 && !c.sum && !['home'].includes(c.k)); if (big.length) put('amber', `₹10,000 से बड़े ${big.length} ख़र्च, कुल ${rs(sum(big, c => c.a))}`, `एक दिन में एक आदमी को ₹10,000 से ज़्यादा नक़द दिया हो तो वह ख़र्च ITR में नहीं माना जाता। बैंक या UPI से दिया हो तो ठीक है। Excel की Expenses sheet में इनके आगे "cash or bank?" लिखा है।`);
  if (d.cash2.length) put('red', `₹2 लाख या ज़्यादा नक़द एक दिन में: ${some(d.cash2.map(c => `${c.n} (${dmy(c.d)})`), 4)}`, 'एक आदमी से एक दिन में ₹2 लाख या ज़्यादा नक़द लेना मना है। CA को बताएँ।');
  if (d.miss.length) put('amber', 'कुछ आँकड़े अभी नहीं आए', `${d.miss.join(', ')}। पन्ना दोबारा खोलें।`, false);
  const rank = { red: 0, amber: 1, info: 2 }; return N.map((x, i) => [x, i]).sort((a, c) => rank[a[0].lv] - rank[c[0].lv] || a[1] - c[1]).map(x => x[0]);
}

// ── 📄 PDF ───────────────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n2 = v => (v < 0 ? `(${Math.abs(r2(v)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})` : r2(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export function yearHtml(X) {
  const { d, y, T, turn } = X, row = ([l, v, s]) => [`${esc(l)}${s ? `<br><span style="color:#64748b;font-size:10.5px">${esc(s)}</span>` : ''}`, n2(v)], two = [70, 30], H = [['विवरण'], ['रक़म (₹)', 'r']];
  return `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>${name(X, 'Hisaab')}</title><style>${PDF_CSS}</style></head><body><div class="pg"><h1>${SHOP.name}</h1><div class="sub">${SHOP.addr} &nbsp;|&nbsp; GSTIN: <b>${SHOP.gstin}</b> &nbsp;|&nbsp; PAN: <b>${SHOP.gstin.slice(2, 12)}</b></div>
<h2 style="font-size:15px;margin-top:10px">साल का हिसाब, ITR के लिए: ${y.l} (${y.law})</h2><div class="sub">${dmy(y.from)} से ${dmy(d.end)}${d.live ? ' &nbsp;|&nbsp; <b style="color:#b91c1c">PROVISIONAL (साल पूरा नहीं हुआ)</b>' : ''} &nbsp;|&nbsp; सारी रक़म बिना GST &nbsp;|&nbsp; audited नहीं</div>
<table class="big" style="margin-top:8px"><tr><td>Parts, सर्विस की बिक्री<br><b>Rs ${n2(T.taxable)}</b></td><td>कुल कमाई (Gross)<br><b>Rs ${n2(X.gross1 + X.gross2)}</b></td><td>ख़र्च<br><b>Rs ${n2(X.exp)}</b></td><td>${X.net < 0 ? 'घाटा' : 'मुनाफ़ा'}<br><b>Rs ${n2(Math.abs(X.net))}</b></td></tr></table>
<h2>1. Trading Account: Parts &amp; Service</h2>${pdfTable(two, H, X.inc.map(row), ['Gross Profit (Parts, Service)', n2(X.gross1)])}
<h2>2. Vehicles, RTO, Insurance</h2>${pdfTable(two, H, X.vin.map(row), ['जोड़', n2(X.gross2)])}
<h2>3. Expenses</h2>${pdfTable(two, H, X.out.map(row), ['कुल ख़र्च', n2(X.exp)])}
<table class="big"><tr><td>Net Profit = ${n2(X.gross1)} + ${n2(X.gross2)} − ${n2(X.exp)}<br><b>Rs ${n2(X.net)}</b></td></tr></table>
<h2>4. Turnover</h2>${pdfTable([40, 30, 30], [['क्या'], ['गाड़ी की पूरी बिक्री मानें', 'r'], ['सिर्फ़ margin मानें', 'r']], [['Parts, oil, accessories, सर्विस', n2(turn.parts), n2(turn.parts)], [`गाड़ियाँ (${d.veh.n}), GST घटाकर`, n2(turn.veh), n2(turn.margin)], ['RTO, बीमा, EW', n2(turn.pay), n2(turn.pay)], ['पुरानी गाड़ियाँ', n2(turn.bikes), n2(turn.bikes)]], ['कुल', n2(turn.high), n2(turn.low)])}
<h2>5. एक PAN, एक ITR: सब जोड़कर</h2>${pdfTable([44, 28, 28], [['धंधा'], ['बिक्री', 'r'], ['मुनाफ़ा', 'r']], X.all.map(a => [esc(a.l), a.turn ? n2(a.turn) : '', n2(a.profit)]), ['कुल', n2(X.big.turn), n2(X.big.profit)])}${X.md ? '' : '<div class="sub bad">MD Automobile का हिसाब इसमें अभी नहीं जुड़ा है।</div>'}
<h2>6. ${dmy(d.end)} को क्या है, क्या देना है</h2>${pdfTable(two, [['पास में / लेना है'], ['रक़म (₹)', 'r']], X.pos.have.map(row), ['जोड़', n2(sum(X.pos.have, x => x[1]))])}${X.pos.owe.length ? pdfTable(two, [['देना है'], ['रक़म (₹)', 'r']], X.pos.owe.map(row), ['जोड़', n2(sum(X.pos.owe, x => x[1]))]) : ''}
${X.accs.length ? `<h2>7. बैंक</h2>${pdfTable([22, 24, 18, 18, 18], [['खाता'], ['कब से कब तक', 'c'], ['जमा', 'r'], ['निकासी', 'r'], ['उसमें नक़द जमा', 'r']], X.accs.map(a => [/^\d{4}$/.test(a.a) ? `…${a.a}` : esc(a.a), `${dmy(a.from)} से ${dmy(a.to)}`, n2(a.cr), n2(a.dr), n2(a.cash)]))}` : ''}
<h2 class="cut">महीने-वार</h2>${pdfTable([14, 10, 19, 19, 19, 19], [['Month'], ['गाड़ी', 'c'], ['Parts, सर्विस', 'r'], ['गाड़ी margin', 'r'], ['RTO, बीमा, EW', 'r'], ['ख़र्च', 'r']], monthRows(X).map(m => [mon(m.m), m.veh, ...[m.sale, m.mar, m.pay, m.exp].map(n2)]))}
<h2>CA साहब कृपया देख लें</h2><table class="nt"><colgroup><col style="width:4%"><col style="width:96%"></colgroup>${X.notes.filter(n => n.ca).map((n, i) => `<tr><td>${i + 1}.</td><td><b>${esc(n.t)}</b><br>${esc(n.x)}</td></tr>`).join('')}</table>
</div></body></html>`;
}
export const monthRows = X => X.d.months.map(m => { const b = X.d.byM.find(x => x.m === m) || {}, g = X.G.months.find(x => x.m === m) || {}; return { m, veh: n0(b.veh), price: n0(b.price), sale: n0(g.taxable), gst: r2(n0(g.cgst) + n0(g.sgst)), mar: n0(b.access), pay: r2(n0(b.rto) + n0(b.ins) + n0(b.ew)), exp: sum(X.d.costs.filter(c => c.m === m && !['home', 'once'].includes(c.k)), c => c.a) }; });
const name = (X, w) => `VP_Honda_ITR_${w}_${X.y.file}${X.live ? `_${dmy(X.today)}_tak` : ''}`, XL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export async function yearPdf(X) { const n = name(X, 'Hisaab'); return new File([await htmlToPdf(yearHtml(X), n, { foot: `V P HONDA   |   ITR ${X.y.law}   |   unaudited` })], `${n}.pdf`, { type: 'application/pdf' }); }

// ── 📗 Excel ─────────────────────────────────────────────────────────────────
export async function yearXlsx(X) {
  const { d, y, T, turn } = X, h = l => Object.assign(l.map(v => ({ v, s: 'head' })), { h: 28 }), i = v => ({ v, s: 'int' }), b = v => ({ v, s: 'bold' }), t = v => ({ v, s: 'total' }), c = v => ({ v, s: 'center' }), D = x => (/^\d{4}-\d\d-\d\d$/.test(x || '') ? { v: xlDate(x), s: 'date' } : c(x || '')), f = (F, v, s = 'money') => ({ f: F, v: r2(v), s });
  const top = x => [[{ v: `${SHOP.name}  (PAN ${SHOP.gstin.slice(2, 12)}, GSTIN ${SHOP.gstin})`, s: 'title' }], [{ v: `${x}  |  ${y.l} (${y.law})${d.live ? `  |  PROVISIONAL, up to ${dmy(d.today)}` : ''}  |  Amounts without GST  |  Unaudited`, s: 'sub' }], []];
  const P = [...top('Profit and Loss')], add = (l, v, n = '') => { P.push([l, typeof v === 'object' ? v : r2(v), n]); return P.length; };
  P.push(h(['Trading: Parts and Service', 'Amount', 'Note'])); const s1 = add('Sales (without GST)', T.taxable, `${T.n} invoices`), o1 = add('Less: Opening stock', -X.open, X.counted.open ? 'Counted' : 'Calculated, not counted'); add('Less: Purchases, parts', -X.buyP, 'Taxable value where GST is shown'); add('Less: Purchases, accessories', -X.buyA, ''); const c1 = add('Add: Closing stock', X.close, X.counted.close ? 'Counted' : 'Calculated, not counted'); P.push([t('Gross profit, parts and service'), f(`SUM(B${s1}:B${c1})`, X.gross1, 'total'), t('')], []); const g1 = P.length - 1;
  P.push(h(['Vehicles, RTO, Insurance', 'Amount', 'Note'])); const v0 = P.length + 1; for (const [l, v, n] of X.vin) add(l, v, n); P.push([t('Total'), f(`SUM(B${v0}:B${P.length})`, X.gross2, 'total'), t('')], []); const g2 = P.length - 1;
  P.push(h(['Expenses', 'Amount', 'Note'])); const e0 = P.length + 1; for (const [l, v] of X.out) add(l, v); if (!X.out.length) add('None', 0); P.push([t('Total expenses'), f(`SUM(B${e0}:B${P.length})`, X.exp, 'total'), t('')], []); const g3 = P.length - 1;
  P.push([t('NET PROFIT'), f(`B${g1}+B${g2}-B${g3}`, X.net, 'total'), t('Before depreciation and tax')], []); const np = P.length - 1;
  P.push(h(['Not included above', 'Amount', 'Note'])); add('Home expenses (drawings)', X.home, 'Not a business expense'); add('Assets bought', X.onceT, 'For depreciation, see sheet Assets and Home'); add('GST paid on purchases (ITC)', X.itc, 'Claimed in GST return'); void o1;
  const W = [...top('Turnover and combined income'), h(['Turnover', 'If full vehicle sale is counted', 'If only margin is counted'])], w0 = W.length + 1; W.push(['Parts, oil, accessories, service', turn.parts, turn.parts], [`New vehicles: ${d.veh.n} (ex-showroom ${rs(turn.vehGross)} with GST)`, turn.veh, turn.margin], ['RTO, insurance, EW', turn.pay, turn.pay], ['Old vehicles sold', turn.bikes, turn.bikes]); W.push([t('Total'), f(`SUM(B${w0}:B${W.length})`, turn.high, 'total'), f(`SUM(C${w0}:C${W.length})`, turn.low, 'total')], []);
  W.push(h(['One PAN, one ITR', 'Turnover', 'Profit'])); const a0 = W.length + 1; for (const a of X.all) W.push([a.l, a.l === 'VP Honda' ? f(`B${w0 + 4}`, a.turn) : a.turn, a.l === 'VP Honda' ? f(`'Profit and Loss'!B${np}`, a.profit) : a.profit]); W.push([t('Total'), f(`SUM(B${a0}:B${W.length})`, X.big.turn, 'total'), f(`SUM(C${a0}:C${W.length})`, X.big.profit, 'total')], []); if (!X.md) W.push([{ v: 'MD Automobile is NOT added yet.', s: 'sub' }], []);
  W.push(h([`Position on ${dmy(d.end)}`, 'Amount', ''])); for (const [l, v] of X.pos.have) W.push([l, v]); W.push([], h(['To pay', 'Amount', ''])); for (const [l, v] of X.pos.owe) W.push([l, v]);
  const mr = monthRows(X), MR = [...top('Month-wise'), h(['Month', 'Vehicles', 'Ex-showroom value', 'Parts, service sale', 'GST on it', 'Vehicle margin', 'RTO, insurance, EW', 'Expenses']), ...mr.map(m => [mon(m.m), i(m.veh), m.price, m.sale, m.gst, m.mar, m.pay, m.exp])]; MR.push([t('Total'), ...['B', 'C', 'D', 'E', 'F', 'G', 'H'].map((k, n) => f(`SUM(${k}5:${k}${4 + mr.length})`, sum(mr, m => [m.veh, m.price, m.sale, m.gst, m.mar, m.pay, m.exp][n]), 'total'))]);
  const LB = { staff: 'Salary', rent: 'Shop rent', gift: 'Gift', other: 'Other' }, ex = d.costs.filter(x => LB[x.k]), hb = [...X.once.map(x => ({ ...x, g: 'Asset' })), ...X.homeL.map(x => ({ ...x, g: 'Home' }))], S = X.G.bills, sr = 4 + S.length, br = 4 + d.buys.length;
  const list = (title, l, more) => [...top(title), h(['Date / Month', 'Particulars', 'Group', 'Amount', more]), ...l.map(x => [D(x.d), x.n, x.g || (x.k === 'other' ? catOf(x.n) : LB[x.k]), x.a, x.a > 10000 && !x.sum && x.g !== 'Home' ? { v: 'Above 10,000: cash or bank?', s: 'bold' } : '']), [t('Total'), t(''), t(''), f(`SUM(D5:D${Math.max(5, 4 + l.length)})`, sum(l, x => x.a), 'total'), t('')]];
  return new File([await makeXlsx([
    { name: 'Profit and Loss', cols: [46, 18, 60], rows: P }, { name: 'Turnover and Position', cols: [58, 26, 24], rows: W }, { name: 'Month-wise', wide: true, freeze: 4, cols: [12, 10, 17, 17, 13, 15, 18, 14], rows: MR },
    { name: 'Sales Register', wide: true, freeze: 4, cols: [11, 12, 28, 15, 15, 11, 11, 13], rows: [...top('Parts and Service Invoices'), h(['Invoice No', 'Date', 'Customer', 'Vehicle No', 'Taxable Value', 'CGST', 'SGST', 'Invoice Value']), ...S.map(x => [/^\d+$/.test(x.no) ? i(+x.no) : c(x.no), D(x.day), x.name, x.reg, x.taxable, x.cgst, x.sgst, x.total]), [t('Total'), t(''), t(`${T.n} invoices`), t(''), ...['E', 'F', 'G', 'H'].map((k, n) => f(`SUM(${k}5:${k}${Math.max(5, sr)})`, [T.taxable, T.cgst, T.sgst, T.total][n], 'total'))]] },
    { name: 'Purchases', wide: true, freeze: 4, cols: [12, 26, 16, 13, 8, 15, 13, 15], rows: [...top('Purchases of Parts and Accessories'), h(['Date', 'Supplier', 'Bill No', 'Type', 'GST %', 'Taxable Value', 'GST', 'Total']), ...d.buys.map(p => [D(p.d), p.sup, p.bill, p.kind === 'acc' ? 'Accessories' : 'Parts', i(p.pct), r2(p.taxable), r2(p.gst), r2(p.total)]), [t('Total'), t(''), t(''), t(''), t(''), ...['F', 'G', 'H'].map((k, n) => f(`SUM(${k}5:${k}${Math.max(5, br)})`, sum(d.buys, p => [p.taxable, p.gst, p.total][n]), 'total'))]] },
    { name: 'Expenses', freeze: 4, cols: [13, 44, 26, 14, 30], rows: list('Shop expenses', ex, 'Check') }, { name: 'Assets and Home', freeze: 4, cols: [13, 44, 26, 14, 30], rows: list('Assets bought, and home expenses', hb, 'Check') },
    ...(X.accs.length ? [{ name: 'Bank', freeze: 4, cols: [18, 13, 16, 16, 16, 9, 18], rows: [...top('Bank statements, month-wise'), h(['Account', 'Month', 'Credit', 'Debit', 'Cash deposited', 'Entries', 'Month-end balance']), ...X.accs.flatMap(a => a.l.flatMap(z => z.months.map(m => [/^\d{4}$/.test(a.a) ? `Account ..${a.a}` : a.a, mon(m.m), m.cr, m.dr, m.cash, i(m.n), m.end === null ? '' : m.end]))), [], h(['Entries of 50,000 and above', 'Date', 'Credit', 'Debit', '', '', '']), ...X.banks.flatMap(z => z.big.map(x => [x.t, D(x.d), x.cr, x.dr]))] }] : []),
    { name: 'Dekh Lein', cols: [6, 56, 100], rows: [...top('CA साहब कृपया देख लें'), h(['#', 'बात', 'ब्योरा']), ...X.notes.filter(n => n.ca).map((n, k) => [c(k + 1), b(n.t), n.x])] },
  ])], `${name(X, 'Hisaab')}.xlsx`, { type: XL });
}

// ── 🔁 दोनों ऐप के बीच: sheet "Saal", खाने App | GSTIN | Year | Key | Particulars | Amount ──
export async function saalXlsx(X) {
  const rows = [['turnover', 'Turnover without GST', X.turn.high], ['profit', 'Net profit (unaudited)', X.net], ['sales', 'Parts and service sale', X.T.taxable], ['vehicles', 'Vehicles sold (count)', X.d.veh.n], ['purchase', 'Purchases', r2(X.buyP + X.buyA)], ['expenses', 'Shop expenses', X.exp], ['stock', 'Closing stock', X.close], ['assets', 'Assets bought', X.onceT], ['home', 'Home expenses', X.home]], n = `ITR_Saal_VP_Honda_${X.y.l}`;
  return new File([await makeXlsx([{ name: 'Saal', cols: [16, 19, 11, 13, 34, 16], rows: [['App', 'GSTIN', 'Year', 'Key', 'Particulars', 'Amount'].map(v => ({ v, s: 'head' })), ...rows.map(([k, l, a]) => ['VP Honda', SHOP.gstin, X.y.l, k, l, r2(a)])] }])], `${n}.xlsx`, { type: XL });
}
export async function readSaal(file) {
  const X = await import('xlsx'), say = m => Object.assign(new Error(m), { say: true }); let wb; try { wb = X.read(await file.arrayBuffer(), { type: 'array' }); } catch { throw say('यह file पढ़ी नहीं गई।'); }
  const s = wb.SheetNames.find(x => /^saal$/i.test(x.trim())); if (!s) throw say('इसमें "Saal" sheet नहीं है। MD Automobile ऐप की साल वाली file (ITR_Saal_MD_Automobile…) डालें।'); return parseSaal(X.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: '' }));
}
export function parseSaal(rows) {
  const say = m => Object.assign(new Error(m), { say: true }), H = (rows[0] || []).map(x => String(x).trim().toLowerCase()), at = k => H.indexOf(k), L = rows.slice(1).filter(r => r[at('key')]), app = String(L[0]?.[at('app')] || ''), yr = /^(20\d\d)-\d\d$/.exec(String(L[0]?.[at('year')] || '').trim()); if (at('key') < 0 || at('amount') < 0 || !yr) throw say('Saal sheet का रूप सही नहीं है।'); if (/vp\s*honda/i.test(app)) throw say('यह इसी ऐप की file है। MD Automobile ऐप से निकली file डालें।');
  const v = Object.fromEntries(L.map(r => [String(r[at('key')]).trim(), r2(String(r[at('amount')]).replace(/[₹,]/g, ''))])); if (v.turnover === undefined || v.profit === undefined) throw say('इस file में बिक्री या मुनाफ़ा नहीं है।'); return { fy: +yr[1], gstin: String(L[0][at('gstin')] || ''), data: { app, ...v, rows: L.map(r => [String(r[at('particulars')] || ''), r2(r[at('amount')])]) } };
}

export const letter = (X, ca) => `नमस्ते${ca ? ` ${ca} जी` : ''},\n\nV P HONDA (PAN ${SHOP.gstin.slice(2, 12)}) का ${X.y.l} (${X.y.law}) का साल का हिसाब ITR के लिए साथ में है।\n\nParts, सर्विस की बिक्री (बिना GST): ${rs(X.T.taxable)}\nगाड़ियाँ: ${X.d.veh.n}, ex-showroom ${rs(X.turn.vehGross)}\nकुल ख़र्च: ${rs(X.exp)}\nमुनाफ़ा (audit से पहले): ${rs(X.net)}\n${X.md ? `\nMD Automobile: बिक्री ${rs(X.md.turn)}, मुनाफ़ा ${rs(X.md.profit)}\n` : '\nMD Automobile का हिसाब अलग से भेज रहा हूँ, PAN एक ही है।\n'}${X.live ? `\nयह ${dmy(X.today)} तक का है, साल पूरा होने पर आख़िरी हिसाब भेजूँगा।\n` : ''}\nकृपया बताएँ: ITR-3 भरनी है या ITR-4, और tax audit लगेगा या नहीं। रिपोर्ट के आख़िर में देखने वाली बातें लिखी हैं।\n\nV P HONDA, भोपाल\n9713394738`;

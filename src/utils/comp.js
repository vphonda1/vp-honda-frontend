// ════════════════════════════════════════════════════════════════════════════
// utils/comp.js — 📑 साल का हिसाब उसी रूप में जिसमें CA "Computation of Total Income" बनाता है 🆕
// ════════════════════════════════════════════════════════════════════════════
//   compOf(X)      utils/itrYear.js build() से → आमदनी के पाँचों हिस्से, पेंशन, 44AD वाली table, खाते, ज़मीन
//   html(X, tbl)   CA की PDF का पहला पन्ना      ·   sheet(X, kit)  Excel की पहली sheet      ·   lands(M)  रजिस्ट्री (utils/docIn.js भरता है)
//   gap(X, D)      CA की भरी Computation में क्या-क्या नहीं दिखा: खाते, ज़मीन, धंधे, पेंशन देने वाले
// टैक्स यहाँ नहीं निकालते. जहाँ फ़ैसला CA का है वहाँ रक़म नहीं जोड़ते, साफ़ लिखते हैं.
// ════════════════════════════════════════════════════════════════════════════
import { SHOP, dmy } from './gstBase';

const n0 = v => Number(v) || 0, r2 = v => Math.round(n0(v) * 100) / 100, sum = (l, f) => r2(l.reduce((s, x) => s + n0(f(x)), 0)), STD = 75000, NAME = { sav: 'Saving', cur: 'Current', od: 'Overdraft' };
export const rs = n => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n0(n))).toLocaleString('en-IN')}`;
export const lands = M => Object.entries(M || {}).filter(([k, v]) => /^land_/.test(k) && v && typeof v === 'object').map(([k, v]) => { const price = n0(v.price), val = n0(v.val), duty = n0(v.duty), fee = n0(v.fee), more = Math.max(0, val - price); return { k, no: k.slice(5), d: v.d || '', price, val, duty, fee, cash: !!n0(v.cash), cost: r2(price + duty + fee), more, ask: more > Math.max(50000, price * 0.1) }; }).sort((a, b) => (a.d < b.d ? -1 : 1));

export function compOf(X) {
  const L = lands(X.M), sav = sum(X.accs.filter(a => a.type === 'sav'), a => a.intIn), other = n0(X.M.otherInc), pen = n0(X.pen), std = Math.min(pen, STD), once = sum(X.accs, a => a.retIn), B = X.own9 || {};
  const heads = [
    { k: 'sal', e: 'Income from Salary (Pension)', h: 'पेंशन, वेतन', v: pen ? r2(pen - std) : null, s: pen ? `Pension ${rs(pen)} less standard deduction ${rs(std)}` : 'As per Form 16' },
    { k: 'hp', e: 'Income from House Property', h: 'मकान से', v: 0, s: 'No rent received' },
    { k: 'biz', e: 'Income From Business or Profession', h: 'धंधे से', v: r2(X.big.profit), s: X.all.map(a => a.l.replace('फ़ाइनेंस का ब्याज', 'Finance interest').replace(' (पक्का नहीं)', '')).join(' + ') },
    { k: 'cg', e: 'Income from Capital Gains', h: 'शेयर, ज़मीन बेचने से', v: null, s: 'Broker statement, if shares were sold' },
    { k: 'oth', e: 'Income from Other Sources', h: 'बैंक ब्याज, दूसरी', v: r2(sav + other), s: `Savings interest ${rs(sav)}${other ? `, other ${rs(other)}` : ''}` },
  ];
  // एक ही खाता दो जगह न छपे: जुड़े हुए खाते, फिर वे स्टेटमेंट जो किसी खाते से नहीं जुड़े
  const acs = [...(B.acs || []).filter(a => a.no || a.l4 || X.accs.some(x => x.aid === a.id)).map(a => ({ n: a.n, bank: a.bank || '', ifsc: a.ifsc, br: a.br || '', no: a.no || (a.l4 ? `...${a.l4}` : ''), t: NAME[a.k] || a.k })), ...(B.loans || []).filter(l => l.k === 'od').map(l => ({ n: l.n, bank: '', ifsc: '', br: '', no: l.no || (l.l4 ? `...${l.l4}` : ''), t: 'Overdraft' })), ...X.accs.filter(a => !a.aid).map(a => ({ n: a.a, bank: a.bank, ifsc: a.ifsc, br: '', no: a.id, t: NAME[a.type] || '' }))];
  return { heads, gti: r2(heads.reduce((s, x) => s + n0(x.v), 0)), pen, std, sav, other, once, acs, lands: L, home: X.loans.filter(l => l.use === 'home' && l.k !== 'od'), biz: X.all.map(a => ({ l: a.l, t: a.turn, p: a.profit, r: a.turn ? r2(a.profit / a.turn * 100) : 0 })), real: X.accs.length ? X.bank.real : null, cash: X.accs.length ? sum(X.accs.filter(a => a.type !== 'loan'), a => (a.l || []).reduce((s, z) => s + (z.months || []).reduce((q, m) => q + n0(m.cash), 0), 0)) : null };
}

/** CA की भरी Computation (D.det) के सामने हमारे काग़ज़: क्या नहीं दिखा. हर बात { lv, t, x } */
export function gap(X, D) {
  const o = compOf(X), F = D?.F || {}, d = D?.det || null, N = [], put = (lv, t, x) => N.push({ lv, t, x }); if (!D) return N;
  if (F.biz !== undefined && F.turn !== undefined && X.big.turn > n0(F.turn) * 1.5 + 50000) put('red', `धंधे की बिक्री ${rs(F.turn)} दिखाई, ऐप में ${rs(X.big.turn)} है`, `${X.all.map(a => `${a.l} ${rs(a.turn)}`).join(', ')}, गाड़ियाँ पूरी क़ीमत पर गिनकर। गाड़ियों की सिर्फ़ बचत गिनें तो भी ${rs(X.big.turn - X.turn.high + X.turn.low)} बैठती है।${d?.nat ? ` CA ने काम "${d.nat.replace(/\s*-\s*\d+$/, '')}" लिखा है।` : ''}${d?.tds?.some(t => /194D|194H/.test(t.sec)) ? ` ${rs(n0(F.turn))} में सिर्फ़ वही commission गिना लगता है जिस पर TDS कटा (${d.tds.filter(t => /194D|194H/.test(t.sec)).map(t => t.n).join(', ')})।` : ''} दुकान की बिक्री ITR में क्यों नहीं है, CA से पूछें।`);
  if (d?.bn !== undefined && o.acs.length > d.bn) put('amber', `ITR में ${d.bn} बैंक खाता लिखा है, ऐप में ${o.acs.length} हैं`, `उस साल चालू रहे सारे खाते ITR में लिखने होते हैं (बंद पड़े खाते छोड़कर)। ऐप में: ${o.acs.map(a => a.n).join(', ')}। इनमें से जो उस साल खुले थे, CA को बताएँ।`);
  for (const l of o.lands) { put(l.ask ? 'red' : 'info', `${dmy(l.d)} को ज़मीन ख़रीदी: ${rs(l.price)}`, `${l.ask ? `सरकारी क़ीमत ${rs(l.val)} है, यानी ${rs(l.more)} ज़्यादा। इतना फ़र्क़ ख़रीदने वाले की आमदनी मान लिया जा सकता है (धारा 56(2)(x)); गाँव की खेती वाली ज़मीन पर यह आम तौर पर नहीं लगता। CA से पूछें कि यह ज़मीन किस तरह की है। ` : ''}stamp और fee ${rs(l.duty + l.fee)} मिलाकर कुल ${rs(l.cost)} लगे। काग़ज़ सँभालकर रखें: बेचते समय यही लागत गिनी जाएगी।${l.cash ? ' रजिस्ट्री में रक़म नक़द दी लिखी है। पैसा कहाँ से आया, उसका सबूत (बैंक से निकासी) साथ रखें।' : ''}`); }
  if (d?.cap?.n) put('info', `शेयर बेचने के ${d.cap.n} सौदे दिखाए, फ़ायदा ${rs(n0(F.cg))}`, `बिक्री ${rs(d.cap.sale)}, ख़रीद ${rs(d.cap.cost)}। Angel One जैसे broker के ऐप से "Tax P&L" उतारकर मिला लें।`);
  if (F.refund > 0) put('info', `${rs(F.refund)} वापस मिलने थे`, 'सेविंग खाते के स्टेटमेंट में "ITD TAX REFUND" देखें कि आ गए या नहीं।'); return N;
}

const n2 = v => (v < 0 ? '−' : '') + Math.abs(r2(v)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** 2024-25 → Previous year, Assessment year. 2026-27 से नए क़ानून में सिर्फ़ Tax Year */
const period = X => (X.d.fy >= 2026 ? [['Tax Year', X.y.l]] : [['Previous year', `${X.d.fy}-${X.d.fy + 1}`], ['Assessment Year', `${X.d.fy + 1}-${X.d.fy + 2}`]]);
export function html(X, tbl) {
  const o = compOf(X), R = (v, no = 'To be decided') => (v === null || v === undefined ? no : n2(v)), H = o.heads, kv = (a, b) => `<td style="border:0;padding:2px 6px;color:#475569">${a}</td><td style="border:0;padding:2px 6px"><b>${b}</b></td>`;
  return `<table style="margin-top:8px"><tr class="nb">${kv('Name', SHOP.legal)}${kv('Permanent Account No', SHOP.gstin.slice(2, 12))}</tr><tr class="nb">${kv('Trade name', SHOP.name)}${kv('GSTIN', SHOP.gstin)}</tr><tr class="nb">${kv('Status', 'Individual, Resident')}${kv(...(period(X)[1] || period(X)[0]))}</tr><tr class="nb">${kv('Business', 'Two-wheeler parts, service, dealership')}${period(X)[1] ? kv(...period(X)[0]) : kv('Mobile', SHOP.phone)}</tr></table>
<h2 style="font-size:15px;text-align:center;border-top:1.5px solid #111;border-bottom:1.5px solid #111;padding:4px 0;margin:10px 0 6px;color:#111">Computation of Total Income: draft from our books${X.d.live ? ' (year not closed)' : ''}</h2>
${tbl([44, 34, 22], [['Income Heads'], ['Basis'], ['Income (Rs)', 'r']], H.map(x => [`<b>${x.e}</b>`, esc(x.s), R(x.v, x.k === 'sal' ? 'Form 16 awaited' : 'To be decided')]), ['Gross Total Income (known heads)', '', n2(o.gti)])}
<div class="sub">Deductions under Chapter VI-A, depreciation, set-off and tax are to be worked out by CA. TDS: as per Form 26AS and AIS.</div>
<h2 class="cut">Income from Salary: Pension</h2>${tbl([46, 18, 18, 18], [['Name of employer'], ['Total', 'r'], ['Exempted', 'r'], ['Taxable', 'r']], [['Defence pension (SPARSH / CDA)', R(o.pen || null, 'Form 16 awaited'), 'As per Form 16', R(o.pen || null, '')], ['Standard Deduction', '', '', o.pen ? n2(-o.std) : '']], ['Total Taxable Salary', '', '', o.pen ? n2(o.pen - o.std) : ''])}
<h2 class="cut">Business: turnover and profit (44AD detail)</h2>${tbl([40, 20, 20, 20], [['Description'], ['Gross Turnover', 'r'], ['Actual Profit', 'r'], ['Profit %', 'r']], o.biz.map(a => [esc(a.l), n2(a.t), n2(a.p), a.t ? `${a.r.toFixed(2)}%` : '']), ['Total', n2(X.big.turn), n2(X.big.profit), X.big.turn ? `${(X.big.profit / X.big.turn * 100).toFixed(2)}%` : ''])}
<div class="sub">Vehicle sale counted in full here. If only margin is counted, total turnover is Rs ${n2(X.big.turn - X.turn.high + X.turn.low)}.${o.real !== null ? ` Bank statements show Rs ${n2(o.real)} of real receipts (own transfers, loans, pension and one-time receipts removed), and Rs ${n2(o.cash)} deposited in cash: for the banking / non-banking split.` : ' Bank statements are awaited for the banking / non-banking split.'}</div>
<h2 class="cut">Other Sources, Capital Gains, House Property</h2>${tbl([66, 34], [['Particulars'], ['Amount (Rs)', 'r']], [['Interest on savings accounts (from statements)', n2(o.sav)], ...(o.other ? [['Other income', n2(o.other)]] : []), ...(o.once ? [['One-time receipts in bank, not counted above (shares sold, insurance, retirement, tax refund)', n2(o.once)]] : []), ...o.home.map(l => [`Interest on ${esc(l.n)} (self-occupied house)`, n0(l.int) ? n2(l.int) : 'As per certificate'])])}
${o.lands.length ? `<h2 class="cut">Immovable property bought in the year</h2>${tbl([18, 16, 17, 17, 16, 16], [['Registry date'], ['Paid price', 'r'], ['Market value', 'r'], ['Difference', 'r'], ['Stamp, fee', 'r'], ['Total cost', 'r']], o.lands.map(l => [dmy(l.d), n2(l.price), n2(l.val), n2(l.more), n2(l.duty + l.fee), n2(l.cost)]))}${o.lands.some(l => l.ask) ? '<div class="sub">Market value is above the price paid: please check section 56(2)(x), and whether the land is rural agricultural land.</div>' : ''}` : ''}
<h2 class="cut">Details of Bank Accounts: ${o.acs.length}</h2>${o.acs.length ? tbl([7, 19, 34, 26, 14], [['Sr', 'c'], ['IFS Code'], ['Name, Branch'], ['Account No'], ['Type']], o.acs.map((a, i) => [i + 1, esc(a.ifsc || 'to be given'), `${esc(a.n)}${a.br ? `, ${esc(a.br)}` : ''}`, esc(a.no || 'to be given'), a.t])) : '<div class="sub">Not given yet.</div>'}`;
}
export function sheet(X, { top, h, b, t }) {
  const o = compOf(X), out = [...top('Computation of Total Income: draft from our books')], m = v => (v === null || v === undefined ? 'To be decided' : { v: r2(v), s: 'money' }), S = (a, z, v) => ({ f: `SUM(C${a}:C${z})`, v: r2(v), s: 'total' });
  out.push(h(['Income Heads', 'Basis', 'Income'])); const a = out.length + 1; for (const x of o.heads) out.push([b(x.e), x.s, m(x.v)]); out.push([t('Gross Total Income (known heads)'), t(''), S(a, out.length, o.gti)], []);
  out.push(h(['Business: turnover and profit', 'Turnover', 'Profit'])); const c = out.length + 1; for (const x of o.biz) out.push([x.l, m(x.t), m(x.p)]); out.push([t('Total'), { f: `SUM(B${c}:B${out.length})`, v: X.big.turn, s: 'total' }, S(c, out.length, X.big.profit)], []);
  out.push(h(['Other details', '', 'Amount']), ['Pension received', '', m(o.pen || null)], ['Standard deduction', 'As per new regime, please confirm', m(o.std)], ['Savings interest', 'From statements', m(o.sav)], ['One-time receipts in bank, not counted', 'Shares, insurance, retirement, refund', m(o.once)], ['Real receipts in bank', 'Own transfers, loans, pension removed', o.real === null ? 'Statements awaited' : m(o.real)], ['Cash deposited in bank', '', o.cash === null ? 'Statements awaited' : m(o.cash)], ...o.home.map(l => [`Interest on ${l.n}`, 'Self-occupied house', n0(l.int) ? m(l.int) : 'As per certificate']), []);
  if (o.lands.length) { out.push(h(['Property bought', 'Date', 'Amount'])); for (const l of o.lands) out.push([`Price paid${l.cash ? ' (deed says cash)' : ''}`, dmy(l.d), m(l.price)], ['Market value (guideline)', '', m(l.val)], ['Stamp duty and fee', '', m(l.duty + l.fee)], ['Difference: check section 56(2)(x)', '', m(l.more)]); out.push([]); }
  out.push(h(['Bank account', 'IFSC, branch', 'Account number and type'])); for (const x of o.acs) out.push([x.n, `${x.ifsc || 'to be given'}${x.br ? `, ${x.br}` : ''}`, `${x.no || 'to be given'}  (${x.t})`]);
  out.push([], [{ v: 'Draft for CA. Depreciation, deductions, set-off and tax are not worked out here. TDS as per Form 26AS.', s: 'sub' }]); return { name: 'Computation', cols: [46, 58, 34], rows: out };
}

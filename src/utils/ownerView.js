// ════════════════════════════════════════════════════════════════════════════
// utils/ownerView.js — 💼 "मेरा पूरा हिसाब" की पंक्तियाँ और टेबल: पेज और PDF, दोनों यहीं से बनते हैं (ताकि आँकड़े एक रहें) 🆕
// ════════════════════════════════════════════════════════════════════════════
const n0 = v => Number(v) || 0, sum = (l, f) => l.reduce((t, x) => t + n0(f(x)), 0);
export const rs = n => `${Math.round(n0(n)) < 0 ? '−' : ''}₹${Math.abs(Math.round(n0(n))).toLocaleString('en-IN')}`;
export const fyL = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
/** [चाबी, नाम, उस महीने का मुनाफ़ा (न हो तो null), बटन पर छोटा नाम] */
export const VIEWS = [['biz', 'सब मिलाकर', r => r.biz, 'सब मिलाकर'], ['vp', 'VP Honda', r => (r.vp ? r.vp.p : null), 'VP Honda'], ['md', 'MD Automobile', r => (r.md ? r.md.p : null), 'MD Auto'], ['fin', 'फ़ाइनेंस', r => (r.fin ? r.fin.p : null), 'फ़ाइनेंस']];
const SRC = { bank: 'बैंक स्टेटमेंट से', plan: 'किस्त में से ब्याज का हिस्सा', est: 'अंदाज़ा, स्टेटमेंट डालें तो असली आएगा' }, bits = l => l.filter(([, v]) => n0(v)).map(([t, v]) => `${t} ${rs(v)}`).join(', ');

/** एक महीने का पर्चा: { l, v, s:ब्योरा, big, tab }. v null = पता नहीं */
export function rowsOf(r) {
  const v = r.vp, a = r.md, f = r.fin, cut = [...r.emis, ...r.prins];
  return [
    { l: 'VP Honda', v: v ? v.p : null, s: v ? `${n0(v.veh)} गाड़ियाँ। कमाई ${rs(v.inc)}। घटे: ${bits([['वेतन, किराया', v.pay], ['ख़र्च', v.other], ['Gift', v.gift], ['बिके parts की लागत', v.used]]) || 'कुछ नहीं'}` : 'इस महीने की Excel नहीं आई' },
    { l: 'MD Automobile', v: a ? a.p : null, s: a ? [a.n !== null && `${a.n} गाड़ियाँ`, a.sale !== null && `बिक्री ${rs(a.sale)}`, a.src === 'hand' && 'हाथ से लिखा'].filter(Boolean).join(' · ') : '', tab: a ? '' : 'link' },
    { l: 'फ़ाइनेंस का ब्याज, फ़ीस', v: f ? f.p : null, s: f ? [f.emi !== null && `EMI आई ${rs(f.emi)}`, f.loss ? `डूबा ${rs(f.loss)}` : '', f.src === 'hand' && 'हाथ से लिखा', f.src === 'md' && 'MD ऐप से'].filter(Boolean).join(' · ') : '', tab: f ? '' : 'link' },
    ...r.ints.map(x => ({ l: x.id === 'chg' ? x.n : `${x.n} का ब्याज`, v: -x.v, s: SRC[x.src] })), ...(r.noted ? [{ l: 'Excel के ख़र्च में पहले से लिखा ब्याज', v: r.noted, s: 'दो बार न घटे, इसलिए वापस जोड़ा' }] : []),
    { l: r.biz !== null && r.biz < 0 ? 'धंधे का घाटा' : 'धंधे का मुनाफ़ा', v: r.biz, big: 1 },
    ...(r.pen ? [{ l: 'पेंशन', v: r.pen, s: r.penSrc === 'bank' ? 'बैंक स्टेटमेंट से' : '' }] : []), ...(r.home ? [{ l: 'घर का ख़र्च', v: -r.home, s: 'Excel के Home वाले कॉलम से' }] : []), ...cut.map(x => ({ l: x.n, v: -x.v })), ...(r.once ? [{ l: 'एक बार का सामान', v: -r.once, s: 'tiles, tools, rack जैसा, जो सालों चलेगा' }] : []),
    ...(r.pen || r.out ? [{ l: 'सब घटाकर बचा', v: r.left, big: 1 }] : []),
  ];
}
const MS = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'], mS = r => `${MS[+r.m.slice(5, 7) - 1]} ${r.m.slice(2, 4)}${r.live ? ' *' : ''}`, or = v => (v === null || v === undefined ? '—' : v);
/** टेबल के कॉलम: [नाम, (r) => क्या, मुख्य?] और नीचे का जोड़ */
export function colsOf(view, d) {
  const T = d.rows, cols = view === 'vp' ? [['महीना', mS], ['गाड़ी', r => or(r.vp?.veh)], ['कमाई', r => or(r.vp?.inc)], ['वेतन, किराया', r => (r.vp ? -r.vp.pay : '—')], ['ख़र्च', r => (r.vp ? -r.vp.other : '—')], ['Gift', r => (r.vp ? -r.vp.gift : '—')], ['Parts बिके', r => (r.vp ? -r.vp.used : '—')], ['मुनाफ़ा', r => or(r.vp?.p), 1]]
    : view === 'md' ? [['महीना', mS], ['गाड़ी', r => or(r.md?.n)], ['बिक्री', r => or(r.md?.sale)], ['मुनाफ़ा', r => or(r.md?.p), 1]]
      : view === 'fin' ? [['महीना', mS], ['EMI आई', r => or(r.fin?.emi)], ['ब्याज', r => or(r.fin?.int)], ['फ़ीस', r => or(r.fin?.fees)], ['नया दिया', r => or(r.fin?.given)], ['मुनाफ़ा', r => or(r.fin?.p), 1]]
        : [['महीना', mS], ['VP Honda', r => or(r.vp?.p)], ['MD Auto', r => or(r.md?.p)], ['फ़ाइनेंस', r => or(r.fin?.p)], ['ब्याज', r => (r.int ? -r.int : 0)], ['मुनाफ़ा', r => or(r.biz), 1], ['पेंशन', r => r.pen], ['घर, किस्त, सामान', r => (r.out ? -r.out : 0)], ['बचा', r => or(r.left)]];
  return { cols, foot: cols.map(([, f], i) => { if (!i) return 'कुल'; const l = T.map(f).filter(v => typeof v === 'number'); return l.length ? sum(l, v => v) : '—'; }) };
}

// ── 📆 हर महीने का स्टेटमेंट: कमाई − ख़र्च − ब्याज = मुनाफ़ा या घाटा ──
/** [चाबी, पूरा नाम, बटन पर नाम] */
export const SIDES = [['all', 'सब मिलाकर', 'सब मिलाकर'], ['vp', 'VP Honda', 'VP Honda'], ['md', 'MD Automobile', 'MD Automobile'], ['fin', 'फ़ाइनेंस', 'फ़ाइनेंस']];
/** VP Honda में धंधे के लोन और OD का ब्याज भी घटता है (टर्म लोन, दोनों OD इसी के खाते से चलते हैं), ताकि तीनों का जोड़ "सब मिलाकर" के बराबर रहे. in, out null = पता नहीं, सिर्फ़ नतीजा आया है */
export function monthOf(r, side) {
  const v = r.vp, a = r.md, f = r.fin, vo = v ? n0(v.pay) + n0(v.other) + n0(v.gift) + n0(v.used) : 0, none = { in: null, out: null, int: 0, p: null, bits: [] };
  const V = v || n0(r.int) ? { in: v ? n0(v.p) + vo : null, out: v ? vo : null, int: n0(r.int), p: v ? n0(v.p) - n0(r.int) : null, bits: v ? [['वेतन, किराया', n0(v.pay)], ['दूसरे ख़र्च', n0(v.other)], ['Gift', n0(v.gift)], ['बिके parts की लागत', n0(v.used)]] : [] } : none;
  const M = a ? { in: a.cost === null || a.cost === undefined ? null : n0(a.p) + n0(a.cost), out: a.cost ?? null, int: 0, p: n0(a.p), sale: a.sale, bits: a.cost ? [['MD Automobile का ख़र्च', n0(a.cost)]] : [] } : none, fo = f ? n0(f.cost) + n0(f.loss) : 0, N = f ? { in: n0(f.p) + fo, out: fo, int: 0, p: n0(f.p), bits: fo ? [['फ़ाइनेंस का ख़र्च, डूबा', fo]] : [] } : none;
  if (side !== 'all') return { m: r.m, live: r.live, ...{ vp: V, md: M, fin: N }[side] };
  const L = [V, M, N].filter(x => x.p !== null), s = k => sum(L, x => (x[k] === null ? (k === 'in' ? Math.max(0, x.p) : Math.max(0, -x.p)) : x[k])); return { m: r.m, live: r.live, in: L.length ? s('in') : null, out: L.length ? s('out') : null, int: n0(r.int), p: r.biz, bits: L.flatMap(x => x.bits) };
}
/** सारे महीनों का जोड़: कितने फ़ायदे में, कितने घाटे में */
export function totalOf(list) {
  const l = list.filter(x => x.p !== null), up = l.filter(x => x.p >= 0), down = l.filter(x => x.p < 0), cost = new Map(); for (const x of l) for (const [k, v] of x.bits) if (v) cost.set(k, (cost.get(k) || 0) + v); const int = sum(l, x => x.int); if (int) cost.set('लोन, OD का ब्याज', int);
  return { n: l.length, in: sum(l, x => x.in), out: sum(l, x => x.out), int, p: sum(l, x => x.p), up: { n: up.length, v: sum(up, x => x.p) }, down: { n: down.length, v: sum(down, x => x.p) }, cost: [...cost].sort((a, b) => b[1] - a[1]) };
}

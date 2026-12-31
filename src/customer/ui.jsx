// customer/ui.jsx — 📱 ग्राहक ऐप के छोटे हिस्से 🆕 (स्टाफ़ वाले ऐप से अलग, हल्का)
export const K = { red: '#c8102e', deep: '#8f0a20', ink: '#17202e', sub: '#5c6675', line: '#e3e6ec', bg: '#f4f5f8', ok: '#12734a', warn: '#a15c07', soft: '#fff7f7' };
export const CSS = `
*{box-sizing:border-box}html,body{margin:0;background:${K.bg}}#root{min-height:100vh}
.vc{font-family:"Noto Sans Devanagari","Nirmala UI",Mangal,system-ui,-apple-system,Roboto,sans-serif;color:${K.ink};font-size:16px;line-height:1.5;min-height:100vh;padding-bottom:calc(84px + env(safe-area-inset-bottom,0px))}
.vc button,.vc input,.vc select,.vc textarea{font:inherit;color:inherit}.vc a{color:${K.red}}
.vc .in{max-width:620px;margin:0 auto;padding:0 14px}
.vc .top{background:${K.red};color:#fff;padding:calc(10px + env(safe-area-inset-top,0px)) 0 10px;position:sticky;top:0;z-index:5}
.vc .c{background:#fff;border:1px solid ${K.line};border-radius:16px;padding:14px;margin:12px 0}
.vc .b{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid ${K.red};background:${K.red};color:#fff;border-radius:12px;padding:12px 16px;font-weight:700;cursor:pointer;text-decoration:none;min-height:46px}
.vc .b.w{background:#fff;color:${K.ink};border-color:${K.line}}.vc .b.f{width:100%}.vc .b:disabled{opacity:.55}
.vc .fld{width:100%;border:1.5px solid ${K.line};border-radius:12px;padding:12px;background:#fff;font-size:17px;margin-top:4px}
.vc .fld:focus,.vc button:focus-visible,.vc a:focus-visible{outline:3px solid #f3a6b1;outline-offset:1px}
.vc h1{font-size:22px;line-height:1.3;margin:0}.vc h2{font-size:17px;margin:0 0 8px}.vc p{margin:0 0 10px}.vc .s{color:${K.sub};font-size:14px}
.vc .tile{display:flex;flex-direction:column;align-items:flex-start;gap:4px;border:1px solid ${K.line};background:#fff;border-radius:14px;padding:12px;text-align:left;font-weight:700;cursor:pointer;min-height:84px;text-decoration:none;color:${K.ink}}
.vc .tile i{font-style:normal;font-size:24px;line-height:1.1}
.vc .row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid ${K.line}}.vc .row b{text-align:right;overflow-wrap:anywhere}
.vc .plate{display:flex;border:3px solid ${K.ink};border-radius:9px;overflow:hidden;background:#fff;font-family:"DIN Alternate","Arial Narrow",Arial,sans-serif;font-weight:800;letter-spacing:.06em;width:100%;max-width:330px;min-height:62px}
.vc .plate span{background:#1c3f94;color:#fff;font-size:11px;letter-spacing:.04em;display:flex;align-items:flex-end;justify-content:center;padding:0 5px 6px;width:34px;flex:none}
.vc .plate b{flex:1;display:flex;align-items:center;justify-content:center;font-size:clamp(24px,8vw,34px);padding:2px 8px;white-space:nowrap}
.vc .nav{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid ${K.line};display:flex;padding-bottom:env(safe-area-inset-bottom,0px);z-index:6}
.vc .nav button{flex:1;border:0;background:none;padding:8px 2px 9px;font-size:12.5px;font-weight:700;color:${K.sub};cursor:pointer;position:relative}.vc .nav button[aria-current]{color:${K.red};box-shadow:inset 0 3px ${K.red}}
.vc .nav i{display:block;font-style:normal;font-size:20px;line-height:1.3}
.vc .dot{position:absolute;top:4px;left:calc(50% + 6px);background:${K.red};color:#fff;border-radius:9px;min-width:18px;height:18px;font-size:11px;line-height:18px;padding:0 4px}
.vc .chips{display:flex;flex-wrap:wrap;gap:8px}.vc .chip{border:1.5px solid ${K.line};background:#fff;border-radius:999px;padding:9px 14px;font-weight:700;cursor:pointer}.vc .chip[aria-pressed=true]{background:${K.ink};border-color:${K.ink};color:#fff}
.vc .say{max-width:84%;border-radius:14px;padding:9px 12px;margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}.vc .say small{display:block;font-size:11.5px;opacity:.7;margin-top:2px}
.vc .me{background:${K.ink};color:#fff;margin-left:auto;border-bottom-right-radius:4px}.vc .us{background:#fff;border:1px solid ${K.line};border-bottom-left-radius:4px}
.vc .err{background:#fdecee;border:1px solid #f5b9c1;color:${K.deep};border-radius:12px;padding:10px 12px;font-weight:700;margin:10px 0}
/* 🆕 सजावट: लाल पट्टी, कारण के डिब्बे, चिट्ठी, ग्राहकों की राय */
.vc .hero{position:relative;overflow:hidden;border-radius:20px;margin:14px 0;color:#fff;background:linear-gradient(150deg,#e0122f 0%,${K.red} 38%,#6d0719 100%);box-shadow:0 10px 26px rgba(143,10,32,.28)}
.vc .hero::after{content:"";position:absolute;right:-70px;top:-90px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.2),rgba(255,255,255,0) 68%);pointer-events:none}
.vc .hin{position:relative;z-index:1;padding:22px 18px 20px}.vc .hero.sm .hin{padding:18px 16px}.vc .hero h1{color:#fff;font-weight:800}
.vc .b.lt{background:#fff;color:${K.deep};border-color:#fff}.vc .b.gh{background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.65)}
.vc .pics{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.vc .pics::-webkit-scrollbar{display:none}.vc .pics img{flex:0 0 100%;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;scroll-snap-align:start;display:block}
.vc .hh{font-size:20px;margin:22px 0 10px}
.vc .why{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.vc .wc{background:#fff;border:1px solid ${K.line};border-radius:16px;padding:14px 12px;display:flex;flex-direction:column;gap:4px;box-shadow:0 2px 8px rgba(23,32,46,.05)}.vc .wc i{font-style:normal;font-size:28px;line-height:1.15}.vc .wc b{font-size:16.5px;line-height:1.3}.vc .wc span{font-size:14.5px;line-height:1.45;color:${K.sub}}
.vc .let{background:#fffaf1;border-color:#f0dfc0;padding:18px 16px}
.vc .ask{box-shadow:0 6px 18px rgba(23,32,46,.09)}
.vc .says{display:grid;gap:10px}@media(min-width:560px){.vc .says{grid-template-columns:1fr 1fr}.vc .why{grid-template-columns:repeat(3,minmax(0,1fr))}}
.vc .g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}@media(min-width:520px){.vc .g2{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(prefers-reduced-motion:no-preference){.vc .c{animation:vci .18s ease-out}@keyframes vci{from{opacity:.4;transform:translateY(4px)}}}`;
const MON = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
export const day = s => (/^\d{4}-\d\d-\d\d/.test(s || '') ? `${+s.slice(8, 10)} ${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '');
export const rs = n => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
export const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const plus = n => new Date(Date.parse(today()) + n * 864e5).toISOString().slice(0, 10);
export const ago = s => Math.round((Date.parse(s) - Date.parse(today())) / 864e5);
export const when = t => { const d = new Date(t); return Number.isNaN(+d) ? '' : d.toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
export const nice = s => String(s || '').toLowerCase().replace(/(^|[\s.])([a-z])/g, (_, a, b) => a + b.toUpperCase());
export const plate = r => String(r || '').toUpperCase().replace(/^([A-Z]{2})\s*(\d{1,2})\s*([A-Z]{0,3})\s*(\d{1,4})$/, '$1 $2 $3 $4').replace(/\s+/g, ' ');
/** 🏷️ असली नंबर प्लेट जैसी. पैसा बाक़ी हो तो ख़ाली प्लेट */
export const Plate = ({ reg, hid }) => <div className="plate" role="img" aria-label={reg ? `गाड़ी नंबर ${reg}` : hid ? 'गाड़ी नंबर अभी छिपा है' : 'गाड़ी नंबर अभी नहीं आया'}><span>IND</span><b style={reg ? undefined : { fontSize: 15, letterSpacing: 0, color: K.sub, whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.35, fontFamily: 'inherit' }}>{reg ? plate(reg) : hid ? '🔒 बाक़ी पैसा जमा होते ही यहाँ दिखेगा' : 'नंबर आते ही यहाँ दिखेगा'}</b></div>;
export const Row = ({ l, v }) => (v ? <div className="row"><span className="s">{l}</span><b>{v}</b></div> : null);
export const Err = ({ children }) => (children ? <div className="err" role="alert">{children}</div> : null);
export const Wait = ({ t = 'खुल रहा है…' }) => <p className="s" role="status" style={{ textAlign: 'center', padding: 26 }}>{t}</p>;

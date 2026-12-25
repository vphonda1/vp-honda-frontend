// ════════════════════════════════════════════════════════════════════════════
// components/VehicleBill.jsx — 🆕 🏍️ गाड़ी का Tax Invoice: वहीं बनाओ, वहीं से छापो / भेजो
// ════════════════════════════════════════════════════════════════════════════
//   <VehicleBill saleId="…" />        बिक्री सेव होते ही: नंबर + दाम जाँचो → bill बने → छापें / PDF / WhatsApp
//   <VehicleFacts inv={bill} />       Invoice पेज पर गाड़ी bill का ब्योरा (parts की ख़ाली table की जगह)
//   <StampBox onChange={fn} />        🔏 मुहर + हस्ताक्षर की फ़ोटो (सिर्फ़ मालिक) — server पर रहती है
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import BillActions from './BillActions';
import { invoiceSums, makeVehicleInvoice, saleToBill, suggestVehicleNo, NO_FROM, getStamp, setStamp } from '../utils/vehicleInvoice';
import { C, btn, card, fld, grid2 } from './EntryKit';

/** 🆕 auto = बिक्री सेव होते ही ख़ुद बने. बना हुआ bill सबको दिखे, बदलना सिर्फ़ मालिक (server पर भी यही ताला) */
export default function VehicleBill({ saleId, auto = false, edited = false, ready }) {
  const [d, setD] = useState(null), [no, setNo] = useState(''), [from, setFrom] = useState(''), [made, setMade] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [pdfBill, setPdfBill] = useState(false), ran = useRef(false), owner = isOwner();
  const open = async () => {
    setBusy(true); setErr('');
    try {
      const b = saleToBill(await apiFetch(`/api/entry/sale/${saleId}`)); setD(b);
      const s = await suggestVehicleNo({ frameNo: b.chassisNo, customerId: saleId }); setFrom(s?.from || 'none'); if (s?.next) setNo(s.next);
      if (s?.from === 'bill' && s.id) { setPdfBill(!!s.fromPdf); setMade({ saved: true, bill: await apiFetch(`/api/invoices/${s.id}`) }); ready?.(true); }
      else if (auto) {
        const why = !(Number(b.price) > 0) ? 'Ex-Showroom दाम नहीं भरा, इसलिए bill अपने-आप नहीं बना।' : String(b.chassisNo || '').length < 17 ? 'चेसिस नंबर के 17 अंक पूरे नहीं, इसलिए bill अपने-आप नहीं बना। पहले बिक्री में पूरा नंबर भरें।' : !s?.next ? 'bill का नंबर नहीं मिला, नीचे लिखें।' : '';
        if (why) { setErr(why); ready?.(false); } else { const m = await makeVehicleInvoice(b, s.next, saleId); setMade(m); ready?.(m.saved); }
      }
    } catch (e) { setErr(e.message); if (auto) ready?.(false); }
    setBusy(false);
  };
  useEffect(() => { if (auto && !ran.current) { ran.current = true; open(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const make = async () => {
    if (!(Number(d.price) > 0)) return setErr('Ex-Showroom दाम भरें।');
    if (!no.trim()) return setErr('Invoice No लिखें, जैसे SMH/25-26 301');
    setBusy(true); setErr('');
    try { const m = await makeVehicleInvoice(d, no.trim(), saleId); setMade(m); ready?.(m.saved); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  if (!d) return <><button type="button" onClick={open} disabled={busy} style={{ ...btn(C.navy), width: '100%', fontSize: 15, padding: '12px' }}>{busy ? '⏳…' : '🧾 Tax Invoice बनाएँ'}</button>{err && <p role="alert" style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13.5 }}>❌ {err}</p>}</>;
  const s = invoiceSums(d.price);
  return (
    <div style={{ ...card, background: C.soft, marginTop: 4 }}>
      <div style={{ fontWeight: 900, fontSize: 15.5, marginBottom: 6 }}>🧾 गाड़ी का Tax Invoice</div>
      {made ? <>
        <div style={{ fontWeight: 800, color: made.saved ? '#166534' : '#b45309', marginBottom: 8, fontSize: 14 }}>{made.saved ? `✅ Tax Invoice #${no} बना है और सेव है` : `⚠️ ${made.msg}`}</div>
        <BillActions bill={made.bill} />
        {owner && made.saved && !pdfBill && <button type="button" onClick={() => { setMade(null); setErr(''); }} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 8 }}>{edited ? '✏️ बिक्री बदली है, bill भी नई जानकारी से बनाएँ' : '✏️ bill सुधारें (सिर्फ़ मालिक)'}</button>}
      </> : <>
        <div style={grid2}>
          <label style={{ fontSize: 13, fontWeight: 800 }}>Invoice No<input value={no} onChange={e => setNo(e.target.value)} placeholder="SMH/25-26 301" style={fld} /></label>
          <label style={{ fontSize: 13, fontWeight: 800 }}>Ex-Showroom (GST समेत)<input inputMode="decimal" value={d.price || ''} onChange={e => setD({ ...d, price: e.target.value.replace(/[^\d.]/g, '') })} style={fld} /></label>
        </div>
        {from && <div style={{ fontSize: 12.5, color: C.sub, margin: '5px 0' }}>{NO_FROM[from]}</div>}
        <div style={{ fontSize: 13, color: C.sub, marginBottom: 8 }}>Taxable ₹{s.taxablePrice.toLocaleString('en-IN')} · SGST ₹{s.sgst.toLocaleString('en-IN')} · CGST ₹{s.cgst.toLocaleString('en-IN')}</div>
        <button type="button" onClick={make} disabled={busy} style={{ ...btn(C.green), width: '100%', fontSize: 15, padding: '12px' }}>{busy ? '⏳ सेव हो रहा है…' : '✅ bill सेव करें'}</button>
      </>}
      {err && <p role="alert" style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13.5, margin: '8px 0 0' }}>❌ {err}</p>}
    </div>
  );
}

const day = v => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : v || ''; };
export function VehicleFacts({ inv }) {
  const p = inv.party || {}, t = inv.totals || {}, sub = Number(t.subtotal) || invoiceSums(t.totalAmount).taxablePrice, m = n => `₹${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const rows = [['मॉडल', inv.vehicle || p.vehicleModel], ['रंग', inv.color || p.vehicleColor || p.color], ['चेसिस नंबर', inv.frameNo || p.chassisNo], ['इंजन नंबर', inv.engineNo || p.engineNo], ['Key No', inv.keyNo || p.keyNo], ['Battery No', inv.batteryNo || p.batteryNo],
    ['पिता / पति', inv.fatherName || p.fatherName], ['पता', [inv.address || p.address, inv.dist || p.district, inv.pinCode || p.pinCode].filter(Boolean).join(', ')], ['जन्म तिथि', day(inv.dob || p.dob)], ['फ़ाइनेंस', inv.financerName || p.financeCompany || 'CASH']].filter(x => x[1]);
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
      <p className="text-white font-bold mb-3">🏍️ गाड़ी का ब्योरा (bill में यही छपेगा)</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">{rows.map(([l, v]) => <div key={l} className="flex justify-between gap-3 border-b border-slate-700 pb-1"><span className="text-slate-400 text-sm">{l}</span><b className="text-slate-100 text-sm text-right break-words min-w-0">{v}</b></div>)}</div>
      <div className="mt-4 rounded-lg bg-slate-900 p-3 text-sm">
        {[['Taxable', sub], ['SGST 9% + CGST 9%', (Number(t.totalAmount) || 0) - sub]].map(([l, v]) => <div key={l} className="flex justify-between text-slate-300 py-0.5"><span>{l}</span><b>{m(v)}</b></div>)}
        <div className="flex justify-between text-green-400 text-lg font-black border-t border-slate-700 pt-1 mt-1"><span>कुल (Ex-Showroom)</span><span>{m(t.totalAmount)}</span></div>
      </div>
    </div>
  );
}

/** फ़ोटो → सफ़ेद पृष्ठभूमि पर छोटी JPEG (420px तक) — bill हल्का रहे */
const shrink = file => new Promise((ok, no) => {
  const i = new Image(), u = URL.createObjectURL(file);
  i.onload = () => { const k = Math.min(1, 420 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.92)); };
  i.onerror = () => { URL.revokeObjectURL(u); no(new Error('यह फ़ोटो नहीं खुली — JPG या PNG डालें।')); };
  i.src = u;
});
export function StampBox({ onChange }) {
  const [now, setNow] = useState(null), [msg, setMsg] = useState(''), pick = useRef(null);
  useEffect(() => { let on = true; getStamp().then(s => on && setNow(s)).catch(() => {}); return () => { on = false; }; }, []);
  if (now === null) return null;
  const save = async s => { setMsg('⏳ सेव हो रही है…'); try { await setStamp(s); setNow(s); onChange?.(s); setMsg(s ? '✅ अब हर गाड़ी bill पर यह मुहर छपेगी।' : 'मुहर हटा दी।'); } catch (e) { setMsg('❌ ' + e.message); } };
  return (
    <div className="flex items-center gap-3 flex-wrap bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm text-slate-300">
      {now ? <img src={now} alt="bill की मुहर" className="h-14 rounded bg-white p-1" /> : <span className="text-2xl">🔏</span>}
      <span className="flex-1 min-w-[180px]"><b className="text-white">मुहर और हस्ताक्षर</b><br />{now ? 'गाड़ी के हर bill पर अपने-आप छपती है।' : 'मुहर की साफ़ फ़ोटो एक बार डाल दें, फिर गाड़ी के हर bill पर अपने-आप छपेगी।'}{msg && <><br /><b className={msg.startsWith('❌') ? 'text-red-400' : 'text-green-400'} role="status">{msg}</b></>}</span>
      <input ref={pick} type="file" accept="image/png,image/jpeg" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { await save(await shrink(f)); } catch (x) { setMsg('❌ ' + x.message); } }} />
      <button type="button" onClick={() => pick.current?.click()} style={btn(C.blue)}>{now ? 'बदलें' : '📷 फ़ोटो डालें'}</button>
      {now && <button type="button" onClick={() => window.confirm('मुहर हटाएँ? आगे के bill बिना मुहर छपेंगे।') && save('')} style={btn('#475569')}>हटाएँ</button>}
    </div>
  );
}

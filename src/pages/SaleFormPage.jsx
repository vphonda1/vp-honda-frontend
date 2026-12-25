// ════════════════════════════════════════════════════════════════════════════
// SaleFormPage.jsx — 🏍️ नई बिक्री का फ़ॉर्म 🆕   (route: /sale-form · ?id=… = सुधार)
//
// Excel की cost_detl (Customer Detail) sheet के ही खाने. स्टॉक से गाड़ी चुनते ही मॉडल, रंग,
// इंजन नंबर, Key, दाम, insurance और RTO भर जाते हैं. सेव होते ही: Vehicle Sales, ग्राहक,
// Dashboard, RTO, स्टॉक, सर्विस/बीमा की याद और बाक़ी पैसा — सब जगह.
// बाद में Excel import करें तो यही record बदलता है, दूसरा नहीं बनता.
// server: routes/entry.js · नियम: utils/saleSync.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import ReceiptSheet from '../components/ReceiptSheet';   // 🆕 🧾 डाउन पेमेंट की रसीद
import InviteSheet from '../components/InviteSheet';   // 🆕 📱
import IntimFields, { EXTRA_AMT } from '../components/IntimFields';   // 📝
import GatePass from '../components/GatePass';   // 🆕 🚪
import SalePaper from '../components/SalePaper';   // 🆕 📄 भरा हुआ ग्राहक फ़ॉर्म
import VehicleBill from '../components/VehicleBill';   // 🧾 सेव होते ही गाड़ी का Tax Invoice यहीं
import ItemPick, { Qty } from '../components/ItemPick';
import { C, btn, card, fld, grid2, chip, rs, num, today, fmt, daysAgo, Page, topBtn, Section, F, Money, Pick, Seg, Err, linkBtn, goField, goTop, useFormNav, useFormQuery, draft, newId, CopyBtn } from '../components/EntryKit';

const D = draft('vpSaleDraft');
const RELATIONS = ['पिता', 'माता', 'पत्नी', 'पति', 'पुत्र', 'पुत्री', 'भाई', 'बहन'];
const REL_EN = { पिता: 'Father', माता: 'Mother', पत्नी: 'Wife', पति: 'Husband', पुत्र: 'Son', पुत्री: 'Daughter', भाई: 'Brother', बहन: 'Sister' };       // Excel में अंग्रेज़ी में लिखते हैं
const REL_HI = Object.fromEntries(Object.entries(REL_EN).map(([h, e]) => [e.toLowerCase(), h]));
const empty = () => ({
  formId: newId(), stockId: '', sNoAuto: true, invoiceDate: today(), insDate: today(), insSame: true,
  vehicleModel: '', variant: '', vehicleColor: '', engineNo: '', chassisNo: '', mfgDate: '', keyNo: '', batteryNo: '', price: '', insurance: '', rto: '',
  customerName: '', fatherName: '', phone: '', phone2: '', address: '', district: '', pinCode: '', dob: '', aadhar: '', pan: '', nomName: '', nomRel: '', nomDob: '', nomineePhone: '', email: '', phone2Who: '', phone2Name: '', phone2Rel: '', insNo: '', insCo: '',
  pay: 'CASH', financeCompany: '', downPay: '', disburse: '', oldVehAmt: '', dueAmount: '', dueDate: '', sNo: '', registrationNo: '', gift: '', swAccsr: '', helmet: '', fincrPay: '', ew: '', insDepo: '', insPay: '', insNote: '', acc: [], intim: {},
});
const up = s => String(s || '').toUpperCase();
const clean = s => up(s).replace(/[^A-Z0-9]/g, '');

// 🔢 चेसिस (17 अंक) = मॉडल के 8 अक्षर + निर्माण का महीना + साल + आख़िरी 7 (स्टॉक में यही लिखे हैं)
const MONTH = 'ABCDEFGHJKLM', YEAR = { 2024: 'R', 2025: 'S', 2026: 'T', 2027: 'V', 2028: 'W', 2029: 'X', 2030: 'Y' };
export function fullChassis(prefix, mfgDate, tail) {
  const m = Number(String(mfgDate).slice(5, 7)), y = YEAR[String(mfgDate).slice(0, 4)];
  return prefix?.length === 8 && m && y && /^[A-Z]\d{6}$/.test(tail) ? `${prefix}${MONTH[m - 1]}${y}${tail}` : '';
}
/** "Ram Lal (Father) 01-02-1980" ↔ तीन खाने */
const nomJoin = f => (f.nomName.trim() ? `${f.nomName.trim()}${f.nomRel ? ` (${REL_EN[f.nomRel] || f.nomRel})` : ''}${f.nomDob ? ` ${f.nomDob.split('-').reverse().join('-')}` : ''}` : '');
const nomSplit = s => {
  const t = String(s || ''), rel = (t.match(/\(([^)]*)\)/)?.[1] || '').trim(), d = t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  return { nomName: t.replace(/\([^)]*\)/, '').replace(d?.[0] || '\u0000', '').trim(), nomRel: REL_HI[rel.toLowerCase()] || rel, nomDob: d ? `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : '' };
};
const fromRecord = c => {
  const ph = String(c.phone || '').match(/\d{10}/g) || [], z = v => (Number(v) ? String(v) : '');
  return { ...empty(), _id: c._id, formId: '', sNoAuto: false, ...Object.fromEntries(['invoiceDate', 'vehicleModel', 'variant', 'vehicleColor', 'engineNo', 'chassisNo', 'mfgDate', 'keyNo', 'batteryNo', 'customerName', 'fatherName', 'address', 'district', 'pinCode', 'dob', 'aadhar', 'pan', 'sNo', 'registrationNo', 'gift', 'dueDate'].map(k => [k, String(c[k] ?? '')])),
    ...Object.fromEntries(['price', 'insurance', 'rto', 'downPay', 'disburse', 'oldVehAmt', 'dueAmount', 'swAccsr', 'helmet', 'fincrPay', 'ew', 'insDepo', 'insPay'].map(k => [k, z(c[k])])),
    acc: Array.isArray(c.acc) ? c.acc : [], intim: c.intim || {}, insDate: c.insDate || '', insSame: false, phone: ph[0] || '', phone2: ph[1] || '', email: c.email || '', nomineePhone: c.nomineePhone || '', phone2Who: c.phone2Who === 'bad' ? '' : c.phone2Who || '', phone2Name: c.phone2Name || '', phone2Rel: c.phone2Rel || '', insNo: c.insNo || '', insCo: c.insCo || '', insNote: c.insNote || '', ...nomSplit(c.nomineeName),
    pay: !c.financeCompany || /^cash$/i.test(c.financeCompany.trim()) ? 'CASH' : 'FIN', financeCompany: /^cash$/i.test(String(c.financeCompany || '').trim()) ? '' : c.financeCompany || '' };
};

export default function SaleFormPage({ user }) {
  const navigate = useFormNav();
  const sp = useFormQuery();
  const owner = user?.role === 'admin';
  const [op, setOp] = useState(null);
  const [f, setF] = useState(() => ({ ...empty(), ...(D.get()?.f || {}) }));
  const [restored, setRestored] = useState(() => !!D.get()?.f?.customerName || !!D.get()?.f?.vehicleModel);
  const [manual, setManual] = useState(false);
  const [find, setFind] = useState(false);
  const [err, setErr] = useState('');
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [existing, setExisting] = useState(null);
  const set = o => { setF(x => ({ ...x, ...o })); if (bad && bad in o) { setBad(''); setErr(''); } };
  const S = k => v => set({ [k]: v });

  const loadOptions = useCallback(() => apiFetch('/api/entry/sale/options').then(setOp).catch(e => setErr(e.message)), []);
  const openOld = useCallback(async (id) => {
    if (!owner) return;                                    // 🆕 👑 पुरानी बिक्री सुधारना सिर्फ़ मालिक (नीचे संदेश)
    setErr(''); setDone(null); setFind(false);
    try { const c = await apiFetch(`/api/entry/sale/${id}`); setF(fromRecord(c)); setManual(true); setRestored(false); goTop(); } catch (e) { setErr(e.message); }
  }, [owner]);
  useEffect(() => { loadOptions(); const id = sp.get('id'); if (id) openOld(id); else if (sp.get('name') || sp.get('phone')) { setF({ ...empty(), customerName: (sp.get('name') || '').toUpperCase(), phone: (sp.get('phone') || '').replace(/\D/g, '').slice(-10) }); setRestored(false); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!f._id && !done && (f.customerName || f.vehicleModel || f.phone)) D.set({ f }); }, [f, done]);
  useEffect(() => { if (op && !f._id && f.sNoAuto && f.sNo !== op.nextNo) set({ sNo: op.nextNo }); }, [op, f._id, f.sNoAuto, f.sNo]);

  const car = op?.cars.find(c => c.id === f.stockId) || null;
  const fresh = () => { D.clear(); setF(empty()); setDone(null); setErr(''); setBad(''); setExisting(null); setManual(false); setRestored(false); loadOptions(); goTop(); };

  /** मॉडल बदला → Rate List का दाम, CC और (मालिक को) दुकान के ख़र्च */
  const withModel = (model, over = {}) => {
    const m = op?.models.find(x => x.model === model), l = op?.last?.[up(model)];
    const s = v => (v ? String(v) : '');
    return { vehicleModel: model, variant: m?.cc || l?.cc || '', price: s(m?.price || l?.price), insurance: s(m?.insurance || l?.insurance), rto: s(m?.rto || l?.rto),
      ...(owner ? { swAccsr: s(l?.swAccsr), helmet: s(l?.helmet), ew: s(l?.ew), insDepo: s(l?.insDepo), insPay: s(l?.insPay) } : {}), ...over };
  };
  const pickCar = c => { setManual(false); setBad(''); setErr(''); set(withModel(c.model, { stockId: c.id, vehicleColor: c.saleColor, engineNo: c.fullEngine || c.engine, chassisNo: c.chassis, keyNo: c.keyNo, batteryNo: c.batteryNo, mfgDate: '', prefix: c.prefixes[0] || '' })); };
  const setMfg = (d, prefix = f.prefix) => { const full = car && fullChassis(prefix, d, car.chassis); set({ mfgDate: d, prefix, ...(full ? { chassisNo: full } : {}) }); };

  const intim = part => <IntimFields part={part} v={f.intim} set={S('intim')} />;      // 📝 Intimation वाले खाने
  const road = num(f.price) + num(f.insurance) + num(f.rto) + EXTRA_AMT.reduce((s, k) => s + num(f.intim?.[k]), 0);
  const got = num(f.downPay) + (f.pay === 'FIN' ? num(f.disburse) : 0) + num(f.oldVehAmt);
  const chassis = clean(f.chassisNo), carWrong = car && chassis && !chassis.endsWith(car.chassis.replace(/\D/g, '').slice(-6));

  const save = async () => {
    setErr(''); setBad(''); setExisting(null);
    const stop = (k, m) => { setErr(m); setBad(k); goField(k); };
    if (!f.vehicleModel) return stop('vehicleModel', 'पहले गाड़ी चुनें।');
    if (carWrong) return stop('chassisNo', `चेसिस नंबर चुनी हुई गाड़ी (…${car.chassis}) से नहीं मिलता।`);
    if (!f.customerName.trim()) return stop('customerName', 'ग्राहक का नाम भरें।');
    if (!/^\d{10}$/.test(f.phone.replace(/\D/g, ''))) return stop('phone', 'मोबाइल नंबर 10 अंकों का भरें।');
    if (f.phone2 && !/^\d{10}$/.test(f.phone2.replace(/\D/g, ''))) return stop('phone2', 'दूसरा मोबाइल भी 10 अंकों का हो, या ख़ाली छोड़ें।');
    if (f.phone2) {      // 🆕 किसका नंबर है, यह भी
      if (!f.phone2Who) return stop('phone2Who', 'दूसरा मोबाइल किसका है, यह चुनें।');
      if (f.phone2Who !== 'self' && !f.phone2Name.trim()) return stop('phone2Name', 'दूसरा मोबाइल जिनका है, उनका नाम भरें।');
      if (f.phone2Who === 'fam' && !f.phone2Rel) return stop('phone2Rel', 'दूसरे मोबाइल वाले का ग्राहक से रिश्ता चुनें।');
    }
    if (!f.email.trim() && !f._id) return stop('email', 'ईमेल भरना ज़रूरी है।');      // 🆕 (पुरानी बिक्री सुधारते समय छूट)
    if (f.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.trim())) return stop('email', 'ईमेल पता सही लिखें, जैसे ram@gmail.com');
    if (f.nomineePhone && !/^\d{10}$/.test(f.nomineePhone)) return stop('nomineePhone', 'नॉमिनी का मोबाइल 10 अंकों का हो, या ख़ाली छोड़ें।');
    if (f.pay === 'FIN' && !f.financeCompany) return stop('financeCompany', 'फ़ाइनेंस कंपनी चुनें।');
    if (num(f.dueAmount) > 0 && !f.dueDate) return stop('dueDate', 'बाक़ी पैसा कब देगा, तारीख़ भरें — उसी दिन याद आएगी।');
    setBusy(true);
    try {
      const { phone2, nomName, nomRel, nomDob, pay, insSame, prefix, ...b } = f;
      const r = await apiPost('/api/entry/sale', { ...b, phone: [f.phone, phone2].filter(Boolean).join('/ '), nomineeName: nomJoin(f), financeCompany: pay === 'CASH' ? 'CASH' : f.financeCompany, disburse: pay === 'CASH' ? 0 : f.disburse, insDate: insSame ? f.invoiceDate : f.insDate });
      D.clear(); setDone({ ...r, edited: !!f._id, got: num(f.downPay), who: { customerId: r.id, customerName: f.customerName, customerPhone: f.phone, vehicleModel: f.vehicleModel, regNo: f.registrationNo || '', receiptDate: f.invoiceDate } }); goTop();
      try { window.dispatchEvent(new Event('dataSync')); } catch { /* */ }
    } catch (e) {
      setErr(e.message); if (e.data?.field) { setBad(e.data.field); goField(e.data.field); }
      if (e.data?.existing) setExisting(e.data.existing);
    }
    setBusy(false);
  };

  const head = { icon: '🏍️', title: f._id ? 'बिक्री सुधारें' : 'नई बिक्री', color: C.red, sub: 'एक बार भरें — Vehicle Sales, ग्राहक, RTO, स्टॉक सब जगह पहुँचेगा',
    right: <>{owner && <button onClick={() => setFind(x => !x)} style={topBtn}>🔍 पुरानी खोलें</button>}<button onClick={() => navigate('/service-form')} style={topBtn}>🔧 सर्विस</button>{f._id && <button onClick={fresh} style={topBtn}>➕ नई बिक्री</button>}</> };

  if (done) return <Page {...head}><Done d={done} navigate={navigate} fresh={fresh} edit={owner ? () => openOld(done.id) : null} />{owner && <ExcelLeft />}</Page>;
  return (
    <Page {...head}>
      {!owner && sp.get('id') && <div role="status" style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', fontSize: 14, fontWeight: 700, paddingRight: 62 }}>🔒 पुरानी बिक्री सिर्फ़ मालिक सुधार सकते हैं। नीचे नई बिक्री का फ़ॉर्म है।</div>}
      {find && <OldList open={openOld} />}
      {restored && !f._id && <div style={{ ...card, background: '#eff6ff', borderColor: '#bfdbfe', fontSize: 13.5 }}>📝 आपका अधूरा फ़ॉर्म वापस आ गया। <button onClick={fresh} style={linkBtn}>ख़ाली से शुरू करें</button></div>}
      {!op && !err && <div style={{ ...card, textAlign: 'center', color: C.sub }}>⏳ स्टॉक और दाम आ रहे हैं…</div>}

      <Section n="1" title="गाड़ी" id="car">
        {op && !f._id && !f.stockId && !manual && <StockPicker cars={op.cars} pick={pickCar} manual={() => { setManual(true); }} />}
        {car && (
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 11, padding: '9px 11px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
            <div style={{ fontSize: 13.5 }}><b>✅ {car.name} · {car.color}</b><div style={{ color: C.sub, fontSize: 12.5 }}>स्टॉक: चेसिस …{car.chassis} · {fmt(car.date)} को आई</div></div>
            <button onClick={() => set({ stockId: '' })} style={{ ...btn('#fff', C.ink, C.line), padding: '7px 10px' }}>बदलें</button>
          </div>
        )}
        {(car || manual || f._id) && op && (
          <>
            {manual && !f._id && <button onClick={() => setManual(false)} style={{ ...linkBtn, marginBottom: 6 }}>← स्टॉक की सूची से चुनें</button>}
            <Pick name="vehicleModel" l="मॉडल (Rate List)" need v={f.vehicleModel} set={m => set(withModel(m))} options={op.models.map(m => m.model)} bad={bad === 'vehicleModel'} />
            <div style={grid2}>
              <F l="रंग" v={f.vehicleColor} set={S('vehicleColor')} list="vp-colors" />
              <F name="engineNo" l="इंजन नंबर" v={f.engineNo} set={v => set({ engineNo: up(v) })} bad={bad === 'engineNo'} />
            </div>
            <F name="chassisNo" l="चेसिस नंबर (17 अंक)" v={f.chassisNo} set={v => set({ chassisNo: up(v) })} bad={bad === 'chassisNo' || carWrong} maxLength={20}
              hint={carWrong ? `⚠️ चुनी हुई गाड़ी के आख़िरी अंक ${car.chassis} हैं` : chassis.length === 17 ? '✅ 17 अंक पूरे — गाड़ी पर लिखे नंबर से मिला लें' : car ? 'अभी सिर्फ़ आख़िरी अंक हैं। निर्माण की तारीख़ भरें तो पूरा नंबर बन जाएगा, या काग़ज़ से देखकर लिखें।' : `${chassis.length} अंक हुए`} />
            {car?.prefixes.length > 1 && (
              <div style={{ margin: '-4px 0 9px' }}><div style={{ fontSize: 12, color: C.sub, fontWeight: 700, marginBottom: 4 }}>चेसिस की शुरुआत गाड़ी पर कौन सी है?</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{car.prefixes.map(p => <button key={p} type="button" aria-pressed={f.prefix === p} onClick={() => setMfg(f.mfgDate, p)} style={chip(f.prefix === p)}>{p}</button>)}</div></div>
            )}
            <div style={grid2}>
              <F l="निर्माण की तारीख़" type="date" v={f.mfgDate} max={today()} set={v => setMfg(v)} />
              <F l="Key नंबर" v={f.keyNo} set={S('keyNo')} />
            </div>
            <F l="Battery नंबर" v={f.batteryNo} set={v => set({ batteryNo: up(v) })} />
            {intim('veh')}
            <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr', gap: 8 }}>
              <Money l="Ex-Showroom" v={f.price} set={S('price')} /><Money l="Insurance" v={f.insurance} set={S('insurance')} /><Money l="RTO" v={f.rto} set={S('rto')} />
            </div>
            {intim('price')}
            <div style={{ background: C.soft, borderRadius: 9, padding: '8px 10px', fontSize: 14 }}>On-road कुल: <b style={{ fontSize: 17 }}>{rs(road)}</b>{op.priceDate && <span style={{ color: C.sub, fontSize: 12 }}> · दाम {fmt(String(op.priceDate).slice(0, 10))} वाली Rate List से</span>}</div>
          </>
        )}
        <datalist id="vp-colors">{(op?.colors || []).map(c => <option key={c} value={c} />)}</datalist>
      </Section>

      <Section n="2" title="ग्राहक">
        <F name="customerName" l="ग्राहक का नाम" need v={f.customerName} set={S('customerName')} bad={bad === 'customerName'} />
        <F l="पिता / पति का नाम" v={f.fatherName} set={S('fatherName')} />
        <div style={grid2}>
          <F name="phone" l="मोबाइल" need type="tel" inputMode="numeric" maxLength={14} v={f.phone} set={S('phone')} bad={bad === 'phone'} />
          <F name="phone2" l="दूसरा मोबाइल" type="tel" inputMode="numeric" maxLength={14} v={f.phone2} set={S('phone2')} bad={bad === 'phone2'} />
        </div>
        {String(f.phone2 || '').trim() ? <div data-f="phone2Who" style={{ background: C.soft, border: `1px solid ${['phone2Who', 'phone2Name', 'phone2Rel'].includes(bad) ? '#dc2626' : C.line}`, borderRadius: 11, padding: 10, marginBottom: 9 }}>
          <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 5 }}>दूसरा मोबाइल किसका है? <span style={{ color: C.red }}>*</span></div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{[['self', 'ख़ुद का'], ['nom', 'नॉमिनी का'], ['fam', 'परिवार में किसी का'], ['other', 'कोई और']].map(([k, l]) => <button key={k} type="button" aria-pressed={f.phone2Who === k} onClick={() => set({ phone2Who: k, ...(k === 'nom' && !f.nomineePhone ? { nomineePhone: String(f.phone2).replace(/\D/g, '').slice(0, 10) } : {}), ...(k === 'nom' && f.nomName ? { phone2Name: f.nomName, phone2Rel: f.nomRel } : {}) })} style={{ ...chip(f.phone2Who === k), padding: '7px 10px' }}>{l}</button>)}</div>
          {f.phone2Who && f.phone2Who !== 'self' && <div style={{ ...grid2, marginTop: 8 }}><F name="phone2Name" l="उनका नाम" need v={f.phone2Name} set={v => set({ phone2Name: v, ...(f.phone2Who === 'nom' && (!f.nomName || f.nomName === f.phone2Name) ? { nomName: v } : {}) })} bad={bad === 'phone2Name'} />
            {f.phone2Who === 'other' ? <F l="कौन हैं (दोस्त, पड़ोसी…)" v={f.phone2Rel} set={S('phone2Rel')} /> : <Pick name="phone2Rel" l="ग्राहक से रिश्ता" need={f.phone2Who === 'fam'} v={f.phone2Rel} set={v => set({ phone2Rel: v, ...(f.phone2Who === 'nom' && !f.nomRel ? { nomRel: v } : {}) })} options={RELATIONS} bad={bad === 'phone2Rel'} />}</div>}
        </div> : <div style={{ fontSize: 12, color: C.sub, margin: '-4px 0 9px' }}>दूसरा मोबाइल भरेंगे तो किसका है और उनका नाम भी भरना होगा।</div>}
        <F name="email" l="ईमेल" need type="email" inputMode="email" autoCapitalize="none" placeholder="ram@gmail.com" v={f.email} set={v => set({ email: v.trim() })} bad={bad === 'email'} hint="सर्विस, बीमा और त्योहार के संदेश इसी पर मुफ़्त जाएँगे" />
        <F l="पता" v={f.address} set={S('address')} />
        <div style={grid2}>
          <F l="ज़िला" v={f.district} set={v => set({ district: up(v) })} list="vp-dist" /><F l="पिन कोड" inputMode="numeric" maxLength={6} v={f.pinCode} set={S('pinCode')} />
          <F l="जन्म तारीख़" type="date" max={today()} v={f.dob} set={S('dob')} /><F name="aadhar" l="आधार नंबर" inputMode="numeric" maxLength={14} v={f.aadhar} set={S('aadhar')} bad={bad === 'aadhar'} />
        </div>
        <F l="PAN" maxLength={12} v={f.pan} set={v => set({ pan: up(v) })} />
        <F l="नॉमिनी का नाम" v={f.nomName} set={S('nomName')} />
        <div style={grid2}><Pick l="नॉमिनी से रिश्ता" v={f.nomRel} set={S('nomRel')} options={RELATIONS} /><F l="नॉमिनी की जन्म तारीख़" type="date" max={today()} v={f.nomDob} set={S('nomDob')} /></div>
        <F name="nomineePhone" l="नॉमिनी का मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={f.nomineePhone} set={v => set({ nomineePhone: v.replace(/\D/g, '') })} bad={bad === 'nomineePhone'} />
        <datalist id="vp-dist">{(op?.districts || []).map(c => <option key={c} value={c} />)}</datalist>
      </Section>

      <Section n="3" title="पैसा">
        <Seg v={f.pay} set={S('pay')} options={[['CASH', '💵 नकद'], ['FIN', '🏦 फ़ाइनेंस']]} />
        {f.pay === 'FIN' && <F name="financeCompany" l="फ़ाइनेंस कंपनी" need v={f.financeCompany} set={v => set({ financeCompany: up(v) })} list="vp-fin" bad={bad === 'financeCompany'} />}
        <datalist id="vp-fin">{(op?.financers || []).filter(x => x !== 'CASH').map(c => <option key={c} value={c} />)}</datalist>
        <div style={grid2}>
          <Money l={f.pay === 'FIN' ? 'डाउन पेमेंट' : 'नकद मिला'} v={f.downPay} set={S('downPay')} />
          {f.pay === 'FIN' && <Money l="फ़ाइनेंस से (Disburse)" v={f.disburse} set={S('disburse')} />}
          <Money l="पुरानी गाड़ी के" v={f.oldVehAmt} set={S('oldVehAmt')} />
        </div>
        {(num(f.oldVehAmt) > 0 || f.intim?.exModel || f.intim?.exReg) && intim('old')}
        {f.pay === 'FIN' && intim('fin')}
        <div style={{ background: C.soft, borderRadius: 9, padding: '8px 10px', fontSize: 14, marginBottom: 10 }}>कुल मिला: <b style={{ fontSize: 17 }}>{rs(got)}</b>{road > 0 && got > 0 && <span style={{ color: C.sub }}> · on-road {rs(road)} से {got >= road ? `${rs(got - road)} ज़्यादा` : `${rs(road - got)} कम`}</span>}</div>
        <div style={grid2}>
          <Money l="ग्राहक पर बाक़ी" v={f.dueAmount} set={S('dueAmount')} />
          {num(f.dueAmount) > 0 && <F name="dueDate" l="कब देगा" need type="date" min={f._id ? undefined : today()} v={f.dueDate} set={S('dueDate')} bad={bad === 'dueDate'} />}
        </div>
      </Section>

      {/* 🆕 🛡️ बीमा एक जगह. पुरानी बिक्री में Excel की Insurence sheet से, नई में इसी मॉडल के पिछले बीमे से */}
      <Section n="4" title="बीमा">
        <div style={grid2}>
          <F l="बीमे की तारीख़" type="date" v={f.insSame ? f.invoiceDate : f.insDate} set={v => set({ insDate: v, insSame: false })} />
          <F l="बीमा कंपनी" placeholder="जैसे: HDFC ERGO" v={f.insCo} set={S('insCo')} /><F l="बीमा policy नंबर" placeholder="बाद में भी भर सकते हैं" v={f.insNo} set={v => set({ insNo: up(v).trim() })} />
          {owner && <><Money l="कंपनी में जमा (Depo)" v={f.insDepo} set={S('insDepo')} /><Money l="कंपनी से मिला (Pay Out)" v={f.insPay} set={S('insPay')} /></>}
        </div>
        {owner && <F l="नोट (Remark)" v={f.insNote} set={S('insNote')} />}
        {owner && num(f.insurance) > 0 && num(f.insDepo) > 0 && <div style={{ background: C.soft, borderRadius: 9, padding: '8px 10px', fontSize: 14 }}>बीमे से बचा: <b style={{ fontSize: 17 }}>{rs(num(f.insurance) - num(f.insDepo) + num(f.insPay))}</b><span style={{ color: C.sub }}> · प्रीमियम में से {rs(num(f.insurance) - num(f.insDepo))}, Pay Out {rs(num(f.insPay))}</span>{!f._id && <span style={{ display: 'block', fontSize: 12, color: C.sub }}>जमा और Pay Out इसी मॉडल के पिछले बीमे से भरे हैं, असली रक़म से बदल दें।</span>}<span style={{ display: 'block', fontSize: 12, color: C.sub }}>जमा, Pay Out और नोट सिर्फ़ आपको दिखते हैं।</span></div>}
      </Section>

      <Section n="5" title="तारीख़ और नंबर">
        <div style={grid2}>
          <F name="invoiceDate" l="बिक्री की तारीख़" need type="date" max={today()} v={f.invoiceDate} set={S('invoiceDate')} bad={bad === 'invoiceDate'} />
          <F l="S No (bill नंबर)" v={f.sNo} set={v => set({ sNo: v, sNoAuto: false })} />
          <F name="registrationNo" l="गाड़ी नंबर" placeholder="बाद में भी भर सकते हैं" v={f.registrationNo} set={v => set({ registrationNo: up(v) })} bad={bad === 'registrationNo'} />
        </div>
        <AccGiven list={f.acc || []} set={S('acc')} />
        {intim('give')}
        <F l="गिफ़्ट" v={f.gift} set={S('gift')} />
        {intim('end')}
        {owner && (
          <details><summary style={{ fontSize: 13.5, fontWeight: 800, cursor: 'pointer', padding: '4px 0' }}>दुकान का हिसाब (सिर्फ़ मालिक को दिखता है)</summary>
            <div style={{ ...grid2, marginTop: 8 }}><Money l="S W/ Accsr" v={f.swAccsr} set={S('swAccsr')} /><Money l="Helmat" v={f.helmet} set={S('helmet')} /><Money l="Fincr Pay" v={f.fincrPay} set={S('fincrPay')} /><Money l="EW" v={f.ew} set={S('ew')} /></div>
            <div style={{ fontSize: 11.5, color: C.sub }}>इसी मॉडल की पिछली बिक्री से भरे हैं — Excel की तरह ख़र्च minus (−) में।</div>
          </details>
        )}
      </Section>

      <Err>{err}</Err>
      {owner && existing && <button onClick={() => openOld(existing.id)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginBottom: 10 }}>📂 {existing.name} की बिक्री खोलें</button>}
      <button onClick={save} disabled={busy || !op} style={{ ...btn(C.green), width: '100%', fontSize: 17, padding: 14 }}>{busy ? '⏳ सेव हो रहा है…' : f._id ? '✅ बदलाव सेव करें' : '✅ बिक्री सेव करें'}</button>
      {owner && !f._id && <div style={{ marginTop: 12 }}><ExcelLeft /></div>}
    </Page>
  );
}

// ── 🚚 स्टॉक से गाड़ी: पहले मॉडल, फिर वही गाड़ी ─────────────────────────────────────
function StockPicker({ cars, pick, manual }) {
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const names = useMemo(() => { const m = new Map(); cars.forEach(c => m.set(c.name, (m.get(c.name) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); }, [cars]);
  const k = clean(q), list = k ? cars.filter(c => clean(`${c.name}${c.color}`).includes(k) || clean(c.engine).endsWith(k) || clean(c.chassis).endsWith(k) || clean(c.keyNo) === k) : name ? cars.filter(c => c.name === name) : [];
  return (
    <>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 मॉडल, रंग, इंजन या चेसिस के आख़िरी अंक" aria-label="स्टॉक में खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
      {!k && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>{names.map(([n, c]) => <button key={n} type="button" aria-pressed={name === n} onClick={() => setName(name === n ? '' : n)} style={chip(name === n)}>{n} <span style={{ opacity: .7 }}>({c})</span></button>)}</div>}
      {!cars.length && <div style={{ color: C.sub, fontSize: 13.5, marginBottom: 8 }}>स्टॉक में कोई गाड़ी नहीं दिख रही — इंपोर्ट केंद्र से Challan sheet डालें, या हाथ से भरें।</div>}
      {k && !list.length && <div style={{ color: C.sub, fontSize: 13.5, marginBottom: 8 }}>स्टॉक में नहीं मिली।</div>}
      {list.slice(0, 40).map(c => (
        <button key={c.id} type="button" onClick={() => pick(c)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', textAlign: 'left', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 11, padding: '10px 11px', marginBottom: 6, cursor: 'pointer', color: C.ink }}>
          <span><b style={{ fontSize: 15 }}>{c.color}</b>{k ? <span> · {c.name}</span> : ''}<span style={{ display: 'block', fontSize: 12.5, color: C.sub }}>इंजन {c.engine} · चेसिस {c.chassis}{c.keyNo ? ` · Key ${c.keyNo}` : ''}</span></span>
          <span style={{ fontSize: 12, color: C.sub, whiteSpace: 'nowrap' }}>{c.date ? `${daysAgo(c.date)} दिन से` : ''}</span>
        </button>
      ))}
      <button type="button" onClick={manual} style={linkBtn}>गाड़ी सूची में नहीं है — हाथ से भरें</button>
    </>
  );
}

// ── ✅ सेव के बाद: कहाँ-कहाँ पहुँचा ────────────────────────────────────────────────
function Done({ d, navigate, fresh, edit }) {
  const [bill, setBill] = useState(d.edited ? false : null);      // null = बन रहा, true = सेव, false = नहीं बना. पुरानी बिक्री सुधारी हो तो bill और गेट पास अपने-आप नहीं बनते
  const [rc, setRc] = useState(null), [rErr, setRErr] = useState(''), [ask, setAsk] = useState(false), [app, setApp] = useState(false), dp = async mode => { setRErr(''); try { setRc(await apiPost('/api/payment-receipts', { formId: `dp-${d.id}-${d.got}`, ...d.who, paymentType: 'downpayment', amount: d.got, paymentMethod: mode, balance: d.done?.due || 0 })); } catch (e) { setRErr(e.message); } };      // 🆕 🧾
  const x = d.done || {};
  const rows = [['✅', 'Vehicle Sales, ग्राहक सूची और Dashboard', d.sNo ? `S No ${d.sNo}` : ''],
    x.stock ? ['✅', 'स्टॉक से हट गई', ''] : ['ℹ️', 'स्टॉक की सूची में यह गाड़ी नहीं मिली', 'स्टॉक की गिनती नहीं बदली'],
    x.rto === 'pending' ? ['✅', 'RTO की सूची में', x.rtoBy ? `${fmt(x.rtoBy)} तक कराना है, याद आती रहेगी` : x.noIns ? 'पहले बीमा कराएँ। RTO पेज पर "🛡️ बीमा हो गया" दबाते ही 7 दिन गिने जाएँगे' : ''] : x.rto === 'done' ? ['✅', 'RTO हो चुका', ''] : null,
    x.acc ? [x.acc.short?.length ? '⚠️' : '✅', `${x.acc.qty} एक्सेसरीज stock से घटीं`, x.acc.short?.length ? `stock कम था: ${x.acc.short.join(', ')}` : ''] : null,
    x.service ? ['✅', 'पहली सर्विस की याद', `${fmt(x.service)} के आसपास`] : null,
    x.due > 0 ? ['✅', `बाक़ी ${rs(x.due)}`, 'Payments और रिमाइंडर में'] : null].filter(Boolean);
  return (
    <div style={{ ...card, borderColor: '#bbf7d0' }}>
      <div style={{ fontSize: 18, fontWeight: 900, color: '#166534' }}>{d.edited ? '✅ बदलाव सेव हो गए' : d.again ? '✅ यह बिक्री पहले ही सेव हो चुकी है' : '✅ बिक्री सेव हो गई'}</div>
      <div style={{ fontSize: 14.5, fontWeight: 700, margin: '2px 0 8px' }}>{d.name} · {d.model}</div>
      {rows.map(([i, a, b]) => <div key={a} style={{ borderTop: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 14 }}>{i} <b>{a}</b>{b && <div style={{ fontSize: 12.5, color: C.sub, paddingLeft: 24 }}>{b}</div>}</div>)}
      {!d.fullChassis && <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '8px 10px', fontSize: 13, color: '#854d0e', margin: '6px 0' }}>चेसिस नंबर अभी अधूरा है। Tax Invoice से पहले "सुधारें" में पूरा भरें, या Excel import से अपने-आप आ जाएगा।</div>}
      <div style={{ marginTop: 10 }}><VehicleBill key={d.id} saleId={d.id} auto={!d.edited} edited={d.edited} ready={setBill} /></div>
      <SalePaper kind="intim" id={d.id} name={d.name} label="📝 Intimation तैयार है: देखें, ग्राहक को भेजें" style={{ ...btn('#1d4ed8'), width: '100%', marginTop: 10, padding: 13, fontSize: 15 }} />
      <div style={{ marginTop: 10 }}><GatePass key={`${d.id}-${bill}`} saleId={d.id} auto={!d.edited} wait={bill === null} /></div>
      {d.got > 0 && !ask && <button onClick={() => setAsk(true)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 10, padding: 12 }}>🧾 मिले हुए {rs(d.got)} की रसीद (डाउन पेमेंट)</button>}{ask && <div style={{ marginTop: 10 }}><div style={{ fontSize: 13, fontWeight: 800, marginBottom: 5 }}>{rs(d.got)} कैसे मिले?</div><Seg v="" set={dp} options={[['cash', 'नक़द'], ['upi', 'UPI'], ['neft', 'बैंक'], ['cheque', 'चेक']]} /></div>}{rErr && <div style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13.5, marginTop: 6 }}>⚠️ {rErr}</div>}
      {rc && <ReceiptSheet r={rc} close={() => setRc(null)} />}
      <SalePaper id={d.id} name={d.name} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 10, padding: 12 }} />
      <button onClick={() => setApp(true)} style={{ ...btn('#c8102e'), width: '100%', marginTop: 10, padding: 12 }}>📱 ग्राहक को उनके ऐप का link भेजें</button>{app && <InviteSheet p={String(d.who.customerPhone || '').replace(/\D/g, '').slice(0, 10)} n={d.name} close={() => setApp(false)} />}
      <div style={{ ...grid2, marginTop: 10 }}>
        <button onClick={fresh} style={btn(C.green)}>➕ एक और बिक्री</button>{edit && <button onClick={edit} style={btn('#fff', C.ink, C.line)}>✏️ सुधारें</button>}
        <button onClick={() => navigate('/documents')} style={btn('#fff', C.ink, C.line)}>📂 दस्तावेज़ डालें</button>
      </div>
    </div>
  );
}

/** 🎁 गाड़ी के साथ दी Helmet, Leg guard, Matty… → stock से घटे. सूची बटन दबाने पर ही आती है */
function AccGiven({ list, set }) {
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const start = () => { setOpen(true); if (!items) apiFetch('/api/entry/stock/options?kind=acc').then(r => setItems(r.items.filter(x => x.acc && x.id))).catch(e => setErr(e.message)); };
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>साथ में दी एक्सेसरीज (stock से घटेंगी)</div>
      {list.map((a, i) => (
        <div key={a.partId || a.code} style={{ display: 'flex', alignItems: 'center', gap: 7, borderBottom: `1px dashed ${C.line}`, padding: '6px 0', fontSize: 13.5 }}>
          <span style={{ flex: 1, minWidth: 0 }}><b>{a.name || a.code}</b></span><Qty v={a.qty} set={v => set(list.map((x, j) => (j === i ? { ...x, qty: v } : x)))} />
          <button type="button" aria-label="हटाएँ" onClick={() => set(list.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: C.sub, cursor: 'pointer', padding: 6 }}>✕</button>
        </div>
      ))}
      {err && <div style={{ color: '#b91c1c', fontSize: 13 }}>⚠️ {err}</div>}
      {!open ? <button type="button" onClick={start} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 6 }}>🎁 Helmet, Leg guard, Matty… जोड़ें</button>
        : <div style={{ marginTop: 6 }}><ItemPick items={items} need top={(items || []).filter(x => x.stock > 0)} pick={x => !list.some(a => a.partId === x.id) && set([...list, { partId: x.id, code: x.code, name: x.name, qty: 1 }])} />{items && !items.length && <div style={{ fontSize: 13, color: C.sub, marginTop: 5 }}>अभी कोई एक्सेसरी list में नहीं — पहले 🎁 Accessories फ़ॉर्म से डालें।</div>}</div>}
    </div>
  );
}

function OldList({ open }) {
  const [q, setQ] = useState('');
  const [l, setL] = useState(null);
  useEffect(() => { let on = true; const t = setTimeout(() => { if (q && q.trim().length < 3) return; apiFetch(`/api/entry/sale/find?q=${encodeURIComponent(q.trim())}`).then(r => on && setL(r)).catch(() => on && setL([])); }, q ? 350 : 0); return () => { on = false; clearTimeout(t); }; }, [q]);
  return (
    <div style={card}>
      <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="नाम, मोबाइल, गाड़ी नंबर, S No या चेसिस के आख़िरी अंक" aria-label="पुरानी बिक्री खोजें" style={{ ...fld, marginTop: 0 }} />
      <div style={{ fontSize: 12.5, color: C.sub, margin: '6px 0' }}>{q ? '' : 'ऐप से भरी हाल की बिक्री:'}</div>
      {l && !l.length && <div style={{ color: C.sub, fontSize: 13.5 }}>{q ? 'कोई नहीं मिली।' : 'अभी कोई नहीं।'}</div>}
      {(l || []).map(c => (
        <button key={c.id} onClick={() => open(c.id)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: `1px dashed ${C.line}`, padding: '8px 0', cursor: 'pointer', color: C.ink }}>
          <b>{c.name}</b> <span style={{ color: C.sub, fontSize: 12.5 }}>{c.sNo}</span><div style={{ fontSize: 13, color: C.sub }}>{c.model} · {c.color} · {fmt(c.date)}{c.regNo ? ` · ${c.regNo}` : ''}</div>
        </button>
      ))}
    </div>
  );
}

// ── 📋 ऐप से भरी, Excel में अभी नहीं — laptop पर cost_detl में चिपकाने के लिए ─────────────
const tsv = (l, k) => l.map(r => r[k].map(v => { const s = String(v).replace(/[\t\r\n]+/g, ' ').trim(); return /^[=+@]/.test(s) ? ` ${s}` : s; }).join('\t')).join('\n');
function ExcelLeft() {
  const [l, setL] = useState([]);
  useEffect(() => { apiFetch('/api/entry/sale/excel').then(r => setL(Array.isArray(r) ? r : [])).catch(() => {}); }, []);
  if (!l.length) return null;
  return (
    <details style={{ ...card, background: '#fffbeb', borderColor: '#fde68a' }}>
      <summary style={{ fontWeight: 900, fontSize: 14.5, cursor: 'pointer' }}>📋 ऐप से भरी {l.length} बिक्री Excel में नहीं है</summary>
      {l.map(c => <div key={c.id} style={{ fontSize: 13.5, padding: '6px 0', borderBottom: '1px dashed #fde68a' }}><b>{c.name}</b> · {c.model} · {fmt(c.date)}</div>)}
      <div style={{ fontSize: 13, lineHeight: 1.6, margin: '8px 0' }}>Laptop पर cost_detl की अगली ख़ाली पंक्ति में: ① को <b>A</b> कॉलम पर चिपकाएँ, फिर ② को उसी पंक्ति के <b>AB</b> कॉलम पर, और नए कॉलम जोड़े हों तो ③ को <b>CT</b> पर। बीच के W–AA में Excel के अपने formula रहने दें।</div>
      <div style={{ display: 'flex', gap: 8 }}><CopyBtn text={tsv(l, 'a')}>① A से V कॉपी</CopyBtn><CopyBtn text={tsv(l, 'b')}>② AB से AJ कॉपी</CopyBtn><CopyBtn text={tsv(l, 'c')}>③ CT से DY कॉपी</CopyBtn></div>
      <div style={{ fontSize: 12, color: C.sub, marginTop: 6 }}>Excel import होते ही ये यहाँ से हट जाएँगी — record वही रहेगा, दूसरा नहीं बनेगा।</div>
    </details>
  );
}

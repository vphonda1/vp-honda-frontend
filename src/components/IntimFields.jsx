// IntimFields.jsx — 📝 Intimation वाले खाने, बिक्री फ़ॉर्म के अपने-अपने हिस्से में 🆕   part = veh | price | fin | old | give | end
// सब वैकल्पिक. record में customers.intim के अंदर; Excel से भी आते हैं (utils/excelImporters.js EXTRA)
import { C, F, Money, chip, grid2 } from './EntryKit';
import { FIT, SOURCES } from '../utils/paperForms';
const lab = { fontSize: 13, fontWeight: 800, margin: '4px 0 5px' }, wrap = { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }, sm = on => ({ ...chip(on), padding: '7px 10px' });
export const EXTRA_AMT = ['zero', 'accAmt', 'ewAmt', 'amc', 'other'];      // On-road में जुड़ने वाली रक़में
export default function IntimFields({ v = {}, set, part }) {
  const S = k => x => set({ ...v, [k]: x }), fit = v.fit || [];
  if (part === 'veh') return <div style={grid2}><F l="KM" inputMode="numeric" v={v.kms} set={S('kms')} /><F l="सर्विस Book नंबर" v={v.svcBook} set={S('svcBook')} /><F l="सर्विस नंबर" v={v.svcNo} set={S('svcNo')} /></div>;
  if (part === 'price') return <div style={grid2}><Money l="Zero Dep" v={v.zero} set={S('zero')} /><Money l="एक्सेसरीज की रक़म" v={v.accAmt} set={S('accAmt')} /><Money l="EW (ग्राहक से)" v={v.ewAmt} set={S('ewAmt')} /><Money l="AMC" v={v.amc} set={S('amc')} /><Money l="अन्य" v={v.other} set={S('other')} /></div>;
  if (part === 'fin') return <div style={grid2}><Money l="Loan रक़म" v={v.loan} set={S('loan')} /><Money l="फ़ाइनेंस क़ीमत" v={v.finPrice} set={S('finPrice')} /><Money l="EMI" v={v.emi} set={S('emi')} /><F l="कितने महीने" inputMode="numeric" v={v.emiN} set={S('emiN')} /><F l="फ़ाइनेंस Executive" v={v.fe} set={S('fe')} /><F l="उनका मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={v.feMob} set={S('feMob')} /></div>;
  if (part === 'old') return <div style={grid2}><F l="पुरानी गाड़ी (मॉडल)" v={v.exModel} set={S('exModel')} /><F l="पुरानी गाड़ी नंबर" v={v.exReg} set={x => S('exReg')(x.toUpperCase())} /></div>;
  if (part === 'give') return <>
    <div style={lab}>गाड़ी में क्या-क्या लगाकर दिया? <span style={{ fontWeight: 400, color: C.sub }}>(stock नहीं घटता)</span></div>
    <div style={wrap}>{FIT.map(s => <button key={s} type="button" aria-pressed={fit.includes(s)} onClick={() => set({ ...v, fit: fit.includes(s) ? fit.filter(x => x !== s) : [...fit, s] })} style={sm(fit.includes(s))}>{s}</button>)}</div>
    <div style={lab}>साथ में दिया या लिया</div>
    <div style={wrap}>{[['rc', 'RC Card'], ['noc', 'NOC'], ['tool', 'Tool Kit']].map(([k, l]) => <button key={k} type="button" aria-pressed={!!v[k]} onClick={() => set({ ...v, [k]: v[k] ? '' : 'yes' })} style={sm(!!v[k])}>{l}</button>)}</div></>;
  return <>
    <div style={lab}>ग्राहक कहाँ से आया?</div>
    <div style={wrap}>{SOURCES.map(s => <button key={s} type="button" aria-pressed={v.src === s} onClick={() => set({ ...v, src: v.src === s ? '' : s })} style={sm(v.src === s)}>{s}</button>)}</div>
    <div style={grid2}><F l="Enq No" v={v.enq} set={S('enq')} /><F l="पते का प्रमाण" placeholder="जैसे: आधार" v={v.proof} set={S('proof')} /></div>
    <F l="Remarks" v={v.note} set={S('note')} maxLength={200} /></>;
}

// IntimFields.jsx — 📝 🆕 Intimation के वे खाने जो बिक्री फ़ॉर्म में और कहीं नहीं पूछे जाते. सब वैकल्पिक (बाक़ी सब अपने-आप भरता है)
import { C, F, Money, chip, grid2 } from './EntryKit';
import { FIT, SOURCES } from '../utils/paperForms';
const lab = { fontSize: 13, fontWeight: 800, margin: '4px 0 5px' }, wrap = { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }, sm = on => ({ ...chip(on), padding: '7px 10px' });
export default function IntimFields({ v = {}, set, fin }) {
  const S = k => x => set({ ...v, [k]: x }), fit = v.fit || [], flip = k => set({ ...v, [k]: v[k] ? '' : 'yes' });
  return <>
    <div style={{ fontSize: 13, color: C.sub, marginBottom: 8 }}>Intimation का बाक़ी सब ऊपर से अपने-आप भर जाएगा। ये खाने भरना ज़रूरी नहीं।</div>
    <div style={lab}>ग्राहक कहाँ से आया?</div>
    <div style={wrap}>{SOURCES.map(s => <button key={s} type="button" aria-pressed={v.src === s} onClick={() => set({ ...v, src: v.src === s ? '' : s })} style={sm(v.src === s)}>{s}</button>)}</div>
    <div style={lab}>गाड़ी में क्या-क्या लगाकर दिया? <span style={{ fontWeight: 400, color: C.sub }}>(सिर्फ़ Intimation पर, stock नहीं घटता)</span></div>
    <div style={wrap}>{FIT.map(s => <button key={s} type="button" aria-pressed={fit.includes(s)} onClick={() => set({ ...v, fit: fit.includes(s) ? fit.filter(x => x !== s) : [...fit, s] })} style={sm(fit.includes(s))}>{s}</button>)}</div>
    <div style={grid2}><Money l="Zero Dep" v={v.zero} set={S('zero')} /><Money l="एक्सेसरीज की रक़म" v={v.accAmt} set={S('accAmt')} /><Money l="EW (ग्राहक से)" v={v.ewAmt} set={S('ewAmt')} /><Money l="AMC" v={v.amc} set={S('amc')} /><Money l="अन्य" v={v.other} set={S('other')} /><F l="Enq No" v={v.enq} set={S('enq')} />
      {fin && <><Money l="EMI" v={v.emi} set={S('emi')} /><F l="कितने महीने" inputMode="numeric" v={v.emiN} set={S('emiN')} /><Money l="Loan रक़म" v={v.loan} set={S('loan')} /><Money l="फ़ाइनेंस क़ीमत" v={v.finPrice} set={S('finPrice')} /><F l="फ़ाइनेंस Executive" v={v.fe} set={S('fe')} /><F l="उनका मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={v.feMob} set={S('feMob')} /></>}
      <F l="Exchange गाड़ी" v={v.exModel} set={S('exModel')} /><F l="Exchange गाड़ी नंबर" v={v.exReg} set={x => S('exReg')(x.toUpperCase())} /><F l="KM" inputMode="numeric" v={v.kms} set={S('kms')} /><F l="सर्विस Book नंबर" v={v.svcBook} set={S('svcBook')} /><F l="सर्विस नंबर" v={v.svcNo} set={S('svcNo')} /><F l="पते का प्रमाण" placeholder="जैसे: आधार" v={v.proof} set={S('proof')} /></div>
    <div style={wrap}>{[['rc', 'RC Card'], ['noc', 'NOC'], ['tool', 'Tool Kit']].map(([k, l]) => <button key={k} type="button" aria-pressed={!!v[k]} onClick={() => flip(k)} style={sm(!!v[k])}>{l}</button>)}</div>
    <F l="Remarks" v={v.note} set={S('note')} maxLength={200} />
  </>;
}

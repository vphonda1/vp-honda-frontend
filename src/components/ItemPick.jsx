// ════════════════════════════════════════════════════════════════════════════
// ItemPick.jsx — 🆕 Parts / Accessories खोजकर चुनना (नाम, code या उसके कुछ अंक)
// 🔩 Parts, 🎁 Accessories और 🏍️ बिक्री — तीनों फ़ॉर्म में यही
// ════════════════════════════════════════════════════════════════════════════
import { useState } from 'react';
import { C, btn, fld, linkBtn, rs } from './EntryKit';

const flat = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '');

/** items: [{ id, code, name, hi 🆕 (साफ़ नाम: "दायाँ शीशा"), stock, mrp, last }] · need = stock में हो तभी चुन सकें */
export default function ItemPick({ items, pick, onNew, need, placeholder = '🔍 नाम या part code', top }) {
  const [q, setQ] = useState('');
  const k = flat(q), words = q.toLowerCase().split(/\s+/).map(flat).filter(Boolean);
  const hit = x => { const t = flat(x.code + x.name + (x.hi || '')); return t.includes(k) || words.every(w => t.includes(w)); };
  const list = !items ? [] : k.length >= 2 ? items.filter(hit).sort((a, b) => (b.stock > 0) - (a.stock > 0) || !!b.last - !!a.last).slice(0, 15) : (top || []).slice(0, 8);
  const go = x => { setQ(''); pick(x); };
  return (
    <div>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder={items ? placeholder : '⏳ सूची आ रही है…'} aria-label="सामान खोजें" style={{ ...fld, marginTop: 0 }} />
      {k.length < 2 && list.length > 0 && <div style={{ fontSize: 12, color: C.sub, fontWeight: 700, margin: '7px 0 0' }}>जो अक्सर आती हैं, दबाकर चुनें</div>}
      {list.map((x, i) => {
        const off = need && !(x.stock > 0);
        return (
          <button key={x.id || x.code || x.name || i} type="button" disabled={off} onClick={() => go(x)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', textAlign: 'left', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 9, padding: '9px 10px', marginTop: 5, cursor: off ? 'not-allowed' : 'pointer', color: C.ink, fontSize: 13.5, opacity: off ? .55 : 1 }}>
            <span style={{ minWidth: 0 }}><b>{x.hi || x.name || x.code}</b><span style={{ display: 'block', color: C.sub, fontSize: 12 }}>{[x.hi && x.name, x.code, x.mrp ? `MRP ${rs(x.mrp)}` : ''].filter(Boolean).join(' · ')}</span></span>
            <span style={{ whiteSpace: 'nowrap', color: x.stock > 0 ? C.green : '#b91c1c', fontWeight: 800 }}>stock {x.stock}</span>
          </button>
        );
      })}
      {items && k.length >= 2 && !list.length && <div style={{ fontSize: 13, color: C.sub, marginTop: 6 }}>"{q}" सूची में नहीं है।</div>}
      {onNew && k.length >= 2 && <button type="button" onClick={() => { onNew(q); setQ(''); }} style={{ ...linkBtn, marginTop: 6 }}>➕ नई चीज़ "{q}" जोड़ें</button>}
    </div>
  );
}

export function Qty({ v, set, max }) {
  const sq = { ...btn('#fff', C.ink, C.line), padding: '4px 11px', fontSize: 16 };
  return <><button type="button" aria-label="कम करें" onClick={() => set(Math.max(1, v - 1))} style={sq}>−</button><b style={{ minWidth: 18, textAlign: 'center' }}>{v}</b><button type="button" aria-label="बढ़ाएँ" onClick={() => set(max ? Math.min(max, v + 1) : v + 1)} style={sq}>+</button></>;
}

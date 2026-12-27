// components/HowTo.jsx — 📖 "कहाँ से उतारें?" और हर काग़ज़ की एक साफ़ पंक्ति: नाम, डाला या नहीं, अपलोड का बटन, रास्ता 🆕   (GstPage, ItrPage, OwnerAccounts)
import { useState } from 'react';
import { C, btn } from './EntryKit';
import { BAD, GOOD, small } from './DashKit';
import { Doc, UploadBox } from './FileView';
import { HOW } from '../utils/howTo';

export function HowTo({ k, open: start = false, t = 'यह कहाँ से उतरेगी?' }) {
  const h = HOW[k], [on, setOn] = useState(start); if (!h) return null;
  return <div style={{ marginTop: 7 }}><button type="button" aria-expanded={on} onClick={() => setOn(!on)} style={{ background: 'none', border: 0, padding: '4px 0', color: C.blue, fontWeight: 800, fontSize: 13.5, textDecoration: 'underline', cursor: 'pointer' }}>📖 {t} {on ? '▴' : '▾'}</button>
    {on && <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 11, padding: '9px 11px', marginTop: 3, fontSize: 13.5, lineHeight: 1.55 }}><ol style={{ margin: 0, paddingLeft: 20 }}>{h.steps.map(s => <li key={s} style={{ marginBottom: 3 }}>{s}</li>)}</ol>{h.tip && <p style={{ margin: '6px 0 0' }}>💡 {h.tip}</p>}<p style={{ margin: '6px 0 0', fontWeight: 700 }}>यहाँ डालें: {h.file}</p>{h.site && <a href={h.site[1]} target="_blank" rel="noreferrer" style={{ ...btn('#fff', C.blue, '#bfdbfe'), display: 'inline-block', textDecoration: 'none', padding: '7px 12px', fontSize: 13, marginTop: 7 }}>🌐 {h.site[0]} खोलें</a>}</div>}</div>;
}
/** state: ok = डाल दी, part = कुछ बाक़ी, no = चाहिए, opt = हो तो डालें, off = अभी नहीं चाहिए */
export const TAG = { ok: ['✅', 'डाल दी', '#dcfce7', '#14532d'], part: ['🟡', 'कुछ बाक़ी', '#fef3c7', '#92400e'], no: ['🔴', 'नहीं डाली', '#fee2e2', '#991b1b'], opt: ['⚪', 'हो तो डालें', '#f1f5f9', '#475569'], off: ['⚪', 'अभी नहीं चाहिए', '#f1f5f9', '#475569'] };
export const Tag = ({ s, children }) => { const [i, t, bg, fg] = TAG[s] || TAG.opt; return <span style={{ fontSize: 12.5, fontWeight: 800, borderRadius: 99, padding: '4px 10px', background: bg, color: fg, whiteSpace: 'nowrap' }}>{i} {children || t}</span>; };
/** एक काग़ज़ = एक डिब्बा. files = [{ id, name, s, body, onDrop }], up = UploadBox के opts */
export function Slot({ k, icon = '📄', t, sub, st, tag, label, up, color = C.navy, files = [], onDone, onOpen, children, extra, accept, id }) {
  const h = HOW[k], has = files.length > 0;
  return <div id={id} style={{ border: `1.5px solid ${st === 'ok' ? '#86efac' : st === 'no' ? '#fca5a5' : C.line}`, borderRadius: 14, padding: '11px 12px', marginTop: 10, background: '#fff', scrollMarginTop: 80 }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', justifyContent: 'space-between' }}><div style={{ minWidth: 0 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{icon} {t || h?.t}</b><div style={{ ...small, lineHeight: 1.45, marginTop: 2 }}>{sub || h?.w}</div></div><Tag s={st}>{tag}</Tag></div>
    {files.map(f => <Doc key={f.id} t={f.name} s={f.s} id={f.file} name={t || h?.t} onOpen={onOpen} onDrop={f.onDrop} warn={f.warn}>{f.body}</Doc>)}{children}
    {up && <div style={{ marginTop: has ? 0 : 9 }}><UploadBox label={has ? '➕ एक और file डालें' : label || `📥 ${t || h?.t} अपलोड करें`} color={has ? '#fff' : color} fg={has ? C.ink : undefined} bd={has ? C.line : undefined} mini={has} opts={up} onDone={onDone} accept={accept} /></div>}{extra}
    {h && !(has && st === 'ok') && <HowTo k={k} />}</div>;
}
/** 📋 सार की table: rows = [{ i, t, st, v, sent, to }] */
export function Summary({ rows, heads = ['क्या', 'आपने डाला', 'CA को भेजा'], go }) {
  const td = { padding: '9px 8px', borderTop: `1px solid ${C.line}`, fontSize: 13.5, verticalAlign: 'top' };
  return <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr>{heads.map((h, i) => <th key={h} scope="col" style={{ padding: '6px 8px', fontSize: 12.5, color: C.sub, textAlign: i ? 'center' : 'left', whiteSpace: 'nowrap' }}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r.t} onClick={r.to ? () => go(r.to) : undefined} style={{ cursor: r.to ? 'pointer' : 'default' }}><td style={{ ...td, fontWeight: 700 }}>{r.i} {r.t}{r.s && <div style={{ ...small, fontWeight: 500, lineHeight: 1.4 }}>{r.s}</div>}</td><td style={{ ...td, textAlign: 'center' }}>{r.st === null ? <span style={small}>—</span> : <><span style={{ fontSize: 16 }}>{TAG[r.st]?.[0]}</span><div style={{ fontSize: 12, fontWeight: 700, color: r.st === 'ok' ? GOOD : r.st === 'no' ? BAD : C.sub, lineHeight: 1.3 }}>{r.v || TAG[r.st]?.[1]}</div></>}</td>{heads.length > 2 && <td style={{ ...td, textAlign: 'center' }}>{r.sent === null || r.sent === undefined ? <span style={small}>—</span> : r.sent ? <><span style={{ fontSize: 16 }}>✅</span><div style={{ fontSize: 12, fontWeight: 700, color: GOOD, lineHeight: 1.3 }}>{r.sent}</div></> : <><span style={{ fontSize: 16 }}>⬜</span><div style={{ fontSize: 12, fontWeight: 700, color: '#b45309', lineHeight: 1.3 }}>नहीं भेजा</div></>}</td>}</tr>)}</tbody></table></div>;
}

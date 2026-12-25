// ════════════════════════════════════════════════════════════════════════════
// BirthdayPage.jsx — 🎂 ग्राहक और नॉमिनी के जन्मदिन 🆕  (route: /birthdays   ?m=07 महीना, ?m=ny नया साल)
// ════════════════════════════════════════════════════════════════════════════
// आज किसका है, आगे किसका है, साल का chart, और एक दबाव से WhatsApp पर नाम वाला संदेश.
// "भेजी" सबको दिखता है, ताकि दो लोग एक ही ग्राहक को दो बार न भेजें.
// server: /api/birthdays (backend utils/birthday.js). 🆕 नॉमिनी का अपना मोबाइल भरा हो तो बधाई सीधे उन्हें, नहीं तो ग्राहक के नंबर पर.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { Page, topBtn, Err, F } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, Months, Stat, Grid, None, leftText, BLUE, ORANGE, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';
import DobSheet from '../components/DobSheet';
import { wishText, wishCard, waLink, nice } from '../utils/birthdayMsg';
import { saveFile } from '../utils/taxInvoice';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const ML = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], day = md => `${+md.slice(3)} ${ML[+md.slice(0, 2) - 1]}`;
const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5, textDecoration: 'none' };

export default function BirthdayPage() {
  const nav = useNavigate(), [sp] = useSearchParams(), m0 = sp.get('m') || '';
  const [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [tab, setTab] = useState(m0 === 'ny' ? 'ny' : /^\d\d$/.test(m0) ? 'mon' : 'now'), [mon, setMon] = useState(/^\d\d$/.test(m0) ? m0 : ''), [who, setWho] = useState(''), [q, setQ] = useState(''), [more, setMore] = useState(30), [sheet, setSheet] = useState(null);
  const load = useCallback(() => apiFetch('/api/birthdays').then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), []);
  useEffect(() => { load(); }, [load]);
  useFresh(load);
  const M = mon || d?.today.slice(5, 7) || '01', Y = d?.today.slice(0, 4), rows = useMemo(() => d?.rows || [], [d]), real = useMemo(() => rows.filter(r => !r.jan1), [rows]), ny = useMemo(() => rows.filter(r => r.jan1), [rows]);
  const chart = useMemo(() => ML.map((_, i) => { const k = String(i + 1).padStart(2, '0'), l = real.filter(r => r.md.startsWith(k)); return { k: `${Y || '2026'}-${k}`, c: l.filter(r => !r.of).length, n: l.filter(r => r.of).length }; }), [real, Y]);
  if (!d) return <Page icon="🎂" title="जन्मदिन" color="#be185d"><Err>{err}</Err>{!err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ सूची आ रही है…</section>}</Page>;

  const isNy = d.today.slice(5) >= '12-25' || d.today.slice(5) <= '01-07', todays = real.filter(r => r.n === 0), left = todays.filter(r => !r.at), late = real.filter(r => r.n < 0 && r.n >= -7 && !r.at), wk = real.filter(r => r.n > 0 && r.n <= 7), t = q.trim().toLowerCase();
  const hit = r => (!who || (who === 'n') === !!r.of) && (!t || `${r.name} ${r.of || ''} ${r.ph} ${r.veh}`.toLowerCase().includes(t));
  const base = t ? rows : tab === 'now' ? [...todays, ...late.slice().reverse(), ...wk] : tab === 'ny' ? ny.filter(r => !r.of) : tab === 'mon' ? real.filter(r => r.md.startsWith(M)).sort((a, b) => a.md.localeCompare(b.md)) : [];
  const show = base.filter(hit), miss = d.miss.filter(x => !t || `${x.name} ${x.n} ${x.ph}`.toLowerCase().includes(t));
  const setRow = (k, v) => setD(o => ({ ...o, rows: o.rows.map(r => (r.k === k ? { ...r, by: undefined, at: undefined, ...v } : r)) }));
  const sent = async r => { setErr(''); setRow(r.k, { by: 'आप', at: new Date().toISOString() }); try { const x = await apiPost('/api/birthdays/wish', { k: r.k }); setRow(r.k, { by: x.by, at: x.at }); } catch (e) { setRow(r.k, {}); setErr(e.message); } };
  const undo = async r => { const was = { by: r.by, at: r.at }; setRow(r.k, {}); try { await apiPost('/api/birthdays/wish', { k: r.k, undo: 1 }); } catch (e) { setRow(r.k, was); setErr(e.message); } };
  const picture = async r => {
    setErr(''); setMsg('🖼️ card बन रहा है…');
    try { const f = await wishCard(r); setMsg(''); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text: wishText(r, d.msg) }); sent(r); } else { saveFile(f); setMsg('✅ card फ़ोन में उतर गया, WhatsApp में लगाकर भेजें'); } } catch (e) { setMsg(''); if (e.name !== 'AbortError') setErr(e.message); }
  };
  const go = x => { setTab(x); setMore(30); setQ(''); }, id = r => r.k.slice(2);

  const Row = ({ r }) => { const y = r.jan1 && tab === 'ny', near = r.n >= -7 && r.n <= 1; return (
    <article style={{ ...card, borderLeft: `5px solid ${r.at ? GOOD : r.n === 0 ? '#be185d' : r.n < 0 ? ORANGE : C.line}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <button type="button" onClick={() => nav(r.to)} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', font: 'inherit', color: C.ink, cursor: 'pointer', minWidth: 0 }}><b style={{ fontSize: 16, overflowWrap: 'anywhere' }}>{nice(r.name)}</b>
          <div style={small}>{r.of ? `👤 ${r.rel || 'नॉमिनी'} · ग्राहक ${nice(r.of)}${r.own ? ' · 📱 अपना नंबर' : ''}` : ['ग्राहक', r.veh].filter(Boolean).join(' · ')}</div></button>
        <div style={{ textAlign: 'right', whiteSpace: 'nowrap', flexShrink: 0 }}><b style={{ color: r.jan1 ? C.sub : r.n === 0 ? '#be185d' : r.n < 0 ? BAD : C.ink }}>{r.jan1 ? '1 जनवरी' : r.n === 0 ? 'आज 🎂' : day(r.md)}</b><div style={small}>{[!r.jan1 && r.n !== 0 && r.n <= 60 ? (r.n < 0 ? `${-r.n} दिन पहले` : leftText(r.n)) : '', !r.jan1 && r.age > 0 && r.age < 100 ? `${r.age} साल` : ''].filter(Boolean).join(' · ')}</div></div>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9, alignItems: 'center' }}>
        {r.at ? <span style={{ fontWeight: 800, color: GOOD, fontSize: 13.5 }}>✅ {r.by} ने भेजी <button type="button" onClick={() => undo(r)} style={{ ...act, padding: '4px 8px', marginLeft: 4, color: C.sub }}>↩️ नहीं भेजी</button></span>
          : r.ph && (y || !r.jan1) ? <a href={waLink(r.ph, wishText(r, d.msg, y ? 'jan1' : ''))} target="_blank" rel="noreferrer" onClick={() => sent(r)} style={{ ...btn(near || y ? '#15803d' : '#fff', near || y ? '#fff' : '#15803d', '#15803d'), padding: '8px 13px', textDecoration: 'none' }}>💬 {y ? 'नया साल' : 'बधाई'}</a> : null}
        {!r.jan1 && <button type="button" onClick={() => picture(r)} aria-label={`${r.name} का card बनाएँ`} style={act}>🖼️ card</button>}
        {r.ph && <a href={`tel:${r.ph}`} aria-label={`${r.name} को फ़ोन करें`} style={act}>📞</a>}
        {(r.jan1 || d.owner) && <button type="button" onClick={() => setSheet({ id: id(r), w: r.k[0], name: nice(r.name), of: nice(r.of), had: r.jan1 ? '' : r.y ? `${r.y}-${r.md}` : '' })} aria-label={`${r.name} की तारीख़ भरें`} style={act}>{r.jan1 ? '✏️ असली तारीख़' : '✏️'}</button>}
        {!r.ph && <span style={small}>फ़ोन नंबर नहीं</span>}
      </div>
    </article>); };

  return (
    <Page icon="🎂" title="जन्मदिन" sub="ग्राहक और नॉमिनी को WhatsApp पर बधाई" color="#be185d" right={<>{d.owner && <button type="button" onClick={() => nav('/reminders?v=auto')} style={topBtn}>⚡ अपने-आप भेजें</button>}{d.owner && <button type="button" onClick={() => setSheet('msg')} style={topBtn}>✏️ संदेश</button>}<button type="button" onClick={() => printList(show.length && tab === 'mon' ? show : real.filter(r => r.md.startsWith(M)).sort((a, b) => a.md.localeCompare(b.md)), ML[+M - 1])} style={topBtn}>🖨️ {ML[+M - 1]} की सूची</button></>}>
      <Err>{err}</Err>{msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: GOOD }}>{msg}</div>}
      <div style={{ marginRight: 56 }}><Grid min={86}>
        <Stat l="आज" v={todays.length} sub={todays.length ? (left.length ? `${left.length} को भेजनी है` : 'सबको भेज दी ✅') : 'किसी का नहीं'} tone={left.length ? '#be185d' : ''} onClick={() => go('now')} />
        <Stat l="7 दिन में" v={wk.length} sub={wk[0] ? `पहला ${day(wk[0].md)}` : ''} onClick={() => go('now')} />
        <Stat l={ML[+d.today.slice(5, 7) - 1]} v={real.filter(r => r.md.slice(0, 2) === d.today.slice(5, 7)).length} sub="इस महीने" onClick={() => { setMon(''); go('mon'); }} />
      </Grid></div>
      {tab === 'now' && !t && todays.length > 0 && <><h3 style={{ ...H3, marginTop: 4 }}>🎂 आज</h3>{todays.map(r => <Row key={r.k} r={r} />)}</>}
      <section style={card}><h2 style={{ fontSize: 15.5, fontWeight: 900, margin: '0 0 6px' }}>📊 किस महीने कितने जन्मदिन</h2>
        <Months data={chart} on={`${Y}-${M}`} series={[{ k: 'c', l: 'ग्राहक', c: BLUE }, { k: 'n', l: 'नॉमिनी', c: ORANGE }]} onPick={k => { setMon(k.slice(5)); setTab('mon'); setQ(''); }} />
        <div style={{ ...small, marginTop: 6 }}>महीने पर दबाएँ, नीचे उसी की सूची खुलेगी। कुल {real.filter(r => !r.of).length} ग्राहक और {real.filter(r => r.of).length} नॉमिनी।</div></section>
      {isNy && ny.length > 0 && tab !== 'ny' && <button type="button" onClick={() => go('ny')} style={{ ...card, width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: C.ink, background: '#fffbeb', borderColor: '#fde68a' }}><b>🎉 नए साल की बधाई भी भेजें</b><div style={small}>{ny.filter(r => !r.of).length} ग्राहकों के लिए संदेश तैयार है →</div></button>}

      <input value={q} onChange={e => { setQ(e.target.value); setMore(30); }} placeholder="🔎 नाम, फ़ोन या गाड़ी" aria-label="जन्मदिन खोजें" style={{ ...fld, marginBottom: 8 }} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{[['now', '📅 आज और पास के'], ['mon', `🗓️ ${ML[+M - 1]}`], ['ny', `1 जनवरी वाले ${ny.length}`], ['miss', `तारीख़ नहीं ${d.miss.length}`]].map(([k, l]) => <button key={k} type="button" aria-pressed={!t && tab === k} onClick={() => go(k)} style={chip(!t && tab === k)}>{l}</button>)}</div>
      {tab !== 'miss' && tab !== 'ny' && <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>{[['', 'सब'], ['c', 'ग्राहक'], ['n', 'नॉमिनी']].map(([k, l]) => <button key={k} type="button" aria-pressed={who === k} onClick={() => setWho(k)} style={{ ...chip(who === k), padding: '6px 11px' }}>{l}</button>)}</div>}

      {tab === 'ny' && !t && <section style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', fontSize: 14 }}><b>इनकी तारीख़ 1 जनवरी क्यों है?</b><div style={{ marginTop: 3 }}>आधार में सिर्फ़ साल लिखा हो तो तारीख़ 1 जनवरी छपती है। इसलिए यह असली जन्मदिन अक्सर नहीं होता। इन्हें 1 जनवरी को <b>नए साल का संदेश</b> भेजें, और पूछकर असली तारीख़ भर दें।</div></section>}
      {(t || tab !== 'miss') && <>
        {tab === 'now' && !t && <>{!todays.length && <None>आज किसी का जन्मदिन नहीं है।</None>}
          {late.filter(hit).length > 0 && <h3 style={H3}>⏰ पिछले 7 दिन में छूट गए</h3>}{late.filter(hit).slice().reverse().map(r => <Row key={r.k} r={r} />)}
          <h3 style={H3}>⏭️ अगले 7 दिन</h3>{wk.filter(hit).map(r => <Row key={r.k} r={r} />)}{!wk.length && <None>अगले 7 दिन में कोई नहीं। {real.find(r => r.n > 7) ? `अगला ${nice(real.find(r => r.n > 7).name)} का, ${day(real.find(r => r.n > 7).md)} को।` : ''}</None>}</>}
        {(tab !== 'now' || t) && <>{show.slice(0, more).map(r => <Row key={r.k} r={r} />)}{!show.length && <None>{t ? 'इस नाम से कोई नहीं मिला।' : 'इस महीने किसी का जन्मदिन दर्ज नहीं।'}</None>}{show.length > more && <button type="button" onClick={() => setMore(more + 50)} style={{ ...act, width: '100%', padding: 12 }}>और दिखाएँ ({show.length - more} बाक़ी)</button>}</>}
      </>}
      {tab === 'miss' && !t && <><None>इनकी जन्म तारीख़ न फ़ॉर्म में है, न Excel में। ग्राहक आए तो पूछकर भर दें।</None>
        {miss.slice(0, more).map(x => <article key={x.id} style={card}><button type="button" onClick={() => nav(`/customer-profile/${x.id}`)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: C.ink, textAlign: 'left', cursor: 'pointer' }}><b style={{ fontSize: 15.5 }}>{nice(x.name)}</b><div style={small}>{x.veh}</div></button>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{!!x.c && <button type="button" onClick={() => setSheet({ id: x.id, w: 'c', name: nice(x.name) })} style={act}>✏️ ग्राहक की तारीख़</button>}{x.n && <button type="button" onClick={() => setSheet({ id: x.id, w: 'n', name: nice(x.n), of: nice(x.name) })} style={act}>✏️ {nice(x.n)} ({x.rel || 'नॉमिनी'})</button>}{x.ph && <a href={`tel:${x.ph}`} aria-label={`${x.name} को फ़ोन करें`} style={act}>📞</a>}</div></article>)}
        {miss.length > more && <button type="button" onClick={() => setMore(more + 50)} style={{ ...act, width: '100%', padding: 12 }}>और दिखाएँ ({miss.length - more} बाक़ी)</button>}{!miss.length && <None>सबकी तारीख़ भरी है ✅</None>}</>}

      {sheet === 'msg' && <Words m={d.msg} close={() => setSheet(null)} done={x => { setD(o => ({ ...o, msg: x })); setSheet(null); setMsg('✅ संदेश बदल गया'); }} />}
      {sheet && sheet !== 'msg' && <DobSheet x={sheet} close={() => setSheet(null)} done={async x => { setSheet(null); setMsg(x); await load(); }} />}
    </Page>
  );
}
const H3 = { fontSize: 15, fontWeight: 900, margin: '12px 0 7px' };

/** ✏️ संदेश के शब्द — मालिक */
function Words({ m, close, done }) {
  const [f, setF] = useState({ cust: m.cust, nom: m.nom, jan1: m.jan1, offer: m.offer }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), S = k => v => setF(x => ({ ...x, [k]: v }));
  const save = async () => { setBusy(true); setErr(''); try { done((await apiPut('/api/birthdays/msg', f)).msg); } catch (e) { setErr(e.message); setBusy(false); } };
  const Box = (k, l) => <label key={k} style={{ display: 'block', fontSize: 13, fontWeight: 800, marginBottom: 10 }}>{l}<textarea value={f[k]} onChange={e => S(k)(e.target.value)} rows={5} style={{ ...fld, resize: 'vertical', lineHeight: 1.5 }} />{f[k] !== m.std[k] && <button type="button" onClick={() => S(k)(m.std[k])} style={{ ...act, padding: '5px 9px', marginTop: 5 }}>↩️ पहले वाला संदेश</button>}</label>;
  return (
    <BottomSheet title="✏️ बधाई का संदेश" close={close}>
      <div style={{ ...small, marginBottom: 10 }}>{'{नाम}, {ग्राहक} और {रिश्ता}'} की जगह अपने-आप सही नाम आ जाता है। नीचे दुकान का पता और नंबर ख़ुद जुड़ता है।</div>
      {Box('cust', 'ग्राहक के जन्मदिन पर')}{Box('nom', 'नॉमिनी के जन्मदिन पर (जब नॉमिनी का अपना नंबर न हो)')}{Box('jan1', 'नए साल पर')}
      <F l="ऑफ़र जोड़ें (वैकल्पिक)" placeholder="जैसे: इस हफ़्ते सर्विस पर 10% छूट" v={f.offer} set={S('offer')} hint="ख़ाली छोड़ें तो नहीं जाएगा" />
      <div style={{ ...small, fontWeight: 800 }}>ऐसा दिखेगा:</div><pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, background: '#dcfce7', borderRadius: 12, padding: 11, margin: '4px 0 12px' }}>{wishText({ name: 'Ramesh Kumar' }, { ...m, ...f })}</pre>
      <Err>{err}</Err><button type="button" onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button>
    </BottomSheet>
  );
}
/** 🖨️ महीने की सूची काग़ज़ पर */
function printList(rows, name) {
  const w = window.open('', '_blank'); if (!w) { window.alert('Popup बंद है। browser में इस app के popup चालू करें।'); return; }
  const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Birthday_${e(name)}</title><style>@page{size:A4;margin:10mm}body{font-family:Arial,sans-serif;font-size:12px;margin:14px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:5px 6px;text-align:left}th{background:#eee}</style></head><body><h2 style="margin:0 0 8px">VP HONDA · ${e(name)} के जन्मदिन (${rows.length})</h2><table><tr><th>तारीख़</th><th>नाम</th><th>कौन</th><th>फ़ोन</th><th>गाड़ी</th></tr>${rows.map(r => `<tr><td>${e(day(r.md))}</td><td><b>${e(nice(r.name))}</b></td><td>${r.of ? `${e(r.rel || 'नॉमिनी')}, ग्राहक ${e(nice(r.of))}` : 'ग्राहक'}</td><td>${e(r.ph)}</td><td>${e(r.veh)}</td></tr>`).join('')}</table></body></html>`);
  w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* बंद कर दी */ } }, 350);
}

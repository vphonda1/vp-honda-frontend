// ════════════════════════════════════════════════════════════════════════════
// utils/xlsxMake.js — 📗 सजी हुई .xlsx: रंग वाला heading, रुपये का रूप, चालू formula, छपाई A4 पर 🆕
// ════════════════════════════════════════════════════════════════════════════
// 'xlsx' library (400 KB) रंग और चौड़ाई नहीं डालती, इसलिए बाहर भेजने वाली Excel यहाँ सीधे बनती है. कोई library नहीं.
//   makeXlsx([{ name, cols: [चौड़ाई], rows: [[खाना]], freeze: ऊपर की कितनी पंक्ति रुके, filter: 'A4:K4', wide: true = A4 आड़ा }])
//   खाना = 'लिखा' | 12.5 | null | { v, s, f }     s = head · title · sub · money · int · text · bold · total · totalInt · date · note · center    f = formula (बिना =), v = उसका अभी का मान
// ════════════════════════════════════════════════════════════════════════════
const TE = new TextEncoder();
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const x = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const colName = i => { let s = ''; for (let n = i + 1; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
/** '2026-11-23' → Excel की तारीख़ */
export const xlDate = d => (/^\d{4}-\d\d-\d\d$/.test(d || '') ? Math.round(Date.parse(d) / 864e5) + 25569 : null);

const S = ['', 'title', 'sub', 'head', 'text', 'money', 'int', 'date', 'bold', 'total', 'totalInt', 'note', 'center'];
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00;-#,##0.00;0.00"/><numFmt numFmtId="165" formatCode="dd\\-mm\\-yyyy"/></numFmts>
<fonts count="5"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF9F1239"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF475569"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE9D0"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${[
  [0, 1, 0, 0, ''], [0, 2, 0, 0, ''], [0, 3, 2, 1, '<alignment horizontal="center" vertical="center" wrapText="1"/>'], [0, 0, 0, 1, '<alignment vertical="top" wrapText="1"/>'], [164, 0, 0, 1, '<alignment vertical="top"/>'], [1, 0, 0, 1, '<alignment horizontal="center" vertical="top"/>'], [165, 0, 0, 1, '<alignment horizontal="center" vertical="top"/>'],
  [0, 4, 0, 1, '<alignment vertical="top" wrapText="1"/>'], [164, 4, 3, 1, ''], [1, 4, 3, 1, '<alignment horizontal="center"/>'], [0, 0, 0, 0, '<alignment vertical="top" wrapText="1"/>'], [0, 0, 0, 1, '<alignment horizontal="center" vertical="top"/>'],
].map(([n, f, l, b, a]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${a ? ` applyAlignment="1">${a}</xf>` : '/>'}`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const cell = (c, ref) => {
  if (c === null || c === undefined || c === '') return ''; const o = typeof c === 'object' ? c : { v: c }, st = Math.max(0, S.indexOf(o.s || (typeof o.v === 'number' ? 'money' : 'text'))), a = `r="${ref}" s="${st}"`;
  if (o.f) return `<c ${a}${typeof o.v === 'string' ? ' t="str"' : ''}><f>${x(o.f)}</f><v>${x(o.v ?? 0)}</v></c>`;
  if (o.v === '' || o.v === null || o.v === undefined) return `<c ${a}/>`;
  return typeof o.v === 'number' ? `<c ${a}><v>${o.v}</v></c>` : `<c ${a} t="inlineStr"><is><t xml:space="preserve">${x(o.v)}</t></is></c>`;
};
const sheetXml = (s, i) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"${i ? '' : ' tabSelected="1"'}>${s.freeze ? `<pane ySplit="${s.freeze}" topLeftCell="A${s.freeze + 1}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="14"/><cols>${s.cols.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${s.rows.map((r, n) => (r && r.length ? `<row r="${n + 1}"${r.h ? ` ht="${r.h}" customHeight="1"` : ''}>${r.map((c, k) => cell(c, `${colName(k)}${n + 1}`)).join('')}</row>` : '')).join('')}</sheetData>${s.filter ? `<autoFilter ref="${s.filter}"/>` : ''}${s.merge?.length ? `<mergeCells count="${s.merge.length}">${s.merge.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${s.wide ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L${x(x(s.name))}&amp;RPage &amp;P / &amp;N</oddFooter></headerFooter></worksheet>`;

/** [[नाम, लिखा या bytes]] → zip. 🆕 CA को सारे काग़ज़ एक ZIP में भी इसी से (utils/docPack.js) */
export async function zipOf(files, type = 'application/zip') {
  const zip = typeof CompressionStream !== 'undefined', out = [], cd = []; let at = 0;
  for (const [name, text] of files) {
    const u = typeof text === 'string' ? TE.encode(text) : text, z = zip ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()) : u, nm = TE.encode(name), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), crc = crc32(u), T = 0x5a210000;
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, zip ? 8 : 0, true); h.setUint32(10, T, true); h.setUint32(14, crc, true); h.setUint32(18, z.length, true); h.setUint32(22, u.length, true); h.setUint16(26, nm.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, zip ? 8 : 0, true); c.setUint32(12, T, true); c.setUint32(16, crc, true); c.setUint32(20, z.length, true); c.setUint32(24, u.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, at, true);
    out.push(h, nm, z); cd.push(c, nm); at += 30 + nm.length + z.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cd.reduce((t, b) => t + b.byteLength, 0), true); e.setUint32(16, at, true);
  return new Blob([...out, ...cd, e], { type });
}

export async function makeXlsx(sheets) {
  const q = n => `'${n.replace(/'/g, "''")}'`, names = sheets.flatMap((s, i) => [...(s.freeze ? [`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${x(q(s.name))}!$${s.freeze}:$${s.freeze}</definedName>`] : []), ...(s.filter ? [`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${x(q(s.name))}!${s.filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>`] : [])]).join('');
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const files = [
    ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${M}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${names ? `<definedNames>${names}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES], ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, i)]),
  ];
  return zipOf(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

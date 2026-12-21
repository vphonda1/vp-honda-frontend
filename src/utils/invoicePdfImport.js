// ════════════════════════════════════════════════════════════════════════════
// invoicePdfImport.js — Vehicle / Service Tax Invoice PDF import 🆕 (जगह बदली, नियम वही)
//
// यह पूरा code पहले InvoiceManagementDashboard.jsx के अंदर था (Import Vehicle Tax
// Invoice / Import Service PDFs बटन). अब import सिर्फ़ "📥 इंपोर्ट केंद्र" से होता है,
// इसलिए code यहाँ ले आया — parser और सारे नियम अक्षरशः वही हैं:
//   • PDF का text backend (/api/invoices/parse-pdf) से
//   • parseVPHondaInvoice — VP Honda bill का पूरा parser
//   • FIX 2: Vehicle बटन → invoiceType 'vehicle'; Service → parser का पहचाना type
//   • FIX 3: पहले से मौजूद invoice number छोड़ो (उसी batch में भी)
//   • FIX 4: part का total / GST 0 हो तो दोबारा जोड़ो, invoice total भी
//   • गलती वाली PDF भी बचा कर रखो (importError के साथ)
//   • localStorage 'invoices' + MongoDB, Reminders के लिए customerServiceData,
//     partsInventory में parts की गिनती
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';

// ── NO pdfjs-dist needed! PDF parsing happens on backend (Node.js) ──────────
// Backend route: POST /api/invoices/parse-pdf

const getLS = (k, fb=[]) => { try{const v=localStorage.getItem(k);return v?JSON.parse(v):fb;}catch{return fb;} };

// Extract PDF text via backend API — zero browser worker issues
const extractPDFText = async (file) => {
  const formData = new FormData();
  formData.append('pdf', file);

  const res = await fetch(api('/api/invoices/parse-pdf'), {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Server error' }));
    throw new Error(err.error || 'PDF parse failed');
  }

  const data = await res.json();
  if (!data.text) throw new Error(data.error || 'No text extracted');

  console.log('📄 PDF extracted via backend, length:', data.text.length);
  return data.text;
};

// ═══════════════════════════════════════════════════════════════════════════
// VP HONDA INVOICE PARSER
// ═══════════════════════════════════════════════════════════════════════════
export const parseVPHondaInvoice = (text, filename) => {
  const flat = text.replace(/\n/g,' ').replace(/\s+/g,' ');
  const lines = text.split('\n').map(l=>l.trim()).filter(Boolean);

  const find = (patterns, fb='') => {
    for (const p of patterns) {
      const m = flat.match(p) || text.match(p);
      if (m) return (m[1]||m[0]).trim();
    }
    return fb;
  };

  // Invoice No
  const invoiceNumber = find([
    /Invoice\s*No\s*[:-]+\s*(\d+)/i,
    /Invoice\s*#\s*(\d+)/i,
    /INV[- ](\d+)/i,
  ], String(Math.floor(Math.random()*900000+100000)));

  // Date
  const rawDate = find([
    /Invoice\s*Date\s*[:-]*\s*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i,
    /Date\s*[:-]\s*(\d{2}-\d{2}-\d{4})/i,
    /(\d{2}-\d{2}-\d{4})/,
  ]);
  let invoiceDate = new Date().toISOString().split('T')[0];
  if (rawDate) {
    try {
      const pts = rawDate.split(/[-\/]/);
      if (pts.length===3) {
        const yr = pts[2].length===2 ? '20'+pts[2] : pts[2];
        const d = new Date(`${yr}-${pts[1].padStart(2,'0')}-${pts[0].padStart(2,'0')}`);
        if (!isNaN(d)) invoiceDate = d.toISOString().split('T')[0];
      }
    } catch {}
  }

  // Customer name — filename is most reliable (e.g. _522_SANJAY_JATAV.pdf)
  let customerName = '';
  // Step 1: Extract from filename (remove invoice number, underscores, .pdf)
  const fnClean = filename.replace(/\.pdf$/i,'').replace(/^[_\d]+/,'').replace(/[_]+/g,' ').trim();
  if (fnClean && fnClean.length > 2 && !/^unknown$/i.test(fnClean)) {
    customerName = fnClean.toUpperCase();
  }
  // Step 2: If filename didn't work, try Leagal Name from PDF (skip V P HONDA / Dealer Name)
  if (!customerName) {
    const allLN = [];
    const lnRe = /Leagal\s*Name\s*[:-]*\s*([A-Z][A-Z ]{2,50}?)(?=\s+(?:Address|Father|Phone|Dist|City|State|PIN|Email|Aadhar|PAN|GSTIN|Customer))/gi;
    let lnM;
    while ((lnM = lnRe.exec(flat)) !== null) allLN.push(lnM[1].trim());
    customerName = allLN.find(n => !/V\s*P\s*HONDA|DEALER|VPHONDA/i.test(n)) || '';
  }
  if (!customerName) customerName = 'Unknown';

  // Phone
  const customerPhone = find([
    /Phone\s*\(M\)\s*[:-]?\s*([6-9]\d{9})/i,
    /\b([6-9]\d{9})\b/,
  ]);

  // Vehicle model — "Model No : SP125 DLX DISK"
  const vehicle = find([
    /Model\s*No\s*[:-]*\s*([A-Z][A-Z0-9 ]{3,30}?)(?=\s+(?:Colour|Color|Engine|Frame|Jobcard|Service|Sale|Model\s*Code))/i,
    /(?:Activa|Shine|Hornet|SP\s*125|CB\d|NXR|Dio|Grazia|Unicorn|Livo|Dream)\s*[A-Z0-9 ]{0,20}/i,
  ]);

  // Reg No — "Veh Number :- MP04WA9535"
  const regNo = find([
    /Veh(?:icle)?\s*Number\s*[:-]+\s*([A-Z]{2}\s*\d{2}\s*[A-Z]{1,3}\s*\d{4})/i,
    /\b([A-Z]{2}\d{2}[A-Z]{1,3}\d{4})\b/,
  ]);

  const frameNo  = find([/Frame\s*No\s*[:-]*\s*([A-Z0-9]{10,})/i]);
  const engineNo = find([/Engine\s*No\s*[:-]*\s*([A-Z0-9]{10,})/i]);
  const paymentMode = find([/Payment\s*Mode\s*[:-]*\s*(CASH|FINANCE|CHEQUE|UPI|NEFT|DD)/i], 'CASH');
  
  // Service details
  const serviceKm = find([/Service\s*KM\s*[:-]*\s*(\d{1,6})/i]);
  const serviceType = find([/Service\s*Type\s*[:-]*\s*(FREE|PAID)/i]);
  let serviceNumber = '';
  const svcM = flat.match(/(\d+)\s*(?:st|nd|rd|th)\s*Service/i);
  if (svcM) serviceNumber = svcM[1];
  if (!serviceNumber) { const smh = flat.match(/SMH\s*\/\s*(\d+)/i); if (smh) serviceNumber = smh[1]; }

  // Total — "Total Invoice Value(In Figure) ₹ 861.00"
  const rawTotal = find([
    /Total\s*Invoice\s*Value\s*\([Ii]n\s*[Ff]igure\)\s*[₹Rs.\s]*([\d,]+\.\d{2})/i,
    /Total\s*Invoice\s*Value[^₹]*[₹]\s*([\d,]+\.\d{2})/i,
    /Invoice\s*Value\(?[Ii]n\s*[Ff]igure\)?[₹Rs.\s]*([\d,]+\.\d{2})/i,
    /Grand\s*Total[^₹]*[₹]\s*([\d,]+\.\d{2})/i,
    /Total\s*Parts\s*Amount[^₹]*[₹]\s*([\d,]+\.\d{2})/i,
    /₹\s*([\d,]+\.\d{2})\s*Total\s*Labour/i,
  ]);
  const pdfTotal = parseFloat((rawTotal||'0').replace(/,/g,'')) || 0;

  // fallbackTotal removed — unreliable

  const rawTax = find([
    /Total\s*Tax\s*Amount\s*[:-]?\s*[₹Rs.\s]*([\d,]+\.\d{2})/i,
    
  ]);
  const taxAmount = parseFloat((rawTax||'0').replace(/,/g,'')) || 0;

  // ── Parts extraction — VP Honda Invoice format ───────────────────────────────
  // PDF table: SrNo PartNo HSN MRP MRPdisc% ₹UnitPrice Qty UoM ₹TotalAmt Disc% ₹DiscAmt ₹TaxableAmt
  // Descriptions appear separately in PDF — use lookup
  const items = [];
  
  const NOISE = /^(GSTIN|BCYPD|VPHONDA|STATE|PHONE|EMAIL|ADDRES|NARSIN|PARWAL|BHOPAL|JHIRNI|CICPJ|PRINT|SCAN|Total|HSN|SAC|SGST|CGST|IGST|Cess|Rate|Amou)/i;

  // Honda part description lookup (common service parts)
  const DESC_MAP = {
    // ── Service parts (original) ──────────────────────────────────────────
    '08233-2MA-F1LG1': 'ENGINE OIL ILIN 900ML 5W30MA',
    '08233-2MAF1LG1':  'ENGINE OIL ILIN 900ML 5W30MA',
    '08233-2MB-F0LG1': 'ENGINE OIL 600ML 5W30MA',
    '15412-K0N-D01':   'FILTER COMP ENGINE OIL',
    '15412-K0N-DO1':   'FILTER COMP ENGINE OIL',
    '17220-K0N-D00':   'ELEMENT COMP AIR CLEANER',
    '17220-K0N-D0C':   'ELEMENT COMP AIR CLEANER',
    '17220-K0N-DOO':   'ELEMENT COMP AIR CLEANER',
    '17210-K0N-D00':   'ELEMENT AIR CLEANER',
    '17210-K0L-D00':   'ELEMENT AIR CLEANER',
    '17210-K3C-D10':   'ELEMENT AIR CLEANER',
    '17210-KVT-D00':   'ELEMENT AIR CLEANER',
    '17211-K14-901':   'ELEMENT COMP AIR CLEANER',
    '17211-KTE-651':   'ELEMENT COMP AIR CLEANER',
    '94109-12000':     'WASHER 12MM DRAIN',
    '94109-14000':     'WASHER 14MM DRAIN',
    '91307-KRM-840':   'O-RING 18X31',
    '91307-KRM-841':   'O-RING 18X31',
    '91306-KYJ-840':   'O-RING',
    '06455-KYJ-930':   'PAD SET FR', '06455-KYJ-940': 'PAD SET FR',
    '06455-K0N-D01':   'PAD SET FR', '06455-K44-D01': 'PAD SET FR',
    '06455-K0V-AG1':   'PAD SET FR BRAKE', '06455-K67-951': 'PAD SET FR',
    '06455-KPP-N02':   'PAD SET FR BRAKE',
    '06435-KYJ-930':   'SHOE SET RR BRAKE', '06435-K0N-D01': 'SHOE SET RR BRAKE',
    '06430-KWP-900':   'SHOE SET BRAKE', '06430-K3C-D10': 'SHOE SET BRAKE',
    '06410-K67-900':   'DAMPER SET WHEEL', '06410-KWS-901': 'DAMPER SET WHEEL',
    '42711-K0N-D01':   'TIRE RR', '42711-KYJ-901': 'TIRE RR',
    '22401-K0N-D01':   'CLUTCH CABLE',
    '22870-K0N-D00':   'CABLE COMP CLUTCH', '22870-K0N-601': 'CABLE COMP CLUTCH',
    '23100-K0N-D01':   'CHAIN DRIVE',
    '32213850-784007020': 'HONDA CHAIN CLEANER & LUBE 400ML',
    '32213850-764007020': 'HONDA CHAIN CLEANER & LUBE 400ML',
    '18291-K0N-D00':   'GASKET EX PIPE',
    '30410-K0N-D01':   'SPARK PLUG',
    '88210-K38-041ZA': 'MIRROR COMP R*NH1*', '88210-K38-941ZA': 'MIRROR COMP R*NH1*',
    '88210-K0P-D00ZA': 'MIRROR COMP L', '88220-K0P-D00ZA': 'MIRROR COMP R',
    '88220-K38-941ZA': 'MIRROR COMP L*NH1*',
    '50661-K0N-D00':   'RUBBER MAIN STEP', '50661-KYJ-900': 'RUBBER MAIN STEP',
    // ── Parts from Excel (parts.xlsx) ────────────────────────────────────
    '01721-K0L-D00':   'AIR FILTER AND SEAL KIT',
    '02212-K0N-A00':   'CLUTCH ASSY KIT', '02220-K0N-A00': 'CLUTCH PLATE KIT',
    '02380-K0N-D01':   'CHAIN SPROCKET KIT', '02380-K14-910': 'CHAIN SPROCKET KIT',
    '02380-KTE-P11':   'CHAIN SPROCKET KIT SHINE', '02380-KWB-601': 'CHAIN SPROCKET KIT',
    '06303-K0L-D00':   'BRACKET FR NUMBER PLATE',
    '070ST-KOL-008':   'DLC COUPLER',
    '08270-99903':     'BRAKE FLUID DOT-3',
    '08307-COM-A00':   'CUSHION OIL TYPE 2F',
    '09105-KTE-A00':   'WHEEL BEARING KIT REAR', '09105-KTE-A01': 'WHEEL BEARING KIT REAR',
    '09106-KTE-A01':   'WHEEL BEARING KIT FRONT',
    '11394-K0N-D00':   'GASKET R CRANKCASE COVER', '11394-K3C-D11': 'GASKET R COVER',
    '12391-K0N-D01':   'GASKET COMP HEAD COVER', '12391-K0P-D01': 'GASKET COMP CYLINDER HEAD',
    '12391-K0V-A01':   'GASKET COMP HEAD COVER', '12391-KRM-840': 'GASKET HEAD COVER',
    '12391-KWP-900':   'GASKET HEAD COVER',
    '16707-K0L-D01':   'FILTER SET', '16707-K0Y-D01': 'FILTER SET',
    '17611-KFN-850':   'CUSHION FR FUEL TANK',
    '17910-K0L-601':   'CABLE COMP A THROTTLE', '17910-K0N-601': 'CABLE COMP A THROTTLE',
    '17910-K0N-D81':   'CABLE COMP A THROTTLE', '17910-K0P-661': 'CABLE COMP A THROTTLE',
    '17910-K0P-671':   'CABLE COMP A THROTTLE', '17910-K0P-DA1': 'CABLE COMP A THROTTLE',
    '17910-K0V-B01':   'CABLE COMP A THROTTLE', '17910-K3C-D11': 'CABLE COMP A THROTTLE',
    '17910-KTE-911':   'CABLE COMP THROTTLE',
    '17920-K0L-601':   'CABLE COMP B THROTTLE', '17920-K0N-D01': 'CABLE COMP B THROTTLE',
    '17920-K0N-D81':   'CABLE COMP B THROTTLE', '17920-K0P-661': 'CABLE COMP B THROTTLE',
    '17920-K0P-671':   'CABLE COMP B THROTTLE', '17920-K0P-DA1': 'CABLE COMP B THROTTLE',
    '17920-K0V-A01':   'CABLE COMP B THROTTLE', '17920-K0V-B01': 'CABLE COMP B THROTTLE',
    '17920-K3C-D11':   'CABLE COMP B THROTTLE', '17920-KWP-305': 'CABLE SET THROTTLE',
    '18355-KON-DJO':   'COVER MUFFLER',
    '21395-K0L-D00':   'GASKET TRANSMISSION CASE',
    '22100-KWP-D01':   'OUTER COMP CLUTCH',
    '22120-K0N-D01':   'CENTER CLUTCH', '22120-K0V-A02': 'CENTER CLUTCH',
    '22123-K0P-D00':   'ROLLER SET WEIGHT',
    '22201-K0V-A02':   'DISK CLUTCH FRICTION', '22201-K55-602': 'DISK CLUTCH FRICTION',
    '22202-K0V-B01':   'DISK B CLUTCH FRICTION',
    '22321-K0V-A02':   'PLATE CLUTCH', '22321-KWB-601': 'PLATE CLUTCH',
    '22355-K0N-D01':   'PLATE CLUTCH PRESSURE', '22355-K55-602': 'PLATE CLUTCH PRESSURE',
    '22535-K0P-D00':   'WEIGHT SET CLUTCH',
    '23100-K0L-D01':   'BELT DRIVE', '23100-K0P-D01': 'BELT DRIVE',
    '23100-K24-901':   'BELT DRIVE', '23100-K24-903': 'BELT DRIVE',
    '23411-K0P-600':   'SHAFT DRIVE', '23421-K0P-D00': 'SHAFT COUNTER',
    '23422-K0P-600':   'GEAR COUNTER', '23430-K0P-DA1': 'GEAR COMP FINAL',
    '30400-K0V-A21':   'ENGINE CONTROL UNIT',
    '30700-K0L-D01':   'CAP ASSY NOISE SUPPRESSOR', '30700-K0V-A01': 'CAP ASSY NOISE SUPPRESSOR',
    '31906-KTE-911':   'PLUG SPARK (UR6DC)', '31917-KWP-D01': 'SPARK PLUG MR7C-9N',
    '32100-K0V-BK0':   'HARNESS WIRE',
    '33400-K0N-D01':   'LIGHT ASSY WINKER R FR', '33400-KWS-901': 'WINKER ASSY R FR',
    '33450-K0N-D01':   'LIGHT ASSY WINKER L FR', '33450-KWS-901': 'WINKER ASSY L FR',
    '33600-K0N-D01':   'LIGHT ASSY WINKER R RR', '33600-K0V-A01': 'WINKER ASSY R RR',
    '33650-K0N-D01':   'LIGHT ASSY WINKER L RR', '33650-K21-901': 'WINKER ASSY L RR',
    '33703-K0V-A01':   'COMP TAIL LIGHT', '33705-K0V-AC1': 'SOCKET COMP',
    '34901-KVN-971':   'BULB HEAD LIGHT (HS1)', '34904-KTE-910': 'BULB WINKER LIGHT (AMBER)',
    '34906-GBG-750':   'BULB TAIL LIGHT', '34909-KVE-900': 'BULB WEDGE BASE',
    '34930-KWA-930':   'BULB AMBER RR (12V 10W)',
    '35010-K0L-D00':   'KEY SET', '35010-K0V-AC1': 'KEY SET',
    '35130-K0L-D01':   'SW UNIT ENG STOP START', '35180-KWP-901': 'SW UNIT HORN',
    '35330-KYJ-901':   'SW COMP FR LEVER', '35340-KSP-B51': 'SW ASSY FR STOP',
    '35750-KWS-901':   'CONTACT NEUTRAL SWITCH',
    '38110-K0L-D01':   'HORN COMP', '38110-K0N-D81': 'HORN COMP',
    '38220-SNA-A51':   'BLADE FUSE 15A', '38221-SNA-A61': 'BLADE FUSE 20A',
    '43450-K0P-D01':   'CABLE COMP RR BRAKE', '43450-KWP-G12': 'CABLE COMP RR BRAKE',
    '43455-KSP-900':   'JOINT BRAKE ARM',
    '44820-KTE-911':   'GEAR SET SPEEDOMETER', '44820-KWP-900': 'GEAR SET SPEEDOMETER',
    '44830-K14-900':   'CABLE COMP SPEEDOMETER', '44830-KVT-940': 'CABLE COMP SPEEDOMETER',
    '45251-K0N-D01':   'DISK FR BRAKE',
    '45440-K86-D32':   'CABLE COMP LH FR BRAKE', '45440-KWP-G12': 'CABLE COMP LH FR BRAKE',
    '45450-K86-D32':   'CABLE COMP RH FR BRAKE', '45450-KWP-910': 'CABLE COMP FR BRAKE',
    '45450-KWP-G12':   'CABLE COMP RH FR BRAKE',
    '50281-KON-D00':   'GROMMET SHROUD',
    '50530-K0N-D00':   'BAR COMP SIDE STAND', '50530-K0N-D20': 'BAR COMP SIDE STAND',
    '50610-K0N-D00':   'BAR COMP STEP',
    '51490-K0L-D02':   'SEAL SET FR FORK', '51490-K14-C01': 'SEAL SET FR FORK',
    '51490-K23-902':   'SEAL SET FR FORK', '51490-KRM-852': 'SEAL SET FR FORK',
    '51490-KST-305':   'SEAL SET FR FORK', '51490-KTE-602': 'SEAL SET FR FORK',
    '51490-KWL-003':   'SEAL SET FR FORK',
    '53105-KRC-900':   'END STEERING HANDLE',
    '53140-K0N-D00':   'GRIP COMP THROTTLE', '53140-K38-940': 'GRIP COMP THROTTLE',
    '53146-KRB-901':   'GRIP COMP THROTTLE',
    '53172-K0P-DA0':   'BRACKET L BRAKE LEVER', '53172-KWP-910': 'BRACKET L BRAKE LEVER',
    '53175-K0N0-D01':  'LEVER COMP R HANDLE', '53175-KVG-A21': 'LEVER R STEERING HANDLE',
    '53175-KWP-D00':   'LEVER R STEERING HANDLE',
    '53178-K0N-D00':   'LEVER COMP L HANDLE', '53178-KWP-D00': 'LEVER L STEERING HANDLE',
    '53209-GAH-000':   'CLIP HEAD LIGHT', '53250-K0P-D00ZA': 'COVER COMP HANDLE RR',
    '61200-K0V-AJ0ZG': 'SET ILLUS FR COWL', '61220-K0V-A00ZA': 'SET ILLUS WINDSCREEN',
    '61300-K3C-D10ZD': 'SET ILLUS FR VISOR', '61306-K1K-D50ZC': 'GARNISH L FR',
    '61310-K0N-D00ZE': 'SET ILLUS R FR GARNISH', '61310-K0N-DU0ZD': 'SET ILLUS R FR GARNISH',
    '61311-K0N-DZ0':   'COVER H L RR', '61311-KTE-D80': 'COVER HEAD LIGHT RR',
    '67111-K0V-A00':   'GARNISH SCREEN', '77156-K0N-D01': 'CABLE COMP SEAT LOCK',
    '80101-K0V-AJ0':   'FENDER REAR',
    '83551-300-000':   'GROMMET AIR CLEANER', '83551-376-00': 'GROMMET SIDE COVER',
    '90103-K38-940':   'BOLT ADAPTER 10MM', '90104-KT2-000': 'SCREW SPL 6X14',
    '90108-KZL-860':   'BOLT SIDE STAND PIVOT',
    '90116-SO0-003':   'CLIP BPR SEAL', '90116-SP0-003': 'CLIP BPR SEAL',
    '90201-MW3-620':   'NUT HEX 10MM',
    '91003-K0P-D01':   'BEARING BALL RADIAL 6301', '91006-KWP-G31': 'BEARING BALL RADIAL 6201',
    '91007-KWP-G32':   'BEARING BALL RADIAL 6202', '91009-K0J-N01': 'BEARING BALL RADIAL 60/22',
    '91104-KCW-880':   'BEARING BALL RADIAL 6204',
    '91202-K0V-A01':   'OIL SEAL 12X22X5', '91203-K0V-A01': 'OIL SEAL 20X32X6',
    '91210-K0N-D01':   'OIL SEAL 22.3X32X6',
    '95015-42000':     'NUT ADJUST', '98200-40750': 'FUSE 7.5A (MINI)',
    'CEAT-90/100-10':  'SCOTTY TYRE',
    'P05':             'NO. PLATE COVER', 'P05 (B)': 'NO. PLATE COVER',
    'CONSUM':          'CONSUMABLE CHARGES', 'LABOUR': 'LABOUR CHARGES',
  };

  // Try to find descriptions from text for unknown parts
  const findDescription = (partNo) => {
    // Check known parts first
    const upper = partNo.toUpperCase().trim();
    for (const [key, desc] of Object.entries(DESC_MAP)) {
      if (upper.includes(key.toUpperCase()) || key.toUpperCase().includes(upper)) return desc;
    }
    // Try to find description near part number in text
    const idx = flat.indexOf(partNo);
    if (idx >= 0) {
      const before = flat.slice(Math.max(0, idx - 100), idx);
      const descMatch = before.match(/([A-Z][A-Z \/\-\.]{3,40})\s*$/);
      if (descMatch && !NOISE.test(descMatch[1])) return descMatch[1].trim();
    }
    return partNo; // fallback to part number
  };

  // PRIMARY STRATEGY: rowPat runs FIRST — exact taxable from PDF columns
  // Part number allows optional space+digits for split parts: "32213850- 764007020"
  const rowPat = /\b(\d{1,2})\s+([\w\-()]{3,19}(?:\s+\d{5,10})?)\s+(\d{4,10}|NA)\s+(\d{1,6})\s+(\d{1,3})\s+[₹Rs.\s]*([\d,]+\.\d{2})\s+(\d+)\s+(?:No|Nos|Pc|Pcs|Set)[,'\.\s]?\w*\s+[₹Rs.\s]*([\d,]+\.\d{2})\s+(\d{1,3})\s+[₹Rs.\s]*([\d,]+\.\d{2})\s+[₹Rs.\s]*([\d,]+\.\d{2})/g;

  let m;
  while ((m = rowPat.exec(flat)) !== null) {
    const partNo = m[2].replace(/\s+/g,'').trim();
    if (NOISE.test(partNo)) continue;
    if (items.find(i => i.partNo === partNo)) continue;
    const taxableAmt = parseFloat(m[11].replace(/,/g,'')) || 0;
    items.push({
      partNo, description: findDescription(partNo), hsn: m[3],
      mrp: parseFloat(m[4])||0, unitPrice: parseFloat(m[6].replace(/,/g,''))||0,
      quantity: parseInt(m[7])||1,
      total: taxableAmt, taxableAmt,
      discPct: parseFloat(m[9])||0, discAmt: parseFloat(m[10].replace(/,/g,''))||0,
    });
  }
  if (items.length > 0) console.log('📦 rowPat:', items.length, items.map(i=>i.partNo+':₹'+i.total));

  // STRATEGY B: fallback — only if rowPat found nothing
  if (items.length === 0) {
    const KNOWN_PARTS = Object.keys(DESC_MAP).filter(k => k !== 'P05' && k !== 'P05 (B)' && k !== 'CONSUM' && k !== 'LABOUR' && k !== 'CEAT-90/100-10');
    
    const allLines = text.split('\n').map(l => l.trim()).filter(Boolean);
    
    for (const line of allLines) {
      // Skip non-parts lines
      if (/^(Total|HSN|SAC|GSTIN|SGST|CGST|IGST|Rate|Amount|Cess|Narsin|Phone|Email|Address|Dealer|State|PIN|Dist|City|PAN|Frame|Engine|Model|Colour|Jobcard|Service|Menu|Pick|Sale|Selling|Invoice|Order|Document|Customer|Leagal|Father|Aadhar|Bill|Place)/i.test(line)) continue;
      
      // Count ₹ amounts in line
      const amounts = [];
      const amRe = /₹\s*([\d,]+\.\d{2})/g;
      let am;
      while ((am = amRe.exec(line)) !== null) {
        amounts.push(parseFloat(am[1].replace(/,/g, '')));
      }
      if (amounts.length < 2) continue; // Need at least 2 ₹ values for a parts row
      
      // Extract part number: strip leading SrNo (1-2 digits), then match Honda pattern
      // Line starts with: SrNo(1-2d) + PartNo + HSN(7-8d) + MRP(1-3d) + Disc(1-3d) + ₹
      const beforeFirstRupee = line.split('₹')[0].trim();
      let partNo = '';
      
      // Method 1: Match against known parts
      for (const known of KNOWN_PARTS) {
        if (beforeFirstRupee.includes(known)) {
          partNo = known;
          break;
        }
      }
      
      // Method 2: Smart extraction — Honda parts: various lengths
      if (!partNo) {
        let cleaned = beforeFirstRupee;
        const dashIdx = cleaned.indexOf('-');
        if (dashIdx >= 4) {
          const digitsBeforeDash = cleaned.slice(0, dashIdx);
          if (/^\d+$/.test(digitsBeforeDash)) {
            // Strip SrNo: 1-digit if 6 chars (1+5), 2-digit if 7 chars (2+5), etc.
            const partStartLen = 5; // Honda parts start with 5 digits typically
            const srNoLen = digitsBeforeDash.length - partStartLen;
            if (srNoLen >= 1 && srNoLen <= 2) {
              cleaned = cleaned.slice(srNoLen);
            } else if (digitsBeforeDash.length >= 9) {
              // 8-digit part (like 32213850): SrNo = total - 8
              const srNo8 = digitsBeforeDash.length - 8;
              if (srNo8 >= 1 && srNo8 <= 2) cleaned = cleaned.slice(srNo8);
              else cleaned = cleaned.slice(1); // default: strip 1 digit SrNo
            }
          }
          // Match Honda part patterns:
          // A: 5dig-3alphanum-4to6alphanum (08233-2MA-F1LG1)
          // B: 5dig-5to6dig (94109-12000)
          // C: 8dig-9dig (32213850-784007020)
          const partMatch = cleaned.match(/^(\d{4,8}-[A-Z0-9]{1,4}-[A-Z0-9]{1,6}|\d{4,8}-\d{4,9})/);
          if (partMatch) {
            partNo = partMatch[1];
          }
        }
      }
      
      // Method 3: CONSUM / Labour / P05
      if (!partNo) {
        if (/CONSUM/i.test(line)) partNo = 'CONSUM';
        else if (/P05/i.test(beforeFirstRupee)) partNo = 'P05';
        else if (/Labour|Labor/i.test(line)) partNo = 'LABOUR';
      }
      
      // Method 4: Any alphanumeric with dash pattern not yet matched
      if (!partNo && beforeFirstRupee.match(/[A-Z]/i)) {
        const genMatch = beforeFirstRupee.match(/\d*([A-Z0-9]{2,5}-[A-Z0-9]{2,10}(?:-[A-Z0-9]{2,8})?)/i);
        if (genMatch && genMatch[1].length >= 5) partNo = genMatch[1];
      }
      
      if (!partNo) continue;
      if (items.find(i => i.partNo === partNo)) continue; // Skip duplicates
      
      // amounts: [unitPrice, totalAmt, discAmt, taxableAmt] — last one is taxable
      const taxableAmt = amounts[amounts.length - 1]; // Last ₹ = Taxable Amount
      const unitPrice = amounts[0]; // First ₹ = Unit Price
      
      // Extract MRP from text between part number and first ₹
      let mrp = unitPrice; // default fallback
      if (partNo && beforeFirstRupee.length > partNo.length + 5) {
        // After partNo, text has: HSN(7-8 digits) + MRP(2-6 digits) + Disc%(1-3 digits)
        const afterPart = beforeFirstRupee.slice(beforeFirstRupee.indexOf(partNo) + partNo.length);
        const nums = afterPart.match(/\d+/g);
        if (nums && nums.length >= 2) {
          // First number = HSN (7-8 digits), second = MRP, third = disc%
          const possibleMRP = nums.find((n, i) => i > 0 && n.length >= 2 && n.length <= 6 && parseInt(n) > 5);
          if (possibleMRP) mrp = parseFloat(possibleMRP);
        }
      }
      
      // Detect quantity from line
      let qty = 1;
      const qtyMatch = line.match(/(\d+)\s*(?:No|Nos|Pc|Pcs|Set)[,]?/i);
      if (qtyMatch) qty = parseInt(qtyMatch[1]) || 1;
      
      // Determine GST: CONSUM has 20% disc = 0% GST, others have 5% disc = 18% GST (9+9)
      // From TAX SUMMARY: items with HSN "NA" have 0% GST rate
      const isZeroGST = partNo === 'CONSUM';
      const gstRate = isZeroGST ? 0 : 18;
      
      const desc = findDescription(partNo);
      items.push({
        srNo: items.length + 1, partNo, hsn: '', description: desc,
        mrp, unitPrice, quantity: qty,
        total: taxableAmt, gstRate, gstAmount: isZeroGST ? 0 : +(taxableAmt * 0.18).toFixed(2),
      });
    }
    
    if (items.length > 0) console.log('📦 Strategy B:', items.length, items.map(i => i.partNo + ':₹' + i.total));
  }

  // Deduplicate by partNo
  const seen = new Set();
  const uniqueItems = [];
  for (const item of items) {
    const key = item.partNo.replace(/\s+/g,'').toUpperCase();
    if (!seen.has(key)) { seen.add(key); uniqueItems.push(item); }
  }
  items.length = 0;
  items.push(...uniqueItems);

  console.log('📦 Parts extracted:', items.length, items.map(i => `${i.partNo}: MRP=${i.mrp}, Taxable=${i.total}`));

  // ── Per-item GST: HSN=NA or CONSUM/P05 → 0% GST, others → 18% ────────────
  // VP Honda rule: items with HSN "NA" or discount ≥20% have 0% GST
  for (const item of items) {
    const hsnVal = String(item.hsn || '').trim().toUpperCase();
    const pn = String(item.partNo || '').toUpperCase();
    if (hsnVal === 'NA' || pn === 'CONSUM' || pn.startsWith('P05')) {
      // CONSUM and NA HSN items = 0% GST
      item.gstRate = 0;
      item.gstAmount = 0;
    } else {
      // Standard parts = 18% GST (9% SGST + 9% CGST)
      item.gstRate = 18;
      item.gstAmount = Math.round(item.total * 18 / 100 * 100) / 100;
    }
  }

  const itemsTotal = items.reduce((s,i) => s + (i.total||0), 0);
  const itemsGst   = items.reduce((s,i) => s + (i.gstAmount||0), 0);
  
  // ── Use PDF's Total Invoice Value & Total Tax Amount (most accurate) ───────
  let subtotal, gstRate, gstAmount, finalTotal;
  
  const effectiveTotal = pdfTotal;
  if (effectiveTotal > 0 && taxAmount > 0) {
    // PDF has both — use directly
    finalTotal = pdfTotal;
    gstAmount  = taxAmount;
    subtotal   = finalTotal - gstAmount;
  } else if (effectiveTotal > 0) {
    // PDF has total but no tax line — back-calculate from per-item GST
    finalTotal = pdfTotal;
    gstAmount  = itemsGst;
    subtotal   = itemsTotal;
  } else if (taxAmount > 0) {
    subtotal   = itemsTotal;
    gstAmount  = taxAmount;
    finalTotal = subtotal + gstAmount;
  } else {
    // No PDF totals — calculate from items
    subtotal   = itemsTotal;
    gstAmount  = itemsGst;
    finalTotal = Math.round((subtotal + gstAmount) * 100) / 100;
  }
  
  gstRate = subtotal > 0 ? Math.round(gstAmount / subtotal * 100) : 0;

  // If finalTotal still 0 but items exist, calculate correctly
  if (finalTotal === 0 && itemsTotal > 0) {
    subtotal = itemsTotal;
    // Calculate GST from individual items (some 18%, some 0%)
    gstAmount = items.reduce((sum, item) => sum + (item.gstAmount || 0), 0);
    gstAmount = +gstAmount.toFixed(2);
    finalTotal = +(subtotal + gstAmount).toFixed(2);
    gstRate = subtotal > 0 ? Math.round(gstAmount / subtotal * 100) : 0;
  }

  console.log('📊 Totals:', { itemsTotal, pdfTotal, taxAmount, itemsGst, subtotal, gstRate: gstRate+'%', gstAmount, finalTotal });

  // Invoice type — compute before return (no IIFE)
  const _isService = /Service\s*Type|Jobcard|1st\s*Service|2nd\s*Service|3rd\s*Service|SMH\/|AMC\s*NO|Service\s*KM|FREE\s*SERVICE/i.test(flat);
  const _isVehicle = /Sale\s*Date|Selling\s*Dealer|HMSI/i.test(flat) || (finalTotal > 50000 && !_isService);
  const invoiceType = _isService ? 'service' : _isVehicle ? 'vehicle' : finalTotal > 50000 ? 'vehicle' : 'service';

  return {
    invoiceNumber,
    invoiceDate,
    customerName:  customerName.replace(/\s+/g,' ').slice(0,60),
    customerPhone,
    vehicle:       vehicle ? vehicle.trim() : '',
    regNo,
    frameNo,
    engineNo,
    paymentMode,
    serviceKm: serviceKm ? parseInt(serviceKm) : null,
    serviceType: serviceType || '',
    serviceNumber: serviceNumber ? parseInt(serviceNumber) : null,
    items,
    parts: items,
    totals: {
      subtotal,
      gstRate,
      gstAmount,
      totalAmount: finalTotal,
    },
    invoiceType,
    importedFrom:  filename,
    importedAt:    new Date().toISOString(),
    customerId:    'imported-'+Date.now(),
    status:        'Active',
    rawText:       null, // not stored — saves localStorage space
  };
};

// ═══════════════════════════════════════════════════════════════════════════
// PDFs → invoices (पहले InvoiceManagementDashboard का processPDFFiles)
// onProgress(अभी, कुल)
// ═══════════════════════════════════════════════════════════════════════════
export async function importInvoicePDFs(files, importType = 'service', onProgress) {
  if (!files.length) return { added: [], errors: [], skipped: [], dbSaved: 0, message: 'कोई PDF नहीं चुनी' };
  onProgress?.(0, files.length);
  const existing = getLS('invoices',[]);
  const added = [], errors = [], skipped = [];

  // ✅ FIX 3: duplicate check — existing invoice numbers (don't overwrite)
  const existingNos = new Set(existing.map(i => String(i.invoiceNumber || i.id || '')));

  for (let i=0; i<files.length; i++) {
    const file = files[i];
    onProgress?.(i + 1, files.length);
    if (file.type !== 'application/pdf') continue;
    try {
      const text = await extractPDFText(file);
      console.log(`📄 ${file.name} — Extracted text (first 500):`, text.slice(0,500));
      const parsed = parseVPHondaInvoice(text, file.name);
      console.log(`✅ ${file.name} — Parsed:`, { 
        invoiceNo: parsed.invoiceNumber, 
        customer: parsed.customerName, 
        items: parsed.items.length, 
        total: parsed.totals.totalAmount 
      });

      // ✅ FIX 3: skip if already exists
      const invNo = String(parsed.invoiceNumber || '');
      if (invNo && existingNos.has(invNo)) {
        skipped.push(file.name);
        console.log(`⏭️ Skip duplicate: ${invNo}`);
        continue;
      }

      // ✅ FIX 2: force invoiceType from import button (vehicle or service)
      // Only override if parser couldn't determine type clearly
      if (importType === 'vehicle') {
        parsed.invoiceType = 'vehicle';
      }
      // For service: keep parser's detected type (it knows 1st Service, 2nd Service etc.)

      // ✅ FIX 4: ensure parts price not missing — recalculate if 0
      parsed.items = (parsed.items || []).map(item => {
        if (!item.totalAmount && item.unitPrice && item.quantity) {
          item.totalAmount = +(item.unitPrice * item.quantity).toFixed(2);
        }
        if (!item.gstAmount && item.totalAmount && item.gstRate) {
          item.gstAmount = +(item.totalAmount * item.gstRate / 100).toFixed(2);
        }
        return item;
      });

      // Recalculate totals if items were fixed
      if (parsed.items.length > 0 && parsed.totals.totalAmount === 0) {
        const subtotal = parsed.items.reduce((s, it) => s + (it.totalAmount || 0), 0);
        const gstAmount = parsed.items.reduce((s, it) => s + (it.gstAmount || 0), 0);
        parsed.totals.subtotal = +subtotal.toFixed(2);
        parsed.totals.gstAmount = +gstAmount.toFixed(2);
        parsed.totals.totalAmount = +(subtotal + gstAmount).toFixed(2);
      }

      existingNos.add(invNo); // prevent duplicate within same batch
      added.push(parsed);
    } catch (err) {
      console.error(`❌ ${file.name} Error:`, err);
      errors.push(file.name + ': ' + err.message);
      added.push({
        invoiceNumber: Math.floor(Math.random()*900000+100000),
        customerName: file.name.replace(/[_\-\d]+/g,' ').replace(/\.pdf$/i,'').trim().slice(0,40)||'Unknown',
        customerPhone:'', vehicle:'', regNo:'', items:[], parts:[],
        invoiceDate:new Date().toISOString().split('T')[0],
        totals:{subtotal:0,gstRate:18,gstAmount:0,totalAmount:0},
        importedFrom:file.name, importedAt:new Date().toISOString(),
        customerId:'imported-'+Date.now(), status:'Active',
        invoiceType: importType, // ✅ FIX 2: type even on error fallback
        importError: err.message,
      });
    }
  }

  localStorage.setItem('invoices', JSON.stringify([...added, ...existing]));

  // ── Save to MongoDB backend (cross-device sync) ──────────────────────────
  let dbSaved = 0;
  for (const inv of added) {
    try {
      const r = await fetch(api('/api/invoices'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({...inv, customerId: undefined, _id: undefined}),
      });
      if (r.ok) dbSaved++;
      else console.log('DB save error:', r.status, await r.text().catch(()=>''));
    } catch(e) { console.log('DB offline for', inv.invoiceNumber); }
  }
  console.log(`✅ ${dbSaved}/${added.length} invoices saved to MongoDB`);
  
  // ── Sync service data for Reminders ──────────────────────────────────────
  const svcData = getLS('customerServiceData', {});
  for (const inv of added) {
    const cid = inv.customerId;
    if (!svcData[cid]) svcData[cid] = {};
    const s = svcData[cid];
    s.customerName = inv.customerName; s.phone = inv.customerPhone;
    s.vehicle = inv.vehicle; s.regNo = inv.regNo;
    const sn = inv.serviceNumber;
    if (sn === 1) { s.firstServiceDate = inv.invoiceDate; s.firstServiceKm = inv.serviceKm; }
    if (sn === 2) { s.secondServiceDate = inv.invoiceDate; s.secondServiceKm = inv.serviceKm; }
    if (sn === 3) { s.thirdServiceDate = inv.invoiceDate; s.thirdServiceKm = inv.serviceKm; }
    if (sn === 4) { s.fourthServiceDate = inv.invoiceDate; s.fourthServiceKm = inv.serviceKm; }
    if (sn === 5) { s.fifthServiceDate = inv.invoiceDate; s.fifthServiceKm = inv.serviceKm; }
    if (sn) { s.lastServiceDate = inv.invoiceDate; s.lastServiceKm = inv.serviceKm; s.lastServiceNumber = sn; }
    if (!s.serviceHistory) s.serviceHistory = [];
    s.serviceHistory.push({ number: sn, date: inv.invoiceDate, km: inv.serviceKm, type: inv.serviceType, invoiceNo: inv.invoiceNumber, parts: (inv.items||[]).length, total: inv.totals?.totalAmount||0 });
  }
  localStorage.setItem('customerServiceData', JSON.stringify(svcData));
  
  // ── Sync parts to inventory (partsInventory localStorage key) ────────────
  const partsInv = getLS('partsInventory', []);
  for (const inv of added) {
    for (const item of (inv.items || [])) {
      const existIdx = partsInv.findIndex(p => p.partNo === item.partNo);
      if (existIdx >= 0) {
        // Update existing — increment usage count
        partsInv[existIdx].usedCount = (partsInv[existIdx].usedCount || 0) + (item.quantity || 1);
        partsInv[existIdx].lastUsedInvoice = inv.invoiceNumber;
        partsInv[existIdx].lastUsedDate = inv.invoiceDate;
        if (item.mrp > 0) partsInv[existIdx].mrp = item.mrp;
      } else {
        // Add new part to inventory
        partsInv.push({
          partNo:      item.partNo,
          description: item.description || item.partNo,
          hsn:         item.hsn || '',
          mrp:         item.mrp || 0,
          unitPrice:   item.unitPrice || 0,
          category:    '', // will be auto-detected in PartsManagement
          stock:       0,  // unknown — user updates manually
          usedCount:   item.quantity || 1,
          lastUsedInvoice: inv.invoiceNumber,
          lastUsedDate:    inv.invoiceDate,
          addedAt:     new Date().toISOString(),
        });
      }
    }
  }
  localStorage.setItem('partsInventory', JSON.stringify(partsInv));
  
  window.dispatchEvent(new Event('storage'));
  const skipMsg = skipped.length ? ` | ⏭️ ${skipped.length} already exist (skipped)` : '';
  const message = errors.length
    ? `✅ ${added.length-errors.length} import हुए | ⚠️ ${errors.length} errors${skipMsg}`
    : `✅ ${added.length} PDFs import! Customer, Parts, Amount, Vehicle सब extract हो गया।${skipMsg}`;
  return { added, errors, skipped, dbSaved, message };
}

import { isOwner } from '../utils/owner';      // 🆕 👑 बदलना और हटाना सिर्फ़ मालिक
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Trash2, Download, ArrowLeft, Eye, FileText, RefreshCw, Clock } from 'lucide-react';
import { api } from '../utils/apiConfig';
import { changedInterval } from '../utils/pollControl';
import { invType, invKey, countDay, invItems, itemCount as rowsOf, itemQty, invAmount, mergeInvoices, cacheInvoices } from '../utils/invoiceKey';   // 🆕 पहचान = type + नंबर
import { checkOwner } from '../utils/authClient';   // 🆕 🔐 password सर्वर पर जाँचा जाता है

const getLS = (k, fb=[]) => { try{const v=localStorage.getItem(k);return v?JSON.parse(v):fb;}catch{return fb;} };

// 📥 PDF import (Vehicle Tax Invoice / Service PDFs) का पूरा code — parser और सारे नियम —
// अब utils/invoicePdfImport.js में है, और बटन "📥 इंपोर्ट केंद्र" (/data-import) में.
// इस पेज पर import का बटन नहीं — सिर्फ़ देखना, खोजना, हटाना, export.

// Export PDF
const exportInvoicesAsPDF = (invoices) => {
  const total = invoices.reduce((s,i)=>s+(i.totals?.totalAmount||i.amount||0),0);
  const html = `<!DOCTYPE html><html><head><title>VP Honda Invoices</title>
  <style>body{font-family:Arial;font-size:11px;margin:20px}h2{color:#1a3a8a}
  table{width:100%;border-collapse:collapse;margin-top:8px}
  th{background:#1a3a8a;color:white;padding:5px 7px;text-align:left;font-size:10px}
  td{border-bottom:1px solid #e5e7eb;padding:4px 7px}
  tr:nth-child(even){background:#f9fafb}
  .total{background:#1a3a8a;color:white;font-weight:bold}
  .footer{margin-top:12px;font-size:9px;color:#6b7280;text-align:center}</style>
  </head><body>
  <h2>🏍️ VP Honda — Invoice Report</h2>
  <p style="color:#6b7280;font-size:10px">Generated: ${new Date().toLocaleString('en-IN')} | ${invoices.length} invoices | ₹${total.toLocaleString('en-IN')}</p>
  <table><tr><th>#</th><th>Invoice No</th><th>Type</th><th>Customer</th><th>Phone</th><th>Vehicle</th><th>Reg No</th><th>Date</th><th>Amount</th><th>Parts</th><th>Source</th></tr>
  ${invoices.map((inv,i)=>`<tr><td>${i+1}</td><td><b>#${inv.invoiceNumber||inv.invoiceNo||inv.id}</b></td><td>${invType(inv)==='vehicle'?'गाड़ी':'पार्ट्स'}</td>
  <td>${inv.customerName||'—'}</td><td>${inv.customerPhone||'—'}</td>
  <td>${inv.vehicle||'—'}</td><td>${inv.regNo||'—'}</td>
  <td>${new Date(countDay(inv)||Date.now()).toLocaleDateString('en-IN')}</td>
  <td><b>₹${(inv.totals?.totalAmount||inv.amount||0).toLocaleString('en-IN')}</b></td>
  <td>${rowsOf(inv)}</td>
  <td>${inv.importedFrom?'PDF':'Manual'}</td></tr>`).join('')}
  <tr class="total"><td colspan="8">TOTAL</td><td>₹${total.toLocaleString('en-IN')}</td><td colspan="2"></td></tr>
  </table><div class="footer">VP Honda Dealership, Bhopal</div></body></html>`;
  const w = window.open('','_blank');
  w.document.write(html); w.document.close();
  setTimeout(()=>w.print(), 500);
};

// type की पहचान अब पूरे app में एक ही जगह — utils/invoiceKey.js
const getInvoiceType = invType;

// ═══════════════════════════════════════════════════════════════════════════
export default function InvoiceManagementDashboard() {
  const navigate = useNavigate();
  const [invoices,       setInvoices]       = useState([]);
  const [searchTerm,     setSearchTerm]     = useState('');
  const [message,        setMessage]        = useState('');
  const [loading,        setLoading]        = useState(true);
  const [lastRefresh,    setLastRefresh]    = useState(new Date());
  // 🏍️ गाड़ी और 🔧 पार्ट्स अलग-अलग — जो पिछली बार खुला था वही खुलता है
  const [activeTab, setTab] = useState(() => { try { return localStorage.getItem('vpInvoiceTab') || 'vehicle'; } catch { return 'vehicle'; } }); // 'vehicle' | 'service' | 'all'
  const setActiveTab = (t) => { setTab(t); setCurrentPage(1); try { localStorage.setItem('vpInvoiceTab', t); } catch { /* ज़रूरी नहीं */ } };
  const [currentPage,   setCurrentPage]   = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const INVOICES_PER_PAGE = 5;
  const intervalRef = useRef(null);

  useEffect(() => {
    loadInvoices();
    const fn = () => loadInvoices();                     // server न मिले तो false → अगली बार फिर
    window.addEventListener('storage', fn);
  // ⏱️ Render का कोटा: tab पीछे जाते ही polling रुक जाती है, सामने आते ही
  // एक बार तुरंत चलती है. यही सबसे बड़ी बचत है — service सो पाती है.
    intervalRef.current = changedInterval(fn);           // कुछ बदला हो तभी
    return () => { window.removeEventListener('storage', fn); intervalRef.current?.(); };
  }, []);

  const loadInvoices = async () => {
    // MongoDB PRIMARY — fetch fresh data first
    let dbInv = [], dbOk = false;
    try {
      const res = await fetch(api('/api/invoices?lite=1'));      // 🆕 ⚡ हल्की सूची; parts bill खोलने पर आते हैं
      if (res.ok) { dbInv = await res.json(); dbOk = true; }
    } catch(e) { console.log('DB offline, using localStorage only'); }

    // server की सूची + इस फ़ोन के वे bill जो server तक नहीं पहुँचे. पुरानी PDF-copy वापस नहीं आतीं.
    const merged = mergeInvoices(dbInv, getLS('invoices'), dbOk);
    if (dbOk) cacheInvoices(merged);
    const all = mergeInvoices(merged.map(i=>({...i, _s:'db'})), getLS('generatedInvoices').map(i=>({...i,_s:'g'})));
    const when = (i) => new Date(countDay(i)||i.importedAt||i.createdAt||i.date||0).getTime() || 0;
    const unique = all.map(i => [when(i), i]).sort((a,b)=>b[0]-a[0]).map(x => x[1]);
    setInvoices(unique);
    setLastRefresh(new Date());
    setLoading(false);
    return dbOk;
  };

  // 🆕 सूची में parts नहीं होते — bill खोलते ही वही एक bill पूरा आता है
  const openBill = async (inv) => {
    const same = (cur) => cur && invKey(cur) === invKey(inv);
    if (inv._s === 'g' || !/^[0-9a-f]{24}$/i.test(String(inv._id || ''))) { setSelectedInvoice({ ...inv, _full: true }); return; }
    setSelectedInvoice(inv);
    try {
      const r = await fetch(api(`/api/invoices/${inv._id}`)); if (!r.ok) throw new Error();
      const { party: _p, stamp: _st, ...full } = await r.json();
      setSelectedInvoice(cur => (same(cur) ? { ...full, _s: inv._s, _full: true } : cur));
    } catch { setSelectedInvoice(cur => (same(cur) ? { ...cur, _err: true } : cur)); }
  };

  // हटाना हमेशा उसी एक bill का — पहले सिर्फ़ नंबर से हटता था, इसलिए गाड़ी #5 के साथ पार्ट्स #5 भी चला जाता था
  const handleDelete = async (inv) => {
    const no = inv.invoiceNumber || inv.invoiceNo || inv.id, t = getInvoiceType(inv);
    if (!window.confirm(`${t === 'vehicle' ? '🏍️ गाड़ी' : '🔧 पार्ट्स'} bill #${no} (${inv.customerName || '—'}) हटाएँ?` + (t === 'service' && inv._s !== 'g' ? '\n\nइसके parts stock में वापस जुड़ जाएँगे.' : ''))) return;
    let ok = true;
    if (inv._s === 'g') {
      try { localStorage.setItem('generatedInvoices', JSON.stringify(getLS('generatedInvoices').filter(i => i.id !== inv.id))); } catch { ok = false; }
    } else {
      try {
        const id = /^[0-9a-f]{24}$/i.test(String(inv._id || '')) ? inv._id : encodeURIComponent(no);
        const r = await fetch(api(`/api/invoices/${id}?type=${t}`), { method:'DELETE' });
        ok = r.ok || r.status === 404;
      } catch { ok = false; }
      if (ok) cacheInvoices(getLS('invoices').filter(i => invKey(i) !== invKey(inv)));
    }
    loadInvoices(); setMessage(ok ? `✅ #${no} हट गया` : '❌ नहीं हटा — net देखकर दोबारा करें'); setTimeout(()=>setMessage(''),3000);
  };

  // type ग़लत हो तो एक बटन से दूसरी सूची में
  const changeType = async (inv) => {
    const to = getInvoiceType(inv) === 'vehicle' ? 'service' : 'vehicle';
    if (!window.confirm(`इस bill को ${to === 'vehicle' ? '🏍️ गाड़ी' : '🔧 पार्ट्स / सर्विस'} में डालें?`)) return;
    try {
      const r = await fetch(api(`/api/invoices/${inv._id}`), { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ invoiceType: to }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'नहीं बदला');
      setSelectedInvoice(null); setMessage('✅ type बदल गया'); loadInvoices();
    } catch (e) { setMessage('❌ ' + e.message); }
    setTimeout(()=>setMessage(''),4000);
  };
  const handleClearAll = async () => {
    if (!(await checkOwner(prompt('Admin password:')))) return;
    if (!window.confirm(`⚠️ सभी ${invoices.length} invoices delete होंगे!`)) return;
    try { await fetch(api('/api/invoices/clear'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'all'}) }); } catch(e) {}
    localStorage.setItem('invoices', JSON.stringify([]));
    localStorage.setItem('generatedInvoices', JSON.stringify([]));
    loadInvoices(); setMessage('✅ सभी clear!'); setTimeout(()=>setMessage(''),3000);
  };

  const vehicleInvoices = invoices.filter(i => getInvoiceType(i) === 'vehicle');
  const serviceInvoices = invoices.filter(i => getInvoiceType(i) === 'service');

  const handleClearVehicle = async () => {
    if (!(await checkOwner(prompt('Admin password:')))) return;
    const vCount = vehicleInvoices.length;
    if (!window.confirm(`⚠️ ${vCount} Vehicle Tax Invoices delete होंगे!`)) return;
    try { await fetch(api('/api/invoices/clear'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'vehicle'}) }); } catch(e) {}
    cacheInvoices(getLS('invoices').filter(i => getInvoiceType(i) !== 'vehicle'));
    loadInvoices(); setMessage(`✅ ${vCount} Vehicle invoices deleted!`); setTimeout(()=>setMessage(''),3000);
  };

  const handleClearService = async () => {
    if (!(await checkOwner(prompt('Admin password:')))) return;
    const sCount = serviceInvoices.length;
    if (!window.confirm(`⚠️ ${sCount} Service/Parts Invoices delete होंगे!`)) return;
    try { await fetch(api('/api/invoices/clear'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'service'}) }); } catch(e) {}
    cacheInvoices(getLS('invoices').filter(i => getInvoiceType(i) !== 'service'));
    loadInvoices(); setMessage(`✅ ${sCount} Service invoices deleted!`); setTimeout(()=>setMessage(''),3000);
  };

  const filtered = invoices.filter(inv => {
    // Type tab filter
    const type = getInvoiceType(inv);
    if (activeTab === 'vehicle' && type !== 'vehicle') return false;
    if (activeTab === 'service' && type !== 'service') return false;
    // Search filter
    return !searchTerm ||
      String(inv.invoiceNumber||inv.invoiceNo||inv.id||'').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inv.customerName||'').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inv.customerPhone||'').includes(searchTerm) ||
      (inv.vehicle||'').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inv.regNo||'').includes(searchTerm);
  });


  const totalRev        = invoices.reduce((s,i)=>s+(i.totals?.totalAmount||i.totalAmount||i.amount||0),0);
  const vehicleRev      = vehicleInvoices.reduce((s,i)=>s+(i.totals?.totalAmount||i.totalAmount||i.amount||0),0);
  const serviceRev      = serviceInvoices.reduce((s,i)=>s+(i.totals?.totalAmount||i.totalAmount||i.amount||0),0);
  
  // Pagination
  const totalPages      = Math.ceil(filtered.length / INVOICES_PER_PAGE);
  const paginatedInvs   = filtered.slice((currentPage-1)*INVOICES_PER_PAGE, currentPage*INVOICES_PER_PAGE);

  if (loading) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
      <div className="text-center text-white">
        <div className="w-12 h-12 border-4 border-orange-400 border-t-transparent rounded-full animate-spin mx-auto mb-4"/>
        <p className="font-bold">Loading...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* HEADER */}
        <div className="flex flex-wrap justify-between items-center gap-3">
          <Button onClick={()=>navigate('/reminders')} className="bg-red-700 hover:bg-red-600 text-white font-bold flex items-center gap-2">
            <ArrowLeft size={18}/> Back
          </Button>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white">📋 Invoice Management Dashboard</h1>
            <p className="text-slate-400 text-xs flex items-center justify-center gap-1 mt-1">
              <Clock size={11}/> {lastRefresh.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}
            </p>
          </div>
          <Button onClick={loadInvoices} className="bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-2">
            <RefreshCw size={16}/> Refresh
          </Button>
        </div>

        {message && (
          <Card className={`${message.includes('✅')?'bg-green-900/20 border-green-500':'bg-red-900/20 border-red-500'}`}>
            <CardContent className="pt-4 pb-4">
              <p className={`font-bold text-sm ${message.includes('✅')?'text-green-300':'text-red-400'}`}>{message}</p>
            </CardContent>
          </Card>
        )}

        {/* QUICK LINKS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Button onClick={()=>navigate('/reminders')} className="bg-gradient-to-r from-orange-600 to-orange-700 text-white font-bold py-3">🔔 Reminders</Button>
          <Button onClick={()=>navigate('/customer-data-manager')} className="bg-gradient-to-r from-purple-600 to-purple-700 text-white font-bold py-3">📊 Data Manager</Button>
          <Button onClick={()=>navigate('/reports')} className="bg-gradient-to-r from-cyan-600 to-cyan-700 text-white font-bold py-3">🔍 Diagnostic</Button>
          <Button onClick={()=>navigate('/job-cards')} className="bg-gradient-to-r from-green-600 to-green-700 text-white font-bold py-3">🎫 Job Cards</Button>
        </div>

        {/* IMPORT/EXPORT */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 🆕 PDF import अब एक ही जगह — इंपोर्ट केंद्र (नियम वही) */}
          <Card className="bg-blue-900/20 border-blue-500 md:col-span-2">
            <CardContent className="pt-5 pb-5">
              <Button onClick={()=>navigate('/data-import')} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 flex items-center justify-center gap-2 text-base">
                <FileText size={22}/> 📥 बिल PDF import — इंपोर्ट केंद्र में
              </Button>
              <p className="text-blue-400 text-xs mt-2 text-center">🏍️ गाड़ी और 🔧 पार्ट्स/सर्विस Tax Invoice — और 🧹 दोहरे bill की सफ़ाई भी वहीं</p>
            </CardContent>
          </Card>
          <Card className="bg-purple-900/20 border-purple-500">
            <CardContent className="pt-5 pb-5">
              <Button onClick={()=>exportInvoicesAsPDF(filtered)} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-4 flex items-center justify-center gap-2 text-base">
                <Download size={22}/> Export as PDF
              </Button>
              <p className="text-purple-400 text-xs mt-2 text-center">Invoice list PDF print/download</p>
            </CardContent>
          </Card>
        </div>

        {isOwner() && invoices.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleClearAll} className="bg-red-900 hover:bg-red-800 text-white font-bold flex items-center gap-2">
              <Trash2 size={16}/> Clear All ({invoices.length})
            </Button>
            {vehicleInvoices.length > 0 && (
              <Button onClick={handleClearVehicle} className="bg-orange-900 hover:bg-orange-800 text-white font-bold flex items-center gap-2">
                <Trash2 size={16}/> Clear Vehicle ({vehicleInvoices.length})
              </Button>
            )}
            {serviceInvoices.length > 0 && (
              <Button onClick={handleClearService} className="bg-green-900 hover:bg-green-800 text-white font-bold flex items-center gap-2">
                <Trash2 size={16}/> Clear Service ({serviceInvoices.length})
              </Button>
            )}
          </div>
        )}

        {/* KPIs — Vehicle vs Service Split */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card className="bg-blue-900/20 border-blue-500">
            <CardContent className="pt-4 pb-4">
              <p className="text-xs text-slate-400">📋 Total Invoices</p>
              <h3 className="text-3xl font-black text-blue-400 mt-1">{invoices.length}</h3>
              <p className="text-xs text-slate-500 mt-1">₹{totalRev.toLocaleString('en-IN')}</p>
            </CardContent>
          </Card>
          <Card className="bg-orange-900/20 border-orange-500">
            <CardContent className="pt-4 pb-4">
              <p className="text-xs text-slate-400">🏍️ गाड़ी Tax Invoice</p>
              <h3 className="text-3xl font-black text-orange-400 mt-1">{vehicleInvoices.length}</h3>
              <p className="text-xs text-slate-500 mt-1">₹{vehicleRev.toLocaleString('en-IN')}</p>
            </CardContent>
          </Card>
          <Card className="bg-green-900/20 border-green-500">
            <CardContent className="pt-4 pb-4">
              <p className="text-xs text-slate-400">🔧 पार्ट्स / सर्विस Invoice</p>
              <h3 className="text-3xl font-black text-green-400 mt-1">{serviceInvoices.length}</h3>
              <p className="text-xs text-slate-500 mt-1">₹{serviceRev.toLocaleString('en-IN')}</p>
            </CardContent>
          </Card>
        </div>

        {/* TYPE TABS */}
        <div className="flex gap-2 flex-wrap">
          {[
            { id:'vehicle', label:`🏍️ गाड़ी Tax Invoice (${vehicleInvoices.length})`,    on:'bg-orange-600 border-orange-400' },
            { id:'service', label:`🔧 पार्ट्स / सर्विस Invoice (${serviceInvoices.length})`, on:'bg-green-600 border-green-400'  },
            { id:'all',     label:`📋 दोनों (${invoices.length})`,                      on:'bg-blue-600 border-blue-400'   },
          ].map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all border-2 ${
                activeTab === t.id
                  ? `${t.on} text-white shadow-lg`
                  : 'bg-slate-800 border-slate-600 text-slate-300'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Description */}
        <div className={`px-4 py-2 rounded-lg text-xs font-medium border ${
          activeTab === 'vehicle' ? 'bg-orange-900/20 border-orange-700 text-orange-300'
          : activeTab === 'service' ? 'bg-green-900/20 border-green-700 text-green-300'
          : 'bg-slate-800 border-slate-700 text-slate-400'
        }`}>
          {activeTab === 'vehicle' && '🏍️ सिर्फ़ गाड़ी बिक्री के bill (नंबर SMH/… वाले). इनके नंबर पार्ट्स के नंबरों से नहीं टकराते.'}
          {activeTab === 'service' && '🔧 सिर्फ़ पार्ट्स और सर्विस के bill. parts का stock और गिनती इन्हीं से बनती है.'}
          {activeTab === 'all'     && `📋 दोनों साथ — ${vehicleInvoices.length} गाड़ी + ${serviceInvoices.length} पार्ट्स/सर्विस`}
        </div>

        {/* SEARCH */}
        <div>
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <Input value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}
              placeholder="Invoice #, Customer, Phone, Vehicle, Reg No..."
              className="pl-10 bg-slate-800 border-slate-600 text-white placeholder-slate-500"/>
          </div>
          <p className="text-slate-500 text-xs mt-1">{filtered.length} invoices</p>
        </div>

          <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="bg-gradient-to-r from-slate-700 to-slate-800 py-3">
            <CardTitle className="text-white text-base">
              {activeTab === 'vehicle' ? '🏍️ गाड़ी Tax Invoice' : activeTab === 'service' ? '🔧 पार्ट्स / सर्विस Invoice' : '📋 सारे bill'} ({filtered.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {filtered.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-slate-400">कोई invoice नहीं।</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-700 border-b border-slate-600">
                    <tr>{['#','Invoice No','Type','Customer','Phone','Vehicle','Reg No','Date','Amount','Parts','Source','Actions'].map(h=>(
                      <th key={h} className="px-3 py-2.5 text-left text-xs font-bold text-slate-300">{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody>
                    {paginatedInvs.map((inv,i) => {
                      const itemCount = rowsOf(inv);
                      const itype     = getInvoiceType(inv);
                      const rowIdx    = (currentPage-1)*INVOICES_PER_PAGE + i;
                      return (
                      <tr key={i} className={`border-b border-slate-700 hover:bg-slate-700/50 ${i%2===0?'':'bg-slate-800/30'}`}>
                        <td className="px-3 py-2 text-slate-500 text-xs">{rowIdx+1}</td>
                        <td className="px-3 py-2 text-white font-bold text-xs whitespace-nowrap">#{inv.invoiceNumber||inv.invoiceNo||inv.id}</td>
                        <td className="px-3 py-2 text-xs">
                          {itype === 'vehicle'
                            ? <span className="bg-orange-900 text-orange-300 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">🏍️ गाड़ी</span>
                            : <span className="bg-green-900 text-green-300 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">🔧 पार्ट्स</span>
                          }
                        </td>
                        <td className="px-3 py-2 text-slate-200 text-xs font-medium">{inv.customerName||'—'}</td>
                        <td className="px-3 py-2 text-slate-400 text-xs">{inv.customerPhone||'—'}</td>
                        <td className="px-3 py-2 text-blue-300 text-xs">{inv.vehicle||'—'}</td>
                        <td className="px-3 py-2 text-slate-400 text-xs font-mono">{inv.regNo||'—'}</td>
                        <td className="px-3 py-2 text-slate-400 text-xs">{new Date(countDay(inv)||Date.now()).toLocaleDateString('en-IN')}</td>
                        <td className="px-3 py-2 text-green-400 font-bold text-xs">₹{(inv.totals?.totalAmount||inv.totalAmount||inv.amount||0).toLocaleString('en-IN')}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${itemCount>0?'bg-blue-900 text-blue-300':'bg-slate-700 text-slate-500'}`}>{itemCount}</span>
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {inv.importedFrom
                            ? <span className="bg-yellow-900 text-yellow-300 px-1.5 py-0.5 rounded whitespace-nowrap">📄 PDF{inv.xl ? ' + Excel' : ''}</span>
                            : inv.source === 'excel' ? <span className="bg-emerald-900 text-emerald-300 px-1.5 py-0.5 rounded">📊 Excel</span>
                            : <span className="bg-blue-900 text-blue-300 px-1.5 py-0.5 rounded">📋 Manual</span>}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1.5">
                            <Button onClick={()=>openBill(inv)}
                              className="bg-blue-600 hover:bg-blue-700 text-white h-7 px-2 text-xs flex items-center gap-1">
                              <Eye size={12}/> View
                            </Button>
                            {(isOwner() || inv._s === 'g') && <Button onClick={()=>handleDelete(inv)}
                              className="bg-red-700 hover:bg-red-600 text-white h-7 px-2 text-xs">
                              <Trash2 size={12}/>
                            </Button>}
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-slate-700 border-t-2 border-slate-600">
                    <tr>
                      <td colSpan="8" className="px-3 py-2 text-slate-300 font-bold text-sm">TOTAL ({filtered.length})</td>
                      <td className="px-3 py-2 text-green-300 font-black text-sm">₹{filtered.reduce((s,i)=>s+(i.totals?.totalAmount||i.amount||0),0).toLocaleString('en-IN')}</td>
                      <td colSpan="3"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            {/* PAGINATION */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 bg-slate-700/50 border-t border-slate-600">
                <p className="text-xs text-slate-400">
                  Page <b className="text-white">{currentPage}</b> of <b className="text-white">{totalPages}</b> — {filtered.length} invoices
                </p>
                <div className="flex gap-2">
                  <Button onClick={() => setCurrentPage(p => Math.max(1, p-1))} disabled={currentPage===1}
                    className="bg-blue-600 hover:bg-blue-700 text-white h-8 px-4 text-xs disabled:opacity-40">
                    ◀ Previous
                  </Button>
                  <Button onClick={() => setCurrentPage(p => Math.min(totalPages, p+1))} disabled={currentPage===totalPages}
                    className="bg-blue-600 hover:bg-blue-700 text-white h-8 px-4 text-xs disabled:opacity-40">
                    Next ▶
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

      </div>

      {/* ═══ INVOICE DETAIL MODAL ═══ */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={()=>setSelectedInvoice(null)}>
          <div className="bg-slate-800 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 border border-slate-600" onClick={e=>e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">📋 Invoice #{selectedInvoice.invoiceNumber||selectedInvoice.invoiceNo||selectedInvoice.id}</h2>
              <Button onClick={()=>setSelectedInvoice(null)} className="bg-red-600 hover:bg-red-700 text-white h-8 px-3">✕ Close</Button>
            </div>
            
            <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
              <div className="bg-slate-700/50 rounded p-3">
                <p className="text-slate-400 text-xs">Customer</p>
                <p className="text-white font-bold">{selectedInvoice.customerName||'—'}</p>
              </div>
              <div className="bg-slate-700/50 rounded p-3">
                <p className="text-slate-400 text-xs">Phone</p>
                <p className="text-white">{selectedInvoice.customerPhone||'—'}</p>
              </div>
              <div className="bg-slate-700/50 rounded p-3">
                <p className="text-slate-400 text-xs">Vehicle</p>
                <p className="text-blue-300">{selectedInvoice.vehicle||'—'}</p>
              </div>
              <div className="bg-slate-700/50 rounded p-3">
                <p className="text-slate-400 text-xs">Reg No</p>
                <p className="text-white font-mono">{selectedInvoice.regNo||'—'}</p>
              </div>
              <div className="bg-slate-700/50 rounded p-3">
                <p className="text-slate-400 text-xs">Date</p>
                <p className="text-white">{countDay(selectedInvoice)||'—'}{selectedInvoice.svcDate && <span className="block text-slate-400 text-xs">bill पर छपी: {selectedInvoice.invoiceDate}</span>}</p>
              </div>
              <div className="bg-slate-700/50 rounded p-3">
                <p className="text-slate-400 text-xs">Type</p>
                <p className="text-white">{getInvoiceType(selectedInvoice) === 'vehicle' ? '🏍️ गाड़ी' : '🔧 पार्ट्स / सर्विस'}
                  {isOwner() && selectedInvoice._s === 'db' && !(getInvoiceType(selectedInvoice) === 'vehicle' && invAmount(selectedInvoice) >= 50000) && (
                    <button onClick={() => changeType(selectedInvoice)} className="ml-2 text-blue-300 underline text-xs">type बदलें</button>
                  )}</p>
              </div>
            </div>

            {/* Parts Table */}
            {!selectedInvoice._full && <p role="status" className={`text-sm mb-4 ${selectedInvoice._err ? 'text-red-300' : 'text-slate-300'}`}>{selectedInvoice._err ? '⚠️ parts नहीं आए — internet देखकर bill दोबारा खोलें' : '⏳ parts आ रहे हैं…'}</p>}
            {invItems(selectedInvoice).length > 0 && (
              <div className="mb-4">
                <h3 className="text-sm font-bold text-slate-300 mb-2">🔧 Parts / Items</h3>
                <table className="w-full text-xs">
                  <thead className="bg-slate-700">
                    <tr>
                      <th className="px-2 py-1.5 text-left text-slate-400">Part No</th>
                      <th className="px-2 py-1.5 text-left text-slate-400">Description</th>
                      <th className="px-2 py-1.5 text-right text-slate-400">Qty</th>
                      <th className="px-2 py-1.5 text-right text-slate-400">MRP (₹)</th>
                      <th className="px-2 py-1.5 text-right text-slate-400">Taxable (₹)</th>
                      <th className="px-2 py-1.5 text-right text-slate-400">GST%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invItems(selectedInvoice).map((item,idx) => (
                      <tr key={idx} className="border-b border-slate-700">
                        <td className="px-2 py-1.5 text-blue-300 font-mono">{item.partNo||'—'}</td>
                        <td className="px-2 py-1.5 text-white">{item.description||'—'}</td>
                        <td className="px-2 py-1.5 text-right text-slate-300">{itemQty(item)}</td>
                        <td className="px-2 py-1.5 text-right text-slate-300">₹{(item.mrp||0).toLocaleString('en-IN')}</td>
                        <td className="px-2 py-1.5 text-right text-green-400 font-bold">₹{(item.total||item.taxableAmount||0).toLocaleString('en-IN')}</td>
                        <td className="px-2 py-1.5 text-right text-slate-400">{item.gstRate||0}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Totals */}
            <div className="bg-slate-700/50 rounded p-4 text-sm">
              {selectedInvoice._full && <><div className="flex justify-between mb-1"><span className="text-slate-400">Subtotal:</span><span className="text-white">₹{(selectedInvoice.totals?.subtotal||0).toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between mb-1"><span className="text-slate-400">GST ({selectedInvoice.totals?.gstRate||0}%):</span><span className="text-white">₹{(selectedInvoice.totals?.gstAmount||0).toLocaleString('en-IN')}</span></div></>}
              <div className="flex justify-between border-t border-slate-600 pt-2 mt-2"><span className="text-white font-bold text-base">Total:</span><span className="text-green-400 font-black text-lg">₹{(selectedInvoice.totals?.totalAmount||selectedInvoice.totalAmount||0).toLocaleString('en-IN')}</span></div>
            </div>

            {selectedInvoice.importedFrom && (
              <p className="text-xs text-slate-500 mt-3">📄 Source: {selectedInvoice.importedFrom}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
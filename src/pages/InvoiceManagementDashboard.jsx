import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Trash2, Download, ArrowLeft, Eye, FileText, RefreshCw, Clock } from 'lucide-react';
import { api } from '../utils/apiConfig';
import { visibleInterval } from '../utils/pollControl';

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
  <table><tr><th>#</th><th>Invoice No</th><th>Customer</th><th>Phone</th><th>Vehicle</th><th>Reg No</th><th>Date</th><th>Amount</th><th>Parts</th><th>Source</th></tr>
  ${invoices.map((inv,i)=>`<tr><td>${i+1}</td><td><b>#${inv.invoiceNumber||inv.id}</b></td>
  <td>${inv.customerName||'—'}</td><td>${inv.customerPhone||'—'}</td>
  <td>${inv.vehicle||'—'}</td><td>${inv.regNo||'—'}</td>
  <td>${new Date(inv.invoiceDate||Date.now()).toLocaleDateString('en-IN')}</td>
  <td><b>₹${(inv.totals?.totalAmount||inv.amount||0).toLocaleString('en-IN')}</b></td>
  <td>${(inv.items||inv.parts||[]).length}</td>
  <td>${inv.importedFrom?'PDF':'Manual'}</td></tr>`).join('')}
  <tr class="total"><td colspan="7">TOTAL</td><td>₹${total.toLocaleString('en-IN')}</td><td colspan="2"></td></tr>
  </table><div class="footer">VP Honda Dealership, Bhopal</div></body></html>`;
  const w = window.open('','_blank');
  w.document.write(html); w.document.close();
  setTimeout(()=>w.print(), 500);
};

// Detect type of already-saved invoices (generatedInvoices = vehicle, imported service = service)
const getInvoiceType = (inv) => {
  if (inv.invoiceType) return inv.invoiceType;
  if (inv._src === 'g' || inv.source === 'generated') return 'vehicle';
  const amt = inv.totals?.totalAmount || inv.totalAmount || inv.amount || 0;
  if (amt > 50000) return 'vehicle';
  if (inv.serviceType || inv.jobCardNo || inv.serviceKm) return 'service';
  return 'service';
};

// ═══════════════════════════════════════════════════════════════════════════
export default function InvoiceManagementDashboard() {
  const navigate = useNavigate();
  const [invoices,       setInvoices]       = useState([]);
  const [searchTerm,     setSearchTerm]     = useState('');
  const [message,        setMessage]        = useState('');
  const [loading,        setLoading]        = useState(true);
  const [lastRefresh,    setLastRefresh]    = useState(new Date());
  const [activeTab,      setActiveTab]      = useState('all'); // 'all' | 'vehicle' | 'service'
  const [currentPage,   setCurrentPage]   = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const INVOICES_PER_PAGE = 5;
  const intervalRef = useRef(null);

  useEffect(() => {
    loadInvoices();
    const fn = () => loadInvoices();
    window.addEventListener('storage', fn);
  // ⏱️ Render का कोटा: tab पीछे जाते ही polling रुक जाती है, सामने आते ही
  // एक बार तुरंत चलती है. यही सबसे बड़ी बचत है — service सो पाती है.
    intervalRef.current = visibleInterval(fn, 180000);   // 30s → 3 मिनट + hidden पर रुके
    return () => { window.removeEventListener('storage', fn); intervalRef.current?.(); };
  }, []);

  const loadInvoices = async () => {
    // MongoDB PRIMARY — fetch fresh data first
    let dbInv = [];
    try {
      const res = await fetch(api('/api/invoices'));
      if (res.ok) dbInv = await res.json();
    } catch(e) { console.log('DB offline, using localStorage only'); }
    
    // Merge with localStorage (generated invoices may only be local)
    const lsInv = [...getLS('invoices'), ...getLS('generatedInvoices').map(i=>({...i,_s:'g'}))];
    const all = [...dbInv.map(i=>({...i, _s:'db'})), ...lsInv];
    const seen = new Set();
    const unique = all.filter(i => {
      const k = String(i.invoiceNumber||i.id||i._id||Math.random());
      if (seen.has(k)) return false; seen.add(k); return true;
    }).sort((a,b)=>new Date(b.invoiceDate||b.importedAt||b.createdAt||b.date||0)-new Date(a.invoiceDate||a.importedAt||a.createdAt||a.date||0));
    setInvoices(unique);
    setLastRefresh(new Date());
    setLoading(false);
  };

  const handleDelete = async (no) => {
    if (!window.confirm('Delete?')) return;
    try { await fetch(api(`/api/invoices/${no}`), { method:'DELETE' }); } catch(e) { console.log('DB delete failed'); }
    const upd = invoices.filter(i=>String(i.invoiceNumber||i.id)!==String(no));
    localStorage.setItem('invoices', JSON.stringify(upd.filter(i=>!i._s)));
    loadInvoices(); setMessage('✅ Deleted!'); setTimeout(()=>setMessage(''),2000);
  };
  const handleClearAll = async () => {
    const pwd = prompt('Admin password:');
    if (pwd !== 'vphonda@123') { alert('❌ गलत password!'); return; }
    if (!window.confirm(`⚠️ सभी ${invoices.length} invoices delete होंगे!`)) return;
    try { await fetch(api('/api/invoices/clear'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'all'}) }); } catch(e) {}
    localStorage.setItem('invoices', JSON.stringify([]));
    localStorage.setItem('generatedInvoices', JSON.stringify([]));
    loadInvoices(); setMessage('✅ सभी clear!'); setTimeout(()=>setMessage(''),3000);
  };

  const vehicleInvoices = invoices.filter(i => getInvoiceType(i) === 'vehicle');
  const serviceInvoices = invoices.filter(i => getInvoiceType(i) === 'service');

  const handleClearVehicle = async () => {
    const pwd = prompt('Admin password:');
    if (pwd !== 'vphonda@123') { alert('❌ गलत password!'); return; }
    const vCount = vehicleInvoices.length;
    if (!window.confirm(`⚠️ ${vCount} Vehicle Tax Invoices delete होंगे!`)) return;
    try { await fetch(api('/api/invoices/clear'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'vehicle'}) }); } catch(e) {}
    const remaining = invoices.filter(i => getInvoiceType(i) !== 'vehicle');
    localStorage.setItem('invoices', JSON.stringify(remaining.filter(i=>!i._s)));
    loadInvoices(); setMessage(`✅ ${vCount} Vehicle invoices deleted!`); setTimeout(()=>setMessage(''),3000);
  };

  const handleClearService = async () => {
    const pwd = prompt('Admin password:');
    if (pwd !== 'vphonda@123') { alert('❌ गलत password!'); return; }
    const sCount = serviceInvoices.length;
    if (!window.confirm(`⚠️ ${sCount} Service/Parts Invoices delete होंगे!`)) return;
    try { await fetch(api('/api/invoices/clear'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'service'}) }); } catch(e) {}
    const remaining = invoices.filter(i => getInvoiceType(i) !== 'service');
    localStorage.setItem('invoices', JSON.stringify(remaining.filter(i=>!i._s)));
    loadInvoices(); setMessage(`✅ ${sCount} Service invoices deleted!`); setTimeout(()=>setMessage(''),3000);
  };

  const filtered = invoices.filter(inv => {
    // Type tab filter
    const type = getInvoiceType(inv);
    if (activeTab === 'vehicle' && type !== 'vehicle') return false;
    if (activeTab === 'service' && type !== 'service') return false;
    // Search filter
    return !searchTerm ||
      String(inv.invoiceNumber||inv.id||'').includes(searchTerm) ||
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
          <Button onClick={()=>navigate('/diagnostic')} className="bg-gradient-to-r from-cyan-600 to-cyan-700 text-white font-bold py-3">🔍 Diagnostic</Button>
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
              <p className="text-blue-400 text-xs mt-2 text-center">Vehicle Tax Invoice और Service PDFs — दोनों वहीं से</p>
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

        {invoices.length > 0 && (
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
              <p className="text-xs text-slate-400">🏍️ Vehicle Tax Invoices</p>
              <h3 className="text-3xl font-black text-orange-400 mt-1">{vehicleInvoices.length}</h3>
              <p className="text-xs text-slate-500 mt-1">₹{vehicleRev.toLocaleString('en-IN')}</p>
            </CardContent>
          </Card>
          <Card className="bg-green-900/20 border-green-500">
            <CardContent className="pt-4 pb-4">
              <p className="text-xs text-slate-400">🔧 Service/Parts Invoices</p>
              <h3 className="text-3xl font-black text-green-400 mt-1">{serviceInvoices.length}</h3>
              <p className="text-xs text-slate-500 mt-1">₹{serviceRev.toLocaleString('en-IN')}</p>
            </CardContent>
          </Card>
        </div>

        {/* TYPE TABS */}
        <div className="flex gap-2 flex-wrap">
          {[
            { id:'all',     label:`📋 सभी (${invoices.length})`,                       col:'blue'   },
            { id:'vehicle', label:`🏍️ Vehicle Tax Invoice (${vehicleInvoices.length})`, col:'orange' },
            { id:'service', label:`🔧 Service/Parts Invoice (${serviceInvoices.length})`,col:'green'  },
          ].map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all border-2 ${
                activeTab === t.id
                  ? `bg-${t.col}-600 border-${t.col}-400 text-white shadow-lg`
                  : `bg-slate-800 border-slate-600 text-slate-300 hover:border-${t.col}-500`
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
          {activeTab === 'vehicle' && '🏍️ Vehicle Tax Invoice — गाड़ी बिक्री के invoices (amount > ₹50,000 या Sale Date वाले)'}
          {activeTab === 'service' && '🔧 Service/Parts Tax Invoice — service, oil change, spare parts के invoices (Jobcard / 1st Service आदि)'}
          {activeTab === 'all'     && `📋 सभी invoices दिख रहे हैं — ${vehicleInvoices.length} Vehicle + ${serviceInvoices.length} Service`}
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
              {activeTab === 'vehicle' ? '🏍️ Vehicle Tax Invoices' : activeTab === 'service' ? '🔧 Service/Parts Invoices' : '📋 Invoice List'} ({filtered.length})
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
                      const itemCount = (inv.items||inv.parts||[]).length;
                      const itype     = getInvoiceType(inv);
                      const rowIdx    = (currentPage-1)*INVOICES_PER_PAGE + i;
                      return (
                      <tr key={i} className={`border-b border-slate-700 hover:bg-slate-700/50 ${i%2===0?'':'bg-slate-800/30'}`}>
                        <td className="px-3 py-2 text-slate-500 text-xs">{rowIdx+1}</td>
                        <td className="px-3 py-2 text-white font-bold text-xs">#{inv.invoiceNumber||inv.id}</td>
                        <td className="px-3 py-2 text-xs">
                          {itype === 'vehicle'
                            ? <span className="bg-orange-900 text-orange-300 px-1.5 py-0.5 rounded font-bold">🏍️ Vehicle</span>
                            : <span className="bg-green-900 text-green-300 px-1.5 py-0.5 rounded font-bold">🔧 Service</span>
                          }
                        </td>
                        <td className="px-3 py-2 text-slate-200 text-xs font-medium">{inv.customerName||'—'}</td>
                        <td className="px-3 py-2 text-slate-400 text-xs">{inv.customerPhone||'—'}</td>
                        <td className="px-3 py-2 text-blue-300 text-xs">{inv.vehicle||'—'}</td>
                        <td className="px-3 py-2 text-slate-400 text-xs font-mono">{inv.regNo||'—'}</td>
                        <td className="px-3 py-2 text-slate-400 text-xs">{new Date(inv.invoiceDate||Date.now()).toLocaleDateString('en-IN')}</td>
                        <td className="px-3 py-2 text-green-400 font-bold text-xs">₹{(inv.totals?.totalAmount||inv.totalAmount||inv.amount||0).toLocaleString('en-IN')}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${itemCount>0?'bg-blue-900 text-blue-300':'bg-slate-700 text-slate-500'}`}>{itemCount}</span>
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {inv.importedFrom
                            ? <span className="bg-yellow-900 text-yellow-300 px-1.5 py-0.5 rounded">📄 PDF</span>
                            : <span className="bg-blue-900 text-blue-300 px-1.5 py-0.5 rounded">📋 Manual</span>}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1.5">
                            <Button onClick={()=>setSelectedInvoice(inv)}
                              className="bg-blue-600 hover:bg-blue-700 text-white h-7 px-2 text-xs flex items-center gap-1">
                              <Eye size={12}/> View
                            </Button>
                            <Button onClick={()=>handleDelete(inv.invoiceNumber||inv.id)}
                              className="bg-red-700 hover:bg-red-600 text-white h-7 px-2 text-xs">
                              <Trash2 size={12}/>
                            </Button>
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
              <h2 className="text-xl font-bold text-white">📋 Invoice #{selectedInvoice.invoiceNumber||selectedInvoice.id}</h2>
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
                <p className="text-white">{selectedInvoice.invoiceDate||'—'}</p>
              </div>
              <div className="bg-slate-700/50 rounded p-3">
                <p className="text-slate-400 text-xs">Type</p>
                <p className="text-white">{getInvoiceType(selectedInvoice) === 'vehicle' ? '🏍️ Vehicle' : '🔧 Service'}</p>
              </div>
            </div>

            {/* Parts Table */}
            {(selectedInvoice.items||selectedInvoice.parts||[]).length > 0 && (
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
                    {(selectedInvoice.items||selectedInvoice.parts||[]).map((item,idx) => (
                      <tr key={idx} className="border-b border-slate-700">
                        <td className="px-2 py-1.5 text-blue-300 font-mono">{item.partNo||'—'}</td>
                        <td className="px-2 py-1.5 text-white">{item.description||'—'}</td>
                        <td className="px-2 py-1.5 text-right text-slate-300">{item.quantity||1}</td>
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
              <div className="flex justify-between mb-1"><span className="text-slate-400">Subtotal:</span><span className="text-white">₹{(selectedInvoice.totals?.subtotal||0).toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between mb-1"><span className="text-slate-400">GST ({selectedInvoice.totals?.gstRate||0}%):</span><span className="text-white">₹{(selectedInvoice.totals?.gstAmount||0).toLocaleString('en-IN')}</span></div>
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
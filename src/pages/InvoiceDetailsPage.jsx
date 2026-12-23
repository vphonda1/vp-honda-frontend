import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Edit2, Trash2, Plus, AlertCircle } from 'lucide-react';
import { api } from '../utils/apiConfig';
import { invItems, isLite, itemQty, noKey } from '../utils/invoiceKey';
import { VehicleFacts, StampBox } from '../components/VehicleBill';   // 🆕 गाड़ी bill का ब्योरा + मुहर
import BillActions from '../components/BillActions';   // 🆕 असली Tax Invoice: छापें / PDF / WhatsApp

const getLS = (k, fb=null) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fb;
  } catch {
    return fb;
  }
};

const saveLS = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch(e) {
    console.error('Storage error:', e);
  }
};

// 🆕 bill की पंक्तियाँ इस पेज के रूप में: यहाँ total = GST समेत, जबकि सेव में total = taxable.
//    (PDF वाले bill में taxableAmount / sgst न होने से यह पेज खुलता ही नहीं था)
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const toRow = (it) => {
  const qty = itemQty(it), taxableAmount = r2(it.taxableAmount || it.total);
  const gstRate = Number(it.gstRate ?? (it.hsnCode === 'NA' || it.hsn === 'NA' ? 0 : 18)) || 0;
  const sgst = r2(it.sgst || taxableAmount * gstRate / 200), cgst = r2(it.cgst || sgst);
  return { ...it, partNo: it.partNo || '', description: it.description || '', mrp: Number(it.mrp || it.unitPrice) || 0, qty, quantity: qty, taxableAmount, gstRate, sgst, cgst, total: r2(taxableAmount + sgst + cgst) };
};
const fromRow = (it) => ({ ...it, quantity: Number(it.qty) || 0, total: r2(it.taxableAmount), gstAmount: r2(it.sgst + it.cgst) });

export default function InvoiceDetailsPage({ user }) {
  const { invoiceNo } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editedItems, setEditedItems] = useState([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadInvoice();
  }, [invoiceNo]);

  const loadInvoice = async () => {
    // Try database first
    try {
      const res = await fetch(api(`/api/invoices/${encodeURIComponent(invoiceNo)}`));
      if (res.ok) {
        const inv = await res.json();
        setInvoice(inv);
        setEditedItems(invItems(inv).map(toRow));
        setLoading(false);
        return;
      }
    } catch(e) {}

    // Try localStorage
    const allInvoices = getLS('invoices', []);
    const inv = allInvoices.find(i => String(i._id) === String(invoiceNo)) || allInvoices.find(i => noKey(i.invoiceNumber) === noKey(invoiceNo));
    
    if (inv && isLite(inv)) setMessage('⚠️ internet नहीं है — इस bill के parts नहीं दिख रहे, इसलिए अभी न बदलें, न छापें');      // 🆕 फ़ोन में सिर्फ़ मुख्य बातें रहती हैं
    if (inv) {
      setInvoice(inv);
      setEditedItems(invItems(inv).map(toRow));
    }
    
    setLoading(false);
  };

  const handleAddPart = () => {
    const newPart = {
      partNo: '',
      description: '',
      qty: 1,
      mrp: 0,
      taxableAmount: 0,
      sgst: 0,
      cgst: 0,
      gstRate: 0,
      total: 0
    };
    setEditedItems([...editedItems, newPart]);
  };

  const handleUpdatePart = (idx, field, value) => {
    const updated = [...editedItems];
    const item = updated[idx];

    // 🆕 मात्रा / MRP बदलने पर रक़म और GST साथ बदलें (पहले 2 नग करने पर भी पैसा 1 नग का ही रहता था)
    const off = 1 - (Number(item.discount ?? item.discPct) || 0) / 100, unit = Number(item.unitPrice) || (item.qty ? item.taxableAmount / item.qty / off : 0);
    if (field === 'qty') { item.qty = parseFloat(value) || 0; item.unitPrice = r2(unit); item.taxableAmount = r2(unit * item.qty * off); }
    else if (field === 'mrp') { item.mrp = parseFloat(value) || 0; item.unitPrice = r2(item.mrp * 0.893); item.taxableAmount = r2(item.unitPrice * item.qty * off); }   // Excel का नियम: दाम = MRP − 10.7%
    else if (field === 'taxableAmount') { item.taxableAmount = parseFloat(value) || 0; if (item.qty) item.unitPrice = r2(item.taxableAmount / item.qty / off); }
    else if (field === 'gstRate') item.gstRate = parseInt(value) || 0;
    else item[field] = value;
    item.sgst = item.cgst = r2(item.taxableAmount * item.gstRate / 200);

    // Recalculate totals
    item.total = item.taxableAmount + item.sgst + item.cgst;
    setEditedItems(updated);
  };

  const handleDeletePart = (idx) => {
    setEditedItems(editedItems.filter((_, i) => i !== idx));
  };

  // 🆕 लेबर (जॉब कार्ड / सर्विस फ़ॉर्म) — पहले यहाँ जुड़ता नहीं था, इसलिए कुल कम दिखता था
  const labour = r2(invoice?.totals?.labourCharges ?? invoice?.serviceDetails?.labourCharges);
  const calculateTotals = () => {
    const subtotal = editedItems.reduce((s, item) => s + (item.taxableAmount || 0), 0);
    const totalGST = editedItems.reduce((s, item) => s + (item.sgst || 0) + (item.cgst || 0), 0);
    const grandTotal = subtotal + totalGST + labour;

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      totalGST: Math.round(totalGST * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100
    };
  };

  const handleSave = async () => {
    if (isLite(invoice)) return;                                             // 🆕 parts आए ही नहीं — सेव करने से ख़ाली न हो जाएँ
    const totals = calculateTotals();
    const updated = {
      ...invoice,
      items: editedItems.map(fromRow),
      totals: { ...(invoice.totals || {}), subtotal: totals.subtotal, gstAmount: totals.totalGST, taxableTotal: totals.subtotal, taxAmount: totals.totalGST, partsTotal: r2(totals.subtotal + totals.totalGST), totalAmount: Math.round(totals.grandTotal) },
      subtotal: totals.subtotal,
      totalGST: totals.totalGST,
      grandTotal: totals.grandTotal,
      updatedAt: new Date().toISOString()
    };

    const { party: _p, stamp: _s, ...clean } = updated;                      // ग्राहक का ब्योरा bill में सेव नहीं होता
    // Update localStorage
    const allInvoices = getLS('invoices', []);
    const idx = allInvoices.findIndex(i => (invoice._id ? String(i._id) === String(invoice._id) : noKey(i.invoiceNumber) === noKey(invoice.invoiceNumber)));
    if (idx >= 0) {
      allInvoices[idx] = clean;
      saveLS('invoices', allInvoices);
    }

    // Try to save to database
    try {
      await fetch(api(`/api/invoices/${encodeURIComponent(invoice._id || invoiceNo)}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean)
      });
    } catch(e) {
      console.warn('DB update error:', e);
    }

    setInvoice(updated);
    setIsEditing(false);
    setMessage('✅ Invoice updated!');
    setTimeout(() => setMessage(''), 3000);
  };

  const totals = calculateTotals();
  const isVeh = invoice?.invoiceType === 'vehicle';           // 🆕 गाड़ी bill में parts नहीं होते — पहले यहाँ ₹0 दिखता था और Edit → Save से रक़म मिट जाती थी

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-orange-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
        <div className="max-w-4xl mx-auto">
          <Button onClick={() => navigate('/invoice-management')} className="bg-red-700 hover:bg-red-600 text-white font-bold flex items-center gap-2 mb-6">
            <ArrowLeft size={18} /> Back
          </Button>
          <Card className="bg-red-900/20 border-red-500">
            <CardContent className="pt-6 pb-6">
              <div className="flex items-center gap-3">
                <AlertCircle className="text-red-400" size={24} />
                <p className="text-red-300 font-bold">Invoice नहीं मिला</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-wrap justify-between items-center gap-3">
          <Button 
            onClick={() => navigate('/invoice-management')}
            className="bg-red-700 hover:bg-red-600 text-white font-bold flex items-center gap-2"
          >
            <ArrowLeft size={18} /> Back
          </Button>
          <h1 className="text-2xl font-bold text-white">Invoice #{invoice.invoiceNumber || invoiceNo}
            {invoice.invoiceType !== 'vehicle' && (invoice.frameNo || invoice.regNo || invoice.customerPhone) && (
              <button onClick={() => navigate(`/parts?tab=vehicles&q=${encodeURIComponent(invoice.frameNo || invoice.regNo || invoice.customerPhone)}`)} className="block text-sm text-blue-300 underline font-bold mt-1">🏍️ इस गाड़ी की सारी सर्विस और parts</button>
            )}
          </h1>
          <div className="flex gap-2">
            {isVeh ? (user?.role === 'admin' && invoice.party?.id && !invoice.importedFrom && (
              <Button onClick={() => navigate(`/veh-dashboard?bill=${invoice.party.id}`)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-2"><Edit2 size={16} /> सुधारें</Button>
            )) : user?.role === 'admin' && <Button 
              disabled={isLite(invoice)}
              onClick={() => setIsEditing(!isEditing)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-2"
            >
              <Edit2 size={16} /> {isEditing ? 'Cancel' : 'Edit'}
            </Button>}
          </div>
        </div>

        {!isEditing && <BillActions bill={invoice} stamp={`${invoice.updatedAt}|${(invoice.stamp || '').length}`} />}
        {isVeh && user?.role === 'admin' && <StampBox onChange={stamp => setInvoice(i => ({ ...i, stamp }))} />}

        {message && (
          <Card className="bg-green-900/20 border-green-500">
            <CardContent className="pt-3 pb-3">
              <p className="text-green-300 font-bold text-sm">{message}</p>
            </CardContent>
          </Card>
        )}

        {/* Invoice Details Card */}
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="bg-gradient-to-r from-slate-700 to-slate-800">
            <CardTitle className="text-white">📄 Invoice Details</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 pb-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-slate-400">Invoice No.</p>
                <p className="text-lg font-bold text-white">#{invoice.invoiceNumber}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Date</p>
                <p className="text-lg font-bold text-white">{new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</p>
                {invoice.svcDate && <p className="text-xs text-slate-400">सर्विस हुई: {new Date(invoice.svcDate).toLocaleDateString('en-IN')} (गिनती इसी दिन में)</p>}
              </div>
              <div>
                <p className="text-xs text-slate-400">Type</p>
                <p className="text-lg font-bold">
                  {invoice.invoiceType === 'vehicle' 
                    ? <span className="text-orange-400">🏍️ गाड़ी</span>
                    : <span className="text-green-400">🔧 पार्ट्स / सर्विस</span>
                  }
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Status</p>
                <p className="text-lg font-bold text-yellow-400">{invoice.status || 'Active'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Customer Info Card */}
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="bg-gradient-to-r from-slate-700 to-slate-800">
            <CardTitle className="text-white">👤 Customer Information</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 pb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs text-slate-400">Customer Name</p>
                <p className="text-lg font-bold text-slate-200">{invoice.customerName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Phone</p>
                <p className="text-lg font-bold text-slate-200">{invoice.customerPhone || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Vehicle</p>
                <p className="text-lg font-bold text-blue-300">{invoice.vehicle || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Registration No.</p>
                <p className="text-lg font-bold text-slate-200">{invoice.regNo || '—'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {isVeh ? <VehicleFacts inv={invoice} /> : <>
        {/* Parts/Items Table */}
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="bg-gradient-to-r from-slate-700 to-slate-800 flex justify-between items-center py-3">
            <CardTitle className="text-white">📦 Parts/Items Details</CardTitle>
            {isEditing && (
              <Button 
                onClick={handleAddPart}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-1 h-8 px-3 text-xs"
              >
                <Plus size={14} /> Add Part
              </Button>
            )}
          </CardHeader>

          <CardContent className="p-0">
            {editedItems.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <AlertCircle className="mx-auto mb-2" size={32} />
                <p>कोई parts नहीं।</p>
                {isEditing && (
                  <Button 
                    onClick={handleAddPart}
                    className="mt-4 bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2"
                  >
                    <Plus size={14} className="mr-1" /> Add First Part
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-700 border-b border-slate-600">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-bold text-slate-300">Part No</th>
                      <th className="px-3 py-2 text-left text-xs font-bold text-slate-300">Description</th>
                      <th className="px-3 py-2 text-center text-xs font-bold text-slate-300">Qty</th>
                      <th className="px-3 py-2 text-right text-xs font-bold text-slate-300">MRP</th>
                      <th className="px-3 py-2 text-right text-xs font-bold text-slate-300">Taxable</th>
                      <th className="px-3 py-2 text-center text-xs font-bold text-slate-300">GST %</th>
                      <th className="px-3 py-2 text-right text-xs font-bold text-slate-300">SGST</th>
                      <th className="px-3 py-2 text-right text-xs font-bold text-slate-300">CGST</th>
                      <th className="px-3 py-2 text-right text-xs font-bold text-slate-300">Total</th>
                      {isEditing && <th className="px-3 py-2 text-center text-xs font-bold text-slate-300">Action</th>}
                    </tr>
                  </thead>

                  <tbody>
                    {editedItems.map((item, idx) => (
                      <tr key={idx} className="border-b border-slate-700 hover:bg-slate-700/50">
                        <td className="px-3 py-2">
                          {isEditing ? (
                            <Input
                              value={item.partNo}
                              onChange={e => handleUpdatePart(idx, 'partNo', e.target.value)}
                              className="h-7 text-xs bg-slate-700 border-slate-600 text-white"
                              placeholder="Part No"
                            />
                          ) : (
                            <span className="text-slate-200 font-mono font-bold">{item.partNo}</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {isEditing ? (
                            <Input
                              value={item.description}
                              onChange={e => handleUpdatePart(idx, 'description', e.target.value)}
                              className="h-7 text-xs bg-slate-700 border-slate-600 text-white"
                              placeholder="Description"
                            />
                          ) : (
                            <span className="text-slate-300">{item.description}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {isEditing ? (
                            <Input
                              type="number"
                              value={item.qty}
                              onChange={e => handleUpdatePart(idx, 'qty', e.target.value)}
                              className="h-7 text-xs bg-slate-700 border-slate-600 text-white text-center"
                              min="0"
                            />
                          ) : (
                            <span className="text-slate-200 font-bold">{item.qty}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {isEditing ? (
                            <Input
                              type="number"
                              value={item.mrp}
                              onChange={e => handleUpdatePart(idx, 'mrp', e.target.value)}
                              className="h-7 text-xs bg-slate-700 border-slate-600 text-white text-right"
                              step="0.01"
                            />
                          ) : (
                            <span className="text-slate-300">₹{item.mrp.toLocaleString('en-IN', {maximumFractionDigits: 2})}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {isEditing ? (
                            <Input
                              type="number"
                              value={item.taxableAmount}
                              onChange={e => handleUpdatePart(idx, 'taxableAmount', e.target.value)}
                              className="h-7 text-xs bg-slate-700 border-slate-600 text-white text-right"
                              step="0.01"
                            />
                          ) : (
                            <span className="text-slate-300 font-bold">₹{item.taxableAmount.toLocaleString('en-IN', {maximumFractionDigits: 2})}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {isEditing ? (
                            <Input
                              type="number"
                              value={item.gstRate}
                              onChange={e => handleUpdatePart(idx, 'gstRate', e.target.value)}
                              className="h-7 text-xs bg-slate-700 border-slate-600 text-white text-center"
                            />
                          ) : (
                            <span className="text-yellow-400 font-bold">{item.gstRate}%</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className="text-yellow-300 font-bold">₹{item.sgst.toLocaleString('en-IN', {maximumFractionDigits: 2})}</span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className="text-yellow-300 font-bold">₹{item.cgst.toLocaleString('en-IN', {maximumFractionDigits: 2})}</span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className="text-green-400 font-black">₹{item.total.toLocaleString('en-IN', {maximumFractionDigits: 2})}</span>
                        </td>
                        {isEditing && (
                          <td className="px-3 py-2 text-center">
                            <Button 
                              onClick={() => handleDeletePart(idx)}
                              className="bg-red-700 hover:bg-red-600 text-white h-7 px-2 text-xs"
                            >
                              <Trash2 size={12} />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>

                  <tfoot className="bg-slate-700 border-t-2 border-slate-600">
                    <tr className="font-bold">
                      <td colSpan="4" className="px-3 py-3 text-slate-300">Subtotal</td>
                      <td className="px-3 py-3 text-right text-slate-200">₹{totals.subtotal.toLocaleString('en-IN', {maximumFractionDigits: 2})}</td>
                      <td colSpan="3" className="px-3 py-3 text-right text-yellow-400">GST: ₹{totals.totalGST.toLocaleString('en-IN', {maximumFractionDigits: 2})}{labour > 0 ? ` · लेबर: ₹${labour.toLocaleString('en-IN')}` : ''}</td>
                      <td className="px-3 py-3 text-right text-white">Grand Total</td>
                      <td colSpan="2" className="px-3 py-3 text-right text-green-400 text-lg">₹{totals.grandTotal.toLocaleString('en-IN', {maximumFractionDigits: 2})}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Summary Card */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-blue-900/20 border-blue-500">
            <CardContent className="pt-4 pb-4">
              <p className="text-xs text-slate-400">Subtotal (Taxable)</p>
              <h3 className="text-2xl font-black text-blue-400 mt-1">₹{totals.subtotal.toLocaleString('en-IN')}</h3>
            </CardContent>
          </Card>

          <Card className="bg-yellow-900/20 border-yellow-500">
            <CardContent className="pt-4 pb-4">
              <p className="text-xs text-slate-400">Total GST (SGST + CGST)</p>
              <h3 className="text-2xl font-black text-yellow-400 mt-1">₹{totals.totalGST.toLocaleString('en-IN')}</h3>
            </CardContent>
          </Card>

          <Card className="bg-green-900/20 border-green-500">
            <CardContent className="pt-4 pb-4">
              <p className="text-xs text-slate-400">Grand Total{labour > 0 ? ` (लेबर ₹${labour.toLocaleString('en-IN')} समेत)` : ''}</p>
              <h3 className="text-2xl font-black text-green-400 mt-1">₹{totals.grandTotal.toLocaleString('en-IN')}</h3>
            </CardContent>
          </Card>
        </div>

        </>}

        {/* Save Button (when editing) */}
        {isEditing && (
          <Button 
            onClick={handleSave}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-4 text-lg"
          >
            ✅ Save Changes
          </Button>
        )}

      </div>
    </div>
  );
}

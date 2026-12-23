import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, Download, AlertCircle, CheckCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { mergeInvoices, countDay, invType, invAmount, itemCount } from '../utils/invoiceKey';
import { api } from '../utils/apiConfig';
import { checkOwner } from '../utils/authClient';   // 🆕 🔐 password सर्वर पर जाँचा जाता है

export default function DataManagement() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [importStats, setImportStats] = useState(null);

  // 📥 cost_detl import (handleImport) अब इंपोर्ट केंद्र (/data-import) में — utils/excelImporters.js.
  //    पहले यहाँ server वाला हिस्सा कभी सेव नहीं होता था (file भेजी जाती थी, server JSON माँगता था).

  const handleExport = async () => {
    setLoading(true);
    setMessage('📊 Preparing export...');
    setMessageType('info');

    try {
      // server से ताज़ा डेटा. पहले server का जवाब सीधे .xlsx नाम से सेव होता था — वह Excel में खुलता
      // ही नहीं था (असल में JSON था), और bill सिर्फ़ इसी फ़ोन वाले जाते थे.
      const get = async (u) => { try { const r = await fetch(api(u)); if (r.ok) return await r.json(); } catch {} return null; };
      const [cust, inv] = await Promise.all([get('/api/customers'), get('/api/invoices?lite=1')]);
      const local = JSON.parse(localStorage.getItem('vehDashboardData') || '[]');
      const people = cust?.length ? cust : local;
      const bills = mergeInvoices(inv || [], JSON.parse(localStorage.getItem('invoices') || '[]'), !!inv);
      if (!people.length && !bills.length) {
        setMessage('❌ No data to export! Import data first.');
        setMessageType('error');
        setLoading(false);
        return;
      }
      const wb = XLSX.utils.book_new();
      const day = (d) => (d ? String(d).slice(0, 10) : '');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(people.map(v => ({
        'S No': v.sNo || '', 'Customer Name': v.customerName || v.name || '', 'Father Name': v.fatherName || '', 'Mobile': v.phone || v.mobileNo || '',
        'Address': v.address || '', 'District': v.district || v.dist || '', 'Pin Code': v.pinCode || '', 'DOB': v.dob || '',
        'Vehicle': v.vehicleModel || '', 'Variant': v.variant || '', 'Color': v.vehicleColor || v.color || '',
        'Engine No': v.engineNo || '', 'Chassis No': v.chassisNo || '', 'Key No': v.keyNo || '', 'Battery No': v.batteryNo || '',
        'Financer': v.financeCompany || v.financerName || '', 'Reg No': v.registrationNo || v.regNo || '', 'Price': Number(v.price) || 0, 'Date': day(v.invoiceDate || v.date),
      }))), 'Vehicle Data');
      // 🧾 bill — गाड़ी और पार्ट्स अलग-अलग sheet में
      const billSheet = (type, name) => {
        const list = bills.filter(i => invType(i) === type);
        if (list.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.map(i => ({
          'Invoice No': i.invoiceNumber || i.invoiceNo || '', 'Date': day(countDay(i) || i.date), ...(type === 'service' ? { 'Bill पर छपी तारीख़': day(i.invoiceDate) } : {}), 'Customer': i.customerName || '', 'Mobile': i.customerPhone || '',
          'Vehicle': i.vehicle || i.vehicleModel || '', 'Reg No': i.regNo || '', 'Chassis No': i.frameNo || '', ...(type === 'service' ? { 'Service': i.serviceType || '', 'Parts': itemCount(i) } : {}),
          'Amount': invAmount(i),
        }))), name);
      };
      billSheet('vehicle', 'Vehicle Bills');
      billSheet('service', 'Parts Bills');
      XLSX.writeFile(wb, `VP_Honda_Data_${new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)}.xlsx`);

      setMessage('✅ Data exported successfully!');
      setMessageType('success');
    } catch (error) {
      console.error('Export error:', error);
      setMessage(`❌ Export failed: ${error.message}`);
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  // Clear all data
  const handleClearData = async () => {
    if (!window.confirm('⚠️ Are you sure? This will clear ALL data from all pages!')) return;
    if (!(await checkOwner(prompt('Admin Password:')))) return;
    localStorage.removeItem('vehDashboardData');
    localStorage.removeItem('vehDashboardModels');
    localStorage.removeItem('sharedCustomerData');
    localStorage.removeItem('sharedVehicleData');
    localStorage.removeItem('sharedRatePrices');
    localStorage.removeItem('generatedInvoices');
    setImportStats(null);
    setMessage('✅ All data cleared!');
    setMessageType('success');
    window.dispatchEvent(new Event('dataSync'));
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-purple-600 mb-8">📊 Data Management - Import/Export</h1>
        
        {/* SYNC STATUS */}
        {importStats && (
          <Card className="mb-6 border-2 border-green-400">
            <CardContent className="pt-4">
              <div className="grid grid-cols-4 gap-4 text-center">
                <div className="bg-blue-50 p-3 rounded"><p className="text-2xl font-bold text-blue-700">{importStats.vehicles}</p><p className="text-xs text-blue-600">Vehicles</p></div>
                <div className="bg-purple-50 p-3 rounded"><p className="text-2xl font-bold text-purple-700">{importStats.customers}</p><p className="text-xs text-purple-600">Customers</p></div>
                <div className="bg-green-50 p-3 rounded"><p className="text-2xl font-bold text-green-700">{importStats.models}</p><p className="text-xs text-green-600">Models</p></div>
                <div className="bg-orange-50 p-3 rounded"><p className="text-2xl font-bold text-orange-700">{importStats.rates}</p><p className="text-xs text-orange-600">Rate Prices</p></div>
              </div>
              <p className="text-center text-green-700 font-bold mt-3 text-sm">✅ Synced to: Veh Dashboard, Customers, Reports</p>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                 
          {/* IMPORT SECTION */}
          <Card className="shadow-xl">
            <CardHeader className="bg-blue-600 text-white">
              <CardTitle className="flex items-center gap-2">
                <Upload className="w-6 h-6" /> Import Vehicle Data
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              {/* 📥 Import अब एक ही जगह — इंपोर्ट केंद्र. यहाँ का cost_detl import (Rate_List दाम,
                  Vehicle Sales + Customers दोनों में डेटा, सारे पेज ताज़ा) वहीं होता है —
                  और वहाँ finance कंपनियों की सूची ग्राहक नहीं बनती. */}
              <div className="bg-blue-50 border-2 border-blue-200 rounded p-4">
                <p className="text-sm text-blue-900 font-bold mb-2">📥 सारे import अब एक जगह</p>
                <p className="text-sm text-blue-800">cost_detl, Rate_List, Challan, OLD BIKE, Job_card, Summary (P&amp;L) और बिल PDF — एक file चुनिए, सब अपडेट.</p>
              </div>
              <Button onClick={() => navigate('/data-import')} className="w-full font-bold py-3 text-base bg-blue-600 hover:bg-blue-700 text-white">
                📥 इंपोर्ट केंद्र खोलें
              </Button>
            </CardContent>
          </Card>

          {/* EXPORT SECTION */}
          <Card className="shadow-xl">
            <CardHeader className="bg-green-600 text-white">
              <CardTitle className="flex items-center gap-2">
                <Download className="w-6 h-6" /> Export Customer Data
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="bg-green-50 border-2 border-green-200 rounded p-4">
                <p className="text-sm text-green-900 font-bold mb-2">📋 Downloads:</p>
                <ul className="text-sm text-green-800 space-y-1 ml-4 list-disc">
                  <li>All customer details</li>
                  <li>Vehicle information</li>
                  <li>Generated invoices</li>
                  <li>Ready to share</li>
                </ul>
              </div>

              <div className="bg-green-100 border-2 border-green-400 rounded p-6 text-center">
                <p className="text-5xl mb-3">💾</p>
                <p className="font-bold text-gray-700 mb-2">Export All Data</p>
                <p className="text-sm text-gray-600">Download as Excel file</p>
              </div>

              <Button
                onClick={handleExport}
                disabled={loading}
                className={`w-full font-bold py-3 text-base ${
                  loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700 text-white'
                }`}
              >
                {loading ? '⏳ Processing...' : '📥 Export Data'}
              </Button>

              <Button
                onClick={handleClearData}
                className="w-full font-bold py-2 text-sm bg-red-600 hover:bg-red-700 text-white"
              >
                🗑 Clear All Data (Admin Only)
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* MESSAGE DISPLAY */}
        {message && (
          <Card className={`mt-6 ${
            messageType === 'success' ? 'border-green-500' : 
            messageType === 'error' ? 'border-red-500' : 
            'border-blue-500'
          }`}>
            <CardContent className="pt-6 flex gap-4">
              <div className="flex-shrink-0 mt-0.5">
                {messageType === 'success' && <CheckCircle className="w-6 h-6 text-green-600" />}
                {messageType === 'error' && <AlertCircle className="w-6 h-6 text-red-600" />}
                {messageType === 'info' && <AlertCircle className="w-6 h-6 text-blue-600" />}
              </div>
              <div className="flex-1">
                <p className={`whitespace-pre-wrap font-semibold text-sm ${
                  messageType === 'success' ? 'text-green-800' : 
                  messageType === 'error' ? 'text-red-800' : 
                  'text-blue-800'
                }`}>
                  {message}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* SYNC INFO */}
        <Card className="mt-6 border-2 border-purple-200">
          <CardHeader className="bg-purple-100">
            <CardTitle>🔄 Data Sync Info</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 text-sm space-y-3">
            <div>
              <p className="font-bold text-gray-800 mb-1">📤 Import करने पर:</p>
              <p className="text-gray-700 ml-4">Excel file से data read होकर automatically sync होता है:</p>
              <ul className="ml-8 text-gray-600 list-disc mt-1">
                <li><b>Veh Dashboard</b> — Vehicle records, filters, charts</li>
                <li><b>Customers</b> — Customer list with vehicle details</li>
                <li><b>Reports</b> — Analytics & invoices</li>
                <li><b>Rate_List</b> — Auto price lookup for invoices</li>
              </ul>
            </div>
            <hr />
            <div>
              <p className="font-bold text-gray-800 mb-1">📥 Export करने पर:</p>
              <p className="text-gray-700 ml-4">Vehicle Data + Generated Invoices — दोनों sheets Excel में download होंगी।</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
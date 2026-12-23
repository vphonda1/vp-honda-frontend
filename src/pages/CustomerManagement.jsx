import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Search, FileText, Download, FileSpreadsheet, CheckCircle, AlertCircle, Eye, EyeOff, Users, Car, MapPin, TrendingUp } from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import BillActions from '../components/BillActions';   // 🖨️ छापें / PDF / WhatsApp
import { makeVehicleInvoice, suggestVehicleNo, NO_FROM } from '../utils/vehicleInvoice';
import { showInAppToast } from '../utils/smartUtils';
import { api } from '../utils/apiConfig';
import { visibleInterval } from '../utils/pollControl';
import { checkOwner } from '../utils/authClient';   // 🆕 🔐 password सर्वर पर जाँचा जाता है

const COLORS = ['#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6','#ec4899','#06b6d4','#84cc16','#f97316','#6366f1'];

export default function CustomerManagement({ user }) {
  // ⚠️ FIX: `useNavigate` import तो था पर कभी call नहीं हुआ था. नीचे 7 जगह
  // `navigate(...)` इस्तेमाल हो रहा था — हर एक पर page crash होता था
  // ("navigate is not defined"). यानी ग्राहक-profile खोलना, Reminders,
  // Invoice, Service, Parts और गाड़ियाँ — छहों button बेकार पड़े थे.
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const CUSTOMERS_PER_PAGE = 10;
  const [activeTab, setActiveTab] = useState('dashboard');
  const [oldBikes, setOldBikes] = useState([]);
  const [showOldBikeForm, setShowOldBikeForm] = useState(false);
  const [editingOldBike, setEditingOldBike] = useState(null);
  const [obForm, setObForm] = useState({
    exchangeCustName:'', exchangeFathName:'', exchangeCustMob:'', exchangeCustAadhar:'', exchangeCustAddress:'', exchangeDate:'',
    regOwnerName:'', regFatherName:'', regOwnerMob:'',
    veh:'', mdl:'', regNo:'', engineNo:'', chassisNo:'', color:'', year:'',
    psPrice:'', exchangeNotes:'',
    status:'Available',
    buyerName:'', buyerFather:'', buyerMob:'', buyerAadhar:'', buyerAddress:'', slPrice:'', sellDate:'', sellNotes:''
  });
  const [invoiceData, setInvoiceData] = useState({
    invoiceDate: new Date().toISOString().split('T')[0],
    vehicleModel: '', color: '', variant: '', engineNo: '', chassisNo: '', keyNo: '', batteryNo: '', financerName: '', price: 0
  });
  const [formData, setFormData] = useState({
    name: '', fatherName: '', phone: '', aadhar: '', pan: '', address: '', district: '', pinCode: '', state: 'M.P.', financerName: '',
    linkedVehicle: { name: '', regNo: '', frameNo: '', engineNo: '', color: '', model: '', keyNo: '', purchaseDate: '', warranty: 'YES' }
  });
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [clearing, setClearing] = useState(false);
  const fileInputRef = useRef(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPass, setAdminPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const oldBikeFileRef = useRef(null);
  const [obImporting, setObImporting] = useState(false);
  const [obImportResult, setObImportResult] = useState(null);

  // ── Helper: Sort by purchaseDate (newest first) ──────────────────────────
  const sortByNewest = (list) => {
    return [...list].sort((a, b) => {
      // ✅ FIX: safe date comparison — NaN से crash नहीं होगा
      const getTs = (c) => {
        const d = c.linkedVehicle?.purchaseDate || c.date || c.createdAt || '';      // 🆕 बिक्री की तारीख़ से (import की तारीख़ सबकी एक होती है)
        if (!d) return 0;
        const ts = new Date(d).getTime();
        return isNaN(ts) ? 0 : ts;
      };
      return getTs(b) - getTs(a);
    });
  };

  // ── Helper: Transform MongoDB flat data to nested structure ──────────────
  const transformMongoCustomer = (c) => ({
    _id: c._id,
    // ✅ FIX: date + createdAt add किए — sortByNewest के लिए ज़रूरी
    date:      c.invoiceDate || c.date || c.createdAt || '',
    createdAt: c.createdAt   || c.invoiceDate || c.date || '',
    name: c.customerName || c.name || '',
    fatherName: c.fatherName || '',
    phone: c.phone || c.mobileNo || '',
    aadhar: c.aadhar || '',
    pan: c.pan || '',
    address: c.address || '',
    district: c.district || c.dist || '',
    pinCode: c.pinCode || '',
    state: c.state || 'M.P.',
    dob: c.dob || '',
    nomineeName: c.nomineeName || c.nominee || '',
    financerName: c.financeCompany || c.financerName || '',
    vehiclePrice: c.price || 0,
    sNo: c.sNo || '', insurance: c.insurance || 0, rto: c.rto || 0,      // sync में ये मिट न जाएँ
    linkedVehicle: {
      name: c.vehicleModel || '',
      regNo: c.registrationNo || c.regNo || '',
      frameNo: c.chassisNo || '',
      engineNo: c.engineNo || '',
      color: c.vehicleColor || c.color || '',
      model: c.variant || '',
      keyNo: c.keyNo || '',
      batteryNo: c.batteryNo || '',
      price: c.price || 0,
      purchaseDate: c.invoiceDate || c.date || '',
      warranty: 'YES'
    }
  });

  // ── Load customers (MongoDB first, then localStorage) ────────────────────
  const loadCustomers = async () => {
    try {
      setLoading(true);
      const response = await fetch(api('/api/customers'));
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          const transformed = data.map(transformMongoCustomer);
          const sorted = sortByNewest(transformed);
          setCustomers(sorted);
          localStorage.setItem('sharedCustomerData', JSON.stringify(sorted));
          setLoading(false);
          return;
        }
      }
      const shared = localStorage.getItem('sharedCustomerData');
      if (shared) {
        const parsed = JSON.parse(shared);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sorted = sortByNewest(parsed);
          setCustomers(sorted);
          setLoading(false);
          return;
        }
      }
      setCustomers([]);
    } catch (err) {
      console.error('Customer load failed:', err.message);
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
    const loadOldBikes = async () => {
      try {
        const res = await fetch(api('/api/oldbikes'));
        if (res.ok) {
          const db = await res.json();
          if (db.length) { setOldBikes(db); localStorage.setItem('oldBikeData', JSON.stringify(db)); return; }
        }
      } catch(e) {}
      try { const ls = JSON.parse(localStorage.getItem('oldBikeData')||'[]'); if (ls.length) setOldBikes(ls); } catch{}
    };
    loadOldBikes();
  }, []);

  useEffect(() => {
    const handleSync = () => { loadCustomers(); try { setOldBikes(JSON.parse(localStorage.getItem('oldBikeData')||'[]')); } catch{} };
    window.addEventListener('dataSync', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('dataSync', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  // ── Sync customers to MongoDB ───────────────────────────────────────────
  const syncCustomersToMongo = async (custList) => {
    try {
      const syncData = custList.map(c => ({
        ...(/^[0-9a-f]{24}$/i.test(String(c._id || '')) ? { _id: c._id } : {}),
        customerName: c.name,
        fatherName: c.fatherName,
        phone: c.phone,
        aadhar: c.aadhar,
        pan: c.pan,
        address: c.address,
        district: c.district,
        pinCode: c.pinCode,
        dob: c.dob,
        nomineeName: c.nomineeName || '',
        vehicleModel: c.linkedVehicle?.name || '',
        variant: c.linkedVehicle?.model || '',
        vehicleColor: c.linkedVehicle?.color || '',
        engineNo: c.linkedVehicle?.engineNo || '',
        chassisNo: c.linkedVehicle?.frameNo || '',
        registrationNo: c.linkedVehicle?.regNo || '',
        keyNo: c.linkedVehicle?.keyNo || '',
        batteryNo: c.linkedVehicle?.batteryNo || '',
        invoiceDate: c.linkedVehicle?.purchaseDate || '',
        financeCompany: c.financerName || '',
        price: c.vehiclePrice || c.linkedVehicle?.price || 0,
        sNo: c.sNo || '',
        insurance: c.insurance || 0,
        rto: c.rto || 0,
      }));
      const res = await fetch(api('/api/customers/sync'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customers: syncData, force: true }),   // Customer Management का बदलाव जान-बूझकर होता है
      });
      if (!res.ok) console.error('MongoDB sync failed');
    } catch (err) { console.error('Sync error:', err); }
  };

  // 📥 cost_detl का Excel import अब इंपोर्ट केंद्र (/data-import) से. इसके नियम — Nominee के अलग
  //    कॉलम जोड़ना, चेसिस/इंजन/नंबर बड़े अक्षर, state M.P. — utils/excelImporters.js में मिला दिए.

  // ── Add / Edit Customer ──────────────────────────────────────────────────
  const handleAddCustomer = async () => {
    if (!formData.name || !formData.phone) {
      alert('Name और Phone भरें');
      return;
    }
    try {
      let updatedList, changed = formData;
      if (editingId && editingId !== 'view') {
        await fetch(api(`/api/customers/${editingId}`), {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formData)
        });
        updatedList = customers.map(c => c._id === editingId ? (changed = { ...c, ...formData, linkedVehicle: { ...c.linkedVehicle, ...formData.linkedVehicle } }) : c);
      } else {
        await fetch(api('/api/customers'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formData)
        });
        updatedList = [formData, ...customers];
      }
      const sorted = sortByNewest(updatedList);
      setCustomers(sorted);
      localStorage.setItem('sharedCustomerData', JSON.stringify(sorted));
      await syncCustomersToMongo([changed]);        // 🆕 सिर्फ़ बदला हुआ — पूरी सूची नहीं (दूसरे फ़ोन की नई बिक्री सुरक्षित)
      setShowForm(false);
      setEditingId(null);
      resetForm();
    } catch (error) {
      console.error(error);
      alert('Error saving customer');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '', fatherName: '', phone: '', aadhar: '', pan: '', address: '',
      district: '', pinCode: '', state: 'M.P.', financerName: '',
      linkedVehicle: { name: '', regNo: '', frameNo: '', engineNo: '', color: '', model: '', keyNo: '', purchaseDate: '', warranty: 'YES' }
    });
  };

  const handleEditCustomer = (customer) => {
    // ⭐ Properly extract all fields - fall back to alternate field names
    setFormData({
      _id: customer._id,
      name: customer.name || customer.customerName || '',
      fatherName: customer.fatherName || '',
      phone: customer.phone || customer.mobileNo || '',
      aadhar: customer.aadhar || customer.aadharNo || '',
      pan: customer.pan || customer.panNo || '',
      nomineeName: customer.nomineeName || customer.nominee || '',
      address: customer.address || '',
      district: customer.district || customer.dist || '',
      pinCode: customer.pinCode || '',
      state: customer.state || 'M.P.',
      financerName: customer.financerName || customer.financeCompany || '',
      linkedVehicle: {
        name: customer.linkedVehicle?.name || '',
        regNo: customer.linkedVehicle?.regNo || '',
        frameNo: customer.linkedVehicle?.frameNo || customer.linkedVehicle?.chassisNo || '',
        engineNo: customer.linkedVehicle?.engineNo || '',
        color: customer.linkedVehicle?.color || '',
        model: customer.linkedVehicle?.model || customer.linkedVehicle?.name || '',
        keyNo: customer.linkedVehicle?.keyNo || '',
        purchaseDate: customer.linkedVehicle?.purchaseDate || '',
        warranty: customer.linkedVehicle?.warranty || 'YES',
      },
    });
    setEditingId(customer._id);          // ⭐ NOT 'view' — let user edit
    setShowForm(true);
  };

  // Open as read-only view
  const handleViewCustomer = (customer) => {
    handleEditCustomer(customer);        // re-use to populate
    setEditingId('view');                 // mark as read-only
  };

  // ⭐ Open Service Profile in same tab
  const handleServiceProfile = (customer) => {
    if (!customer || !customer._id) {
      alert('Customer ID नहीं मिला');
      return;
    }
    navigate(`/customer-profile/${customer._id}`);
  };

  const handleDeleteCustomer = async (customerId) => {
    if (!isAdmin) { alert('Only admin'); return; }
    if (window.confirm('Delete?')) {
      await fetch(api(`/api/customers/${customerId}`), { method: 'DELETE' });
      const updated = customers.filter(c => c._id !== customerId);
      const sorted = sortByNewest(updated);
      setCustomers(sorted);
      localStorage.setItem('sharedCustomerData', JSON.stringify(sorted));
    }
  };

  const handleClearAll = async () => {
    if (!isAdmin) { alert('Admin login required'); return; }
    if (!window.confirm(`Delete all ${customers.length} customers?`)) return;
    setClearing(true);
    for (const c of customers) {
      await fetch(api(`/api/customers/${c._id}`), { method: 'DELETE' }).catch(()=>{});
    }
    setCustomers([]);
    localStorage.removeItem('sharedCustomerData');
    setClearing(false);
  };

  // ── Old Bike handlers (keep your existing code) ──────────────────────────
  const resetObForm = () => {
    setObForm({
      exchangeCustName:'', exchangeFathName:'', exchangeCustMob:'', exchangeCustAadhar:'', exchangeCustAddress:'', exchangeDate:'',
      regOwnerName:'', regFatherName:'', regOwnerMob:'',
      veh:'', mdl:'', regNo:'', engineNo:'', chassisNo:'', color:'', year:'',
      psPrice:'', exchangeNotes:'',
      status:'Available',
      buyerName:'', buyerFather:'', buyerMob:'', buyerAadhar:'', buyerAddress:'', slPrice:'', sellDate:'', sellNotes:''
    });
    setEditingOldBike(null);
  };
  const saveOldBike = () => {
    if (!obForm.exchangeCustName||!obForm.veh) { alert('Exchange Customer Name और Vehicle भरना ज़रूरी है!'); return; }
    let updated;
    if (editingOldBike !== null) {
      updated = [...oldBikes]; updated[editingOldBike] = {...obForm, updatedAt: new Date().toISOString()};
    } else {
      updated = [...oldBikes, {...obForm, id: Date.now(), createdAt: new Date().toISOString()}];
    }
    setOldBikes(updated);
    localStorage.setItem('oldBikeData', JSON.stringify(updated));
    fetch(api('/api/oldbikes/sync'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({bikes:updated}) }).catch(()=>{});
    window.dispatchEvent(new Event('storage'));
    setShowOldBikeForm(false);
    resetObForm();
  };
  const editOldBike = (idx) => { setObForm({...oldBikes[idx]}); setEditingOldBike(idx); setShowOldBikeForm(true); };
  const deleteOldBike = (idx) => {
    if (!window.confirm('Delete करें?')) return;
    const updated = oldBikes.filter((_,i)=>i!==idx);
    setOldBikes(updated);
    localStorage.setItem('oldBikeData', JSON.stringify(updated));
    fetch(api('/api/oldbikes/sync'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bikes:updated})}).catch(()=>{});
    window.dispatchEvent(new Event('storage'));
  };
  // 📥 OLD BIKE का Excel import अब इंपोर्ट केंद्र से (utils/excelImporters.js → readOldBikes: कॉलम नाम से
  //    पहचान, पूरी सूची बदलकर server पर sync — यहाँ वाले नियम वही).

  // ── Invoice Generation (keep your existing) ──────────────────────────────
  const [invBusy, setInvBusy] = useState(false);
  const [madeBill, setMadeBill] = useState(null);                 // 🆕 सेव होते ही यहीं से छापें / भेजें
  const [noFrom, setNoFrom] = useState('');
  const handleTaxInvoice = (customer) => {
    setSelectedCustomer(customer);
    const veh = customer.linkedVehicle || {};
    const frame = veh.chassisNo || veh.frameNo || '';
    setNoFrom(''); setMadeBill(null);
    suggestVehicleNo({ frameNo: frame, customerId: customer._id }).then(x => {
      setNoFrom(x ? x.from : 'none');
      if (x?.next) setInvoiceData(d => (d.chassisNo === frame && !d.invoiceNumber ? { ...d, invoiceNumber: x.next } : d));
    });
    setInvoiceData({
      invoiceNumber: '',
      // bill गाड़ी बिकने की तारीख़ का बनता है, आज का नहीं (Veh Sales जैसा)
      invoiceDate: /^\d{4}-\d\d-\d\d/.test(veh.purchaseDate || '') ? veh.purchaseDate.slice(0, 10) : new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10),
      vehicleModel: veh.name || '',
      color: veh.color || '',
      variant: veh.model || '',
      engineNo: veh.engineNo || '',
      chassisNo: veh.chassisNo || veh.frameNo || '',
      keyNo: veh.keyNo || '',
      batteryNo: veh.batteryNo || '',
      financerName: customer.financerName || '',
      price: customer.vehiclePrice || veh.price || 0
    });
    setShowInvoiceModal(true);
  };

  // 🧾 bill — नंबर, PDF का रूप और server पर सेव, सब utils/vehicleInvoice.js में (Veh Sales वाला ही)
  const generateInvoicePDF = async () => {
    if (!selectedCustomer || !(Number(invoiceData.price) > 0)) { alert('गाड़ी का दाम भरें'); return; }
    const no = String(invoiceData.invoiceNumber || '').trim();
    if (!no) { alert('Invoice No लिखें — जैसे SMH/25-26 301'); return; }
    if (invBusy) return;
    setInvBusy(true);
    try {
      const o = await makeVehicleInvoice({ ...invoiceData,
        customerName: selectedCustomer.name, fatherName: selectedCustomer.fatherName, mobileNo: selectedCustomer.phone, address: selectedCustomer.address,
        dist: selectedCustomer.district, pinCode: selectedCustomer.pinCode, dob: selectedCustomer.dob, regNo: selectedCustomer.linkedVehicle?.regNo }, no, selectedCustomer._id);
      if (o.doc) setInvoices(l => [o.doc, ...l.filter(x => x._id !== o.doc._id)]);
      setMadeBill(o);
      showInAppToast(o.saved ? '✅ Invoice सेव हुआ' : '⚠️ server पर सेव नहीं हुआ', o.saved ? `#${no} — Invoice पेज पर भी दिखेगा` : o.msg, o.saved ? 'success' : 'warning');
    } catch (e) { alert('❌ ' + e.message); }
    setInvBusy(false);
  };

  // ⭐ NEW: Cross-page integration - load related data
  const [serviceData, setServiceData] = useState({});
  const [invoices, setInvoices] = useState([]);
  const [partHistory, setPartHistory] = useState([]);

  useEffect(() => {
    const loadCrossData = async () => {
      const f = async (url, fb=[]) => { try { const r = await fetch(api(url)); if (r.ok) return await r.json(); } catch {} return fb; };
      const [sdArr, inv, pHist] = await Promise.all([
        f('/api/service-data'),
        f('/api/invoices'),
        f('/api/parts/history/all'),
      ]);
      const sdMap = {};
      try { Object.assign(sdMap, JSON.parse(localStorage.getItem('customerServiceData') || '{}')); } catch {}
      sdArr.forEach(r => { sdMap[r.regNo || r._id] = r; });
      setServiceData(sdMap);
      setInvoices(inv);
      setPartHistory(pHist);
    };
    loadCrossData();
  // ⏱️ Render का कोटा: tab पीछे जाते ही polling रुक जाती है, सामने आते ही
  // एक बार तुरंत चलती है. यही सबसे बड़ी बचत है — service सो पाती है.
    const stopPoll = visibleInterval(loadCrossData, 180000);   // 60s → 3 मिनट
    return stopPoll;
  }, [customers.length]);

  // ── Enhanced Dashboard stats with cross-page data ────────────────────────
  const stats = useMemo(() => {
    const total = customers.length;
    const withVehicle = customers.filter(c => c.linkedVehicle?.name && c.linkedVehicle.name !== 'N/A' && c.linkedVehicle.name !== '').length;
    const financeCustomers = customers.filter(c => {
      const f = String(c.financerName || '').trim();
      return f && f !== '0' && f !== '' && f !== 'NA' && f !== 'N/A' && !/^cash$/i.test(f);
    });
    const cashCustomers = customers.filter(c => {
      const f = String(c.financerName || '').trim();
      return !f || f === '0' || f === '' || f === 'NA' || f === 'N/A' || /^cash$/i.test(f);
    });
    const totalRevenue = customers.reduce((s,c) => s + (c.vehiclePrice || c.linkedVehicle?.price || 0), 0);

    // ⭐ Service stats (from CustomerServiceDataManager data)
    let pendingPayment = 0, pendingCount = 0, overdueCount = 0;
    let withService = 0;
    const today = new Date(); today.setHours(0,0,0,0);
    Object.values(serviceData).forEach(d => {
      if (d.firstServiceDate || d.secondServiceDate) withService++;
      const amt = parseFloat(d.pendingAmount || 0);
      if (amt > 0 && !d.paymentReceivedDate) {
        pendingPayment += amt; pendingCount++;
        if (d.paymentDueDate && new Date(d.paymentDueDate) < today) overdueCount++;
      }
    });

    // ⭐ Invoice stats per customer
    const customerInvoices = {};
    invoices.forEach(i => {
      const key = i.customerName?.toUpperCase().trim();
      if (key) customerInvoices[key] = (customerInvoices[key] || 0) + 1;
    });

    // Vehicle distribution chart
    const vehMap = {};
    customers.forEach(c => {
      const v = (c.linkedVehicle?.name || 'Unknown').toUpperCase().split(' ').slice(0,2).join(' ');
      vehMap[v] = (vehMap[v] || 0) + 1;
    });
    const vehicleData = Object.entries(vehMap).sort((a,b) => b[1]-a[1]).slice(0,8).map(([name,value]) => ({name,value}));
    // District chart
    const distMap = {};
    customers.forEach(c => {
      const d = (c.district || 'Unknown').toUpperCase();
      distMap[d] = (distMap[d]||0)+1;
    });
    const districtData = Object.entries(distMap).sort((a,b) => b[1]-a[1]).slice(0,8).map(([name,value]) => ({name,value}));
    // Monthly sales
    const monthMap = {};
    customers.forEach(c => {
      const pd = c.linkedVehicle?.purchaseDate;
      if (pd) {
        const m = pd.slice(0,7);
        monthMap[m] = (monthMap[m]||0)+1;
      }
    });
    const monthlyData = Object.entries(monthMap).sort().slice(-12).map(([name,value]) => ({name: name.slice(5), value}));
    // Finance company chart
    const finMap = {};
    financeCustomers.forEach(c => {
      const f = String(c.financerName || '').trim().toUpperCase();
      if (f) finMap[f] = (finMap[f]||0)+1;
    });
    const financeCompanyData = Object.entries(finMap).sort((a,b) => b[1]-a[1]).slice(0,10).map(([name,value]) => ({name: name.slice(0,18), value}));

    // ⭐ Top customers (by invoice count)
    const topCustByInvoices = Object.entries(customerInvoices).sort((a,b) => b[1]-a[1]).slice(0,5).map(([name,count]) => ({name: name.slice(0,20), count}));

    return {
      total, withVehicle,
      financeCount: financeCustomers.length, cashCount: cashCustomers.length,
      totalRevenue, vehicleData, districtData, monthlyData, financeCompanyData,
      // ⭐ NEW
      pendingPayment, pendingCount, overdueCount, withService,
      totalInvoices: invoices.length, partsConsumed: Math.round(partHistory.filter(h => !h.reverted).reduce((t, h) => t + Number(h.quantity || 0), 0)),       // कितने नग लगे (पंक्तियाँ नहीं)
      topCustByInvoices,
    };
  }, [customers, serviceData, invoices, partHistory]);

  // ── Filter and pagination ────────────────────────────────────────────────
  const filteredCustomers = [...customers].filter(cust => {
    if (activeTab === 'finance') {
      const f = String(cust.financerName || '').trim();
      if (!f || f === '0' || f === 'NA' || f === 'N/A' || /^cash$/i.test(f)) return false;
    }
    if (activeTab === 'cash') {
      const f = String(cust.financerName || '').trim();
      if (f && f !== '0' && f !== '' && f !== 'NA' && f !== 'N/A' && !/^cash$/i.test(f)) return false;
    }
    return cust.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cust.phone?.includes(searchTerm) ||
      (cust.linkedVehicle?.regNo||'').toLowerCase().includes(searchTerm.toLowerCase());
  });
  const totalPages = Math.ceil(filteredCustomers.length / CUSTOMERS_PER_PAGE);
  const paginatedCustomers = filteredCustomers.slice((currentPage-1)*CUSTOMERS_PER_PAGE, currentPage*CUSTOMERS_PER_PAGE);

  const doAdminLogin = async () => {
    if (await checkOwner(adminPass)) { setIsAdmin(true); setShowAdminModal(false); setAdminPass(''); }
  };

  if (loading) return <div className="max-w-7xl mx-auto p-6 text-center text-gray-500">Loading customers...</div>;

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Admin Modal (same as before) */}
      {showAdminModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-80">
            <h3 className="font-bold text-lg mb-4 text-gray-800">🔒 Admin Login</h3>
            <div className="relative mb-4">
              <input type={showPass?'text':'password'} placeholder="Admin Password" value={adminPass}
                onChange={e=>setAdminPass(e.target.value)} onKeyDown={e=>{if(e.key==='Enter') doAdminLogin();}}
                className="w-full border-2 border-gray-300 rounded px-3 py-2 pr-10 text-sm focus:border-red-500 outline-none" autoFocus/>
              <button onClick={()=>setShowPass(!showPass)} className="absolute right-2 top-2.5 text-gray-500 hover:text-gray-700">{showPass?<EyeOff size={18}/>:<Eye size={18}/>}</button>
            </div>
            <div className="flex gap-3">
              <button onClick={doAdminLogin} className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded font-bold">Login</button>
              <button onClick={()=>{setShowAdminModal(false);setAdminPass('');}} className="flex-1 bg-gray-400 hover:bg-gray-500 text-white py-2 rounded font-bold">Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <h1 className="text-3xl font-bold text-gray-800">👥 Customer Management</h1>
        <div className="flex gap-3">
          {!isAdmin ? (
            <button onClick={() => setShowAdminModal(true)} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded font-bold">🔒 Admin Login</button>
          ) : (
            <span className="bg-green-700 text-white px-4 py-2 rounded font-bold cursor-pointer" onClick={() => setIsAdmin(false)}>✅ Admin ✕</span>
          )}
        </div>
      </div>

      {/* Compact Tabs */}
      <div className="flex gap-1 mb-3 border-b border-gray-200 pb-2 flex-wrap">
        {[
          { id:'dashboard', label:'📊 Dashboard' },
          { id:'customers', label:`👥 All (${customers.length})` },
          { id:'finance',   label:`🏦 Finance (${stats.financeCount})` },
          { id:'cash',      label:`💵 Cash (${stats.cashCount})` },
          { id:'oldBikes',  label:`🚲 Old Bikes (${oldBikes.length})` },
        ].map(t => (
          <button key={t.id} onClick={() => { setActiveTab(t.id); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded text-xs font-bold border transition ${
              activeTab === t.id ? 'bg-purple-600 border-purple-600 text-white' : 'bg-gray-100 border-gray-300 text-gray-600 hover:bg-gray-200'
            }`}>{t.label}</button>
        ))}
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* ⭐ Smart Alert Strip */}
          {(stats.overdueCount > 0 || stats.pendingCount > 0) && (
            <div className="bg-gradient-to-r from-red-50 to-orange-50 border-2 border-orange-300 rounded-xl p-4 flex flex-wrap items-center gap-3">
              <div className="bg-orange-500 rounded-full p-2 flex-shrink-0">
                <AlertCircle size={20} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-orange-800 font-bold text-sm">⚠️ Attention Required</p>
                <p className="text-orange-700 text-xs">
                  {stats.overdueCount > 0 && <>📅 <b>{stats.overdueCount}</b> overdue payments · </>}
                  {stats.pendingCount > 0 && <>💰 <b>{stats.pendingCount}</b> customers with pending ₹{stats.pendingPayment.toLocaleString('en-IN')}</>}
                </p>
              </div>
              <Button onClick={() => navigate('/reminders')} className="bg-orange-600 hover:bg-orange-700 text-white text-xs">
                🔔 View Reminders
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label:'Total Customers', val:stats.total, icon:<Users size={20}/>, bg:'bg-blue-50', col:'text-blue-700' },
              { label:'With Vehicle', val:stats.withVehicle, icon:<Car size={20}/>, bg:'bg-green-50', col:'text-green-700' },
              { label:'🏦 Finance', val:stats.financeCount, icon:<TrendingUp size={20}/>, bg:'bg-orange-50', col:'text-orange-700' },
              { label:'💵 Cash', val:stats.cashCount, icon:<MapPin size={20}/>, bg:'bg-purple-50', col:'text-purple-700' },
            ].map((kpi,i) => (
              <Card key={i} className={`${kpi.bg} border-2 transition`}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={`${kpi.col}`}>{kpi.icon}</div>
                  <div><p className="text-gray-500 text-xs font-bold">{kpi.label}</p><p className={`${kpi.col} font-black text-2xl`}>{kpi.val}</p></div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* ⭐ NEW: Cross-page integration KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-cyan-50 border-2 border-cyan-300 hover:scale-[1.02] transition cursor-pointer" onClick={() => navigate('/invoice-management')}>
              <CardContent className="p-4 flex items-center gap-3">
                <FileText size={20} className="text-cyan-700"/>
                <div><p className="text-gray-500 text-xs font-bold">📄 Total Invoices</p><p className="text-cyan-700 font-black text-2xl">{stats.totalInvoices}</p></div>
              </CardContent>
            </Card>
            <Card className="bg-emerald-50 border-2 border-emerald-300 hover:scale-[1.02] transition cursor-pointer" onClick={() => navigate('/service-customers')}>
              <CardContent className="p-4 flex items-center gap-3">
                <Users size={20} className="text-emerald-700"/>
                <div><p className="text-gray-500 text-xs font-bold">🔧 With Service</p><p className="text-emerald-700 font-black text-2xl">{stats.withService}</p></div>
              </CardContent>
            </Card>
            <Card className={`bg-red-50 border-2 ${stats.pendingCount > 0 ? 'border-red-400' : 'border-red-200'} hover:scale-[1.02] transition cursor-pointer`} onClick={() => navigate('/reminders')}>
              <CardContent className="p-4 flex items-center gap-3">
                <AlertCircle size={20} className="text-red-700"/>
                <div><p className="text-gray-500 text-xs font-bold">💰 Pending Payments</p><p className="text-red-700 font-black text-xl">₹{stats.pendingPayment >= 100000 ? (stats.pendingPayment/100000).toFixed(1) + 'L' : stats.pendingPayment.toLocaleString('en-IN')}</p></div>
              </CardContent>
            </Card>
            <Card className="bg-violet-50 border-2 border-violet-300 hover:scale-[1.02] transition cursor-pointer" onClick={() => navigate('/parts')}>
              <CardContent className="p-4 flex items-center gap-3">
                <FileText size={20} className="text-violet-700"/>
                <div><p className="text-gray-500 text-xs font-bold">📦 Parts Used</p><p className="text-violet-700 font-black text-2xl">{stats.partsConsumed}</p></div>
              </CardContent>
            </Card>
          </div>

          {/* 4-part Revenue Card */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-blue-50 border-2 border-blue-300"><CardContent className="p-4 text-center"><p className="text-blue-600 text-xs font-bold">💰 Total Sales</p><p className="text-blue-800 font-black text-2xl">₹{stats.totalRevenue.toLocaleString('en-IN')}</p></CardContent></Card>
            <Card className="bg-orange-50 border-2 border-orange-300"><CardContent className="p-4 text-center"><p className="text-orange-600 text-xs font-bold">🛒 Purchase Cost</p><p className="text-orange-800 font-black text-2xl">₹0</p><p className="text-orange-400 text-xs">(अभी उपलब्ध नहीं)</p></CardContent></Card>
            <Card className="bg-purple-50 border-2 border-purple-300"><CardContent className="p-4 text-center"><p className="text-purple-600 text-xs font-bold">📊 Total Revenue</p><p className="text-purple-800 font-black text-2xl">₹{stats.totalRevenue.toLocaleString('en-IN')}</p></CardContent></Card>
            <Card className={`border-2 ${stats.totalRevenue > 0 ? 'bg-green-50 border-green-300' : 'bg-red-50 border-red-300'}`}><CardContent className="p-4 text-center"><p className="text-gray-600 text-xs font-bold">📈 Profit / Loss</p><p className={`font-black text-2xl ${stats.totalRevenue > 0 ? 'text-green-700' : 'text-red-700'}`}>₹{stats.totalRevenue.toLocaleString('en-IN')}</p></CardContent></Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card><CardHeader className="py-3 bg-blue-50"><CardTitle className="text-base">🏍️ Vehicle Distribution</CardTitle></CardHeader><CardContent>{stats.vehicleData.length?<ResponsiveContainer width="100%" height={250}><PieChart><Pie data={stats.vehicleData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>{stats.vehicleData.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer>:<p className="text-gray-400 text-center py-10">No data</p>}</CardContent></Card>
            <Card><CardHeader className="py-3 bg-orange-50"><CardTitle className="text-base">🏦 Finance Company</CardTitle></CardHeader><CardContent>{stats.financeCompanyData.length?<ResponsiveContainer width="100%" height={250}><BarChart data={stats.financeCompanyData} layout="vertical"><CartesianGrid strokeDasharray="3 3"/><XAxis type="number"/><YAxis dataKey="name" type="category" width={120} tick={{fontSize:9}}/><Tooltip/><Bar dataKey="value" fill="#f59e0b"/></BarChart></ResponsiveContainer>:<p className="text-gray-400 text-center py-10">No finance data</p>}</CardContent></Card>
            <Card><CardHeader className="py-3 bg-purple-50"><CardTitle className="text-base">📍 District Distribution</CardTitle></CardHeader><CardContent>{stats.districtData.length?<ResponsiveContainer width="100%" height={250}><BarChart data={stats.districtData}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" tick={{fontSize:9}}/><YAxis/><Tooltip/><Bar dataKey="value" fill="#8b5cf6"/></BarChart></ResponsiveContainer>:<p className="text-gray-400 text-center py-10">No data</p>}</CardContent></Card>
            <Card><CardHeader className="py-3 bg-green-50"><CardTitle className="text-base">📈 Monthly Sales</CardTitle></CardHeader><CardContent>{stats.monthlyData.length?<ResponsiveContainer width="100%" height={250}><BarChart data={stats.monthlyData}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#10b981"/></BarChart></ResponsiveContainer>:<p className="text-gray-400 text-center py-10">No data</p>}</CardContent></Card>
          </div>

          {/* ⭐ NEW: Top Customers by Invoice Count */}
          {stats.topCustByInvoices.length > 0 && (
            <Card>
              <CardHeader className="py-3 bg-indigo-50"><CardTitle className="text-base">⭐ Top Customers by Invoice Count</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={stats.topCustByInvoices} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3"/>
                    <XAxis type="number"/>
                    <YAxis dataKey="name" type="category" width={140} tick={{fontSize:10}}/>
                    <Tooltip/>
                    <Bar dataKey="count" fill="#6366f1" radius={[0,4,4,0]}/>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Recent Customers */}
          <Card><CardHeader className="py-3 bg-gray-50"><CardTitle className="text-base text-gray-800">🆕 Recent Customers</CardTitle></CardHeader><CardContent className="p-0"><table className="w-full text-sm"><thead className="bg-gray-100"><tr><th className="px-4 py-2 text-left text-gray-700 font-bold">Name</th><th className="px-4 py-2 text-left text-gray-700 font-bold">Phone</th><th className="px-4 py-2 text-left text-gray-700 font-bold">Vehicle</th><th className="px-4 py-2 text-left text-gray-700 font-bold">Reg No</th><th className="px-4 py-2 text-left text-gray-700 font-bold">Finance</th><th className="px-4 py-2 text-left text-gray-700 font-bold">District</th></tr></thead><tbody>{customers.slice(0,8).map(c=><tr key={c._id} className="border-b bg-white hover:bg-gray-50"><td className="px-4 py-2 font-bold text-gray-900">{c.name}</td><td className="px-4 py-2 text-gray-700">{c.phone}</td><td className="px-4 py-2 text-blue-600">{c.linkedVehicle?.name||'—'}</td><td className="px-4 py-2 font-mono text-gray-700">{c.linkedVehicle?.regNo||'—'}</td><td className="px-4 py-2">{c.financerName && c.financerName!=='0' && c.financerName!=='NA'?<span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded">{c.financerName}</span>:<span className="bg-green-100 text-green-700 px-2 py-0.5 rounded">CASH</span>}</td><td className="px-4 py-2 text-gray-700">{c.district||'—'}</td></tr>)}</tbody></table></CardContent></Card>
        </div>
      )}

      {/* Customers / Finance / Cash Tab */}
      {(activeTab === 'customers' || activeTab === 'finance' || activeTab === 'cash') && (
        <>
          {/* Compact info bar */}
          <div className="mb-3 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 flex items-center gap-2 text-xs flex-wrap">
            <span className="text-blue-700">📋 ग्राहक सूची</span>
            <span className="text-blue-500">·</span>
            <span className="text-blue-600">नई बिक्री फ़ॉर्म से भरें, या इंपोर्ट केंद्र से Excel डालें</span>
            <Button onClick={() => navigate('/sale-form')} className="bg-green-600 hover:bg-green-700 text-white text-xs h-7 px-2">➕ नई बिक्री</Button>
            <Button onClick={() => navigate('/veh-dashboard')} className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-7 px-2 ml-auto">
              🏍️ Vehicle Dashboard →
            </Button>
          </div>

          <div className="flex gap-2 mb-3 flex-wrap">
            {isAdmin && <Button onClick={handleClearAll} disabled={clearing || customers.length===0} className="bg-red-700 hover:bg-red-800 text-white text-xs h-8 px-3"><Trash2 className="mr-1" size={13} />{clearing ? '⏳ Clearing...' : `🗑 Clear All (${customers.length})`}</Button>}
          </div>
          {importResult && (
            <div className={`mb-4 p-4 rounded-lg border-2 ${importResult.error?'bg-red-50 border-red-400':'bg-green-50 border-green-400'}`}>
              {importResult.error ? <AlertCircle className="text-red-600 inline mr-2"/> : <CheckCircle className="text-green-600 inline mr-2"/>}
              <span>{importResult.error ? `❌ ${importResult.error}` : `✅ ${importResult.added} customers imported from "${importResult.sheetName}"`}</span>
              {importResult.columnNames && <p className="text-xs text-gray-500 mt-1">Columns: {importResult.columnNames}</p>}
            </div>
          )}
          {showForm && (
            <Card className="mb-6"><CardHeader className="bg-purple-600 text-white"><CardTitle>{editingId === 'view' ? '👁 View Customer' : '✏️ Edit Customer'}</CardTitle></CardHeader><CardContent className="pt-6 space-y-6">
              <div><h3 className="font-bold mb-3">Customer Details</h3><div className="grid grid-cols-2 gap-4">
                <Input placeholder="Name *" value={formData.name} onChange={e=>setFormData({...formData,name:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Father Name" value={formData.fatherName} onChange={e=>setFormData({...formData,fatherName:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Phone *" value={formData.phone} onChange={e=>setFormData({...formData,phone:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Aadhar" value={formData.aadhar} onChange={e=>setFormData({...formData,aadhar:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="PAN" value={formData.pan} onChange={e=>setFormData({...formData,pan:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Address" value={formData.address} onChange={e=>setFormData({...formData,address:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="District" value={formData.district} onChange={e=>setFormData({...formData,district:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="PIN Code" value={formData.pinCode} onChange={e=>setFormData({...formData,pinCode:e.target.value})} className="border-2" disabled={editingId==='view'}/>
              </div></div>
              <div><h3 className="font-bold mb-3">Vehicle Details</h3><div className="grid grid-cols-2 gap-4">
                <Input placeholder="Vehicle Name" value={formData.linkedVehicle.name} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,name:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Reg No" value={formData.linkedVehicle.regNo} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,regNo:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Chassis No" value={formData.linkedVehicle.frameNo} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,frameNo:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Engine No" value={formData.linkedVehicle.engineNo} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,engineNo:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Color" value={formData.linkedVehicle.color} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,color:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Model" value={formData.linkedVehicle.model} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,model:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Key No" value={formData.linkedVehicle.keyNo} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,keyNo:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <Input placeholder="Financer Name" value={formData.financerName} onChange={e=>setFormData({...formData,financerName:e.target.value})} className="border-2" disabled={editingId==='view'}/>
                <Input type="date" value={formData.linkedVehicle.purchaseDate} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,purchaseDate:e.target.value}})} className="border-2" disabled={editingId==='view'}/>
                <select value={formData.linkedVehicle.warranty} onChange={e=>setFormData({...formData,linkedVehicle:{...formData.linkedVehicle,warranty:e.target.value}})} className="border-2 p-2 rounded" disabled={editingId==='view'}><option>YES</option><option>NO</option></select>
              </div></div>
              <div className="flex gap-4">{editingId !== 'view' && <Button onClick={handleAddCustomer} className="bg-purple-600 hover:bg-purple-700 text-white">Save</Button>}<Button onClick={()=>{setShowForm(false);setEditingId(null);resetForm();}} className="bg-gray-500 hover:bg-gray-600 text-white">{editingId==='view'?'Close':'Cancel'}</Button></div>
            </CardContent></Card>
          )}
          <div className="mb-6"><div className="relative"><Search className="absolute left-3 top-3 text-gray-400" size={20}/><Input placeholder="Search by name or phone..." value={searchTerm} onChange={e=>{setSearchTerm(e.target.value);setCurrentPage(1);}} className="pl-10 border-2"/></div></div>
          <Card><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full"><thead className="bg-gray-100 border-b-2"><tr><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">#</th><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">Name</th><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">Phone</th><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">Vehicle</th><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">Reg No</th><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">Finance</th><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">Status</th><th className="px-3 py-3 text-xs text-gray-700 font-bold text-left">Action</th></tr></thead><tbody>{paginatedCustomers.length===0?<tr><td colSpan="8" className="px-6 py-6 text-center text-gray-500">No customers found</td></tr>:paginatedCustomers.map((cust,idx)=>{
            const sd = serviceData[cust.linkedVehicle?.regNo] || serviceData[cust._id] || {};
            const pendingAmt = parseFloat(sd.pendingAmount || 0);
            const hasPending = pendingAmt > 0 && !sd.paymentReceivedDate;
            const hasService = !!(sd.firstServiceDate || sd.secondServiceDate);
            return (
              <tr key={cust._id} className="border-b hover:bg-gray-50 bg-white">
                <td className="px-3 py-2 text-gray-500 text-xs">{(currentPage-1)*CUSTOMERS_PER_PAGE+idx+1}</td>
                <td className="px-3 py-2 font-bold text-sm text-gray-900">{cust.name}</td>
                <td className="px-3 py-2 text-sm text-gray-700">{cust.phone}</td>
                <td className="px-3 py-2 text-sm text-blue-700 font-medium">{cust.linkedVehicle?.name||'-'}</td>
                <td className="px-3 py-2 text-sm font-mono text-gray-700">{cust.linkedVehicle?.regNo||'-'}</td>
                <td className="px-3 py-2">{(()=>{const f=String(cust.financerName||'').trim();return (f&&f!=='0'&&f!=='NA'&&!/^cash$/i.test(f))?<span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-xs font-bold">{f.slice(0,12)}</span>:<span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-xs font-bold">CASH</span>;})()}</td>
                <td className="px-3 py-2 text-xs">
                  <div className="flex flex-col gap-1">
                    {hasPending && <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded font-bold">⚠️ ₹{pendingAmt.toLocaleString('en-IN')}</span>}
                    {hasService && <span className="bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded font-bold">🔧 Service</span>}
                    {!hasPending && !hasService && <span className="text-gray-400">—</span>}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1 flex-wrap">
                    {isAdmin&&<button onClick={()=>handleTaxInvoice(cust)} title="Tax Invoice" className="bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded text-xs"><FileText size={14}/></button>}
                    <button onClick={() => handleServiceProfile(cust)} title="Service Profile" className="bg-purple-600 hover:bg-purple-700 text-white px-2 py-1 rounded text-xs">🔧</button>
                    <button onClick={()=>handleEditCustomer(cust)} title="View" className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-xs"><Search size={14}/></button>
                    <button onClick={()=>{ if (/^[0-9a-f]{24}$/i.test(String(cust._id || ''))) { navigate(`/sale-form?id=${cust._id}`); return; } setFormData(cust);setEditingId(cust._id);setShowForm(true);}} title="Edit" className="bg-yellow-500 hover:bg-yellow-600 text-white px-2 py-1 rounded text-xs">✏️</button>
                    {isAdmin?<button onClick={()=>handleDeleteCustomer(cust._id)} title="Delete" className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded text-xs"><Trash2 size={14}/></button>:<button disabled title="Admin only" className="bg-gray-300 text-gray-400 px-2 py-1 rounded text-xs cursor-not-allowed">🔒</button>}
                  </div>
                </td>
              </tr>
            );
          })}</tbody></table></div>{filteredCustomers.length>CUSTOMERS_PER_PAGE&&(<div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t"><p className="text-sm text-gray-600">Page <b>{currentPage}</b> of <b>{totalPages}</b> &nbsp;|&nbsp; Total: <b>{filteredCustomers.length}</b> customers</p><div className="flex gap-2"><button onClick={()=>setCurrentPage(p=>Math.max(1,p-1))} disabled={currentPage===1} className="px-4 py-2 text-sm font-bold bg-purple-600 text-white rounded disabled:opacity-40">◀ Previous</button><button onClick={()=>setCurrentPage(p=>Math.min(totalPages,p+1))} disabled={currentPage===totalPages} className="px-4 py-2 text-sm font-bold bg-purple-600 text-white rounded disabled:opacity-40">Next ▶</button></div></div>)}</CardContent></Card>
          {showInvoiceModal && selectedCustomer && (
            <Card className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"><Card className="bg-white w-full max-w-2xl max-h-96 overflow-y-auto"><CardHeader className="bg-green-600 text-white sticky top-0"><CardTitle className="flex items-center gap-2"><FileText size={20}/> Tax Invoice - {selectedCustomer.name}</CardTitle></CardHeader><CardContent className="pt-6"><div className="mb-4"><label className="text-xs font-bold text-gray-600 block mb-1">Invoice No</label><Input value={invoiceData.invoiceNumber || ''} placeholder={noFrom ? 'SMH/25-26 301' : '⏳ नंबर देख रहे हैं…'} onChange={e=>setInvoiceData({...invoiceData,invoiceNumber:e.target.value})} className="border-2 font-bold"/>{noFrom && <p className="text-xs text-gray-500 mt-1">{NO_FROM[noFrom]}</p>}</div><div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"><Input type="date" value={invoiceData.invoiceDate} onChange={e=>setInvoiceData({...invoiceData,invoiceDate:e.target.value})} className="border-2"/><Input placeholder="Vehicle Model" value={invoiceData.vehicleModel} onChange={e=>setInvoiceData({...invoiceData,vehicleModel:e.target.value})} className="border-2"/><Input placeholder="Color" value={invoiceData.color} onChange={e=>setInvoiceData({...invoiceData,color:e.target.value})} className="border-2"/><Input placeholder="Variant" value={invoiceData.variant} onChange={e=>setInvoiceData({...invoiceData,variant:e.target.value})} className="border-2"/><Input placeholder="Chassis No" value={invoiceData.chassisNo} onChange={e=>setInvoiceData({...invoiceData,chassisNo:e.target.value})} className="border-2"/><Input placeholder="Engine No" value={invoiceData.engineNo} onChange={e=>setInvoiceData({...invoiceData,engineNo:e.target.value})} className="border-2"/><Input placeholder="Key No" value={invoiceData.keyNo} onChange={e=>setInvoiceData({...invoiceData,keyNo:e.target.value})} className="border-2"/><Input placeholder="Battery No" value={invoiceData.batteryNo} onChange={e=>setInvoiceData({...invoiceData,batteryNo:e.target.value})} className="border-2"/><Input placeholder="Price" type="number" value={invoiceData.price} onChange={e=>setInvoiceData({...invoiceData,price:parseFloat(e.target.value)||0})} className="border-2"/><Input placeholder="Financer Name" value={invoiceData.financerName} onChange={e=>setInvoiceData({...invoiceData,financerName:e.target.value})} className="border-2"/></div>{madeBill && <div className="mb-4 p-3 bg-green-50 border-2 border-green-300 rounded"><p className="font-bold text-sm mb-2 text-green-800">{madeBill.saved ? `✅ bill #${invoiceData.invoiceNumber} सेव हो गया` : `⚠️ ${madeBill.msg}`}</p><BillActions bill={madeBill.bill} stamp={madeBill.bill?.updatedAt} /></div>}<div className="flex gap-4"><Button onClick={generateInvoicePDF} disabled={invBusy} className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold"><Download size={18} className="mr-2"/> {invBusy ? '⏳ बन रहा है…' : madeBill ? 'फिर से सेव करें' : '✅ bill सेव करें'}</Button><Button onClick={()=>setShowInvoiceModal(false)} className="flex-1 bg-gray-600 hover:bg-gray-700 text-white font-bold">Cancel</Button></div></CardContent></Card></Card>
          )}
          <div className="mt-6 p-4 bg-purple-50 border-2 border-purple-300 rounded"><p className="text-sm text-purple-700"><b>Total Customers:</b> {customers.length}</p></div>
        </>
      )}

      {/* Old Bikes Tab – same as before, keep your existing JSX */}
      {activeTab === 'oldBikes' && (
        <div className="space-y-4">
          {/* ... (keep your existing oldBikes JSX – it's unchanged) ... */}
          <div className="flex justify-between items-center flex-wrap gap-2"><h2 className="text-lg font-black text-gray-800">🚲 Old Bikes — Exchange Tracking</h2><div className="flex gap-2"><button onClick={()=>navigate('/data-import')} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-bold text-sm">📥 OLD BIKE Excel — इंपोर्ट केंद्र में</button><button onClick={()=>{resetObForm();setShowOldBikeForm(true);}} className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-5 py-2 rounded-lg font-bold text-sm hover:opacity-90">➕ Add Old Bike</button></div></div>
          {obImportResult && (<div className={`p-3 rounded-lg text-sm font-bold ${obImportResult.error?'bg-red-50 border-2 border-red-300 text-red-700':'bg-green-50 border-2 border-green-300 text-green-700'}`}>{obImportResult.error?`❌ ${obImportResult.error}`:`✅ ${obImportResult.success} bikes imported from sheet "${obImportResult.sheet}"`}</div>)}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3"><Card className="bg-blue-50 border-2"><CardContent className="p-3"><p className="text-gray-500 text-xs font-bold">🚲 Total</p><p className="text-blue-700 font-black text-2xl">{oldBikes.length}</p></CardContent></Card><Card className="bg-green-50 border-2"><CardContent className="p-3"><p className="text-gray-500 text-xs font-bold">✅ Available</p><p className="text-green-700 font-black text-2xl">{oldBikes.filter(b=>b.status!=='Sold').length}</p></CardContent></Card><Card className="bg-red-50 border-2"><CardContent className="p-3"><p className="text-gray-500 text-xs font-bold">🏷️ Sold</p><p className="text-red-700 font-black text-2xl">{oldBikes.filter(b=>b.status==='Sold').length}</p></CardContent></Card><Card className="bg-yellow-50 border-2"><CardContent className="p-3"><p className="text-gray-500 text-xs font-bold">💰 Purchase Total</p><p className="text-yellow-700 font-black text-lg">₹{oldBikes.reduce((s,b)=>s+(parseFloat(b.psPrice)||0),0).toLocaleString('en-IN')}</p></CardContent></Card><Card className="bg-emerald-50 border-2"><CardContent className="p-3"><p className="text-gray-500 text-xs font-bold">💵 Sell Total</p><p className="text-emerald-700 font-black text-lg">₹{oldBikes.reduce((s,b)=>s+(parseFloat(b.slPrice)||0),0).toLocaleString('en-IN')}</p></CardContent></Card></div>
          <Card className="border-2"><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-gray-100"><tr><th className="px-3 py-2 text-left font-bold text-xs">#</th><th className="px-3 py-2 text-left font-bold text-xs">Exchange Customer</th><th className="px-3 py-2 text-left font-bold text-xs">Address</th><th className="px-3 py-2 text-left font-bold text-xs">Reg. Owner</th><th className="px-3 py-2 text-left font-bold text-xs">Father</th><th className="px-3 py-2 text-left font-bold text-xs">Vehicle</th><th className="px-3 py-2 text-left font-bold text-xs">Reg No</th><th className="px-3 py-2 text-left font-bold text-xs">Exchange ₹</th><th className="px-3 py-2 text-left font-bold text-xs">Buyer</th><th className="px-3 py-2 text-left font-bold text-xs">Father</th><th className="px-3 py-2 text-left font-bold text-xs">Aadhar No</th><th className="px-3 py-2 text-left font-bold text-xs">Address</th><th className="px-3 py-2 text-left font-bold text-xs">Sell ₹</th><th className="px-3 py-2 text-left font-bold text-xs">P/L</th><th className="px-3 py-2 text-left font-bold text-xs">Status</th><th className="px-3 py-2 text-left font-bold text-xs">Action</th></tr></thead><tbody>{oldBikes.length===0?<tr><td colSpan="16" className="px-6 py-8 text-center text-gray-400">➕ Add Old Bike बटन से नई entry करें या 📥 Excel import करें</td></tr>:oldBikes.slice((currentPage-1)*CUSTOMERS_PER_PAGE, currentPage*CUSTOMERS_PER_PAGE).map((b,i)=>{const idx=(currentPage-1)*CUSTOMERS_PER_PAGE+i;const pl=(parseFloat(b.slPrice)||0)-(parseFloat(b.psPrice)||0);return(<tr key={idx} className="border-b hover:bg-gray-50"><td className="px-3 py-2 text-gray-400 text-xs">{idx+1}</td><td className="px-3 py-2 text-xs"><span className="font-bold">{b.exchangeCustName||b.custName||'—'}</span><br/><span className="text-blue-500">{b.exchangeCustMob||b.custMob||''}</span></td><td className="px-3 py-2 text-xs text-gray-500 max-w-[120px] truncate">{b.exchangeCustAddress||'—'}</td><td className="px-3 py-2 text-xs">{b.regOwnerName||b.regNo||'—'}</td><td className="px-3 py-2 text-xs text-gray-500">{b.exchangeFathName||b.regFatherName||'—'}</td><td className="px-3 py-2 text-blue-600 text-xs font-bold">{b.veh} {b.mdl}<br/><span className="text-gray-400 font-normal">{b.color||''} {b.year||''}</span></td><td className="px-3 py-2 font-mono text-xs">{b.regNo||'—'}</td><td className="px-3 py-2 text-yellow-600 font-bold text-xs">₹{(parseFloat(b.psPrice)||0).toLocaleString('en-IN')}</td><td className="px-3 py-2 text-xs">{b.buyerName||'—'}<br/><span className="text-green-500">{b.buyerMob||''}</span></td><td className="px-3 py-2 text-xs text-gray-500">{b.buyerFather||'—'}</td><td className="px-3 py-2 text-xs text-gray-500">{b.buyerAadhar||'—'}</td><td className="px-3 py-2 text-xs text-gray-500">{b.buyerAddress||'—'}</td><td className="px-3 py-2 text-green-700 font-bold text-xs">{b.slPrice?'₹'+parseFloat(b.slPrice).toLocaleString('en-IN'):'—'}</td><td className={`px-3 py-2 font-bold text-xs ${pl>=0?'text-green-600':'text-red-600'}`}>{b.slPrice?(pl>=0?'+':'')+'₹'+pl.toLocaleString('en-IN'):'—'}</td><td className="px-3 py-2"><span className={`text-xs font-bold px-2 py-0.5 rounded ${b.status==='Sold'?'bg-red-100 text-red-700':'bg-green-100 text-green-700'}`}>{b.status||'Available'}</span></td><td className="px-3 py-2"><div className="flex gap-1"><button onClick={()=>editOldBike(idx)} className="text-blue-500 hover:bg-blue-50 px-2 py-1 rounded text-xs font-bold">✏️</button>{isAdmin&&<button onClick={()=>deleteOldBike(idx)} className="text-red-500 hover:bg-red-50 px-2 py-1 rounded text-xs font-bold">🗑️</button>}</div></td></tr>);})}</tbody></table></div>{oldBikes.length>CUSTOMERS_PER_PAGE&&(<div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t"><p className="text-sm text-gray-600">Page <b>{currentPage}</b> / <b>{Math.ceil(oldBikes.length/CUSTOMERS_PER_PAGE)}</b> — {oldBikes.length} bikes</p><div className="flex gap-2"><button onClick={()=>setCurrentPage(p=>Math.max(1,p-1))} disabled={currentPage===1} className="px-4 py-2 text-sm font-bold bg-purple-600 text-white rounded disabled:opacity-40">◀ Previous</button><button onClick={()=>setCurrentPage(p=>Math.min(Math.ceil(oldBikes.length/CUSTOMERS_PER_PAGE),p+1))} disabled={currentPage>=Math.ceil(oldBikes.length/CUSTOMERS_PER_PAGE)} className="px-4 py-2 text-sm font-bold bg-purple-600 text-white rounded disabled:opacity-40">Next ▶</button></div></div>)}</CardContent></Card>

          {showOldBikeForm && (
            <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={()=>{setShowOldBikeForm(false);resetObForm();}}><div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e=>e.stopPropagation()}><div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-4 rounded-t-2xl flex justify-between items-center"><h2 className="text-white font-black text-lg">{editingOldBike!==null?'✏️ Edit Old Bike':'➕ New Old Bike Entry'}</h2><button onClick={()=>{setShowOldBikeForm(false);resetObForm();}} className="text-white/80 hover:text-white text-xl font-bold">✕</button></div><div className="p-6 space-y-5">
              <div><h3 className="text-sm font-black text-purple-700 mb-2 border-b-2 border-purple-200 pb-1">👤 EXCHANGE CUSTOMER (जिसने bike दी)</h3><div className="grid grid-cols-1 md:grid-cols-3 gap-3"><div><label className="text-xs font-bold text-gray-600">Customer Name *</label><input value={obForm.exchangeCustName} onChange={e=>setObForm(f=>({...f,exchangeCustName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Father Name</label><input value={obForm.exchangeFathName} onChange={e=>setObForm(f=>({...f,exchangeFathName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Mobile No.</label><input value={obForm.exchangeCustMob} onChange={e=>setObForm(f=>({...f,exchangeCustMob:e.target.value.replace(/\D/g,'').slice(0,10)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Address</label><input value={obForm.exchangeCustAddress} onChange={e=>setObForm(f=>({...f,exchangeCustAddress:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Exchange Date</label><input type="date" value={obForm.exchangeDate} onChange={e=>setObForm(f=>({...f,exchangeDate:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div></div></div>
              <div><h3 className="text-sm font-black text-blue-700 mb-2 border-b-2 border-blue-200 pb-1">📋 REGISTERED OWNER (RC में जिसका नाम है)</h3><div className="grid grid-cols-1 md:grid-cols-3 gap-3"><div><label className="text-xs font-bold text-gray-600">Owner Name (RC)</label><input value={obForm.regOwnerName} onChange={e=>setObForm(f=>({...f,regOwnerName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-blue-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Father Name (RC)</label><input value={obForm.regFatherName} onChange={e=>setObForm(f=>({...f,regFatherName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-blue-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Owner Mobile</label><input value={obForm.regOwnerMob} onChange={e=>setObForm(f=>({...f,regOwnerMob:e.target.value.replace(/\D/g,'').slice(0,10)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-blue-500 outline-none"/></div></div></div>
              <div><h3 className="text-sm font-black text-orange-700 mb-2 border-b-2 border-orange-200 pb-1">🏍️ VEHICLE DETAILS</h3><div className="grid grid-cols-2 md:grid-cols-4 gap-3"><div><label className="text-xs font-bold text-gray-600">Vehicle *</label><input value={obForm.veh} onChange={e=>setObForm(f=>({...f,veh:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Model</label><input value={obForm.mdl} onChange={e=>setObForm(f=>({...f,mdl:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Reg. No.</label><input value={obForm.regNo} onChange={e=>setObForm(f=>({...f,regNo:e.target.value.toUpperCase()}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm font-mono focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Year</label><input value={obForm.year} onChange={e=>setObForm(f=>({...f,year:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Color</label><input value={obForm.color} onChange={e=>setObForm(f=>({...f,color:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Engine No.</label><input value={obForm.engineNo} onChange={e=>setObForm(f=>({...f,engineNo:e.target.value.toUpperCase()}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm font-mono focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Chassis No.</label><input value={obForm.chassisNo} onChange={e=>setObForm(f=>({...f,chassisNo:e.target.value.toUpperCase()}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm font-mono focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Exchange Price (₹)</label><input type="number" value={obForm.psPrice} onChange={e=>setObForm(f=>({...f,psPrice:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-yellow-500 outline-none"/></div></div><div><label className="text-xs font-bold text-gray-600">Exchange Notes</label><input value={obForm.exchangeNotes} onChange={e=>setObForm(f=>({...f,exchangeNotes:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div></div>
              <div><h3 className="text-sm font-black text-green-700 mb-2 border-b-2 border-green-200 pb-1">💰 SELLING DETAILS (जिसको बेची)</h3><div className="grid grid-cols-1 md:grid-cols-3 gap-3"><div><label className="text-xs font-bold text-gray-600">Buyer Name</label><input value={obForm.buyerName} onChange={e=>setObForm(f=>({...f,buyerName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Buyer Father</label><input value={obForm.buyerFather} onChange={e=>setObForm(f=>({...f,buyerFather:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Buyer Mobile</label><input value={obForm.buyerMob} onChange={e=>setObForm(f=>({...f,buyerMob:e.target.value.replace(/\D/g,'').slice(0,10)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Buyer Aadhar</label><input value={obForm.buyerAadhar} onChange={e=>setObForm(f=>({...f,buyerAadhar:e.target.value.replace(/\D/g,'').slice(0,12)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div className="md:col-span-2"><label className="text-xs font-bold text-gray-600">Buyer Address</label><input value={obForm.buyerAddress} onChange={e=>setObForm(f=>({...f,buyerAddress:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Status</label><select value={obForm.status} onChange={e=>setObForm(f=>({...f,status:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none bg-white"><option value="Available">🟢 Available (अभी पड़ी है)</option><option value="Sold">🔴 Sold (बेच दी)</option></select></div><div><label className="text-xs font-bold text-gray-600">Sell Price (₹)</label><input type="number" value={obForm.slPrice} onChange={e=>setObForm(f=>({...f,slPrice:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Sell Date</label><input type="date" value={obForm.sellDate} onChange={e=>setObForm(f=>({...f,sellDate:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div></div>{obForm.psPrice&&obForm.slPrice&&(<div className={`mt-3 p-3 rounded-lg font-bold text-center ${(parseFloat(obForm.slPrice)-parseFloat(obForm.psPrice))>=0?'bg-green-50 text-green-700 border-2 border-green-300':'bg-red-50 text-red-700 border-2 border-red-300'}`}>{(parseFloat(obForm.slPrice)-parseFloat(obForm.psPrice))>=0?'✅ Profit':'❌ Loss'}: ₹{Math.abs(parseFloat(obForm.slPrice)-parseFloat(obForm.psPrice)).toLocaleString('en-IN')}</div>)}</div>
              <div className="flex gap-3 justify-end pt-2 border-t"><button onClick={()=>{setShowOldBikeForm(false);resetObForm();}} className="px-5 py-2 border-2 rounded-lg text-gray-600 font-bold text-sm hover:bg-gray-50">Cancel</button><button onClick={saveOldBike} className="px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-bold text-sm hover:opacity-90">✅ {editingOldBike!==null?'Update':'Save'} Old Bike</button></div>
            </div></div></div>
          )}
        </div>
      )}
    </div>
  );
}
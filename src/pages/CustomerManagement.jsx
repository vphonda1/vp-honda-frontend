import { pageBg } from '../utils/ui3d';      // 🆕 🎨
import { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileText, Download, Eye, EyeOff } from 'lucide-react';
import { CustSummary, CustList, CustForm, OldBikes, isFin } from '../components/CustomerBook';   // 🆕 सारांश, सूची, फ़ॉर्म — फ़ोन के हिसाब से
import { C, btn, chip, topBtn } from '../components/EntryKit';
import BillActions from '../components/BillActions';   // 🖨️ छापें / PDF / WhatsApp
import { makeVehicleInvoice, suggestVehicleNo, NO_FROM } from '../utils/vehicleInvoice';
import { showInAppToast } from '../utils/smartUtils';
import { api } from '../utils/apiConfig';
import { changedInterval } from '../utils/pollControl';
import { checkOwner } from '../utils/authClient';   // 🆕 🔐 password सर्वर पर जाँचा जाता है

const OutsideCars = lazy(() => import('../components/OutsideCars'));      // 🆕 🔧 बाहर की गाड़ियाँ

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
  const [need, setNeed] = useState('');                           // 🆕 "फ़ोन नहीं" जैसी अधूरी जानकारी वाली छँटाई
  const owner = user?.role === 'admin' || isAdmin;
  const [activeTab, setActiveTab] = useState(() => { const t = new URLSearchParams(window.location.search).get('tab'); return ['customers', 'finance', 'cash', 'oldBikes', 'outside'].includes(t) ? t : 'dashboard'; });      // 🆕 /customers?tab=oldBikes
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
  const [clearing, setClearing] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPass, setAdminPass] = useState('');
  const [showPass, setShowPass] = useState(false);

  // ── Helper: Sort by purchaseDate (newest first) ──────────────────────────
  const sortByNewest = (list) => {
    return [...list].sort((a, b) => {
      // ✅ FIX: safe date comparison — NaN से crash नहीं होगा
      const getTs = (c) => {
        const d = c.linkedVehicle?.purchaseDate || '';      // 🆕 सिर्फ़ बिक्री की तारीख़ से. जिनकी तारीख़ नहीं, वे सबसे नीचे (पहले import की तारीख़ से ऊपर आ जाते थे)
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
    if (!owner) { alert('🔒 ग्राहक सिर्फ़ मालिक हटा सकते हैं।'); return; }
    if (window.confirm(`${customers.find(c => c._id === customerId)?.name || 'इस ग्राहक'} को सूची से हटाएँ? यह वापस नहीं आएगा।`)) {
      await fetch(api(`/api/customers/${customerId}`), { method: 'DELETE' });
      const updated = customers.filter(c => c._id !== customerId);
      const sorted = sortByNewest(updated);
      setCustomers(sorted);
      localStorage.setItem('sharedCustomerData', JSON.stringify(sorted));
    }
  };

  const handleClearAll = async () => {
    if (!isAdmin && !(await checkOwner(window.prompt('मालिक का password लिखें')))) return;        // सब मिटाने से पहले password हर बार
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
    fetch(api('/api/oldbikes/sync'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({bikes:updated, gone:[]}) }).catch(()=>{});      // 🆕 gone → सर्वर मिलाता है, पूरी सूची नहीं मिटाता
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
    fetch(api('/api/oldbikes/sync'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bikes:updated, gone:[oldBikes[idx]?._id||oldBikes[idx]?.id].filter(Boolean)})}).catch(()=>{});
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
      setMadeBill(o);
      showInAppToast(o.saved ? '✅ Invoice सेव हुआ' : '⚠️ server पर सेव नहीं हुआ', o.saved ? `#${no} — Invoice पेज पर भी दिखेगा` : o.msg, o.saved ? 'success' : 'warning');
    } catch (e) { alert('❌ ' + e.message); }
    setInvBusy(false);
  };

  // ⭐ NEW: Cross-page integration - load related data
  const [serviceData, setServiceData] = useState({});

  // 🆕 हर ग्राहक की पिछली / अगली सर्विस. (सारे bill और सारे parts अब यहाँ नहीं मँगाए जाते, इसलिए पेज जल्दी खुलता है. बाक़ी आँकड़े Dashboard वाले)
  useEffect(() => {
    const load = async () => {
      try { const r = await fetch(api('/api/service-data')); if (!r.ok) return; const m = {}; (await r.json()).forEach(x => { if (x.customerId) m[x.customerId] = x; if (x.regNo) m[String(x.regNo).toUpperCase().replace(/[^A-Z0-9]/g, '')] = x; }); setServiceData(m); return true; } catch { /* सर्विस के बिना भी सूची चले */ }
    };
    load();
    return changedInterval(load);                            // कुछ बदला हो तभी
  }, []);

  const finList = useMemo(() => customers.filter(isFin), [customers]), cashList = useMemo(() => customers.filter(c => !isFin(c)), [customers]);
  const go = (tab, f = '') => { setActiveTab(tab); setNeed(f); setSearchTerm(''); window.scrollTo(0, 0); };
  const editOne = c => { if (/^[0-9a-f]{24}$/i.test(String(c._id || ''))) navigate(`/sale-form?id=${c._id}`); else handleEditCustomer(c); };        // पूरा फ़ॉर्म: दाम, नॉमिनी, सब

  const doAdminLogin = async () => {
    if (await checkOwner(adminPass)) { setIsAdmin(true); setShowAdminModal(false); setAdminPass(''); }
  };

  if (loading) return <div style={{ minHeight: '60vh', background: C.bg, color: C.sub, textAlign: 'center', padding: 50, fontWeight: 700 }}>⏳ ग्राहक आ रहे हैं…</div>;

  return (
    <div style={{ minHeight: '100vh', background: pageBg('#0369a1'), color: C.ink, padding: '12px 10px 110px' }}><div style={{ maxWidth: 1080, margin: '0 auto' }}>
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

      <header style={{ background: `linear-gradient(135deg, ${C.navy}, #1d4ed8)`, color: '#fff', borderRadius: 16, padding: '12px 66px 12px 14px', marginBottom: 10 }}>
        <h1 style={{ fontSize: 20, fontWeight: 900, margin: 0 }}>👥 ग्राहक</h1>
        <div style={{ fontSize: 12.5, opacity: .9 }}>बिक्री, सर्विस, बक़ाया, बीमा और RTO — हर ग्राहक का हाल</div>
        <div style={{ display: 'flex', gap: 6, marginTop: 9, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => navigate('/sale-form')} style={topBtn}>➕ नई बिक्री</button>
          <button type="button" onClick={() => navigate('/data-import')} style={topBtn}>📥 Excel से लाएँ</button>
          {!owner && <button type="button" onClick={() => setShowAdminModal(true)} style={topBtn}>🔒 मालिक</button>}
        </div>
      </header>

      <div role="tablist" style={{ display: 'flex', marginRight: 52, gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {[['dashboard', '📊 सारांश'], ['customers', `👥 सब ${customers.length}`], ['finance', `🏦 फ़ाइनेंस ${finList.length}`], ['cash', `💵 कैश ${cashList.length}`], ['outside', '🔧 बाहर की गाड़ियाँ'], ['oldBikes', `🚲 पुरानी गाड़ी ${oldBikes.length}`]].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={activeTab === k} onClick={() => go(k)} style={{ ...chip(activeTab === k), flex: '1 0 auto' }}>{l}</button>))}
      </div>

      {activeTab === 'dashboard' && <CustSummary customers={customers} owner={owner} pick={go} />}

      {['customers', 'finance', 'cash'].includes(activeTab) && (
        <>
          <CustList list={activeTab === 'finance' ? finList : activeTab === 'cash' ? cashList : customers} svc={serviceData} need={need} setNeed={setNeed} q={searchTerm} setQ={setSearchTerm} canEdit={owner}
            on={{ view: handleViewCustomer, edit: editOne, bill: handleTaxInvoice }} />
          {owner && customers.length > 0 && !searchTerm && !need && <div style={{ textAlign: 'center', marginTop: 16 }}><button type="button" onClick={handleClearAll} disabled={clearing} style={{ ...btn('#fff', C.red, '#fecaca'), fontSize: 12.5 }}>{clearing ? '⏳ हट रहे हैं…' : `🗑️ सारे ${customers.length} ग्राहक मिटाएँ`}</button></div>}
          {showForm && <CustForm f={formData} set={setFormData} view={editingId === 'view'} save={handleAddCustomer} edit={!owner ? null : () => { const id = formData._id; setShowForm(false); editOne(customers.find(c => c._id === id) || formData); }} close={() => { setShowForm(false); setEditingId(null); resetForm(); }}
            del={owner ? async () => { const id = formData._id, n = customers.length; await handleDeleteCustomer(id); if (n) { setShowForm(false); setEditingId(null); resetForm(); } } : null} />}
          {showInvoiceModal && selectedCustomer && (
            <Card className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" style={{ zIndex: 170 }}><Card className="bg-white w-full max-w-2xl overflow-y-auto" style={{ maxHeight: '86vh' }}><CardHeader className="bg-green-600 text-white sticky top-0"><CardTitle className="flex items-center gap-2"><FileText size={20}/> Tax Invoice - {selectedCustomer.name}</CardTitle></CardHeader><CardContent className="pt-6"><div className="mb-4"><label className="text-xs font-bold text-gray-600 block mb-1">Invoice No</label><Input value={invoiceData.invoiceNumber || ''} placeholder={noFrom ? 'SMH/25-26 301' : '⏳ नंबर देख रहे हैं…'} onChange={e=>setInvoiceData({...invoiceData,invoiceNumber:e.target.value})} className="border-2 font-bold"/>{noFrom && <p className="text-xs text-gray-500 mt-1">{NO_FROM[noFrom]}</p>}</div><div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"><Input type="date" value={invoiceData.invoiceDate} onChange={e=>setInvoiceData({...invoiceData,invoiceDate:e.target.value})} className="border-2"/><Input placeholder="Vehicle Model" value={invoiceData.vehicleModel} onChange={e=>setInvoiceData({...invoiceData,vehicleModel:e.target.value})} className="border-2"/><Input placeholder="Color" value={invoiceData.color} onChange={e=>setInvoiceData({...invoiceData,color:e.target.value})} className="border-2"/><Input placeholder="Variant" value={invoiceData.variant} onChange={e=>setInvoiceData({...invoiceData,variant:e.target.value})} className="border-2"/><Input placeholder="Chassis No" value={invoiceData.chassisNo} onChange={e=>setInvoiceData({...invoiceData,chassisNo:e.target.value})} className="border-2"/><Input placeholder="Engine No" value={invoiceData.engineNo} onChange={e=>setInvoiceData({...invoiceData,engineNo:e.target.value})} className="border-2"/><Input placeholder="Key No" value={invoiceData.keyNo} onChange={e=>setInvoiceData({...invoiceData,keyNo:e.target.value})} className="border-2"/><Input placeholder="Battery No" value={invoiceData.batteryNo} onChange={e=>setInvoiceData({...invoiceData,batteryNo:e.target.value})} className="border-2"/><Input placeholder="Price" type="number" value={invoiceData.price} onChange={e=>setInvoiceData({...invoiceData,price:parseFloat(e.target.value)||0})} className="border-2"/><Input placeholder="Financer Name" value={invoiceData.financerName} onChange={e=>setInvoiceData({...invoiceData,financerName:e.target.value})} className="border-2"/></div>{madeBill && <div className="mb-4 p-3 bg-green-50 border-2 border-green-300 rounded"><p className="font-bold text-sm mb-2 text-green-800">{madeBill.saved ? `✅ bill #${invoiceData.invoiceNumber} सेव हो गया` : `⚠️ ${madeBill.msg}`}</p><BillActions bill={madeBill.bill} stamp={madeBill.bill?.updatedAt} /></div>}<div className="flex gap-4"><Button onClick={generateInvoicePDF} disabled={invBusy} className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold"><Download size={18} className="mr-2"/> {invBusy ? '⏳ बन रहा है…' : madeBill ? 'फिर से सेव करें' : '✅ bill सेव करें'}</Button><Button onClick={()=>setShowInvoiceModal(false)} className="flex-1 bg-gray-600 hover:bg-gray-700 text-white font-bold">Cancel</Button></div></CardContent></Card></Card>
          )}
        </>
      )}

      {activeTab === 'outside' && <Suspense fallback={null}><OutsideCars /></Suspense>}

      {/* Old Bikes Tab – same as before, keep your existing JSX */}
      {activeTab === 'oldBikes' && (
        <div>
          <OldBikes list={oldBikes} edit={editOldBike} del={deleteOldBike} canDel={owner} add={() => { resetObForm(); setShowOldBikeForm(true); }} />
          {showOldBikeForm && (
            <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" style={{ zIndex: 170 }} onClick={()=>{setShowOldBikeForm(false);resetObForm();}}><div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e=>e.stopPropagation()}><div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-4 rounded-t-2xl flex justify-between items-center"><h2 className="text-white font-black text-lg">{editingOldBike!==null?'✏️ Edit Old Bike':'➕ New Old Bike Entry'}</h2><button onClick={()=>{setShowOldBikeForm(false);resetObForm();}} className="text-white/80 hover:text-white text-xl font-bold">✕</button></div><div className="p-6 space-y-5">
              <div><h3 className="text-sm font-black text-purple-700 mb-2 border-b-2 border-purple-200 pb-1">👤 EXCHANGE CUSTOMER (जिसने bike दी)</h3><div className="grid grid-cols-1 md:grid-cols-3 gap-3"><div><label className="text-xs font-bold text-gray-600">Customer Name *</label><input value={obForm.exchangeCustName} onChange={e=>setObForm(f=>({...f,exchangeCustName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Father Name</label><input value={obForm.exchangeFathName} onChange={e=>setObForm(f=>({...f,exchangeFathName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Mobile No.</label><input value={obForm.exchangeCustMob} onChange={e=>setObForm(f=>({...f,exchangeCustMob:e.target.value.replace(/\D/g,'').slice(0,10)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Address</label><input value={obForm.exchangeCustAddress} onChange={e=>setObForm(f=>({...f,exchangeCustAddress:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Exchange Date</label><input type="date" value={obForm.exchangeDate} onChange={e=>setObForm(f=>({...f,exchangeDate:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"/></div></div></div>
              <div><h3 className="text-sm font-black text-blue-700 mb-2 border-b-2 border-blue-200 pb-1">📋 REGISTERED OWNER (RC में जिसका नाम है)</h3><div className="grid grid-cols-1 md:grid-cols-3 gap-3"><div><label className="text-xs font-bold text-gray-600">Owner Name (RC)</label><input value={obForm.regOwnerName} onChange={e=>setObForm(f=>({...f,regOwnerName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-blue-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Father Name (RC)</label><input value={obForm.regFatherName} onChange={e=>setObForm(f=>({...f,regFatherName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-blue-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Owner Mobile</label><input value={obForm.regOwnerMob} onChange={e=>setObForm(f=>({...f,regOwnerMob:e.target.value.replace(/\D/g,'').slice(0,10)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-blue-500 outline-none"/></div></div></div>
              <div><h3 className="text-sm font-black text-orange-700 mb-2 border-b-2 border-orange-200 pb-1">🏍️ VEHICLE DETAILS</h3><div className="grid grid-cols-2 md:grid-cols-4 gap-3"><div><label className="text-xs font-bold text-gray-600">Vehicle *</label><input value={obForm.veh} onChange={e=>setObForm(f=>({...f,veh:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Model</label><input value={obForm.mdl} onChange={e=>setObForm(f=>({...f,mdl:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Reg. No.</label><input value={obForm.regNo} onChange={e=>setObForm(f=>({...f,regNo:e.target.value.toUpperCase()}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm font-mono focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Year</label><input value={obForm.year} onChange={e=>setObForm(f=>({...f,year:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Color</label><input value={obForm.color} onChange={e=>setObForm(f=>({...f,color:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Engine No.</label><input value={obForm.engineNo} onChange={e=>setObForm(f=>({...f,engineNo:e.target.value.toUpperCase()}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm font-mono focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Chassis No.</label><input value={obForm.chassisNo} onChange={e=>setObForm(f=>({...f,chassisNo:e.target.value.toUpperCase()}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm font-mono focus:border-orange-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Exchange Price (₹)</label><input type="number" value={obForm.psPrice} onChange={e=>setObForm(f=>({...f,psPrice:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-yellow-500 outline-none"/></div></div><div><label className="text-xs font-bold text-gray-600">Exchange Notes</label><input value={obForm.exchangeNotes} onChange={e=>setObForm(f=>({...f,exchangeNotes:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-orange-500 outline-none"/></div></div>
              <div><h3 className="text-sm font-black text-green-700 mb-2 border-b-2 border-green-200 pb-1">💰 SELLING DETAILS (जिसको बेची)</h3><div className="grid grid-cols-1 md:grid-cols-3 gap-3"><div><label className="text-xs font-bold text-gray-600">Buyer Name</label><input value={obForm.buyerName} onChange={e=>setObForm(f=>({...f,buyerName:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Buyer Father</label><input value={obForm.buyerFather} onChange={e=>setObForm(f=>({...f,buyerFather:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Buyer Mobile</label><input value={obForm.buyerMob} onChange={e=>setObForm(f=>({...f,buyerMob:e.target.value.replace(/\D/g,'').slice(0,10)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Buyer Aadhar</label><input value={obForm.buyerAadhar} onChange={e=>setObForm(f=>({...f,buyerAadhar:e.target.value.replace(/\D/g,'').slice(0,12)}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div className="md:col-span-2"><label className="text-xs font-bold text-gray-600">Buyer Address</label><input value={obForm.buyerAddress} onChange={e=>setObForm(f=>({...f,buyerAddress:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Status</label><select value={obForm.status} onChange={e=>setObForm(f=>({...f,status:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none bg-white"><option value="Available">🟢 Available (अभी पड़ी है)</option><option value="Sold">🔴 Sold (बेच दी)</option></select></div><div><label className="text-xs font-bold text-gray-600">Sell Price (₹)</label><input type="number" value={obForm.slPrice} onChange={e=>setObForm(f=>({...f,slPrice:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div><div><label className="text-xs font-bold text-gray-600">Sell Date</label><input type="date" value={obForm.sellDate} onChange={e=>setObForm(f=>({...f,sellDate:e.target.value}))} className="w-full border-2 rounded-lg px-3 py-2 text-sm focus:border-green-500 outline-none"/></div></div>{obForm.psPrice&&obForm.slPrice&&(<div className={`mt-3 p-3 rounded-lg font-bold text-center ${(parseFloat(obForm.slPrice)-parseFloat(obForm.psPrice))>=0?'bg-green-50 text-green-700 border-2 border-green-300':'bg-red-50 text-red-700 border-2 border-red-300'}`}>{(parseFloat(obForm.slPrice)-parseFloat(obForm.psPrice))>=0?'✅ Profit':'❌ Loss'}: ₹{Math.abs(parseFloat(obForm.slPrice)-parseFloat(obForm.psPrice)).toLocaleString('en-IN')}</div>)}</div>
              <div className="flex gap-3 justify-end pt-2 border-t"><button onClick={()=>{setShowOldBikeForm(false);resetObForm();}} className="px-5 py-2 border-2 rounded-lg text-gray-600 font-bold text-sm hover:bg-gray-50">Cancel</button><button onClick={saveOldBike} className="px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-bold text-sm hover:opacity-90">✅ {editingOldBike!==null?'Update':'Save'} Old Bike</button></div>
            </div></div></div>
          )}
        </div>
      )}
    </div></div>
  );
}
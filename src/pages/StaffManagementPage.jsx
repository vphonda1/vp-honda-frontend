import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus, Trash2, Users, AlertCircle, MapPin, LogIn, LogOut,
  Lightbulb, Bell, FileText, ChevronDown, ChevronUp,
  Edit, Lock, Unlock, Eye, EyeOff, Shield, Star
} from 'lucide-react';
import { api } from '../utils/apiConfig';
import { visibleInterval } from '../utils/pollControl';
import { ledger, istToday, fmtD, fmtFull, fmtMonth, fmtRange, rs } from '../utils/salaryLedger';     // 🆕 सैलरी पेज वाला ही हिसाब
import { labelOf, printSlip, printForm16 } from '../utils/salaryPrint';
import { getStableLocation, accuracyHint } from '../utils/stableGps';   // 🆕 स्थिर GPS
import { authPost } from '../utils/authClient';   // 🆕 🔐 password सर्वर पर जाँचा जाता है
import LockBox from '../components/LockBox';      // 🆕 🔓 स्टाफ़ के login का ताला हटाना
import { isOwner } from '../utils/owner';
import { unlockAs } from '../utils/apiGuard';     // 🆕 🔒 इसी पन्ने तक किसी और की पहचान

// ⚠️ पहले यह सूची April से शुरू थी, पर value 1 = January सेव होता था — "December" चुनने पर September दर्ज होता था
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const LOGIN_STATE = { ok: '✅ password बना है', temp: '⏳ अस्थायी password', pin: '⚠️ अभी पुराना PIN', none: '❌ login नहीं — 🔑 दबाएँ' };

const StaffFormFields = ({ data, setData, showBank = true }) => (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      <div><label className="text-slate-400 text-xs mb-1 block">नाम *</label>
        <Input value={data.name || ''} onChange={e => setData({ ...data, name: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="पूरा नाम" /></div>
      <div><label className="text-slate-400 text-xs mb-1 block">पिता का नाम</label>
        <Input value={data.father || ''} onChange={e => setData({ ...data, father: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
      <div><label className="text-slate-400 text-xs mb-1 block">फोन</label>
        <Input value={data.phone || ''} onChange={e => setData({ ...data, phone: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
      <div><label className="text-slate-400 text-xs mb-1 block">ईमेल</label>
        <Input value={data.email || ''} onChange={e => setData({ ...data, email: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
      <div><label className="text-slate-400 text-xs mb-1 block">आधार नंबर</label>
        <Input value={data.aadharNo || ''} onChange={e => setData({ ...data, aadharNo: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
      <div><label className="text-slate-400 text-xs mb-1 block">PAN</label>
        <Input value={data.panNo || ''} onChange={e => setData({ ...data, panNo: e.target.value.toUpperCase() })} className="bg-slate-700 text-white border-slate-600" maxLength="10" /></div>
      <div><label className="text-slate-400 text-xs mb-1 block">पद</label>
        <select value={data.position || 'Mechanic'} onChange={e => setData({ ...data, position: e.target.value })} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
          <option>Mechanic</option><option>Sales Executive</option><option>Helper</option>
          <option>Manager</option><option>Receptionist</option><option>Accountant</option>
        </select></div>
      {/* ⚠️ पहले सिर्फ़ "पद" था और slip में Designation व Department दोनों जगह
          वही छपता था. अब विभाग अलग से चुना जा सकता है. */}
      <div><label className="text-slate-400 text-xs mb-1 block">विभाग (Department)</label>
        <select value={data.department || ''} onChange={e => setData({ ...data, department: e.target.value })} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
          <option value="">— चुनें —</option>
          <option value="Sales">Sales — गाड़ी बिक्री</option>
          <option value="Service">Service — वर्कशॉप</option>
          <option value="Spare Parts">Spare Parts — पार्ट्स</option>
          <option value="Accounts">Accounts — हिसाब</option>
          <option value="Front Office">Front Office — रिसेप्शन</option>
          <option value="Administration">Administration — प्रबंधन</option>
        </select></div>
      <div><label className="text-slate-400 text-xs mb-1 block">मासिक वेतन (₹) *</label>
        <Input type="number" value={data.monthlySalary || ''} onChange={e => setData({ ...data, monthlySalary: parseFloat(e.target.value) })} className="bg-slate-700 text-white border-slate-600" /></div>
      <div><label className="text-slate-400 text-xs mb-1 block">Join Date</label>
        <Input type="date" value={data.joinDate || ''} onChange={e => setData({ ...data, joinDate: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
      {showBank && <>
        <div className="col-span-2 md:col-span-3 mt-1">
          <div className="h-px bg-slate-600 my-2" />
          <p className="text-cyan-400 text-xs font-bold mb-2">🏦 Bank Details</p>
        </div>
        <div><label className="text-slate-400 text-xs mb-1 block">Bank Account No.</label>
          <Input value={data.bankAccount || ''} onChange={e => setData({ ...data, bankAccount: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="खाता नंबर" /></div>
        <div><label className="text-slate-400 text-xs mb-1 block">IFSC Code</label>
          <Input value={data.ifscCode || ''} onChange={e => setData({ ...data, ifscCode: e.target.value.toUpperCase() })} className="bg-slate-700 text-white border-slate-600" placeholder="SBIN0001234" /></div>
        <div><label className="text-slate-400 text-xs mb-1 block">Bank Name</label>
          <Input value={data.bankName || ''} onChange={e => setData({ ...data, bankName: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="State Bank of India" /></div>
        <div><label className="text-slate-400 text-xs mb-1 block">Branch</label>
          <Input value={data.bankBranch || ''} onChange={e => setData({ ...data, bankBranch: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="Branch Name" /></div>
        <div><label className="text-slate-400 text-xs mb-1 block">📱 UPI ID</label>
          <Input value={data.upiId || ''} onChange={e => setData({ ...data, upiId: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="name@upi" /></div>

        {/* ✅ Emergency Contact */}
        <div className="col-span-2 mt-2 mb-1"><p className="text-amber-400 text-xs font-bold">🆘 Emergency Contact</p></div>
        <div><label className="text-slate-400 text-xs mb-1 block">Emergency Contact Name</label>
          <Input value={data.emergencyName || ''} onChange={e => setData({ ...data, emergencyName: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="Name" /></div>
        <div><label className="text-slate-400 text-xs mb-1 block">Emergency Phone</label>
          <Input value={data.emergencyPhone || ''} onChange={e => setData({ ...data, emergencyPhone: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="Mobile" /></div>
        <div><label className="text-slate-400 text-xs mb-1 block">Relation</label>
          <Input value={data.emergencyRelation || ''} onChange={e => setData({ ...data, emergencyRelation: e.target.value })} className="bg-slate-700 text-white border-slate-600" placeholder="Father/Wife/Brother..." /></div>

        {/* 🆕 वेतन ढाँचा (Basic / DA / HRA / PF / ESI / PT) अब 💵 सैलरी खाते में — server पर, पर्ची और Form 16 उसी से */}
        <div className="col-span-2 mt-2 mb-1 bg-green-900/20 border border-green-700 rounded-lg p-2">
          <p className="text-green-400 text-xs font-bold">💰 Basic / DA / HRA / PF</p>
          <p className="text-slate-400 text-xs">ये अब "💵 सैलरी व किराया" → कर्मचारी का खाता → ⚙️ ढाँचा में भरे जाते हैं। वहीं से पर्ची और Form 16 बनते हैं।</p>
        </div>

        {/* 🆕 PIN की जगह username + password (सर्वर पर) */}
        <div className="col-span-2 mt-2 bg-blue-900/20 border border-blue-700 rounded-lg p-2">
          <p className="text-blue-300 text-xs font-bold">🔐 Login</p>
          <p className="text-slate-300 text-xs">मोबाइल नंबर से login होता है, इसलिए ऊपर फोन सही भरें। पहला password सूची में नाम के आगे 🔑 दबाने से बनता है।</p>
        </div>
      </>}
    </div>
  );

export default function StaffManagementPage() {
  const navigateTo = useNavigate();   // 🆕 नए सैलरी खाते पर जाने के लिए
  const [staffList, setStaffList] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [shopSettings, setShopSettings] = useState(null);
  const [leaves, setLeaves] = useState([]);              // 🆕 छुट्टी के आवेदन — वेतन के हिसाब में
  const [attRaw, setAttRaw] = useState([]);              // server वाली पूरी सूची (हिसाब के लिए)
  const [paymentHistory, setPaymentHistory] = useState({});
  const [incentiveData, setIncentiveData] = useState({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [showNotesForm, setShowNotesForm] = useState(false);
  const [showIncentiveForm, setShowIncentiveForm] = useState(false);
  const [showPaySlipModal, setShowPaySlipModal] = useState(false);
  // पर्ची खुलते ही स्क्रीन वहीं पहुँचे (पहले नीचे खुलती थी और दिखती नहीं थी)
  const slipBox = useCallback(el => el?.scrollIntoView({ behavior: 'smooth', block: 'start' }), []);
  const [slipMonth, setSlipMonth] = useState('');       // स्टाफ़ की अपनी पर्ची — YYYY-MM
  const [selectedStaffForPayment, setSelectedStaffForPayment] = useState(null);
  const [selectedStaffForNotes, setSelectedStaffForNotes] = useState(null);
  const [selectedStaffForIncentive, setSelectedStaffForIncentive] = useState(null);
  const [manualNotes, setManualNotes] = useState({});
  const [noteText, setNoteText] = useState('');
  const [highlightText, setHighlightText] = useState('');
  const [expandedStaff, setExpandedStaff] = useState(new Set());
  const [showRules, setShowRules] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [editingStaff, setEditingStaff] = useState(null);
  const [editForm, setEditForm] = useState({});

  // ===== STAFF LOGIN STATES =====
  const [loggedInStaff, setLoggedInStaff] = useState(null); // {id, name, position}
  const [showStaffLogin, setShowStaffLogin] = useState(false);
  const [showLandingPage, setShowLandingPage] = useState(true); // landing shown first
  const [staffLoginSelectedId, setStaffLoginSelectedId] = useState('');
  const [staffLoginPin, setStaffLoginPin] = useState('');
  const [staffLoginError, setStaffLoginError] = useState('');
  const [showStaffPin, setShowStaffPin] = useState(false);

  const [currentDate] = useState(new Date());
  const [currentMonth] = useState(currentDate.getMonth());
  const [currentYear] = useState(currentDate.getFullYear());

  const [incentiveEntry, setIncentiveEntry] = useState({
    amount: '', reason: 'अच्छा प्रदर्शन', type: 'incentive',
    month: new Date().getMonth() + 1, year: new Date().getFullYear()
  });

  const emptyStaff = {
    name: '', father: '', phone: '', email: '',
    aadharNo: '', panNo: '', position: 'Mechanic', department: '',
    monthlySalary: 0, joinDate: new Date().toISOString().split('T')[0],
    bankAccount: '', ifscCode: '', bankBranch: '', bankName: '', upiId: '',
    emergencyName: '', emergencyPhone: '', emergencyRelation: '',
    hraPercent: 20, daPercent: 10, pfPercent: 12, esiPercent: 0.75, tdsPercent: 0, otherAllowance: 0,
  };
  const [newStaff, setNewStaff] = useState(emptyStaff);
  const [logins, setLogins] = useState({});              // 🆕 staffId → {username, state} (सिर्फ़ मालिक)

  const [paymentEntry, setPaymentEntry] = useState({
    amount: 0, date: new Date().toISOString().split('T')[0], description: 'Salary Payment'
  });

  useEffect(() => { loadData(); }, []);

  // ⭐ Auto-refresh salary data every 5 minutes (attendance edit interrupt से बचाने के लिए)
  useEffect(() => {
  // ⏱️ Render का कोटा: tab पीछे जाते ही polling रुक जाती है, सामने आते ही
  // एक बार तुरंत चलती है. यही सबसे बड़ी बचत है — service सो पाती है.
    const stopPoll = visibleInterval(() => { loadSalaryData(); }, 600000); // 5 → 10 मिनट
    return stopPoll;
  }, [staffList]);

  // ⭐ NEW: Load salary data from MongoDB and convert to local format
  const loadSalaryData = async () => {
    try {
      // Fetch all payments from /api/salaries (shared with Salary Management)
      const res = await fetch(api('/api/salaries'));
      if (!res.ok) return;
      const allPayments = await res.json();

      // Group by staffId/staffName -> { staffId: [payments] }
      // Also separate incentive/bonus into incentiveData
      const paymentsByStaff = {};
      const incentivesByStaff = {};

      allPayments.forEach(p => {
        if (p.cancelled) return;

        // Find matching staff (by staffId or by name)
        const staff = staffList.find(s =>
          String(s.id) === String(p.staffId) ||
          s.name?.toLowerCase().trim() === String(p.staffName || '').toLowerCase().trim()
        );
        const sid = staff?.id || p.staffId;
        if (!sid) return;

        // Salary, advance, deduction → paymentHistory
        if (p.type === 'salary' || p.type === 'advance' || p.type === 'deduction') {
          if (!paymentsByStaff[sid]) paymentsByStaff[sid] = [];
          paymentsByStaff[sid].push({
            id: p._id,
            date: p.paymentDate,
            amount: Number(p.amount || 0),
            type: p.type,
            note: p.notes || '',
            forMonth: p.forMonth,
            forYear: p.forYear,
            mongoId: p._id,  // for delete/update later
          });
        }

        // Bonus, incentive, insurance → incentiveData
        if (p.type === 'bonus' || p.type === 'incentive' || p.type === 'insurance') {
          if (!incentivesByStaff[sid]) incentivesByStaff[sid] = [];
          incentivesByStaff[sid].push({
            id: p._id,
            month: p.forMonth,
            year: p.forYear,
            amount: Number(p.amount || 0),
            type: p.type === 'bonus' ? 'bonus' : (p.type === 'insurance' ? 'insurance' : 'incentive'),
            note: p.notes || '',
            mongoId: p._id,
          });
        }
      });

      setPaymentHistory(paymentsByStaff);
      setIncentiveData(incentivesByStaff);
      setSalaryPayments(allPayments);                                   // ⭐ raw payments for unified access
      // Cache locally for offline view
      try { localStorage.setItem('staffPayments', JSON.stringify(paymentsByStaff)); } catch {}
      try { localStorage.setItem('staffIncentives', JSON.stringify(incentivesByStaff)); } catch {}
    } catch (err) {
      console.log('Salary data sync failed:', err.message);
    }
  };

  // ⭐ NEW: Load attendance from MongoDB
  const loadAttendanceData = async () => {
    try {
      const res = await fetch(api('/api/attendance'));
      if (!res.ok) return;
      const all = await res.json();
      const byStaff = {};
      all.forEach(a => {
        if (!byStaff[a.staffId]) byStaff[a.staffId] = [];
        byStaff[a.staffId].push({
          date: a.date,
          checkInTime: a.checkInTime,
          checkOutTime: a.checkOutTime,
          status: a.status || 'Present',
          location: { lat: a.checkInLat, lng: a.checkInLng, distance: a.checkInDistance },
          isLate: a.isLate || false,
          mongoId: a._id,
        });
      });
      setAttendanceRecords(byStaff);
      setAttRaw(all);
      try { localStorage.setItem('staffAttendance', JSON.stringify(byStaff)); } catch {}
    } catch (err) {
      console.log('Attendance sync failed:', err.message);
    }
  };

  // ⭐ NEW STATE: Linked salary entities (single source of truth for salaries)
  const [salaryEntities, setSalaryEntities] = useState([]);
  const [salaryPayments, setSalaryPayments] = useState([]);            // raw payments from /api/salaries

  const deviceRole = () => { try { return JSON.parse(localStorage.getItem('vpSession') || '{}')?.role; } catch { return ''; } };
  // MongoDB PRIMARY — always fetch fresh staff data (🆕 अलग function: पहचान बदले तो दोबारा)
  const loadShared = async () => {
    try {
      const res = await fetch(api('/api/staff'));
      if (res.ok) { const db = await res.json(); if (db.length > 0) { setStaffList(db); localStorage.setItem('staffData', JSON.stringify(db)); } }
    } catch {}
    try { const s = localStorage.getItem('staffData'); if (s && staffList.length === 0) setStaffList(JSON.parse(s)); } catch {}

    // ⭐ Load salary-entities (UNIFIED with Salary Management page)
    try {
      fetch(api('/api/leaves')).then(r => (r.ok ? r.json() : [])).then(l => Array.isArray(l) && setLeaves(l)).catch(() => {});
      const res = await fetch(api('/api/salary-entities'));
      if (res.ok) { const ents = await res.json(); setSalaryEntities(ents || []); }
    } catch (e) { console.log('Salary entities load failed:', e.message); }

    // ⭐ Now load salary + attendance from MongoDB (linked to Salary Management)
    await loadSalaryData();
    await loadAttendanceData();
  };
  const loadData = () => {
    loadShared();
    // Local-only data
    try { const n = localStorage.getItem('staffNotes'); if (n) setManualNotes(JSON.parse(n)); } catch {}
    // 🆕 स्टाफ़ के फ़ोन पर हमेशा वही स्टाफ़ जिसका login है (सर्वर भी यही मानता है)
    let me = {}; try { me = JSON.parse(localStorage.getItem('vpSession') || '{}') || {}; } catch {}
    if (me.role === 'staff') {
      localStorage.removeItem('vpAdminSession');
      localStorage.setItem('vpStaffSession', JSON.stringify({ id: me.staffId, name: me.name, position: me.position }));
    }
    try { if (localStorage.getItem('vpAdminSession') === 'true') { setIsAdmin(true); setShowLandingPage(false); } } catch {}
    try {
      const ls = localStorage.getItem('vpStaffSession');
      if (ls) { setLoggedInStaff(JSON.parse(ls)); setShowLandingPage(false); }
    } catch {}
    // Fallback: If MongoDB unreachable, load cached salary data
    try {
      const p = localStorage.getItem('staffPayments');
      if (p && Object.keys(paymentHistory).length === 0) setPaymentHistory(JSON.parse(p));
    } catch {}
    try {
      const i = localStorage.getItem('staffIncentives');
      if (i && Object.keys(incentiveData).length === 0) setIncentiveData(JSON.parse(i));
    } catch {}
  };

  const saveData = (list) => {
    try { localStorage.setItem('staffData', JSON.stringify(list)); } catch {}
    // Sync to MongoDB (so staff can login from any device)
    return fetch(api('/api/staff/sync'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffList: list }),
    }).then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`); })
      .catch(e => alert('⚠️ सर्वर पर सेव नहीं हुआ: ' + e.message + '\n\nपन्ना दोबारा खोलकर फिर करें।'));
  };
  const saveAttendance = (rec) => { try { localStorage.setItem('staffAttendance', JSON.stringify(rec)); } catch {} };
  const savePayments = (pay) => { try { localStorage.setItem('staffPayments', JSON.stringify(pay)); } catch {} };
  const saveNotes = (n) => { try { localStorage.setItem('staffNotes', JSON.stringify(n)); } catch {} };
  const saveIncentives = (i) => { try { localStorage.setItem('staffIncentives', JSON.stringify(i)); } catch {} };

  const handleAdminLogin = async () => {
    setLoginError('⏳ जाँच रहे हैं…');
    let bad = '', d = null;
    try { d = await authPost('/owner-check', { password: adminPasswordInput }); } catch (e) { bad = e.message; }
    if (!bad) {
      if (deviceRole() !== 'admin') { unlockAs(d.session); await loadShared(); }   // स्टाफ़ का फ़ोन: पूरी सूची अब मिलेगी
      else localStorage.setItem('vpAdminSession', 'true');
      setIsAdmin(true);
      setShowAdminLogin(false); setAdminPasswordInput(''); setLoginError('');
      setShowLandingPage(false);
    } else { setLoginError(bad); }
  };
  const handleAdminLogout = () => {
    unlockAs(null); if (deviceRole() !== 'admin') loadShared();
    setIsAdmin(false); localStorage.removeItem('vpAdminSession');
    setShowLandingPage(true);
  };

  // ===== STAFF LOGIN/LOGOUT =====
  const handleStaffLogin = async () => {
    if (!staffLoginSelectedId) { setStaffLoginError('कृपया अपना नाम चुनें।'); return; }
    const staff = staffList.find(s => String(s.id) === String(staffLoginSelectedId));
    if (!staff) { setStaffLoginError('कर्मचारी नहीं मिला।'); return; }
    setStaffLoginError('⏳ जाँच रहे हैं…');
    try {
      const d = await authPost('/staff-check', { staffId: staff.id, secret: staffLoginPin });
      unlockAs(d.session); loadShared();                     // हाज़िरी उन्हीं के नाम से लगे
    } catch (e) { setStaffLoginError(e.message); return; }
    const session = { id: staff.id, name: staff.name, position: staff.position };
    setLoggedInStaff(session);
    if (deviceRole() !== 'staff') localStorage.setItem('vpStaffSession', JSON.stringify(session));
    setShowStaffLogin(false); setStaffLoginPin(''); setStaffLoginError('');
    setShowLandingPage(false);
    // Auto-expand their own card
    setExpandedStaff(new Set([staff.id]));
  };
  const handleStaffLogout = () => {
    unlockAs(null);
    setLoggedInStaff(null); localStorage.removeItem('vpStaffSession');
    setShowLandingPage(true);
  };

  const toggleExpand = (staffId) => {
    setExpandedStaff(prev => { const n = new Set(prev); n.has(staffId) ? n.delete(staffId) : n.add(staffId); return n; });
  };

  // Time parse helper - handles both "09:30:00" and "02:33:57 pm" formats
  const parseTime24 = (timeStr) => {
    if (!timeStr) return { h: 0, m: 0 };
    const lower = timeStr.toLowerCase();
    const parts = lower.replace(/[apm\s]/g, '').split(':');
    let h = parseInt(parts[0] || 0);
    const m = parseInt(parts[1] || 0);
    if (lower.includes('pm') && h !== 12) h += 12;
    if (lower.includes('am') && h === 12) h = 0;
    return { h, m };
  };

  // ═════════════════════════════════════════════════════════════════
  // 💰 वेतन का हिसाब — अब सैलरी पेज वाला ही (utils/salaryLedger.js)
  //   हाज़िरी, एडवांस, वेतन-बढ़ोतरी, joining की तारीख़, HRA/PF ढाँचा — सब गिनकर.
  //   पहले यहाँ अलग हिसाब था, इसलिए "शेष" दोनों पेजों पर अलग आता था.
  // ═════════════════════════════════════════════════════════════════
  const ledgers = useMemo(() => {
    const today = istToday(), map = {};
    for (const st of staffList) {
      const key = String(st.name || '').trim().toLowerCase();
      const e = salaryEntities.find(x => x.type === 'staff' && !x.hidden && ((x.staffRef && String(x.staffRef) === String(st.id)) || String(x.name || '').trim().toLowerCase() === key))
        || { virtual: true, name: st.name, type: 'staff', monthlyAmount: Number(st.monthlySalary) || 0, staffRef: String(st.id), startDate: /^\d{4}-\d{2}-\d{2}/.test(st.joinDate || '') ? st.joinDate.slice(0, 10) : today };
      map[st.id] = ledger(e, salaryPayments, attRaw, today, shopSettings || {}, leaves);
    }
    return map;
  }, [staffList, salaryEntities, salaryPayments, attRaw, shopSettings, leaves]);

  const calculateSalaryDetails = (staffId) => {
    const L = ledgers[staffId];
    if (!L) return {};
    const mk = istToday().slice(0, 7), t = L.totals;
    const m = L.months.find(x => x.mk === mk && !x.notStarted);
    const base = { linkedEntityName: L.e.virtual ? null : L.e.name, monthlySalary: L.rateNow, balance: t.netToday, balanceTo: t.todayTo, monthEndDue: t.netMonthEnd, monthTo: t.monthTo };
    if (!m) return { ...base, presentDays: 0, absentDays: 0, lateDays: 0, sundays: 0, netSalary: 0, totalDeduction: 0, totalIncentive: 0, totalPayments: 0, payments: [], monthIncentives: [], deductionReason: 'इस महीने का हिसाब अभी शुरू नहीं हुआ' };
    const cutOn = m.rulesOn || m.overridden || m.absent > 0 || m.penCount > 0;
    return {
      ...base,
      presentDays: m.present, absentDays: m.autoAbsent, lateDays: m.late, sundays: m.days.filter(d => d.sun).length,
      netSalary: m.earned, totalIncentive: m.incentive + m.bonus,
      totalDeduction: m.absentCut + m.lateCut + m.penCut + m.insurance + m.fine + m.statutory,
      deductionReason: !cutOn ? `🕊️ हाज़िरी से कटौती अभी लागू नहीं${L.rulesFrom ? ` (${fmtMonth(L.rulesFrom)} से लगेगी)` : ''}`
        : m.absentCut + m.lateCut + m.penCut === 0 ? `✅ कोई कटौती नहीं${m.leavePaid ? ` (मंज़ूर छुट्टी ${m.leavePaid} दिन)` : ''}` : `छुट्टी ${m.absent} दिन × ${rs(m.perDay)} + देरी ${m.lateCount} बार × ${rs(L.latePenalty)}${m.penCut ? ` + बिना मंज़ूरी छुट्टी ${m.penCount} दिन × ${rs(L.leavePenalty)}` : ''} (रविवार पैसे वाली छुट्टी)`,
      lateCut: m.lateCut, lateCutCount: m.lateCount,
      totalPayments: m.paid, payments: m.items.map(p => ({ description: labelOf(p.type, L.e), amount: Number(p.amount) || 0, date: p.day })),
      monthIncentives: m.extras.map(p => ({ type: p.type, reason: p.notes || labelOf(p.type, L.e), amount: p.amount })),
    };
  };

  // ===== ATTENDANCE (📍 GPS LOCATION-BASED) =====
  // Requires user to be within shop's allowed radius
  const [checkInLoading, setCheckInLoading] = useState(null); // staffId being processed

  // Load shop settings on mount
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(api('/api/attendance/shop/settings'));
        if (r.ok) setShopSettings(await r.json());
      } catch {}
    })();
  }, []);

  // 🆕 एक बार की location के बजाय कुछ सेकंड की readings का औसत — दूरी बार-बार नहीं उछलती
  const getLocation = () => getStableLocation({ maxMs: 12000, goodAcc: 20, minSamples: 3 });

  const handleMarkAttendance = async (staffId, type = 'check-in') => {
    const staff = staffList.find(s => s.id === staffId);
    if (!staff) return;

    // Check shop location is set
    if (!shopSettings?.shopLat || !shopSettings?.shopLng) {
      alert('⚠️ Admin ने अभी शोरूम location set नहीं की है।\n\nAdmin panel में जाकर "Set Shop Location" से set करें।');
      return;
    }

    setCheckInLoading(staffId);

    try {
      // Get user's current GPS location
      const loc = await getLocation();

      // Send to backend (backend verifies distance)
      const endpoint = type === 'check-in' ? '/api/attendance/check-in' : '/api/attendance/check-out';
      const res = await fetch(api(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId, staffName: staff.name, lat: loc.lat, lng: loc.lng, accuracy: loc.accuracy }),
      });
      const data = await res.json();

      if (!res.ok) {
        alert(data.error + (data.distance != null && !data.weak ? `\n\n📍 शोरूम से दूरी: ${data.distance}m (GPS ±${loc.accuracy}m)\n📏 सीमा: ${data.allowedRadius}m` : ''));
        setCheckInLoading(null);
        return;
      }

      alert(data.message + `\n\n📍 शोरूम से दूरी: ${data.distance || 0}m · GPS ±${loc.accuracy}m (${loc.samples} readings)`);

      // Update local state to reflect new attendance
      const rec = { ...attendanceRecords };
      if (!rec[staffId]) rec[staffId] = [];
      const today = data.attendance.date;
      const exIdx = rec[staffId].findIndex(a => a.date === today);
      const newEntry = {
        date: today,
        checkInTime: data.attendance.checkInTime,
        checkOutTime: data.attendance.checkOutTime,
        status: data.attendance.status,
        location: { lat: data.attendance.checkInLat, lng: data.attendance.checkInLng, distance: data.attendance.checkInDistance },
      };
      if (exIdx >= 0) rec[staffId][exIdx] = { ...rec[staffId][exIdx], ...newEntry };
      else rec[staffId].push(newEntry);
      setAttendanceRecords(rec);
      saveAttendance(rec);
      setAttRaw(l => [...l.filter(a => !(String(a.staffId) === String(staffId) && a.date === today)), data.attendance]);     // हिसाब भी तुरंत बदले
    } catch (err) {
      alert('⚠️ ' + err.message);
    }

    setCheckInLoading(null);
  };

  // ===== OLD TIME-BASED CHECK-IN (kept as backup function) =====
  const handleMarkAttendanceTimeOnly = (staffId, type = 'check-in') => {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const rec = { ...attendanceRecords };
    if (!rec[staffId]) rec[staffId] = [];
    const ex = rec[staffId].find(a => a.date === today);

    if (type === 'check-in') {
      if (ex?.checkInTime) { alert('❌ आज की Check-in पहले से है'); return; }
      const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);
      if (ex) { ex.checkInTime = time; ex.status = 'Present'; }
      else rec[staffId].push({ date: today, checkInTime: time, status: 'Present' });
      setAttendanceRecords(rec); saveAttendance(rec);
      alert(`✅ Check-in सफल!\n⏰ समय: ${time}${isLate ? '\n⚠️ लेट! ₹50 penalty लगेगी।' : '\n✅ समय पर!'}`);
    } else {
      if (!ex?.checkInTime) { alert('❌ पहले Check-in करें'); return; }
      if (ex.checkOutTime) { alert('❌ Check-out पहले से है'); return; }
      const inParsed = parseTime24(ex.checkInTime);
      const inTime = new Date(); inTime.setHours(inParsed.h, inParsed.m, 0);
      const hrs = Math.floor((now - inTime) / 3600000);
      const mins = Math.floor(((now - inTime) % 3600000) / 60000);
      ex.checkOutTime = time;
      setAttendanceRecords(rec); saveAttendance(rec);
      alert(`✅ Check-out सफल!\n⏰ समय: ${time}\n🕐 काम: ${hrs}घं ${mins}मि`);
    }
  };

  const handleAddStaff = () => {
    if (!newStaff.name || !newStaff.monthlySalary) { alert('नाम और वेतन जरूरी है'); return; }
    const s = { id: Date.now(), ...newStaff, createdAt: new Date().toISOString() };
    const u = [...staffList, s]; setStaffList(u); saveData(u);
    setNewStaff(emptyStaff); setShowAddForm(false); alert('✅ कर्मचारी जोड़ा गया। Login देने के लिए उनके नाम के आगे 🔑 दबाएँ।');
  };
  const handleEditOpen = (staff) => { setEditingStaff(staff.id); setEditForm({ ...staff }); };
  const handleEditSave = () => {
    if (!editForm.name || !editForm.monthlySalary) { alert('नाम और वेतन जरूरी है'); return; }
    const u = staffList.map(s => s.id === editingStaff ? { ...editForm } : s);
    setStaffList(u); saveData(u); setEditingStaff(null); setEditForm({});
    alert('✅ अपडेट हो गया');
  };
  // 🆕 "हटाएँ" = काम छोड़ दिया: Staff सूची में बंद (हाज़िरी/पॉप-अप/गिनती से बाहर) + सैलरी खाता उस दिन से बंद.
  //    पुराना हिसाब, हाज़िरी और भुगतान सुरक्षित रहते हैं.
  const handleDeleteStaff = async (id) => {
    const st = staffList.find(s => s.id === id);
    if (!st) return;
    const last = window.prompt(`🚪 ${st.name} ने काम छोड़ दिया / निकाल दिया?\n\nआख़िरी दिन (YYYY-MM-DD) लिखें — उसी दिन तक का वेतन बनेगा।\nपुराना हिसाब सुरक्षित रहेगा।`, new Date(Date.now() + 19800000).toISOString().slice(0, 10));
    if (!last) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(last.trim())) { alert('तारीख़ YYYY-MM-DD में लिखें, जैसे 2026-12-15'); return; }
    try {
      await fetch(api('/api/staff/active'), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ staffId: st.id, active: false }) });
      const ent = salaryEntities.find(e => e.type === 'staff' && !e.endDate && !e.hidden && String(e.name || '').trim().toLowerCase() === String(st.name || '').trim().toLowerCase());
      if (ent) await fetch(api(`/api/salary-entities/${ent._id}/left`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endDate: last.trim() }) });
    } catch { alert('⚠️ Server से connection नहीं हुआ — दोबारा कोशिश करें।'); return; }
    const u = staffList.filter(s => s.id !== id);
    setStaffList(u);
    try { localStorage.setItem('staffData', JSON.stringify(u)); } catch {}
    alert(`✅ ${st.name} अब हर सूची और गिनती से बाहर हैं। हिसाब "सैलरी खाता → 🗄️ पुराने" में है।`);
  };

  // 🆕 🔑 नया अस्थायी password — एक ही बार दिखता है; कर्मचारी पहली बार login पर अपना बनाता है
  const loadLogins = useCallback(() => authPost('/staff-list')
    .then(l => setLogins(Object.fromEntries(l.map(x => [x.staffId, x])))).catch(() => {}), []);
  useEffect(() => { if (isAdmin) loadLogins(); }, [isAdmin, staffList.length, loadLogins]);
  const handleResetPIN = async (staff) => {
    if (!window.confirm(`${staff.name} के लिए नया login password बनाएँ?\n\nउनका पुराना password बंद होगा और वे हर फ़ोन से logout हो जाएँगे।`)) return;
    try {
      const d = await authPost('/staff-reset', { staffId: staff.id });
      loadLogins();
      window.prompt(`✅ ${d.name} का login बन गया। यह password दोबारा नहीं दिखेगा — अभी copy करके उन्हें दे दें।\nपहली बार login पर वे अपना नया password बनाएँगे।`, `Username: ${d.username}   Password: ${d.temp}`);
    } catch (e) { alert('❌ ' + e.message); }
  };

  const handleAddPayment = async () => {
    if (!selectedStaffForPayment || !paymentEntry.amount) { alert('कर्मचारी और राशि चुनें'); return; }
    const staff = staffList.find(s => s.id === selectedStaffForPayment);
    if (!staff) { alert('कर्मचारी नहीं मिला'); return; }

    // ⭐ Save to MongoDB /api/salaries (linked with Salary Management page)
    const dateObj = new Date(paymentEntry.date);
    const payload = {
      staffId: String(staff.id),
      staffName: staff.name,
      type: 'salary',
      amount: parseFloat(paymentEntry.amount),
      paymentDate: paymentEntry.date,
      forMonth: dateObj.getMonth() + 1,
      forYear: dateObj.getFullYear(),
      notes: paymentEntry.description || 'Salary Payment',
      method: 'Cash',
    };

    try {
      const res = await fetch(api('/api/salaries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Server error');
      // Reload from MongoDB to get fresh data on both pages
      await loadSalaryData();
      setPaymentEntry({ amount: 0, date: new Date().toISOString().split('T')[0], description: 'Salary Payment' });
      setShowPaymentForm(false);
      alert('✅ पेमेंट जोड़ा गया\n\n💡 यह Salary Management page पर भी दिखेगा');
    } catch (err) {
      // Fallback: save locally
      const p = { ...paymentHistory };
      if (!p[selectedStaffForPayment]) p[selectedStaffForPayment] = [];
      p[selectedStaffForPayment].push({ date: paymentEntry.date, amount: parseFloat(paymentEntry.amount), note: paymentEntry.description, id: Date.now(), type: 'salary' });
      setPaymentHistory(p);
      try { localStorage.setItem('staffPayments', JSON.stringify(p)); } catch {}
      alert('⚠️ ऑफलाइन save हुआ। MongoDB connection check करें।');
      setShowPaymentForm(false);
    }
  };
  const handleAddNote = () => {
    if (!selectedStaffForNotes || !noteText) { alert('कर्मचारी और नोट भरें'); return; }
    const n = { ...manualNotes };
    if (!n[selectedStaffForNotes]) n[selectedStaffForNotes] = [];
    n[selectedStaffForNotes].push({ date: new Date().toISOString(), text: noteText, type: highlightText, id: Date.now() });
    setManualNotes(n); saveNotes(n);
    setNoteText(''); setHighlightText(''); setShowNotesForm(false); alert('✅ नोट जोड़ा गया');
  };
  const handleAddIncentive = async () => {
    if (!selectedStaffForIncentive || !incentiveEntry.amount) { alert('कर्मचारी और राशि भरें'); return; }
    const staff = staffList.find(s => s.id === selectedStaffForIncentive);
    if (!staff) { alert('कर्मचारी नहीं मिला'); return; }

    // ⭐ Save to MongoDB /api/salaries
    const today = new Date().toISOString().split('T')[0];
    const payload = {
      staffId: String(staff.id),
      staffName: staff.name,
      type: incentiveEntry.type,  // 'bonus' | 'incentive' | 'insurance'
      amount: parseFloat(incentiveEntry.amount),
      paymentDate: today,
      forMonth: incentiveEntry.month,
      forYear: incentiveEntry.year,
      notes: incentiveEntry.reason || '',
    };

    try {
      const res = await fetch(api('/api/salaries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Server error');
      await loadSalaryData();
      setIncentiveEntry({ amount: '', reason: 'अच्छा प्रदर्शन', type: 'incentive', month: new Date().getMonth() + 1, year: new Date().getFullYear() });
      setShowIncentiveForm(false);
      alert('✅ जोड़ा गया\n\n💡 यह Salary Management page पर भी दिखेगा');
    } catch (err) {
      // Fallback: save locally
      const inc = { ...incentiveData };
      if (!inc[selectedStaffForIncentive]) inc[selectedStaffForIncentive] = [];
      inc[selectedStaffForIncentive].push({ ...incentiveEntry, amount: parseFloat(incentiveEntry.amount), id: Date.now() });
      setIncentiveData(inc);
      try { localStorage.setItem('staffIncentives', JSON.stringify(inc)); } catch {}
      alert('⚠️ ऑफलाइन save हुआ');
      setShowIncentiveForm(false);
    }
  };

  const getReminders = () => {
    const today = istToday();
    return staffList.map(staff => {
      const att = (attendanceRecords[staff.id] || []).find(a => a.date === today);
      if (!att && leaves.some(l => l.status === 'approved' && String(l.staffId) === String(staff.id) && l.from <= today && l.to >= today)) return { type: 'leave', message: `${staff.name} मंज़ूर छुट्टी पर हैं` };     // 🆕
      if (!att) return { type: 'absent', message: `${staff.name} आज नहीं आया है` };
      if (att.checkInTime && att.checkOutTime) return { type: 'completed', message: `${staff.name}: ${att.checkInTime} → ${att.checkOutTime}` };
      return { type: 'present', message: `${staff.name}: Check-in ${att.checkInTime}` };
    });
  };
  const reminders = getReminders();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      <div className="max-w-7xl mx-auto space-y-4">
        {isOwner() && <LockBox part="staff" />}

        {/* ===== LANDING PAGE (shown when no one is logged in) ===== */}
        {showLandingPage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900">
            <div className="w-full max-w-md mx-4">
              {/* Logo */}
              <div className="text-center mb-8">
                <img
                  src="/logo.png"
                  alt="VP Honda"
                  width={96}
                  height={96}
                  className="h-24 w-24 mx-auto mb-3 object-contain drop-shadow-2xl"
                />
                <h1 className="text-3xl font-black text-white tracking-widest">VP HONDA</h1>
                <p className="text-blue-300 text-sm mt-1">Parwaliya Sadak, Bhopal</p>
                <div className="h-0.5 bg-gradient-to-r from-transparent via-blue-500 to-transparent mt-4"></div>
                <p className="text-slate-400 text-xs mt-3">Staff Management System</p>
              </div>

              {/* Login Options */}
              <div className="space-y-3">
                <button
                  onClick={() => { setShowAdminLogin(true); setShowLandingPage(false); }}
                  className="w-full bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-3 text-base shadow-lg transition-all"
                >
                  <Shield size={22} /> Admin Login
                  <span className="text-yellow-200 text-xs ml-auto">सभी records देखें</span>
                </button>

                <button
                  onClick={() => setShowStaffLogin(true)}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-3 text-base shadow-lg transition-all"
                >
                  <Users size={22} /> Staff Login
                  <span className="text-blue-200 text-xs ml-auto">अपना account देखें</span>
                </button>
              </div>

              <p className="text-slate-600 text-xs text-center mt-6">© 2026 VP Honda Dealership</p>
            </div>
          </div>
        )}

        {/* ===== ADMIN LOGIN MODAL ===== */}
        {showAdminLogin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={() => { setShowAdminLogin(false); setAdminPasswordInput(''); setLoginError(''); setShowLandingPage(true); }}>
            <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-yellow-100 p-2 rounded-full"><Lock size={24} className="text-yellow-600" /></div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">Admin Login</h2>
                  <p className="text-gray-500 text-xs">VP Honda — Full Access</p>
                </div>
              </div>
              <div className="relative mb-3">
                <input type={showPassword ? 'text' : 'password'} value={adminPasswordInput}
                  onChange={e => { setAdminPasswordInput(e.target.value); setLoginError(''); }}
                  onKeyDown={e => e.key === 'Enter' && handleAdminLogin()}
                  placeholder="Admin पासवर्ड डालें"
                  className="w-full border-2 border-red-300 rounded-lg px-4 py-3 pr-12 text-gray-800 focus:outline-none focus:border-red-500 text-base" autoFocus />
                <button onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {loginError && <p className="text-red-500 text-sm mb-3 font-medium">{loginError}</p>}
              <div className="flex gap-3">
                <button onClick={handleAdminLogin} className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-lg">Login</button>
                <button onClick={() => { setShowAdminLogin(false); setAdminPasswordInput(''); setLoginError(''); setShowLandingPage(true); }} className="flex-1 bg-gray-200 text-gray-700 font-bold py-3 rounded-lg">Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* ===== STAFF LOGIN MODAL ===== */}
        {showStaffLogin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={() => { setShowStaffLogin(false); setStaffLoginPin(''); setStaffLoginError(''); }}>
            <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-blue-100 p-2 rounded-full"><Users size={24} className="text-blue-600" /></div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">Staff Login</h2>
                  <p className="text-gray-500 text-xs">सिर्फ अपना account दिखेगा</p>
                </div>
              </div>

              {/* Name Selection */}
              <div className="mb-3">
                <label className="text-gray-600 text-sm font-semibold mb-1.5 block">👤 अपना नाम चुनें:</label>
                <select
                  value={staffLoginSelectedId}
                  onChange={e => { setStaffLoginSelectedId(e.target.value); setStaffLoginError(''); }}
                  className="w-full border-2 border-blue-200 rounded-lg px-4 py-3 text-gray-800 focus:outline-none focus:border-blue-500 text-base bg-white"
                >
                  <option value="">-- नाम चुनें --</option>
                  {staffList.map(s => <option key={s.id} value={s.id}>{s.name} ({s.position})</option>)}
                </select>
              </div>

              {/* PIN */}
              <div className="mb-3">
                <label className="text-gray-600 text-sm font-semibold mb-1.5 block">🔐 अपना password डालें:</label>
                <div className="relative">
                  <input
                    type={showStaffPin ? 'text' : 'password'}
                    value={staffLoginPin}
                    onChange={e => { setStaffLoginPin(e.target.value); setStaffLoginError(''); }}
                    onKeyDown={e => e.key === 'Enter' && handleStaffLogin()}
                    placeholder="Password (या पुराना PIN)"
                    className="w-full border-2 border-blue-200 rounded-lg px-4 py-3 pr-12 text-gray-800 focus:outline-none focus:border-blue-500 text-base"
                    maxLength="72"
                  />
                  <button onClick={() => setShowStaffPin(!showStaffPin)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                    {showStaffPin ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
                <p className="text-gray-500 text-xs mt-1">वही password जिससे ऐप में login करते हैं</p>
              </div>

              {staffLoginError && <p className="text-red-500 text-sm mb-3 font-medium">{staffLoginError}</p>}

              <div className="flex gap-3">
                <button onClick={handleStaffLogin} className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 rounded-lg">Login</button>
                <button onClick={() => { setShowStaffLogin(false); setStaffLoginPin(''); setStaffLoginError(''); }} className="flex-1 bg-gray-200 text-gray-700 font-bold py-3 rounded-lg">Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* ===== TOP BAR ===== */}
        <div className="flex flex-wrap justify-between items-center gap-2" style={{ marginRight: 56 }}>
          <div>
            <h1 className="text-2xl font-bold text-white">👥 स्टाफ़ और हाज़िरी</h1>
            <p className="text-slate-400 text-sm">VP Honda · Bhopal</p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            {/* Admin controls */}
            {isAdmin ? (
              <div className="flex items-center gap-2">
                <span className="bg-yellow-700 text-yellow-200 text-xs px-3 py-1.5 rounded-full font-bold flex items-center gap-1"><Shield size={14} /> Admin</span>
                <Button onClick={handleAdminLogout} className="bg-red-700 hover:bg-red-600 text-white text-sm px-3 py-2 flex items-center gap-1"><Unlock size={14} /> Logout</Button>
              </div>
            ) : loggedInStaff ? (
              <div className="flex items-center gap-2">
                <span className="bg-blue-700 text-blue-200 text-xs px-3 py-1.5 rounded-full font-bold flex items-center gap-1">
                  <Users size={14} /> {loggedInStaff.name}
                </span>
                <Button onClick={handleStaffLogout} className="bg-red-700 hover:bg-red-600 text-white text-sm px-3 py-2 flex items-center gap-1"><Unlock size={14} /> Logout</Button>
              </div>
            ) : null}

            {/* Admin action buttons */}
            {isAdmin && (
              <>
                <Button onClick={() => setShowAddForm(true)} className="bg-green-600 hover:bg-green-700 text-white font-bold text-sm px-3 py-2"><Plus size={16} className="mr-1" />कर्मचारी</Button>
                <Button onClick={() => setShowIncentiveForm(true)} className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm px-3 py-2"><Star size={16} className="mr-1" />Incentive</Button>
                <Button onClick={() => setShowNotesForm(true)} className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm px-3 py-2"><Lightbulb size={16} className="mr-1" />नोट</Button>
              </>
            )}
            {/* मालिक के सैलरी, छुट्टी और हाज़िरी के बटन ठीक नीचे (OwnerQuickLinks), यहाँ दोहराए नहीं */}
            {!isAdmin && <Button onClick={() => setShowPaySlipModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-3 py-2"><FileText size={16} className="mr-1" />मेरी पर्ची</Button>}
            {!isAdmin && <Button onClick={() => navigateTo('/leave')} className="bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm px-3 py-2">🌴 छुट्टी</Button>}
          </div>
        </div>

        {isAdmin && <OwnerQuickLinks staffCount={staffList.length} />}

        {/* Status bar */}
        {loggedInStaff && !isAdmin && (
          <div className="bg-blue-900/40 border border-blue-600 rounded-lg px-4 py-2 flex items-center gap-2 text-blue-300 text-sm">
            <Users size={15} />
            <span>नमस्ते <b>{loggedInStaff.name}</b>! आप सिर्फ अपना account देख सकते हैं।</span>
          </div>
        )}
        {!isAdmin && !loggedInStaff && !showLandingPage && (
          <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg px-4 py-2 flex items-center gap-2 text-yellow-300 text-sm">
            <Lock size={15} /><span><b>View Only</b> — बदलाव के लिए Admin Login करें।</span>
          </div>
        )}

        {/* REMINDERS */}
        {reminders.length > 0 && (
          <Card className="bg-gradient-to-r from-blue-900 to-purple-900 border-blue-600">
            <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-blue-300 flex items-center gap-2 text-base"><Bell size={20} /> 🔔 आज की जानकारी</CardTitle></CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {reminders.map((r, i) => (
                  <div key={i} className={`p-3 rounded-lg flex items-center gap-2 text-sm ${r.type === 'absent' ? 'bg-red-900/40 border border-red-500' : r.type === 'completed' ? 'bg-green-900/40 border border-green-500' : 'bg-blue-900/40 border border-blue-500'}`}>
                    <span>{r.type === 'leave' ? '🌴' : r.type === 'absent' ? '❌' : r.type === 'completed' ? '✅' : '⏱️'}</span>
                    <p className="text-white font-semibold text-xs">{r.message}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* RULES */}
        <Card className="bg-gradient-to-r from-yellow-900 to-orange-900 border-2 border-yellow-500">
          <CardHeader className="pb-2 pt-3 px-4 cursor-pointer" onClick={() => setShowRules(!showRules)}>
            <div className="flex justify-between items-center">
              <CardTitle className="text-yellow-300 text-base flex items-center gap-2"><AlertCircle size={20} className="animate-pulse" /> ⚠️ Salary नियम</CardTitle>
              {showRules ? <ChevronUp size={18} className="text-yellow-300" /> : <ChevronDown size={18} className="text-yellow-300" />}
            </div>
          </CardHeader>
          {showRules && (
            <CardContent className="px-4 pb-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {[['🌴',`बिना मंज़ूरी छुट्टी = उस दिन का वेतन + ₹${shopSettings?.leavePenalty ?? 50}।`],['⏰','10:30–7:00 PM। लेट = ₹50/दिन।'],['📅','रविवार off। 5+ absent = रविवार भी कटेगा।'],['🗓️','8-10 दिन absent = 15 दिन fixed कटौती।'],['⚡','5+ बार लेट = 1 दिन extra।'],['🎯','Target miss = Incentive बंद।'],['📵','मोबाइल = ₹100 जुर्माना।'],['👔','Uniform/ID = ₹50 जुर्माना।'],['⚖️','दुर्व्यवहार = बर्खास्तगी।']].map(([icon, text], i) => (
                  <div key={i} className="bg-yellow-900/40 border border-yellow-700 rounded-lg p-2">
                    <span className="text-yellow-300">{icon} </span><span className="text-yellow-100">{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>

        {/* 📍 SHOP LOCATION STATUS (GPS-based attendance) */}
        <ShopLocationBanner
          isAdmin={isAdmin}
          shopSettings={shopSettings}
          onUpdate={(newSettings) => setShopSettings(newSettings)}
        />


        {/* ADD STAFF */}
        {showAddForm && isAdmin && (
          <Card className="bg-slate-800 border-green-600 border-2">
            <CardHeader className="bg-green-900/50 py-3 px-4"><CardTitle className="text-white text-base">➕ नया कर्मचारी</CardTitle></CardHeader>
            <CardContent className="pt-4">
              <StaffFormFields data={newStaff} setData={setNewStaff} />
              <div className="flex gap-3 mt-4">
                <Button onClick={handleAddStaff} className="bg-green-600 hover:bg-green-700 text-white font-bold">➕ जोड़ें</Button>
                <Button onClick={() => setShowAddForm(false)} className="bg-gray-600 hover:bg-gray-700 text-white">✖️ रद्द</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* EDIT STAFF */}
        {editingStaff && isAdmin && (
          <Card className="bg-slate-800 border-blue-500 border-2">
            <CardHeader className="bg-blue-900/50 py-3 px-4"><CardTitle className="text-white text-base">✏️ संपादित — {editForm.name}</CardTitle></CardHeader>
            <CardContent className="pt-4">
              <StaffFormFields data={editForm} setData={setEditForm} />
              <div className="flex gap-3 mt-4">
                <Button onClick={handleEditSave} className="bg-blue-600 hover:bg-blue-700 text-white font-bold">💾 सहेजें</Button>
                <Button onClick={() => { setEditingStaff(null); setEditForm({}); }} className="bg-gray-600 hover:bg-gray-700 text-white">✖️ रद्द</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* INCENTIVE FORM */}
        {showIncentiveForm && isAdmin && (
          <Card className="bg-slate-800 border-amber-500 border-2">
            <CardHeader className="bg-amber-900/50 py-3 px-4"><CardTitle className="text-amber-300 text-base">⭐ Incentive / Insurance / Bonus</CardTitle></CardHeader>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div><label className="text-slate-400 text-xs mb-1 block">कर्मचारी</label>
                  <select value={selectedStaffForIncentive || ''} onChange={e => setSelectedStaffForIncentive(e.target.value)} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                    <option value="">-- चुनें --</option>{staffList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select></div>
                <div><label className="text-slate-400 text-xs mb-1 block">प्रकार</label>
                  <select value={incentiveEntry.type} onChange={e => setIncentiveEntry({ ...incentiveEntry, type: e.target.value })} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                    <option value="incentive">⭐ Incentive (जुड़ेगा)</option>
                    <option value="bonus">🎁 Bonus (जुड़ेगा)</option>
                    <option value="insurance">🛡️ Insurance (कटेगा)</option>
                  </select></div>
                <div><label className="text-slate-400 text-xs mb-1 block">राशि (₹)</label>
                  <Input type="number" placeholder="राशि" value={incentiveEntry.amount} onChange={e => setIncentiveEntry({ ...incentiveEntry, amount: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
                <div><label className="text-slate-400 text-xs mb-1 block">कारण</label>
                  <Input placeholder="कारण" value={incentiveEntry.reason} onChange={e => setIncentiveEntry({ ...incentiveEntry, reason: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
                <div><label className="text-slate-400 text-xs mb-1 block">महीना</label>
                  <select value={incentiveEntry.month} onChange={e => setIncentiveEntry({ ...incentiveEntry, month: parseInt(e.target.value) })} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                    {MONTHS.map((mo, i) => <option key={i} value={i + 1}>{mo}</option>)}
                  </select></div>
                <div><label className="text-slate-400 text-xs mb-1 block">साल</label>
                  <select value={incentiveEntry.year} onChange={e => setIncentiveEntry({ ...incentiveEntry, year: parseInt(e.target.value) })} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                    {[1, 0, -1, -2].map(k => new Date().getFullYear() + k).map(y => <option key={y} value={y}>{y}</option>)}
                  </select></div>
              </div>
              <div className="flex gap-3 mt-4">
                <Button onClick={handleAddIncentive} className="bg-amber-600 hover:bg-amber-700 text-white font-bold">✅ जोड़ें</Button>
                <Button onClick={() => setShowIncentiveForm(false)} className="bg-gray-600 hover:bg-gray-700 text-white">✖️ रद्द</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* NOTES FORM */}
        {showNotesForm && isAdmin && (
          <Card className="bg-slate-800 border-slate-700">
            <CardHeader className="bg-slate-700 py-3 px-4"><CardTitle className="text-white text-base">📝 नोट जोड़ें</CardTitle></CardHeader>
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select value={selectedStaffForNotes || ''} onChange={e => setSelectedStaffForNotes(e.target.value)} className="px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                  <option value="">कर्मचारी चुनें</option>{staffList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select value={highlightText} onChange={e => setHighlightText(e.target.value)} className="px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                  <option value="">प्रकार</option>
                  <option value="⭐ अच्छा प्रदर्शन">⭐ अच्छा प्रदर्शन</option>
                  <option value="⚠️ चेतावनी">⚠️ चेतावनी</option>
                  <option value="🎉 प्रशंसा">🎉 प्रशंसा</option>
                  <option value="🔴 गंभीर">🔴 गंभीर</option>
                  <option value="💬 नोट">💬 नोट</option>
                </select>
              </div>
              <textarea placeholder="नोट लिखें..." value={noteText} onChange={e => setNoteText(e.target.value)} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md mt-3 text-sm" rows="2" />
              <div className="flex gap-3 mt-3">
                <Button onClick={handleAddNote} className="bg-purple-600 hover:bg-purple-700 text-white font-bold">✅ जोड़ें</Button>
                <Button onClick={() => { setShowNotesForm(false); setNoteText(''); setHighlightText(''); }} className="bg-gray-600 hover:bg-gray-700 text-white">✖️ रद्द</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STAFF CARDS */}
        {staffList.length === 0 ? (
          <Card className="bg-slate-800 border-slate-700">
            <CardContent className="text-center py-12">
              <Users size={48} className="text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400">कोई कर्मचारी नहीं। Admin Login करके जोड़ें।</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {staffList
              // If staff is logged in, show ONLY their card; admin sees all
              .filter(s => isAdmin || !loggedInStaff || s.id === loggedInStaff.id)
              .map((staff) => {
              const details = calculateSalaryDetails(staff.id);
              const attendance = attendanceRecords[staff.id] || [];
              const todayStr = istToday();
              const todayAtt = attendance.find(a => a.date === todayStr);
              const staffNotes = manualNotes[staff.id] || [];
              const isExpanded = expandedStaff.has(staff.id);

              return (
                <Card key={staff.id} className="bg-slate-800 border-slate-700 shadow-lg overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-700 to-blue-800 px-4 py-3 cursor-pointer select-none" onClick={() => toggleExpand(staff.id)}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-white font-bold text-base">{staff.name}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${todayAtt ? 'bg-green-500 text-white' : 'bg-red-500 text-white'}`}>
                            {todayAtt ? '✓ उपस्थित' : '✗ absent'}
                          </span>
                          {details.lateDays > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-orange-500 text-white font-bold">⚡{details.lateDays}×लेट</span>}
                          {details.totalIncentive > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500 text-black font-bold">⭐₹{details.totalIncentive.toLocaleString('en-IN')}</span>}
                          {/* ⭐ Link status with Salary Management */}
                          {details.linkedEntityName ? (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500 text-white font-bold" title={`Linked to ${details.linkedEntityName} in Salary Mgmt`}>🔗 LINKED</span>
                          ) : (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-gray-500 text-white font-bold" title="Not linked to Salary Management entity">⚠ UNLINKED</span>
                          )}
                        </div>
                        <p className="text-blue-200 text-xs mt-0.5">{staff.position} • {staff.phone}</p>
                        {isAdmin && logins[staff.id] && <p className="text-blue-100 text-xs mt-0.5">🔐 {logins[staff.id].username} · {LOGIN_STATE[logins[staff.id].state]}{logins[staff.id].mail === false && <b className="text-yellow-300"> · ⚠️ ईमेल भरें (login का OTP इसी पर आता है)</b>}</p>}
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <div className="hidden sm:flex gap-4 text-xs text-center">
                          <div><p className="text-green-300 font-bold">{details.presentDays || 0}</p><p className="text-blue-300">उपस्थित</p></div>
                          <div><p className="text-red-300 font-bold">{details.absentDays || 0}</p><p className="text-blue-300">absent</p></div>
                          <div><p className="text-yellow-300 font-bold">₹{parseFloat(details.netSalary || 0).toLocaleString('en-IN')}</p><p className="text-blue-300">इस महीने बनेगा</p></div>
                          <div><p className={`font-bold ${parseFloat(details.balance) > 0 ? 'text-orange-300' : 'text-green-300'}`}>₹{Math.abs(parseFloat(details.balance || 0)).toLocaleString('en-IN')}</p><p className="text-blue-300">{details.balance > 0 ? `${fmtD(details.balanceTo)} तक देना` : details.balance < 0 ? 'ज़्यादा दिया' : 'क्लियर'}</p></div>
                        </div>
                        {isAdmin && (
                          <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                            <Button onClick={() => handleResetPIN(staff)} className="bg-amber-600 hover:bg-amber-500 h-8 px-2 text-xs" title="नया login password">🔑</Button>
                            <Button onClick={() => handleEditOpen(staff)} className="bg-cyan-600 hover:bg-cyan-500 h-8 w-8 p-0"><Edit size={14} /></Button>
                            <Button onClick={() => handleDeleteStaff(staff.id)} className="bg-red-600 hover:bg-red-700 h-8 w-8 p-0"><Trash2 size={14} /></Button>
                          </div>
                        )}
                        {isExpanded ? <ChevronUp size={18} className="text-white" /> : <ChevronDown size={18} className="text-white" />}
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <CardContent className="pt-4 pb-4">
                      {/* Info bar */}
                      <div className="bg-slate-700/50 rounded-lg p-3 mb-4 text-xs text-slate-300 grid grid-cols-2 md:grid-cols-4 gap-2">
                        {staff.father && <div><span className="text-slate-500">पिता: </span>{staff.father}</div>}
                        {staff.joinDate && <div><span className="text-slate-500">Join: </span>{new Date(staff.joinDate).toLocaleDateString('en-IN')}</div>}
                        {staff.aadharNo && <div><span className="text-slate-500">Aadhar: </span>{staff.aadharNo}</div>}
                        {staff.panNo && <div><span className="text-slate-500">PAN: </span>{staff.panNo}</div>}
                        {staff.bankAccount && <div><span className="text-slate-500">A/C: </span><span className="text-cyan-400">{staff.bankAccount}</span></div>}
                        {staff.ifscCode && <div><span className="text-slate-500">IFSC: </span><span className="text-cyan-400">{staff.ifscCode}</span></div>}
                        {staff.bankName && <div><span className="text-slate-500">Bank: </span>{staff.bankName}</div>}
                        {staff.bankBranch && <div><span className="text-slate-500">Branch: </span>{staff.bankBranch}</div>}
                        {staff.upiId && <div><span className="text-slate-500">UPI: </span><span className="text-green-400">{staff.upiId}</span></div>}
                      </div>

                      {/* ✅ Emergency Contact */}
                      {staff.emergencyName && (
                        <div className="bg-amber-900/20 border border-amber-700 rounded-lg p-3 mb-3 text-xs">
                          <p className="text-amber-400 font-bold mb-1">🆘 Emergency Contact</p>
                          <div className="text-slate-300">{staff.emergencyName} ({staff.emergencyRelation||'—'})</div>
                          <div className="text-amber-300 font-bold">{staff.emergencyPhone}</div>
                        </div>
                      )}

                      {/* 🆕 वेतन, ढाँचा, पर्ची, Form 16 — एक ही जगह: सैलरी खाता */}
                      {isAdmin && (
                        <button onClick={() => navigateTo(`/salary-management?staff=${encodeURIComponent(staff.name)}`)}
                          className="w-full bg-green-900/30 border border-green-700 rounded-lg p-2.5 mb-3 text-left text-xs">
                          <span className="text-green-400 font-bold text-sm">💵 वेतन ₹{(staff.monthlySalary||0).toLocaleString('en-IN')}/mo</span>
                          <span className="text-slate-300"> · ढाँचा, पर्ची, Form 16 — सैलरी खाते में →</span>
                        </button>
                      )}

                      {staffNotes.length > 0 && (
                        <div className="bg-purple-900/20 border border-purple-700 rounded-lg p-3 mb-4">
                          <p className="text-purple-300 font-bold text-sm mb-2">📌 नोट्स:</p>
                          {staffNotes.slice(-3).reverse().map(note => (
                            <div key={note.id} className="bg-slate-700 px-3 py-2 rounded text-sm mb-1">
                              <span className="font-bold text-white">{note.type} </span>
                              <span className="text-slate-300">{note.text}</span>
                              <span className="text-xs text-slate-500 ml-2">{new Date(note.date).toLocaleDateString('en-IN')}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="bg-slate-700 p-4 rounded-lg">
                          <p className="text-slate-300 text-xs font-bold mb-3">📅 आज की स्थिति</p>
                          {todayAtt ? (
                            <div className="space-y-2">
                              <p className="text-green-400 font-bold">✅ उपस्थित</p>
                              <div className="flex items-center gap-2 bg-green-900/30 rounded px-3 py-2">
                                <LogIn size={14} className="text-green-400" />
                                <span className="text-green-300 text-sm font-bold">Check-in: {todayAtt.checkInTime}</span>
                                {todayAtt.location?.distance != null && (
                                  <span className="text-emerald-400 text-xs ml-auto">📍 {todayAtt.location.distance}m</span>
                                )}
                              </div>
                              {todayAtt.checkOutTime ? (
                                <div className="flex items-center gap-2 bg-red-900/30 rounded px-3 py-2">
                                  <LogOut size={14} className="text-red-400" />
                                  <span className="text-red-300 text-sm font-bold">Check-out: {todayAtt.checkOutTime}</span>
                                </div>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => handleMarkAttendance(staff.id, 'check-out')}
                                  disabled={checkInLoading === staff.id}
                                  className="w-full bg-red-600 hover:bg-red-700 text-white text-sm font-bold py-2"
                                >
                                  {checkInLoading === staff.id ? (
                                    <>⏳ GPS verify कर रहे हैं...</>
                                  ) : (
                                    <><LogOut size={16} className="mr-2" /> 🔴 Check-out करें <MapPin size={12} className="ml-1" /></>
                                  )}
                                </Button>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <p className="text-red-400 font-bold mb-2">❌ Check-in नहीं हुई</p>
                              <Button
                                onClick={() => handleMarkAttendance(staff.id, 'check-in')}
                                disabled={checkInLoading === staff.id || !shopSettings?.shopLat}
                                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 text-sm disabled:opacity-50"
                              >
                                {checkInLoading === staff.id ? (
                                  <>⏳ GPS verify कर रहे हैं...</>
                                ) : !shopSettings?.shopLat ? (
                                  <>⚠️ Admin को पहले shop location set करनी होगी</>
                                ) : (
                                  <><LogIn size={16} className="mr-2" /> 🟢 Check-in करें <MapPin size={12} className="ml-1" /></>
                                )}
                              </Button>
                              {shopSettings?.shopLat && (
                                <p className="text-emerald-400 text-xs text-center">
                                  📍 GPS verify होगा · {shopSettings.allowedRadius}m radius
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="bg-slate-700 p-4 rounded-lg">
                          <p className="text-slate-300 text-xs font-bold mb-3">📊 इस महीने</p>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="bg-green-900/30 rounded p-2 text-center"><p className="text-green-400 font-bold text-lg">{details.presentDays || 0}</p><p className="text-slate-400 text-xs">उपस्थित</p></div>
                            <div className="bg-red-900/30 rounded p-2 text-center"><p className="text-red-400 font-bold text-lg">{details.absentDays || 0}</p><p className="text-slate-400 text-xs">अनुपस्थित</p></div>
                            <div className="bg-yellow-900/30 rounded p-2 text-center"><p className="text-yellow-400 font-bold text-lg">{details.sundays || 0}</p><p className="text-slate-400 text-xs">रविवार</p></div>
                            <div className="bg-orange-900/30 rounded p-2 text-center"><p className="text-orange-400 font-bold text-lg">{details.lateDays || 0}</p><p className="text-slate-400 text-xs">लेट</p></div>
                          </div>
                        </div>
                      </div>

                      {/* Salary */}
                      <div className="bg-gradient-to-r from-purple-900/30 to-pink-900/30 p-4 rounded-lg mb-4 border border-purple-700">
                        <p className="text-white text-sm font-bold mb-3">💰 वेतन विवरण</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm mb-3">
                          <div className="bg-slate-700/50 p-2 rounded text-center"><p className="text-slate-400 text-xs">महीने का वेतन</p><p className="text-white font-bold">₹{details.monthlySalary?.toLocaleString('en-IN')}</p></div>
                          <div className="bg-red-900/30 p-2 rounded text-center"><p className="text-slate-400 text-xs">कटौती</p><p className="text-red-400 font-bold">₹{parseFloat(details.totalDeduction || 0).toLocaleString('en-IN')}</p></div>
                          <div className="bg-yellow-900/30 p-2 rounded text-center"><p className="text-slate-400 text-xs">Incentive</p><p className="text-yellow-400 font-bold">+₹{(details.totalIncentive || 0).toLocaleString('en-IN')}</p></div>
                          <div className="bg-green-900/30 p-2 rounded text-center"><p className="text-slate-400 text-xs">महीना पूरा होने पर बनेगा</p><p className="text-green-400 font-bold text-base">₹{parseFloat(details.netSalary || 0).toLocaleString('en-IN')}</p></div>
                        </div>
                        <div className="text-xs bg-slate-800/50 p-2 rounded space-y-0.5">
                          <p className="text-slate-300">📋 {details.deductionReason}</p>
                        </div>
                        {details.monthIncentives?.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {details.monthIncentives.map((inc, i) => (
                              <div key={i} className="flex justify-between text-xs bg-slate-700 px-3 py-1.5 rounded">
                                <span className="text-slate-300">{inc.type === 'incentive' ? '⭐' : inc.type === 'insurance' ? '🛡️' : '🎁'} {inc.reason}</span>
                                <span className={`font-bold ${inc.type === 'insurance' ? 'text-blue-400' : 'text-yellow-400'}`}>{inc.type === 'insurance' ? '-' : '+'}₹{parseFloat(inc.amount).toLocaleString('en-IN')}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Payment — Admin only */}
                      {isAdmin && (
                      <div className="bg-slate-700 p-4 rounded-lg mb-4">
                        <div className="flex justify-between items-center mb-3">
                          <p className="text-white font-bold text-sm">💳 भुगतान</p>
                          <Button size="sm" onClick={() => { setSelectedStaffForPayment(staff.id); setShowPaymentForm(true); }} className="bg-blue-600 hover:bg-blue-700 text-xs"><Plus size={14} className="mr-1" />भुगतान जोड़ें</Button>
                        </div>
                        <div className="grid grid-cols-3 gap-3 text-sm">
                          <div><p className="text-slate-400 text-xs">इस महीने दिया</p><p className="text-green-400 font-bold">{rs(details.totalPayments)}</p></div>
                          <div><p className="text-slate-400 text-xs">{fmtD(details.balanceTo)} तक {details.balance >= 0 ? 'देना' : 'ज़्यादा दिया'}</p><p className={`font-bold ${details.balance > 0 ? 'text-orange-400' : 'text-green-400'}`}>{rs(Math.abs(details.balance || 0))}</p></div>
                          <div><p className="text-slate-400 text-xs">{fmtD(details.monthTo)} तक {details.monthEndDue >= 0 ? 'देना' : 'ज़्यादा दिया'}</p><p className={`font-bold ${details.monthEndDue > 0 ? 'text-orange-400' : 'text-green-400'}`}>{rs(Math.abs(details.monthEndDue || 0))}</p></div>
                        </div>
                        {details.payments?.length > 0 && (
                          <div className="mt-3 space-y-1">
                            {details.payments.slice(-3).map((p, i) => (
                              <div key={i} className="flex justify-between text-xs bg-slate-600 px-3 py-1 rounded">
                                <span className="text-slate-300">{p.description}</span>
                                <span className="text-green-400 font-bold">₹{p.amount.toLocaleString('en-IN')}</span>
                                <span className="text-slate-400">{new Date(p.date).toLocaleDateString('en-IN')}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      )}

                      {/* Attendance History */}
                      <div className="bg-slate-700 p-4 rounded-lg">
                        <p className="text-white font-bold text-sm mb-3">📅 इस महीने की attendance</p>
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {attendance.filter(a => { const d = new Date(a.date); return d.getMonth() === currentMonth && d.getFullYear() === currentYear; }).reverse().map((rec, i) => (
                            <div key={i} className="flex justify-between items-center px-3 py-1.5 bg-slate-600 rounded text-xs">
                              <span className="text-slate-300">{new Date(rec.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', weekday: 'short' })}</span>
                              <div className="flex gap-3">
                                {rec.checkInTime && <span className="text-green-400">🟢 {rec.checkInTime}</span>}
                                {rec.checkOutTime && <span className="text-red-400">🔴 {rec.checkOutTime}</span>}
                              </div>
                            </div>
                          ))}
                          {attendance.filter(a => { const d = new Date(a.date); return d.getMonth() === currentMonth && d.getFullYear() === currentYear; }).length === 0 && (
                            <p className="text-slate-400 text-center py-3 text-xs">कोई रिकॉर्ड नहीं</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {/* PAYMENT MODAL */}
        {showPaymentForm && isAdmin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setShowPaymentForm(false)}>
            <Card className="bg-slate-800 border-slate-700 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
              <CardHeader className="bg-slate-700 py-3 px-4">
                <div className="flex justify-between">
                  <CardTitle className="text-white text-base">💳 भुगतान</CardTitle>
                  <Button size="sm" onClick={() => setShowPaymentForm(false)} className="bg-red-600 h-7 w-7 p-0">✖</Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div><label className="text-slate-300 text-xs mb-1 block">कर्मचारी</label>
                  <select value={selectedStaffForPayment || ''} onChange={e => setSelectedStaffForPayment(e.target.value)} className="w-full px-3 py-2 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                    <option value="">चुनें</option>{staffList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select></div>
                <div><label className="text-slate-300 text-xs mb-1 block">राशि (₹)</label>
                  <Input type="number" value={paymentEntry.amount || ''} onChange={e => setPaymentEntry({ ...paymentEntry, amount: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
                <div><label className="text-slate-300 text-xs mb-1 block">विवरण</label>
                  <Input value={paymentEntry.description} onChange={e => setPaymentEntry({ ...paymentEntry, description: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
                <div><label className="text-slate-300 text-xs mb-1 block">दिनांक</label>
                  <Input type="date" value={paymentEntry.date} onChange={e => setPaymentEntry({ ...paymentEntry, date: e.target.value })} className="bg-slate-700 text-white border-slate-600" /></div>
                <div className="flex gap-2">
                  <Button onClick={handleAddPayment} className="flex-1 bg-green-600 hover:bg-green-700 font-bold">✅ जोड़ें</Button>
                  <Button onClick={() => setShowPaymentForm(false)} className="flex-1 bg-gray-600">✖️ रद्द</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 🧾 स्टाफ़ की अपनी पर्ची — मालिक वाली ही पर्ची, सिर्फ़ अपने नाम की (मालिक के लिए बटन सीधे सैलरी पेज पर जाता है) */}
        {showPaySlipModal && (() => {
          const me = loggedInStaff && staffList.find(x => String(x.id) === String(loggedInStaff.id));
          const L = me && ledgers[me.id];
          const list = L ? [...L.months].filter(m => !m.notStarted).reverse() : [];
          const m = list.find(x => x.mk === slipMonth) || list.find(x => !x.running) || list[0];
          const fyOf = mk => (Number(mk.slice(5, 7)) >= 4 ? Number(mk.slice(0, 4)) : Number(mk.slice(0, 4)) - 1);
          const years = [...new Set(list.map(x => fyOf(x.mk)))];
          return (
            <div ref={slipBox}>
            <Card className="bg-slate-800 border-slate-700 mb-4">
              <CardHeader className="bg-gradient-to-r from-blue-600 to-blue-700 py-3 px-4">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-white text-base">🧾 मेरी सैलरी पर्ची</CardTitle>
                  <Button size="sm" onClick={() => setShowPaySlipModal(false)} className="bg-red-600 h-7 w-7 p-0" aria-label="बंद करें">✖</Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                {!m ? <p className="text-slate-300 text-sm">{me ? 'अभी कोई महीना नहीं है।' : 'पहले अपने नाम और PIN से login करें।'}</p> : <>
                  <label className="text-slate-300 text-xs font-bold block">महीना चुनें
                    <select value={m.mk} onChange={e => setSlipMonth(e.target.value)} className="w-full mt-1 px-3 py-2.5 bg-slate-700 text-white border border-slate-600 rounded-md text-sm">
                      {list.map(x => <option key={x.mk} value={x.mk}>{fmtRange(x)}{x.running ? ' (चालू)' : ''}</option>)}
                    </select>
                  </label>
                  <div className="bg-slate-700 rounded-lg p-3 text-sm text-slate-200 space-y-1">
                    <p className="flex justify-between"><span>आए / छुट्टी / देर</span><b>{m.days.some(d => d.a) ? `${m.present} / ${m.autoAbsent} / ${m.late}` : 'हाज़िरी दर्ज नहीं'}</b></p>
                    <p className="flex justify-between"><span>इस महीने बना</span><b>{rs(m.earned)}</b></p>
                    <p className="flex justify-between"><span>इस महीने मिला</span><b>{rs(m.paid)}</b></p>
                    <p className="flex justify-between border-t border-slate-600 pt-1"><span>{fmtFull(L.totals.todayTo)} तक {L.totals.netToday >= 0 ? 'बाक़ी' : 'ज़्यादा मिला'}</span><b>{rs(Math.abs(L.totals.netToday))}</b></p>
                  </div>
                  <Button onClick={() => printSlip(L, m, me)} className="w-full bg-green-600 hover:bg-green-700 font-bold">🖨️ {fmtMonth(m.mk)} की पर्ची (PDF)</Button>
                  <div className="flex gap-2 flex-wrap">
                    {years.map(y => <Button key={y} onClick={() => printForm16(L, me, y)} className="flex-1 bg-blue-600 hover:bg-blue-700 font-bold text-sm">📄 {y >= 2026 ? 'Form 130' : 'Form 16'} · {y}-{String(y + 1).slice(2)}</Button>)}
                  </div>
                  <p className="text-slate-400 text-xs">नई खिड़की खुलेगी → "🖨️ प्रिंट / PDF" → "Save as PDF"।</p>
                </>}
              </CardContent>
            </Card>
            </div>
          );
        })()}

        {/* ══════════════════════════════════════════════════════════════════
            ⚡ NEW: Penalty, Incentive & Leaderboard Module
        ══════════════════════════════════════════════════════════════════ */}
        {isAdmin && <StaffModulesPanel staffList={staffList}/>}

        <div className="text-center text-slate-600 text-xs pt-4 border-t border-slate-700">
          VP Honda Staff System © 2026 · Bhopal
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 🆕 मालिक के दो मुख्य रास्ते — हाज़िरी डैशबोर्ड और सैलरी खाता (पुराना Auto-Link banner हटा)
// ════════════════════════════════════════════════════════════════════════════
function OwnerQuickLinks({ staffCount }) {
  const navigate = useNavigate();
  const b = (bg) => ({ background: bg, color: '#fff', border: 'none', borderRadius: 12, padding: '12px 10px', fontWeight: 800, fontSize: 14, cursor: 'pointer', flex: 1, minWidth: 140, textAlign: 'left', lineHeight: 1.3 });
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <button onClick={() => navigate('/attendance-dashboard')} style={b('linear-gradient(135deg,#1e1b4b,#4338ca)')}>
        📊 हाज़िरी डैशबोर्ड<div style={{ fontSize: 11.5, fontWeight: 500, opacity: .85 }}>आज कौन आया · रजिस्टर · PDF</div>
      </button>
      <button onClick={() => navigate('/salary-management')} style={b('linear-gradient(135deg,#065f46,#16a34a)')}>
        💵 सैलरी खाता<div style={{ fontSize: 11.5, fontWeight: 500, opacity: .85 }}>{staffCount} कर्मचारी · हाज़िरी से जुड़ा</div>
      </button>
      <button onClick={() => navigate('/leave')} style={b('linear-gradient(135deg,#134e4a,#0f766e)')}>
        🌴 छुट्टी<div style={{ fontSize: 11.5, fontWeight: 500, opacity: .85 }}>आवेदन · मंज़ूरी · रिकॉर्ड</div>
      </button>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📍 SHOP LOCATION BANNER COMPONENT
// Shows location status + allows admin to set/update shop GPS coordinates
// ════════════════════════════════════════════════════════════════════════════
function ShopLocationBanner({ isAdmin, shopSettings, onUpdate }) {
  const [showSettings, setShowSettings] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [saving, setSaving] = useState(false);

  // Next month 1st date helper (for rules activation default)
  const nextMonth1st = () => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    d.setDate(1);
    return d.toISOString().split('T')[0];
  };

  const [form, setForm] = useState({
    shopLat: shopSettings?.shopLat || '',
    shopLng: shopSettings?.shopLng || '',
    allowedRadius: shopSettings?.allowedRadius || 100,
    workStartTime: shopSettings?.workStartTime || '09:00',
    lateAfter: shopSettings?.lateAfter || '09:30',
    workEndTime: shopSettings?.workEndTime || '19:00',
    latePenalty: shopSettings?.latePenalty || 50,
    attendanceRulesStartDate: shopSettings?.attendanceRulesStartDate || '',
  });

  useEffect(() => {
    if (shopSettings) {
      setForm({
        shopLat: shopSettings.shopLat || '',
        shopLng: shopSettings.shopLng || '',
        allowedRadius: shopSettings.allowedRadius || 100,
        workStartTime: shopSettings.workStartTime || '09:00',
        lateAfter: shopSettings.lateAfter || '09:30',
        workEndTime: shopSettings.workEndTime || '19:00',
        latePenalty: shopSettings.latePenalty || 50,
        attendanceRulesStartDate: shopSettings.attendanceRulesStartDate || '',
      });
    }
  }, [shopSettings]);

  // 🆕 दुकान की location: 25 सेकंड तक readings लेकर औसत — एक बार की ग़लत reading सेव न हो
  const [capMsg, setCapMsg] = useState('');
  const captureMyLocation = async () => {
    setGettingLocation(true); setCapMsg('');
    try {
      const p = await getStableLocation({ maxMs: 25000, goodAcc: 12, minSamples: 6, onProgress: setCapMsg });
      setForm(prev => ({ ...prev, shopLat: p.lat.toFixed(6), shopLng: p.lng.toFixed(6) }));
      setCapMsg(`📍 ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)} · ±${p.accuracy}m ${accuracyHint(p.accuracy)} (${p.samples} readings) — अब "Save" दबाएँ`);
      if (p.accuracy > 30) alert(`⚠️ GPS अभी कमज़ोर है (±${p.accuracy}m)।\n\nशोरूम के बाहर/दरवाज़े पर खड़े होकर, फ़ोन में "Precise location" चालू करके दोबारा दबाएँ — तभी location सही सेव होगी।`);
    } catch (e) { setCapMsg(''); alert(e.message); }
    setGettingLocation(false);
  };

  const saveSettings = async () => {
    if (!form.shopLat || !form.shopLng) { alert('Lat/Lng जरूरी है'); return; }
    setSaving(true);
    try {
      const res = await fetch(api('/api/attendance/shop/settings'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopLat: parseFloat(form.shopLat),
          shopLng: parseFloat(form.shopLng),
          allowedRadius: parseInt(form.allowedRadius) || 100,
          workStartTime: form.workStartTime,
          lateAfter: form.lateAfter,
          workEndTime: form.workEndTime,
          latePenalty: parseInt(form.latePenalty) || 50,
          attendanceRulesStartDate: form.attendanceRulesStartDate || null,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        onUpdate(updated);
        alert('✅ Shop settings saved!');
        setShowSettings(false);
      } else { alert('❌ Save failed'); }
    } catch (err) { alert(err.message); }
    setSaving(false);
  };

  const isConfigured = shopSettings?.shopLat && shopSettings?.shopLng;
  const rulesActivated = !!shopSettings?.attendanceRulesStartDate;
  const rulesStartFormatted = shopSettings?.attendanceRulesStartDate
    ? new Date(shopSettings.attendanceRulesStartDate).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })
    : null;

  return (
    <div className="space-y-3">
      {/* ═══ GPS Location Banner ═══ */}
      <div className={`rounded-xl border-2 overflow-hidden transition-all ${isConfigured ? 'bg-gradient-to-r from-emerald-900/40 to-green-900/40 border-emerald-600' : 'bg-gradient-to-r from-red-900/40 to-orange-900/40 border-orange-500'}`}>
        <div className="px-4 py-3 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isConfigured ? 'bg-emerald-600' : 'bg-orange-600'}`}>
              <MapPin size={20} className="text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-bold ${isConfigured ? 'text-emerald-300' : 'text-orange-300'}`}>
                {isConfigured ? '📍 GPS वाली हाज़िरी चालू' : '⚠️ दुकान की जगह तय नहीं'}
              </p>
              <p className="text-slate-400 text-xs mt-0.5">
                {isConfigured
                  ? `कर्मचारी सिर्फ ${shopSettings.allowedRadius}m के अंदर check-in कर सकते हैं · ${shopSettings.shopLat?.toFixed(5)}, ${shopSettings.shopLng?.toFixed(5)}`
                  : 'मालिक दुकान पर खड़े होकर जगह तय करें, तभी कर्मचारी हाज़िरी लगा पाएँगे'}
              </p>
            </div>
          </div>
          {isAdmin && (
            <Button
              onClick={() => setShowSettings(!showSettings)}
              className={`${isConfigured ? 'bg-emerald-700 hover:bg-emerald-600' : 'bg-orange-600 hover:bg-orange-500'} text-white text-xs font-bold px-3 py-1.5 h-auto`}
            >
              {showSettings ? '✖️ बंद करें' : isConfigured ? '⚙️ Edit' : '📍 जगह तय करें'}
            </Button>
          )}
        </div>

        {showSettings && isAdmin && (
          <div className="border-t border-slate-700 p-4 bg-slate-900/60 space-y-4">
            <div className="bg-blue-900/30 border border-blue-700 rounded-lg p-3 text-xs text-blue-200">
              💡 <b>टिप:</b> शोरूम के दरवाज़े/बीच में खड़े होकर, फ़ोन में "Precise location" चालू करके button दबाएँ और 25 सेकंड फ़ोन स्थिर रखें। कई readings का औसत सेव होगा।
            </div>

            {/* Location Settings */}
            <div>
              <h4 className="text-white font-bold text-sm mb-3 flex items-center gap-2">📍 Shop Location</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2">
                  <Button onClick={captureMyLocation} disabled={gettingLocation}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5">
                    {gettingLocation ? '⏳ GPS ले रहे हैं... (25 सेकंड तक)' : '📍 Current Location Capture करें'}
                  </Button>
                  {capMsg && <p className="text-emerald-300 text-xs mt-1.5 font-semibold">{capMsg}</p>}
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Shop Latitude</label>
                  <Input type="number" step="any" value={form.shopLat} onChange={e => setForm({...form, shopLat: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" placeholder="23.2599" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Shop Longitude</label>
                  <Input type="number" step="any" value={form.shopLng} onChange={e => setForm({...form, shopLng: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" placeholder="77.4126" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Allowed Radius (meters)</label>
                  <Input type="number" value={form.allowedRadius} onChange={e => setForm({...form, allowedRadius: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" placeholder="100" />
                  <p className="text-slate-500 text-xs mt-1">कम से कम 100 मीटर · GPS की ±ग़लती (50m तक) की छूट अपने-आप मिलती है</p>
                </div>
              </div>
            </div>

            <div className="h-px bg-slate-700" />

            {/* Work Hours */}
            <div>
              <h4 className="text-white font-bold text-sm mb-3 flex items-center gap-2">⏰ Work Hours</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Work Start Time</label>
                  <Input type="time" value={form.workStartTime} onChange={e => setForm({...form, workStartTime: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Late After</label>
                  <Input type="time" value={form.lateAfter} onChange={e => setForm({...form, lateAfter: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Work End Time</label>
                  <Input type="time" value={form.workEndTime} onChange={e => setForm({...form, workEndTime: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Late Penalty (₹/day)</label>
                  <Input type="number" value={form.latePenalty} onChange={e => setForm({...form, latePenalty: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" />
                </div>
              </div>
            </div>

            <div className="h-px bg-slate-700" />

            {/* ⭐ NEW: Attendance Rules Activation */}
            <div>
              <h4 className="text-white font-bold text-sm mb-2 flex items-center gap-2">📅 Salary Rules Activation Date</h4>
              <div className="bg-yellow-900/20 border border-yellow-700/50 rounded-lg p-3 text-xs text-yellow-200 mb-3">
                <b>⚠️ जरूरी:</b> इस date से पहले के महीने <b>Grace Period</b> में होंगे — कोई salary deduction नहीं होगी।
                <br/>इस date से जो महीने शुरू होंगे उनमें पूरे नियम लागू होंगे।
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Rules लागू होने की date</label>
                  <Input type="date" value={form.attendanceRulesStartDate}
                    onChange={e => setForm({...form, attendanceRulesStartDate: e.target.value})}
                    className="bg-slate-700 text-white border-slate-600" />
                  <p className="text-slate-500 text-xs mt-1">Recommended: next month की 1 तारीख</p>
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={() => setForm({...form, attendanceRulesStartDate: nextMonth1st()})}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                  >
                    📅 Next Month से लागू करें
                  </Button>
                </div>
              </div>
              {form.attendanceRulesStartDate && (
                <div className="mt-2 bg-emerald-900/30 border border-emerald-700 rounded p-2 text-xs text-emerald-300">
                  ✅ {new Date(form.attendanceRulesStartDate).toLocaleDateString('en-IN', { day:'2-digit', month:'long', year:'numeric' })} से rules लागू होंगे
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <Button onClick={saveSettings} disabled={saving} className="bg-green-600 hover:bg-green-700 text-white font-bold flex-1">
                {saving ? '⏳ Saving...' : '💾 Save Settings'}
              </Button>
              <Button onClick={() => setShowSettings(false)} className="bg-gray-600 hover:bg-gray-700 text-white">
                Cancel
              </Button>
            </div>

            {form.shopLat && form.shopLng && (
              <div className="mt-2">
                <a
                  href={`https://www.google.com/maps?q=${form.shopLat},${form.shopLng}`}
                  target="_blank" rel="noopener noreferrer"
                  className="inline-block text-blue-400 text-xs underline"
                >
                  🗺️ Google Maps में देखें: {form.shopLat}, {form.shopLng}
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ═══ Salary Rules Status Banner ═══ */}
      <div className={`rounded-xl border-2 px-4 py-3 flex items-center justify-between flex-wrap gap-2 ${rulesActivated ? 'bg-gradient-to-r from-indigo-900/40 to-purple-900/40 border-indigo-600' : 'bg-gradient-to-r from-slate-800 to-slate-900 border-slate-600'}`}>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${rulesActivated ? 'bg-indigo-600' : 'bg-slate-600'}`}>
            <span className="text-xl">📅</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-bold ${rulesActivated ? 'text-indigo-300' : 'text-slate-300'}`}>
              {rulesActivated ? `📋 हाज़िरी से कटौती ${rulesStartFormatted} से चालू` : '🕊️ हाज़िरी से कटौती अभी चालू नहीं'}
            </p>
            <p className="text-slate-400 text-xs mt-0.5">
              {rulesActivated
                ? `इससे पहले के महीनों में कोई कटौती नहीं। रविवार की छुट्टी का वेतन मिलता है, न आने पर उस दिन का कटता है।`
                : 'ऊपर के डिब्बे में "Salary Rules Activation Date" भरें। तब तक किसी भी महीने में वेतन नहीं कटेगा।'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
// ════════════════════════════════════════════════════════════════════════════
// ⚡ StaffModulesPanel — Penalty, Incentive, Leaderboard
// ════════════════════════════════════════════════════════════════════════════
function StaffModulesPanel({ staffList }) {
  const [tab,       setTab]       = useState('penalty');
  const [penalties, setPenalties] = useState([]);
  const [incentives,setIncentives]= useState([]);
  const [loading,   setLoading]   = useState(false);
  const [pForm,     setPForm]     = useState({ staffName:'', category:'late_coming', amount:'', description:'', date:new Date().toISOString().split('T')[0] });
  const [iForm,     setIForm]     = useState({ staffName:'', category:'retail', amount:'', units:'1', perUnit:'', description:'', date:new Date().toISOString().split('T')[0] });
  const [saving,    setSaving]    = useState(false);
  const [month,     setMonth]     = useState(new Date().getMonth()+1);
  const [year,      setYear]      = useState(new Date().getFullYear());

  const API = (import.meta?.env?.VITE_API_URL) || 'https://vp-honda-backend.onrender.com';
  const fmtINR = (n) => '₹' + Number(n||0).toLocaleString('en-IN');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pr, ir] = await Promise.all([
        fetch(`${API}/api/staff-modules/penalties?month=${month}&year=${year}`).then(r=>r.ok?r.json():[]).catch(()=>[]),
        fetch(`${API}/api/staff-modules/incentives?month=${month}&year=${year}`).then(r=>r.ok?r.json():[]).catch(()=>[]),
      ]);
      setPenalties(Array.isArray(pr)?pr:[]);
      setIncentives(Array.isArray(ir)?ir:[]);
    } finally { setLoading(false); }
  }, [month, year, API]);

  useEffect(() => { load(); }, [load]);

  const savePenalty = async () => {
    if (!pForm.staffName || !pForm.amount) { alert('Staff + Amount ज़रूरी है'); return; }
    setSaving(true);
    try {
      await fetch(`${API}/api/staff-modules/penalties`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...pForm, amount:+pForm.amount}) });
      setPForm(p=>({...p, amount:'', description:''}));
      load();
    } finally { setSaving(false); }
  };

  const saveIncentive = async () => {
    if (!iForm.staffName || !iForm.amount) { alert('Staff + Amount ज़रूरी है'); return; }
    setSaving(true);
    try {
      await fetch(`${API}/api/staff-modules/incentives`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...iForm, amount:+iForm.amount, units:+iForm.units||1, perUnit:+iForm.perUnit||0}) });
      setIForm(i=>({...i, amount:'', description:'', units:'1', perUnit:''}));
      load();
    } finally { setSaving(false); }
  };

  const del = async (type, id) => {
    if (!confirm('Delete?')) return;
    await fetch(`${API}/api/staff-modules/${type}/${id}`, { method:'DELETE' });
    load();
  };

  // Leaderboard compute
  const leaderboard = useMemo(() => {
    const map = {};
    incentives.forEach(i => {
      if (!map[i.staffName]) map[i.staffName] = { name:i.staffName, incentive:0, penalty:0, byType:{} };
      map[i.staffName].incentive += i.amount;
      map[i.staffName].byType[i.category] = (map[i.staffName].byType[i.category]||0)+i.amount;
    });
    penalties.forEach(p => {
      if (!map[p.staffName]) map[p.staffName] = { name:p.staffName, incentive:0, penalty:0, byType:{} };
      map[p.staffName].penalty += p.amount;
    });
    return Object.values(map).sort((a,b)=>(b.incentive-b.penalty)-(a.incentive-a.penalty)).map((s,i)=>({...s,rank:i+1,net:s.incentive-s.penalty}));
  }, [incentives, penalties]);

  const penaltyCats = ['late_coming','unauthorized_leave','customer_complaint','policy_violation','traffic_fine','company_damage','mobile_use','dress_code','manual','other'];
  const incentiveCats = ['retail','finance','insurance','accessories','service','exchange','target','festival','custom','other'];
  const catLabel = c => ({ late_coming:'⏰ देर से आना', unauthorized_leave:'🚫 बिना permission छुट्टी', customer_complaint:'😠 Customer Complaint', policy_violation:'📋 Policy Violation', traffic_fine:'🚦 Traffic Fine', company_damage:'🔧 Company Damage', mobile_use:'📱 Mobile Use', dress_code:'👔 Dress Code', manual:'✍️ Manual', other:'➕ Other', retail:'🏍️ Retail', finance:'🏦 Finance', insurance:'🛡️ Insurance', accessories:'🎿 Accessories', service:'🔧 Service', exchange:'🔄 Exchange', target:'🎯 Target', festival:'🎉 Festival', custom:'✨ Custom' }[c] || c);

  const C = { bg:'#020617', surface:'#0f172a', border:'#1e293b', text:'#fff', muted:'#94a3b8', danger:'#ef4444', success:'#22c55e', warning:'#f59e0b' };
  const inSt = { background:'#020617', border:'1px solid #334155', color:'#fff', borderRadius:8, padding:'8px 10px', fontSize:12, outline:'none', width:'100%', boxSizing:'border-box' };
  const lbSt = { fontSize:10, color:'#94a3b8', fontWeight:600, display:'block', marginBottom:3 };

  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  return (
    <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:14, padding:16, marginTop:16 }}>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, flexWrap:'wrap', gap:8 }}>
        <h2 style={{ margin:0, fontSize:18, fontWeight:900, color:'#fff' }}>⚡ Staff Modules</h2>
        <div style={{ display:'flex', gap:6 }}>
          <select value={month} onChange={e=>setMonth(+e.target.value)} style={{ ...inSt, width:'auto', padding:'6px 10px' }}>
            {MONTHS.map((m,i)=><option key={i} value={i+1}>{m}</option>)}
          </select>
          <select value={year} onChange={e=>setYear(+e.target.value)} style={{ ...inSt, width:'auto', padding:'6px 10px' }}>
            {[-2,-1,0,1].map(k=>new Date().getFullYear()+k).map(y=><option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={load} style={{ background:'#DC0000', border:'none', color:'#fff', padding:'6px 12px', borderRadius:8, cursor:'pointer', fontSize:12, fontWeight:700 }}>↻</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:6, marginBottom:14, flexWrap:'wrap' }}>
        {[['penalty','⚠️ Penalty'],['incentive','🏆 Incentive'],['leaderboard','🏅 Leaderboard']].map(([t,l])=>(
          <button key={t} onClick={()=>setTab(t)} style={{ padding:'7px 16px', borderRadius:8, border:`1px solid ${tab===t?'#DC0000':C.border}`, background:tab===t?'#7f1d1d22':C.bg, color:tab===t?'#fca5a5':'#94a3b8', cursor:'pointer', fontSize:12, fontWeight:700 }}>
            {l}
          </button>
        ))}
      </div>

      {/* ── PENALTY TAB ─────────────────────────────────────────────────── */}
      {tab==='penalty' && (
        <>
          {/* Add form */}
          <div style={{ background:C.bg, border:`1px solid #334155`, borderRadius:10, padding:14, marginBottom:14 }}>
            <p style={{ margin:'0 0 10px', fontWeight:700, color:'#fca5a5', fontSize:13 }}>➕ नई Penalty</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div>
                <label style={lbSt}>👤 Staff</label>
                <select value={pForm.staffName} onChange={e=>setPForm(p=>({...p,staffName:e.target.value}))} style={inSt}>
                  <option value="">Select staff...</option>
                  {(staffList||[]).map(s=><option key={s.id||s.name} value={s.name}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label style={lbSt}>📋 Category</label>
                <select value={pForm.category} onChange={e=>setPForm(p=>({...p,category:e.target.value}))} style={inSt}>
                  {penaltyCats.map(c=><option key={c} value={c}>{catLabel(c)}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div>
                <label style={lbSt}>💰 Amount ₹</label>
                <input type="number" value={pForm.amount} onChange={e=>setPForm(p=>({...p,amount:e.target.value}))} style={inSt} placeholder="e.g. 100"/>
              </div>
              <div>
                <label style={lbSt}>📆 Date</label>
                <input type="date" value={pForm.date} onChange={e=>setPForm(p=>({...p,date:e.target.value}))} style={inSt}/>
              </div>
            </div>
            <div style={{ marginBottom:8 }}>
              <label style={lbSt}>📝 Description</label>
              <input type="text" value={pForm.description} onChange={e=>setPForm(p=>({...p,description:e.target.value}))} style={inSt} placeholder="Details..."/>
            </div>
            <button onClick={savePenalty} disabled={saving} style={{ background:saving?'#374151':'#DC0000', border:'none', color:'#fff', padding:'9px 20px', borderRadius:8, fontWeight:800, cursor:'pointer', fontSize:13 }}>
              {saving?'Saving...':'✅ Penalty Add करें'}
            </button>
          </div>

          {/* Penalty list */}
          {loading?<p style={{color:C.muted,textAlign:'center'}}>Loading...</p>:penalties.length===0?
            <p style={{color:C.muted,textAlign:'center',padding:20}}>इस महीने कोई penalty नहीं</p>:
            <div style={{display:'flex',flexDirection:'column',gap:6}}>
              {penalties.map(p=>(
                <div key={p._id} style={{background:C.bg,border:`1px solid #334155`,borderRadius:8,padding:'10px 14px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>
                    <div style={{fontWeight:700,fontSize:13}}>{p.staffName} <span style={{fontSize:10,color:'#fca5a5',background:'#7f1d1d22',padding:'1px 8px',borderRadius:4}}>{catLabel(p.category)}</span></div>
                    <div style={{fontSize:11,color:C.muted}}>{p.description} · {new Date(p.date).toLocaleDateString('en-IN')}</div>
                  </div>
                  <div style={{display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontWeight:800,color:'#fca5a5',fontSize:15}}>-{fmtINR(p.amount)}</span>
                    <button onClick={()=>del('penalties',p._id)} style={{background:'none',border:`1px solid #334155`,color:C.muted,padding:'4px 8px',borderRadius:6,cursor:'pointer',fontSize:11}}>🗑</button>
                  </div>
                </div>
              ))}
              <div style={{textAlign:'right',color:'#fca5a5',fontWeight:700,padding:'6px 4px'}}>
                Total: {fmtINR(penalties.reduce((s,p)=>s+p.amount,0))}
              </div>
            </div>
          }
        </>
      )}

      {/* ── INCENTIVE TAB ───────────────────────────────────────────────── */}
      {tab==='incentive' && (
        <>
          <div style={{ background:C.bg, border:`1px solid #334155`, borderRadius:10, padding:14, marginBottom:14 }}>
            <p style={{ margin:'0 0 10px', fontWeight:700, color:'#86efac', fontSize:13 }}>➕ नया Incentive</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div>
                <label style={lbSt}>👤 Staff</label>
                <select value={iForm.staffName} onChange={e=>setIForm(i=>({...i,staffName:e.target.value}))} style={inSt}>
                  <option value="">Select staff...</option>
                  {(staffList||[]).map(s=><option key={s.id||s.name} value={s.name}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label style={lbSt}>🎯 Category</label>
                <select value={iForm.category} onChange={e=>setIForm(i=>({...i,category:e.target.value}))} style={inSt}>
                  {incentiveCats.map(c=><option key={c} value={c}>{catLabel(c)}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8, marginBottom:8 }}>
              <div>
                <label style={lbSt}>💰 Amount ₹</label>
                <input type="number" value={iForm.amount} onChange={e=>setIForm(i=>({...i,amount:e.target.value}))} style={inSt} placeholder="Total ₹"/>
              </div>
              <div>
                <label style={lbSt}>🔢 Units</label>
                <input type="number" value={iForm.units} onChange={e=>setIForm(i=>({...i,units:e.target.value}))} style={inSt} placeholder="1"/>
              </div>
              <div>
                <label style={lbSt}>₹ Per Unit (optional)</label>
                <input type="number" value={iForm.perUnit} onChange={e=>setIForm(i=>({...i,perUnit:e.target.value}))} style={inSt} placeholder="500"/>
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div><label style={lbSt}>📆 Date</label><input type="date" value={iForm.date} onChange={e=>setIForm(i=>({...i,date:e.target.value}))} style={inSt}/></div>
              <div><label style={lbSt}>📝 Note</label><input type="text" value={iForm.description} onChange={e=>setIForm(i=>({...i,description:e.target.value}))} style={inSt} placeholder="Details..."/></div>
            </div>
            {iForm.units>1&&iForm.perUnit>0&&<p style={{fontSize:11,color:'#fbbf24',margin:'0 0 8px'}}>Auto: {iForm.units} × ₹{iForm.perUnit} = ₹{(+iForm.units * +iForm.perUnit).toLocaleString('en-IN')}</p>}
            <button onClick={saveIncentive} disabled={saving} style={{ background:saving?'#374151':'#16a34a', border:'none', color:'#fff', padding:'9px 20px', borderRadius:8, fontWeight:800, cursor:'pointer', fontSize:13 }}>
              {saving?'Saving...':'✅ Incentive Add करें'}
            </button>
          </div>

          {loading?<p style={{color:C.muted,textAlign:'center'}}>Loading...</p>:incentives.length===0?
            <p style={{color:C.muted,textAlign:'center',padding:20}}>इस महीने कोई incentive नहीं</p>:
            <div style={{display:'flex',flexDirection:'column',gap:6}}>
              {incentives.map(i=>(
                <div key={i._id} style={{background:C.bg,border:`1px solid #334155`,borderRadius:8,padding:'10px 14px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>
                    <div style={{fontWeight:700,fontSize:13}}>{i.staffName} <span style={{fontSize:10,color:'#86efac',background:'#14532d22',padding:'1px 8px',borderRadius:4}}>{catLabel(i.category)}</span></div>
                    <div style={{fontSize:11,color:C.muted}}>{i.description} · {new Date(i.date).toLocaleDateString('en-IN')}{i.units>1?` · ${i.units} units`:''}</div>
                  </div>
                  <div style={{display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontWeight:800,color:'#86efac',fontSize:15}}>+{fmtINR(i.amount)}</span>
                    <button onClick={()=>del('incentives',i._id)} style={{background:'none',border:`1px solid #334155`,color:C.muted,padding:'4px 8px',borderRadius:6,cursor:'pointer',fontSize:11}}>🗑</button>
                  </div>
                </div>
              ))}
              <div style={{textAlign:'right',color:'#86efac',fontWeight:700,padding:'6px 4px'}}>
                Total: {fmtINR(incentives.reduce((s,i)=>s+i.amount,0))}
              </div>
            </div>
          }
        </>
      )}

      {/* ── LEADERBOARD TAB ─────────────────────────────────────────────── */}
      {tab==='leaderboard' && (
        <div>
          <p style={{color:C.muted,fontSize:12,marginBottom:12}}>🏅 {MONTHS[month-1]} {year} — Incentive rank (penalty deduct होगा)</p>
          {leaderboard.length===0?<p style={{color:C.muted,textAlign:'center',padding:30}}>इस महीने कोई data नहीं</p>:
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {leaderboard.map(s=>(
                <div key={s.name} style={{background:C.bg,border:`1px solid ${s.rank===1?'#fbbf24':s.rank===2?'#94a3b8':s.rank===3?'#f97316':C.border}`,borderRadius:10,padding:14,display:'flex',alignItems:'center',gap:12}}>
                  <div style={{width:36,height:36,borderRadius:'50%',background:s.rank===1?'#fbbf2433':s.rank===2?'#94a3b833':s.rank===3?'#f9731633':'#1e293b',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,flexShrink:0}}>
                    {s.rank===1?'🥇':s.rank===2?'🥈':s.rank===3?'🥉':`#${s.rank}`}
                  </div>
                  <div style={{flex:1}}>
                    <div style={{fontWeight:800,fontSize:14,color:s.rank<=3?'#fff':'#e2e8f0'}}>{s.name}</div>
                    <div style={{fontSize:11,color:C.muted}}>
                      <span style={{color:'#86efac'}}>+{fmtINR(s.incentive)} incentive</span>
                      {s.penalty>0&&<span style={{color:'#fca5a5'}}> · -{fmtINR(s.penalty)} penalty</span>}
                    </div>
                    {Object.keys(s.byType).length>0&&(
                      <div style={{display:'flex',gap:4,flexWrap:'wrap',marginTop:4}}>
                        {Object.entries(s.byType).map(([cat,amt])=>(
                          <span key={cat} style={{fontSize:9,background:'#1e293b',color:'#94a3b8',padding:'1px 6px',borderRadius:4}}>{catLabel(cat)}: {fmtINR(amt)}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{textAlign:'right'}}>
                    <div style={{fontSize:18,fontWeight:900,color:s.net>=0?'#86efac':'#fca5a5'}}>{fmtINR(Math.abs(s.net))}</div>
                    <div style={{fontSize:10,color:C.muted}}>Net {s.net>=0?'earned':'deducted'}</div>
                  </div>
                </div>
              ))}
            </div>
          }
        </div>
      )}
    </div>
  );
}

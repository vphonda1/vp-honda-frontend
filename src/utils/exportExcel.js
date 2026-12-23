// utils/exportExcel.js — 🆕 ⬇️ ग्राहक और सारे bill एक Excel में (Reports → औज़ार). पहले यह अलग "Data Mgmt" पेज था
import { apiFetch } from './apiConfig';
import { mergeInvoices, countDay, invType, invAmount, itemCount } from './invoiceKey';

const day = d => (d ? String(d).slice(0, 10) : ''), ls = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
export async function exportAll() {
  const [cust, inv, XLSX] = await Promise.all([apiFetch('/api/customers'), apiFetch('/api/invoices?lite=1'), import('xlsx')]), bills = mergeInvoices(inv || [], ls('invoices'), true), wb = XLSX.utils.book_new(), put = (rows, name) => rows.length && XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
  if (!cust?.length && !bills.length) throw new Error('अभी कोई data नहीं है।');
  put((cust || []).map(v => ({
    'S No': v.sNo || '', 'Customer Name': v.customerName || v.name || '', 'Father Name': v.fatherName || '', 'Mobile': v.phone || v.mobileNo || '', 'Address': v.address || '', 'District': v.district || v.dist || '', 'Pin Code': v.pinCode || '', 'DOB': v.dob || '',
    'Vehicle': v.vehicleModel || '', 'Variant': v.variant || '', 'Color': v.vehicleColor || v.color || '', 'Engine No': v.engineNo || '', 'Chassis No': v.chassisNo || '', 'Key No': v.keyNo || '', 'Battery No': v.batteryNo || '', 'Financer': v.financeCompany || v.financerName || '', 'Reg No': v.registrationNo || v.regNo || '', 'Price': Number(v.price) || 0, 'Date': day(v.invoiceDate || v.date),
  })), 'Vehicle Data');
  for (const [type, name] of [['vehicle', 'Vehicle Bills'], ['service', 'Parts Bills']]) put(bills.filter(i => invType(i) === type).map(i => ({
    'Invoice No': i.invoiceNumber || i.invoiceNo || '', 'Date': day(countDay(i) || i.date), ...(type === 'service' ? { 'Bill Date': day(i.invoiceDate) } : {}), 'Customer': i.customerName || '', 'Phone': i.customerPhone || '',
    'Vehicle': i.vehicle || i.vehicleModel || '', 'Reg No': i.regNo || '', 'Chassis No': i.frameNo || '', ...(type === 'service' ? { 'Service': i.serviceType || '', 'Parts': itemCount(i) } : {}), 'Amount': invAmount(i),
  })), name);
  XLSX.writeFile(wb, `VP_Honda_Data_${new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)}.xlsx`);
  return `✅ Excel बन गई: ${cust?.length || 0} ग्राहक, ${bills.length} bill`;
}

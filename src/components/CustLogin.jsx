// ════════════════════════════════════════════════════════════════════════════
// components/CustLogin.jsx — 🏍️ दुकान वाले login पन्ने पर "ग्राहक" का हिस्सा 🆕
// ════════════════════════════════════════════════════════════════════════════
// ग्राहक ऐप का ही login (customer/Login.jsx): मोबाइल + तस्वीर के अंक + code. नियम सर्वर पर वही: utils/custAuth.js
// अंदर आते ही अलग ग्राहक ऐप (/my/) खुलता है. ग्राहक की पहचान दुकान के किसी पते पर नहीं चलती, इसलिए यहाँ से दुकान का कुछ नहीं खुल सकता.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { call, token } from '../customer/api';
import { CSS } from '../customer/ui';
import Login from '../customer/Login';

const open = () => window.location.assign('/my/');
export default function CustLogin() {
  const [shop, setShop] = useState(null), [inn] = useState(() => !!token());
  useEffect(() => { if (!inn) call('/shop').then(setShop).catch(() => {}); }, [inn]);
  return <div className="vc" style={{ minHeight: 0, paddingBottom: 0 }}><style>{`${CSS}.vc.vc>.c{border:0;padding:0;margin:0;animation:none}`}</style>
    {inn ? <button type="button" className="b f" onClick={open}>मेरा ऐप खोलें</button> : <Login shop={shop} link="" done={open} />}
  </div>;
}

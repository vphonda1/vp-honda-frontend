// customer/main.jsx — 📱 ग्राहक ऐप की शुरुआत 🆕 (src/main.jsx इसे तभी बुलाता है जब पता /my हो)
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

/** कोई पन्ना टूटे तो ख़ाली सफ़ेद स्क्रीन न दिखे */
class Safe extends React.Component {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e) { console.error('[my]', e); }
  render() { return this.state.bad ? <div style={{ padding: '30vh 20px', textAlign: 'center', fontFamily: 'system-ui', fontSize: 17 }}><p>कुछ गड़बड़ हुई।</p><button type="button" onClick={() => { try { localStorage.removeItem('vpcHome'); } catch { /* */ } window.location.href = '/my/'; }} style={{ background: '#c8102e', color: '#fff', border: 0, borderRadius: 12, padding: '13px 22px', fontSize: 16, fontWeight: 700 }}>दोबारा खोलें</button></div> : this.props.children; }
}
document.title = 'V P HONDA ग्राहक सेवा';
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><Safe><App /></Safe></React.StrictMode>);

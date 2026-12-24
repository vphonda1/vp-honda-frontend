// ════════════════════════════════════════════════════════════════════════════
// src/staffMain.jsx — मालिक और स्टाफ़ वाला ऐप 🆕 (पहले यही सब main.jsx में था)
// main.jsx पता देखकर इसे या ग्राहक ऐप (customer/main.jsx) को बुलाता है, ताकि ग्राहक के फ़ोन पर यह code उतरे ही नहीं.
// install-prompt / update-banner / reminder scheduling — सब registerSW.js में है.
// ════════════════════════════════════════════════════════════════════════════

import './utils/apiGuard';          // 🆕 🔒 सबसे पहले — हर API call में login की पहचान जोड़ता है
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// ⭐ PWA Service Worker + install prompt + update banner — सब registerSW में
import { registerServiceWorker } from './registerSW';
// ⭐ offline में लिखा हुआ काम internet आते ही अपने आप भेजने वाली कतार
import { initOfflineQueue } from './utils/offlineQueue';
import { goHome } from './utils/rightHome';      // 🆕 🏠 पुराने deployment link पर खुला हो तो सही ऐप पर ले जाओ

const away = goHome();
if (!away) ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// ⭐ React mount होने के बाद Service Worker register करें
if (!away) registerServiceWorker();

// ⭐ offline write queue चालू करें (internet आते ही रुका हुआ काम भेज देगी)
if (!away) initOfflineQueue();

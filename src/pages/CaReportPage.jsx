// CaReportPage.jsx — पुराना पता /ca-report: अब GST और ITR के अलग-अलग पेज हैं (pages/GstPage.jsx, pages/ItrPage.jsx). सहेजे हुए पुराने link यहाँ से सही पेज पर पहुँचते हैं.
import { Navigate, useSearchParams } from 'react-router-dom';

export default function CaReportPage() { const [sp] = useSearchParams(), t = sp.get('tab'); return <Navigate to={t === 'itr' ? '/itr' : t === 'check' ? '/gst?go=show' : '/gst'} replace />; }

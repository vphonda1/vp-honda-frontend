// ════════════════════════════════════════════════════════════════════════════
// utils/askPages.js — 🧭 हर पेज, फ़ॉर्म और सेटिंग का नाम: "कुछ भी मदद" में एक शब्द लिखो, वही खुले 🆕
// ════════════════════════════════════════════════════════════════════════════
// नया पेज जोड़ना हो तो यहाँ एक पंक्ति: [पता, icon, नाम, 'शब्द | दूसरे शब्द | …', { rep, own, form, more }]
//   rep  = साथ में दिखने वाली रिपोर्ट (सर्वर का type, और चाहें तो range/status)    own = सिर्फ़ मालिक
//   form = "बनाओ / डालना है / दर्ज करो" पर सीधे खुले                          more = पास के और काम [नाम, पता या "?सवाल"]
// "खोलो / open / पेज" लिखा हो तो सीधे खुलता है; अकेला नाम लिखा हो तो आँकड़ा और खोलने का बटन.
// ════════════════════════════════════════════════════════════════════════════
import { normalize } from './helpKnowledge';
import { pageOk } from './perms';      // 🆕 🔐

const L = [
  ['/dashboard', '🏠', 'Dashboard', 'dashboard | डैशबोर्ड | home | होम | home page | मुख्य पेज | main page | घर', { rep: 'summary', more: [['📄 पूरे ऐप का सार (एक पन्ना)', '/dashboard?saar=1'], ['💹 मुनाफ़ा', '/dashboard?open=profit'], ['📄 आज के काम', '/reminders?v=day']] }],
  ['/dashboard?saar=1', '📄', 'पूरे ऐप का सार, एक पन्ने में', 'saar | सार | सारांश | एक पन्ने का सार | ऐप का सार | one page', { own: 1 }],
  ['/dashboard?open=profit', '💹', 'मुनाफ़ा / P&L', 'profit | मुनाफ़ा | प्रॉफिट | pnl | p&l | profit loss | loss | घाटा | लाभ | नुकसान | कमाई', { own: 1, rep: 'profit', more: [['सर्विस में कितना मुनाफ़ा', '?सर्विस में कितना मुनाफ़ा'], ['इस साल का मुनाफ़ा', '?इस साल का मुनाफ़ा'], ['📥 P&L का Excel डालें', '/data-import']] }],
  ['/payments', '💳', 'Payments: किससे कितना लेना', 'payment | payments | पेमेंट | बाक़ी | बाक़ी पैसा | बकाया | उधार | उधारी | balance | बैलेंस | due | dues | pending | emi | किस्त | लेनदारी | पैसा | पैसे', { rep: 'pending', more: [['➕ नया बाक़ी / EMI लिखें', '/payments?new=1'], ['🧾 रसीदें', '/received-payments'], ['आज कितना पैसा आया', '?आज कितना पैसा आया'], ['30 दिन से पुराना', '?30 दिन से ज़्यादा उधार']] }],
  ['/payments?new=1', '➕', 'नया बाक़ी / उधारी / EMI लिखना', 'नया बाक़ी | नई उधारी | नया उधार | उधार | उधारी | नई emi | emi', { form: 1 }],
  ['/received-payments', '🧾', 'रसीदें', 'रसीद | रसीदें | receipt | receipts | received payment | आया पैसा | वसूली', { rep: 'payments', range: 'month', more: [['➕ नई रसीद काटें', '/received-payments?new='], ['💳 किससे लेना है', '/payments']] }],
  ['/received-payments?new=', '🧾', 'नई रसीद काटना', 'रसीद | receipt', { form: 1 }],
  ['/customers', '👥', 'ग्राहक', 'ग्राहक | ग्राहकों | customer | customers | कस्टमर | grahak', { rep: 'customers', more: [['🏍️ नई बिक्री लिखें', '/sale-form'], ['📇 सबके नंबर और ईमेल', '/reminders?v=list'], ['किस गाँव से कितने ग्राहक', '?किस गाँव से कितने ग्राहक']] }],
  ['/customers?tab=oldBikes', '♻️', 'पुरानी (exchange) गाड़ियाँ', 'पुरानी गाड़ी | पुरानी गाड़ियाँ | old bike | old bikes | exchange | एक्सचेंज | second hand', { rep: 'oldbike' }],
  ['/customers?tab=outside', '🔧', 'बाहर के ग्राहक (सिर्फ़ सर्विस वाले)', 'बाहर के ग्राहक | सर्विस वाले ग्राहक | service customer | service customers'],
  ['/sale-form', '🏍️', 'नई गाड़ी की बिक्री (ग्राहक फ़ॉर्म)', 'बिक्री | गाड़ी बिक्री | गाड़ी की बिक्री | गाड़ी | ग्राहक | sale | sale form | बिक्री फ़ॉर्म | ग्राहक फ़ॉर्म | customer form | customer | गाड़ी बेचनी', { form: 1, name: 'sale form | बिक्री फ़ॉर्म | ग्राहक फ़ॉर्म | customer form | नया ग्राहक | नई बिक्री | new sale | new customer | नई गाड़ी बिक्री' }],
  ['/service-form', '🔧', 'गाड़ी की सर्विस दर्ज करना', 'सर्विस | service | सर्विस एंट्री | service entry | service form | सर्विस फ़ॉर्म | सर्विस बिल | service bill | पार्ट्स बिल | parts bill', { form: 1, name: 'service form | सर्विस फ़ॉर्म | नई सर्विस | new service' }],
  ['/parts-form', '🔩', 'Parts की entry (stock में जोड़ना)', 'parts | पार्ट्स | पार्ट | part | parts entry | parts form | पार्ट्स फ़ॉर्म | माल | सामान', { form: 1, name: 'parts form | पार्ट्स फ़ॉर्म | parts entry | नया पार्ट | नए पार्ट्स | new part' }],
  ['/accessory-form', '🎁', 'Accessories की entry', 'accessories | accessory | एक्सेसरीज | helmet | हेलमेट | leg guard | matty | मैटी', { form: 1, name: 'accessories form | accessory form | accessories entry | नई accessories' }],
  ['/reminders?type=service', '🔧', 'सर्विस: किसकी बाक़ी है', 'सर्विस | service | servicing | सर्विस ड्यू | service due', { rep: 'servicedue', more: [['✍️ सर्विस दर्ज करें', '/service-form'], ['🎫 जॉब कार्ड', '/job-cards'], ['किसने एक भी नहीं कराई', '?किसने एक भी सर्विस नहीं कराई']] }],
  ['/cust-app', '📱', 'ग्राहक ऐप के संदेश', 'ग्राहक ऐप | customer app | कस्टमर ऐप | ग्राहकों के संदेश | ग्राहक की चैट | app link | ऐप का लिंक | ग्राहक की शिकायत | शिकायतें', { more: [['👥 कौन-कौन जुड़ा', '/cust-app?tab=who'], ['📢 सबको सूचना भेजें', '/cust-app?tab=news']] }],
  ['/visit-form', '👁️', 'Showroom में आए लोग लिखना', 'visitor | visitors | विज़िटर | विजिटर | नया विज़िटर | showroom में आया | विज़िटर फ़ॉर्म | visitor form', { form: 1 }],
  ['/reports?tab=set&open=perms', '🔐', 'किसको क्या दिखे (हक़)', 'permission | permissions | परमिशन | हक़ | किसको क्या दिखे | स्टाफ़ को क्या दिखे | access | authorization', { own: 1 }],
  ['/reports?tab=set&open=cust', '📱', 'ग्राहक ऐप की सेटिंग', 'ग्राहक ऐप सेटिंग | customer app setting | whatsapp group link | ग्रुप लिंक | परिचय', { own: 1 }],
  ['/job-cards', '🎫', 'जॉब कार्ड / वर्कशॉप', 'job card | job cards | जॉब कार्ड | jobcard | वर्कशॉप | workshop', { rep: 'jobcard', status: 'open', more: [['➕ नया जॉब कार्ड', '/job-cards?new='], ['✍️ सर्विस दर्ज करें', '/service-form']] }],
  ['/job-cards?new=', '🎫', 'नया जॉब कार्ड', 'job card | जॉब कार्ड | jobcard', { form: 1 }],
  ['/parts', '📦', 'Parts का stock', 'parts | पार्ट्स | पार्ट | part | spare parts | स्पेयर पार्ट्स | parts stock | inventory | इन्वेंटरी', { rep: 'parts', more: [['➕ Parts की entry', '/parts-form'], ['🔩 Parts ख़रीद', '/parts?tab=buy'], ['🛒 मँगाने की सूची', '/parts?tab=demand&v=buy'], ['🏍️ तस्वीर से code', '/parts?tab=photo'], ['सबसे ज़्यादा कौन सा लगा', '?इस महीने सबसे ज़्यादा कौन सा पार्ट लगा']] }],
  ['/parts?tab=demand', '📝', 'Parts की डिमांड (ग्राहकों की माँग)', 'डिमांड | demand | parts demand | part demand | पार्ट्स डिमांड | पार्ट की डिमांड | ग्राहक की डिमांड | ग्राहकों की डिमांड | माँगे हुए parts | डिमांड लिस्ट', { more: [['➕ नई डिमांड', '/demand-form'], ['🛒 मँगाने की सूची', '/parts?tab=demand&v=buy'], ['📒 लेखा-जोखा', '/parts?tab=demand&v=book']] }],
  ['/parts?tab=demand&v=buy', '🛒', 'Parts मँगाने की सूची', 'मँगाने की सूची | मँगाने की लिस्ट | parts order | order list | purchase list | पार्ट्स ऑर्डर | लाने की सूची'],
  ['/demand-form', '📝', 'Part की डिमांड लिखना', 'नई डिमांड | डिमांड लिखो | डिमांड फ़ॉर्म | demand form | डिमांड | demand', { form: 1, name: 'demand form | डिमांड फ़ॉर्म | नई डिमांड' }],
  ['/parts?tab=photo', '🏍️', 'गाड़ी की तस्वीर से part code', 'part code | पार्ट कोड | part number | पार्ट नंबर | parts catalogue | parts catalog | catalogue | कैटलॉग | parts diagram | फ़ोटो से पार्ट | तस्वीर से कोड | गाड़ी की तस्वीर | part finder'],
  ['/parts?tab=buy', '🔩', 'Parts की ख़रीद', 'parts ख़रीद | पार्ट्स ख़रीद | parts purchase'],
  ['/parts?tab=acc', '🎁', 'Accessories', 'accessories | accessory | एक्सेसरीज', { more: [['➕ Accessories की entry', '/accessory-form']] }],
  ['/parts?tab=moves', '🔄', 'Parts का आना-जाना', 'parts आना जाना | आना जाना'],
  ['/parts?tab=vehicles', '🏍️', 'गाड़ी-वार सर्विस और parts', 'गाड़ी वार सर्विस'],
  ['/my-business', '💼', 'मेरा पूरा हिसाब: ख़र्च, किस्त, मुनाफ़ा, लोन, प्रॉपर्टी', 'मेरा पूरा हिसाब | पूरा हिसाब | प्रॉपर्टी | property | कुल संपत्ति | तीनों धंधे | सब मिलाकर मुनाफ़ा | md का मुनाफ़ा | md automobile का मुनाफ़ा | फ़ाइनेंस का मुनाफ़ा | टर्म लोन | होम लोन | पर्सनल लोन | मेरा लोन | मेरी किस्त | od account | ओडी | पेंशन | pension | खाता नंबर | स्टेटमेंट | bank statement', { own: 1, more: [['📥 क्या डालना बाक़ी', '/my-business?tab=home'], ['📆 हर महीने मुनाफ़ा, घाटा', '/my-business?tab=month'], ['🏦 खाते, लोन, OD, पेंशन', '/my-business?tab=loan'], ['✅ आपस में मिलान', '/my-business?tab=match'], ['🔗 MD, फ़ाइनेंस ऐप जोड़ें', '/my-business?tab=link']] }],
  ['/profit', '💹', 'असली मुनाफ़ा: घाटा या फ़ायदा, बचा सामान', 'असली मुनाफ़ा | सही प्रॉफिट | profit loss | पी एंड एल | कितना सामान है | बचा सामान | stock की क़ीमत | दुकान का घाटा', { own: 1 }],
  ['/veh-dashboard', '🏍️', 'Vehicle Sales: बिक्री का पूरा हिसाब', 'vehicle sales | veh sales | veh details | बिक्री | गाड़ी बिक्री | sale | sales | सेल | सेल्स | गाड़ी | गाड़ियाँ', { rep: 'sales', more: [['✍️ नई बिक्री लिखें', '/sale-form'], ['कौन सी गाड़ी सबसे ज़्यादा बिकी', '?कौन सी गाड़ी सबसे ज़्यादा बिकी'], ['आख़िरी बिक्री', '?आख़िरी बिक्री']] }],
  ['/vehicle-stock', '🚚', 'गाड़ी स्टॉक', 'stock | स्टॉक | गाड़ी स्टॉक | vehicle stock | challan | चालान | चलान', { rep: 'stock', more: [['📥 Challan Excel डालें', '/data-import'], ['🏷️ Price List', '/price-list']] }],
  ['/invoice-management', '🧾', 'Tax Invoice (bill)', 'bill | bills | बिल | invoice | invoices | tax invoice | इनवॉइस | टैक्स इनवॉइस | टैक्स बिल | gst bill | जीएसटी बिल | gst invoice', { rep: 'bills', more: [['✍️ सर्विस का bill बनाएँ', '/service-form'], ['✍️ गाड़ी की बिक्री लिखें', '/sale-form'], ['गाड़ी के bill', '/invoice-management?type=vehicle'], ['सर्विस / parts के bill', '/invoice-management?type=service'], ['📥 PDF bill डालें', '/data-import']] }],
  ['/quotation', '📋', 'Quotation', 'quotation | quotations | quote | कोटेशन | कोट | estimate | एस्टिमेट', { rep: 'quote', range: 'month', more: [['📞 Quotation वालों को call', '/reminders?type=call&f=quote'], ['🏷️ Price List', '/price-list']], form2: 1 }],
  ['/price-list', '🏷️', 'Price List (गाड़ियों के दाम)', 'price list | pricelist | प्राइस लिस्ट | rate list | रेट लिस्ट | price | दाम | रेट | कीमत', { rep: 'price' }],
  ['/documents', '📂', 'Document Wallet', 'document | documents | document wallet | wallet | दस्तावेज़ | डॉक्यूमेंट | कागज़ | काग़ज़ात | docs', { rep: 'docs', status: 'incomplete' }],
  ['/reminders', '🔔', 'रिमाइंडर', 'reminder | reminders | रिमाइंडर | याद | alert', { rep: 'reminders', more: [['🔧 सर्विस', '/reminders?type=service'], ['🛡️ बीमा', '/reminders?type=insurance-renewal'], ['💳 पैसे', '/reminders?type=payment'], ['📞 Call', '/reminders?type=call'], ['📄 आज के काम', '/reminders?v=day']] }],
  ['/reminders?new=', '➕', 'नया रिमाइंडर / काम लिखना', 'reminder | रिमाइंडर | काम | याद | task | टास्क', { form: 1, name: 'नया रिमाइंडर | नया काम | new reminder | new task' }],
  ['/reminders?v=day', '📄', 'आज के काम (PDF)', 'आज के काम | आज का काम | मेरे काम | काम | today work | aaj ka kaam', { rep: 'reminders' }],
  ['/reminders?type=insurance-renewal', '🛡️', 'बीमा (किसका ख़त्म हो रहा)', 'insurance | बीमा | इंश्योरेंस | policy | पॉलिसी | insurance renew | बीमा renew | insurance renewal', { rep: 'insurance', more: [['किसका बीमा नहीं हुआ', '?किसका बीमा नहीं हुआ'], ['🚗 RTO', '/rto'], ['🛡️ EW', '/ew']] }],
  ['/reminders?type=call', '📞', 'किसे call करनी है', 'call | कॉल | फ़ोन | followup | follow up | फ़ॉलो अप | फ़ॉलोअप', { rep: 'enquiry', status: 'followup', more: [['📋 Quotation वाले', '/reminders?type=call&f=quote'], ['🔧 सर्विस के बाद', '/reminders?type=call&f=after']] }],
  ['/reminders?v=send', '📣', 'सबको संदेश / ऑफ़र भेजना', 'संदेश | मैसेज | message | sms | एसएमएस | email | ईमेल | ऑफ़र | offer | whatsapp', { more: [['⚡ अपने-आप जाने वाले', '/reminders?v=auto'], ['📝 Template', '/reminders?v=tpl'], ['📜 भेजे हुए', '/reminders?v=log'], ['कितने संदेश गए', '?आज कितने संदेश गए']], form2: 1 }],
  ['/reminders?v=auto', '⚡', 'अपने-आप जाने वाले संदेश', 'अपने आप संदेश | automatic message | auto message | ऑटोमेटिक संदेश'],
  ['/reminders?v=tpl', '📝', 'संदेश के Template', 'template | templates | टेम्पलेट | sms template'],
  ['/reminders?v=list', '📇', 'सबके मोबाइल नंबर और ईमेल', 'contact | contacts | नंबर | मोबाइल नंबर | फ़ोन नंबर | ईमेल लिस्ट | contact list'],
  ['/reminders?v=log', '📜', 'भेजे हुए संदेश', 'भेजे हुए संदेश | भेजे संदेश | sent messages', { rep: 'msgs' }],
  ['/rto', '🚗', 'RTO / RC / नंबर प्लेट', 'rto | आरटीओ | rc | आरसी | नंबर प्लेट | number plate | registration | रजिस्ट्रेशन', { rep: 'rto', more: [['पेनल्टी किस पर', '?RTO पेनल्टी किस पर'], ['किसका बीमा नहीं हुआ', '?किसका बीमा नहीं हुआ']] }],
  ['/gate-pass', '🚪', 'गेट पास (गाड़ी किसने दी)', 'gate pass | gatepass | गेट पास | गेटपास | गाड़ी किसने दी | गाड़ी किसने छोड़ी'],
  ['/blank-forms', '🖨️', 'ख़ाली फ़ॉर्म (छपाई)', 'blank form | ख़ाली फ़ॉर्म | खाली फॉर्म | छपाई | intimation form'],
  ['/calendar', '📅', 'Calendar', 'calendar | कैलेंडर | booking | बुकिंग | appointment | तारीख़ | test drive | टेस्ट ड्राइव'],
  ['/visitors', '👁️', 'Showroom आए लोग (enquiry)', 'visitor | visitors | enquiry | inquiry | इंक्वायरी | पूछताछ | lead | leads | लीड | showroom | शोरूम', { rep: 'enquiry', range: 'month', form2: 1 }],
  ['/pickup-drop', '🛵', 'Pickup / Drop', 'pickup | pick up | pickup drop | drop | पिकअप | पिकअप ड्रॉप | ड्रॉप', { rep: 'pickup', form2: 1 }],
  ['/staff-management', '👨‍🔧', 'Staff', 'staff | स्टाफ़ | कर्मचारी | employee | employees | staff management | mechanic | मैकेनिक | स्टाफ़ नंबर | staff number', { rep: 'staff', more: [['🕘 हाज़िरी डैशबोर्ड', '/attendance-dashboard'], ['💵 वेतन', '/salary-management'], ['🌴 छुट्टी', '/leave']], form2: 1 }],
  ['/reminders', '📲', 'Notification (फ़ोन पर सूचना)', 'notification | notifications | नोटिफिकेशन | सूचना | phone notification', { rep: 'reminders', status: 'health', more: [['🔔 किसके फ़ोन पर जाएँ', '/reports?tab=set&open=remind']] }],
  ['event:vp-account', '🔑', 'मेरा login: password, username, ईमेल', 'password | पासवर्ड | my login | मेरा login | लॉगिन | login | username | यूज़रनेम', { form2: 1 }],
  ['/staff-management', '🕘', 'अपनी हाज़िरी लगाना', 'हाज़िरी | attendance', { form: 1, name: 'चेक इन | check in | checkin | चेक आउट | check out | checkout | हाज़िरी लगानी | punch' }],
  ['/attendance-dashboard', '🕘', 'हाज़िरी डैशबोर्ड', 'staff attendance | स्टाफ़ हाज़िरी | attendance | हाज़िरी | अटेंडेंस | hajiri | attendance dashboard', { rep: 'staff', own: 1, alt: '/staff-management' }],
  ['/salary-management', '💵', 'वेतन (Salary)', 'salary | सैलरी | वेतन | तनख़्वाह | पगार | salary slip | pay slip | payslip | पे स्लिप | सैलरी स्लिप | form 16 | form 130', { rep: 'salary', own: 1, alt: '/staff-management', more: [['🧾 बिजली, मेंटेनेंस, ख़र्च', '/salary-management?tab=exp'], ['किराया', '?कुल किराया कितना देना है']] }],
  ['/salary-management?tab=exp', '🧾', 'बिजली, मेंटेनेंस और ख़र्च', 'expense | expenses | ख़र्च | ख़र्चा | ख़र्चे | बिजली बिल | बिजली का बिल | मेंटेनेंस | maintenance', { rep: 'expense', own: 1, form2: 1 }],
  ['/leave', '🌴', 'छुट्टी', 'leave | छुट्टी | छुट्टियाँ | leave application | छुट्टी का आवेदन', { rep: 'leave', more: [['✍️ छुट्टी का आवेदन करें', '/leave'], ['छुट्टी किसने ली', '?इस महीने सबसे ज़्यादा छुट्टी किसकी']], form2: 1 }],
  ['/sop', '📘', 'SOP और दैनिक रिपोर्ट', 'sop | एसओपी | daily report | दैनिक रिपोर्ट | डेली रिपोर्ट', { rep: 'sop' }],
  ['/chat', '💬', 'Team Chat', 'chat | चैट | team chat | टीम चैट | बातचीत', { form2: 1 }],
  ['/meeting', '🎥', 'वीडियो मीटिंग', 'meeting | मीटिंग | video meeting | video call | वीडियो कॉल | वीडियो मीटिंग | google meet', { form2: 1 }],
  ['/birthdays', '🎂', 'जन्मदिन', 'birthday | birthdays | जन्मदिन | बर्थडे | bday', { rep: 'birthday', range: 'today' }],
  ['/gst', '🧾', 'GST, हर 3 महीने: काग़ज़, CA को भेजना, CA ने क्या दिखाया', 'gst पेज | gst का पेज | gst के काग़ज़ | ca report | ca रिपोर्ट | सीए रिपोर्ट | ca ने क्या भरा | ca को काग़ज़ | gst report | gst रिपोर्ट | जीएसटी रिपोर्ट | gstr1 | gstr 1 | gstr1 डालें | gstr3b | gstr 3b | gstr2b | gstr 2b', { own: 1, more: [['📥 GSTR-1, 3B, 2B डालें', '/gst?go=form'], ['📤 CA को GST भेजें', '/gst?go=send'], ['🔍 CA ने क्या दिखाया', '/gst?go=show'], ['📸 पक्के बिल', '/bills']] }],
  ['/itr', '📘', 'ITR, साल में एक बार: काग़ज़, CA को भेजना, क्या दिखाया', 'itr | आईटीआर | itr पेज | साल की itr | itr रिपोर्ट | income tax return | इनकम टैक्स रिटर्न | form 16 | form 26as | ais', { own: 1, more: [['📥 ITR के काग़ज़ डालें', '/itr?go=docs'], ['📤 CA को ITR भेजें', '/itr?go=send'], ['📥 भरी हुई ITR डालें', '/itr?go=filed'], ['🔍 ITR में क्या दिखाया', '/itr?go=show']] }],
  ['/bills', '📸', 'पक्के बिल: ख़रीद की फ़ोटो और Excel से मिलान', 'पक्के बिल | पक्का बिल | pakke bill | pakka bill | purchase bill | ख़रीद का बिल | ख़रीद के बिल | बिल की फ़ोटो', { own: 1, more: [['📸 जिनका बिल नहीं डाला', '/bills?show=miss'], ['🧾 ख़र्च के बिल', '/bills?kind=cost']] }],
  ['/surana', '🤝', 'सुराना पोर्टल', 'surana | सुराना | सुराना पोर्टल | surana portal | surana motors', { rep: 'surana', own: 1, more: [['ग़लतियाँ', '/surana?tab=flt'], ['भुगतान', '/surana?tab=pay'], ['मार्जिन / मुनाफ़ा', '/surana?tab=pft']] }],
  ['/ew', '🛡️', 'EW (Extended Warranty)', 'ew | ईडब्ल्यू | warranty | वारंटी | extended warranty', { rep: 'ew', more: [['नाम भरना है', '/ew?tab=fill'], ['policy आनी है', '/ew?tab=wait']] }],
  ['/data-import', '📥', 'इंपोर्ट केंद्र (Excel और PDF)', 'import | इंपोर्ट | excel | एक्सेल | excel import | import center | इंपोर्ट केंद्र | pdf import | upload | अपलोड', { form2: 1 }],
  ['/reports', '🩺', 'Reports: ऐप में क्या ख़राबी', 'report | reports | रिपोर्ट | रिपोर्ट्स | error | errors | एरर | ख़राबी | गड़बड़ी | health', { own: 1, more: [['⚙️ सेटिंग्स', '/reports?tab=set'], ['🧰 औज़ार', '/reports?tab=tools'], ['जगह कितनी बची', '?जगह कितनी बची']] }],
  ['/reports?tab=set', '⚙️', 'सेटिंग्स', 'setting | settings | सेटिंग | सेटिंग्स', { own: 1, more: [['🔔 रिमाइंडर किसके फ़ोन पर', '/reports?tab=set&open=remind'], ['🕘 हाज़िरी, GPS', '/reports?tab=set&open=att'], ['🌴 छुट्टी के नियम', '/reports?tab=set&open=leave'], ['🔏 मुहर', '/reports?tab=set&open=stamp'], ['🎯 बिक्री का लक्ष्य', '/reports?tab=set&open=goal']] }],
  ['/reports?tab=set&open=att', '🕘', 'हाज़िरी, समय और GPS की सेटिंग', 'gps | जीपीएस | gps setting | हाज़िरी की सेटिंग | attendance setting | शोरूम का समय', { own: 1 }],
  ['/reports?tab=set&open=stamp', '🔏', 'bill की मुहर और हस्ताक्षर', 'stamp | मुहर | मोहर | seal | हस्ताक्षर | sign | signature', { own: 1 }],
  ['/reports?tab=set&open=goal', '🎯', 'बिक्री का लक्ष्य', 'target | टारगेट | लक्ष्य | goal', { own: 1 }],
  ['/reports?tab=set&open=remind', '📲', 'रिमाइंडर किसके फ़ोन पर जाएँ', 'notification setting | रिमाइंडर सेटिंग | reminder setting', { own: 1 }],
  ['/reports?tab=set&open=popup', '👋', 'स्टाफ़ का popup और संदेश', 'popup | पॉपअप | notice | नोटिस', { own: 1 }],
  ['/reports?tab=tools', '🧰', 'औज़ार: backup, जगह, सफ़ाई', 'backup | बैकअप | tools | औज़ार | data backup', { own: 1 }],
  ['/reports?tab=tools&open=space', '💾', 'database में जगह', 'storage | स्टोरेज | space | database', { own: 1, rep: 'space' }],
  ['/help', '❓', 'मदद और गाइड', 'guide | गाइड | help page | मदद पेज | सीखना'],
];
const uniq = l => [...new Set(l)], phrases = s => String(s || '').split('|').map(x => normalize(x)).filter(Boolean).map(x => x.split(' '));
export const PAGES = L.map(([link, icon, name, w, o = {}]) => ({ link, icon, name, ws: phrases(w), nm: phrases(o.name), ...o }));

// ── शब्द ────────────────────────────────────────────────────────────────────
const set = s => new Set(normalize(s).split(' '));
const OPEN = set('खोलो खोल खोलें खोले खोलना खोलिए खोलिये खुलवाओ खुले open kholo khol kholna kholiye पेज page पन्ना पन्ने screen स्क्रीन जाओ जाना जाएं चलो चलें chalo jao jana go goto');
const DO = set('बनाओ बनाना बनानी बनाने बनाएं बनाए बनवाना बना दर्ज डालना डालनी डालने डालो डालें डाल जोड़ना जोडना जोड़नी जोडनी जोड़ो जोडो चढ़ाना चढाना चढ़ानी चढानी चढ़ाओ चढाओ भरना भरनी भरो लिखना लिखनी लिखो काटना काटनी काटो नया नई नए add new create entry एंट्री banao banana dalna jodna naya nayi nai भेजना भेजनी भेजो करना करनी चाहिए लेनी लेना बदलना बदलनी बदलो बदलने change badalna लगाना लगानी लगाओ लगाने रखना रखनी रखो दिलाना दिलाओ दिलानी देना देनी upload अपलोड banani lagana lagani rakhni');
const SKIP = set('मुझे मेरा मेरी मेरे हमें को का की के में पर से है हैं था दो दे दीजिए दिखाओ दिखाएं दिखा दिखाना देखना देखनी देखो बताओ लो ले plz please प्लीज़ जी तो यह ये वो वह वाला वाली वाले ही भी अब अभी सब सारा सारी सारे पूरा पूरी list लिस्ट सूची का ka ki ke ko me mein par hai show dikhao dikha dekhna chahta chahti चाहता चाहती चाहते हूं हू हो ना न एक करो करें कर सीधे फॉर्म form ऐप app किसी किसीको कोई खाली फिर से hain he h krna karna');
const HOW = set('कैसे कैसा कैसी क्यों क्यूं kaise kese how why kyon kyu क्या kya कब kab कितना कितनी कितने kitna kitni kitne कौन कौनसा कौनसी kaun किस किसका किसकी किसके किसको किसे किसने किससे kiska kiski kisko');

/**
 * "RTO खोलो" → { p, open:true } · "rto" → { p, open:false } · "नई बिक्री दर्ज करो" → { p, open:true } (फ़ॉर्म)
 * बीच में कोई और शब्द (नाम, "कितने", "आज") हो तो null: वह पेज का नाम नहीं, सवाल है.
 */
export function pageOf(text, owner = true) {
  const all = normalize(text).split(' ').filter(Boolean); if (!all.length || all.length > 9 || all.some(w => HOW.has(w))) return null;
  const open = all.some(w => OPEN.has(w)), make = all.some(w => DO.has(w)), form = all.some(w => w === 'form' || w === 'फॉर्म' || w === 'फार्म');
  let best = null;
  const see = (p, l, isForm) => { for (const ph of l) {
    const rest = [...all]; let ok = true; for (const w of ph) { const i = rest.indexOf(w); if (i < 0) { ok = false; break; } rest.splice(i, 1); }
    if (!ok || rest.some(w => !OPEN.has(w) && !SKIP.has(w) && !DO.has(w))) continue;
    if (isForm === 'do' && !make && !form) continue;
    const s = ph.length * 10 + (p.form ? (make || form ? 6 : -8) : 0) + (isForm === 'name' ? 9 : 0); if (!best || s > best.s) best = { s, p, isForm };
  } };
  for (const p of PAGES) { see(p, p.ws, p.form ? 'do' : ''); see(p, p.nm, 'name'); }
  if (!best) return null; let { p } = best;
  if (p.own && !owner) { if (!p.alt) return { p, open: false, locked: true }; p = PAGES.find(x => x.link === p.alt) || p; }
  return { p, open: open || !!p.form || (make && !!p.form2) };
}
/** लिखते-लिखते सुझाव और "मिला नहीं" पर: नाम का कोई भी टुकड़ा मिलता हो */
export function findPages(text, owner = true, max = 5) {
  const ws = normalize(text).split(' ').filter(w => w.length > 1 && !SKIP.has(w) && !OPEN.has(w) && !HOW.has(w)); if (!ws.length) return [];
  const out = []; for (const p of PAGES) {
    if ((p.own && !owner) || !pageOk(p.link)) continue; const bag = uniq([...p.ws.flat(), ...p.nm.flat(), ...normalize(p.name).split(' ')]); let s = 0;
    for (const w of ws) { if (bag.includes(w)) s += 3; else if (bag.some(b => b.startsWith(w))) s += 2; else if (w.length > 3 && bag.some(b => b.length > 3 && b.includes(w))) s += 1; }
    if (s >= 2 && ws.some(w => bag.some(b => b.startsWith(w)))) out.push([s / ws.length + (p.ws[0]?.join(' ') === ws.join(' ') ? 1 : 0) - (p.form ? 0.2 : 0), p]);
  }
  return uniq(out.sort((a, b) => b[0] - a[0]).filter(x => x[0] >= 1.5).map(x => x[1])).filter((p, i, l) => l.findIndex(q => q.link === p.link) === i).slice(0, max);
}

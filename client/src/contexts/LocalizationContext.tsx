import { trpc } from "@/lib/trpc";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

export const UI_LANGUAGES = [
  { code: "en", label: "English" }, { code: "sw", label: "Kiswahili" },
  { code: "fr", label: "Français" }, { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" }, { code: "ar", label: "العربية" },
  { code: "hi", label: "हिन्दी" }, { code: "zh-CN", label: "中文" },
] as const;
const FALLBACK = [
 "AED","AFN","ALL","AMD","AOA","ARS","AUD","AWG","AZN","BAM","BBD","BDT","BGN","BHD","BIF","BMD","BND","BOB","BRL","BSD","BTN","BWP","BYN","BZD",
 "CAD","CDF","CHF","CLP","CNY","COP","CRC","CUP","CVE","CZK","DJF","DKK","DOP","DZD","EGP","ERN","ETB","EUR","FJD","FKP","GBP","GEL","GHS","GIP","GMD","GNF","GTQ","GYD",
 "HKD","HNL","HTG","HUF","IDR","ILS","INR","IQD","IRR","ISK","JMD","JOD","JPY","KES","KGS","KHR","KMF","KRW","KWD","KYD","KZT","LAK","LBP","LKR","LRD","LSL","LYD",
 "MAD","MDL","MGA","MKD","MMK","MNT","MOP","MRU","MUR","MVR","MWK","MXN","MYR","MZN","NAD","NGN","NIO","NOK","NPR","NZD","OMR","PAB","PEN","PGK","PHP","PKR","PLN","PYG",
 "QAR","RON","RSD","RUB","RWF","SAR","SBD","SCR","SDG","SEK","SGD","SHP","SLE","SOS","SRD","SSP","STN","SVC","SZL","THB","TJS","TMT","TND","TOP","TRY","TTD","TWD","TZS",
 "UAH","UGX","USD","UYU","UZS","VES","VND","VUV","WST","XAF","XCD","XOF","XPF","YER","ZAR","ZMW","ZWL"
];
function legalCurrencies() { try { const v=((Intl as any).supportedValuesOf?.("currency") as string[])||[]; return Array.from(new Set([...v,...FALLBACK])).filter(c=>!["XTS","XXX"].includes(c)).sort(); } catch { return [...FALLBACK].sort(); } }
const copy:Record<string,Record<string,string>>={
 sw:{Dashboard:"Dashibodi",Overview:"Muhtasari","Session Jobs":"Kazi za Vipindi","My Profile":"Wasifu Wangu",Availability:"Upatikanaji",Earnings:"Mapato",Wallet:"Pochi",Notifications:"Arifa",Referrals:"Rufaa",Settings:"Mipangilio","My Sessions":"Vipindi Vyangu","My Languages":"Lugha Zangu",Progress:"Maendeleo","Sign Out":"Ondoka"},
 fr:{Dashboard:"Tableau de bord",Overview:"Aperçu","Session Jobs":"Offres de cours","My Profile":"Mon profil",Availability:"Disponibilité",Earnings:"Revenus",Wallet:"Portefeuille",Notifications:"Notifications",Referrals:"Parrainages",Settings:"Paramètres","My Sessions":"Mes sessions","My Languages":"Mes langues",Progress:"Progrès","Sign Out":"Déconnexion"},
 es:{Dashboard:"Panel",Overview:"Resumen","Session Jobs":"Trabajos","My Profile":"Mi perfil",Availability:"Disponibilidad",Earnings:"Ganancias",Wallet:"Billetera",Notifications:"Notificaciones",Referrals:"Referidos",Settings:"Ajustes","My Sessions":"Mis sesiones","My Languages":"Mis idiomas",Progress:"Progreso","Sign Out":"Salir"},
 de:{Dashboard:"Übersicht",Overview:"Überblick","Session Jobs":"Sitzungsaufträge","My Profile":"Mein Profil",Availability:"Verfügbarkeit",Earnings:"Einnahmen",Wallet:"Wallet",Notifications:"Benachrichtigungen",Referrals:"Empfehlungen",Settings:"Einstellungen","My Sessions":"Meine Sitzungen","My Languages":"Meine Sprachen",Progress:"Fortschritt","Sign Out":"Abmelden"},
 hi:{Dashboard:"डैशबोर्ड",Overview:"अवलोकन","Session Jobs":"सत्र कार्य","My Profile":"मेरी प्रोफ़ाइल",Availability:"उपलब्धता",Earnings:"कमाई",Wallet:"वॉलेट",Notifications:"सूचनाएं",Referrals:"रेफ़रल",Settings:"सेटिंग्स","My Sessions":"मेरे सत्र","My Languages":"मेरी भाषाएँ",Progress:"प्रगति","Sign Out":"साइन आउट"},
 "zh-CN":{Dashboard:"控制面板",Overview:"概览","Session Jobs":"课程工作","My Profile":"我的资料",Availability:"可用时间",Earnings:"收入",Wallet:"钱包",Notifications:"通知",Referrals:"推荐",Settings:"设置","My Sessions":"我的课程","My Languages":"我的语言",Progress:"学习进度","Sign Out":"退出"},
 ar:{Dashboard:"لوحة التحكم",Overview:"نظرة عامة","Session Jobs":"وظائف الجلسات","My Profile":"ملفي",Availability:"التوفر",Earnings:"الأرباح",Wallet:"المحفظة",Notifications:"الإشعارات",Referrals:"الإحالات",Settings:"الإعدادات","My Sessions":"جلساتي","My Languages":"لغاتي",Progress:"التقدم","Sign Out":"تسجيل الخروج"}
};
const shared: Record<string, Record<string, string>> = {
  sw: { "Tutor Portal":"Tovuti ya Mkufunzi", "Learner Portal":"Tovuti ya Mwanafunzi", "Welcome back":"Karibu tena", "Track your learning journey and manage sessions":"Fuatilia safari yako ya kujifunza na usimamie vipindi", "Complete Account Verification":"Kamilisha Uthibitishaji wa Akaunti", "Email not verified":"Barua pepe haijathibitishwa", "Get Verified":"Thibitishwa", "Search":"Tafuta", "Language":"Lugha", "Current level":"Kiwango cha sasa", "Create Account":"Fungua Akaunti", "Sign In":"Ingia", "Register":"Jisajili", "Full name":"Jina kamili", "Email address":"Anwani ya barua pepe", "Password":"Nenosiri", "Confirm password":"Thibitisha nenosiri", "Save Changes":"Hifadhi Mabadiliko", "Cancel":"Ghairi", "Submit":"Wasilisha", "Apply":"Omba", "History":"Historia", "Available balance":"Salio linalopatikana", "Request Payout":"Omba Malipo", "No notifications yet":"Hakuna arifa bado" },
  fr: { "Tutor Portal":"Portail tuteur", "Learner Portal":"Portail apprenant", "Welcome back":"Bon retour", "Track your learning journey and manage sessions":"Suivez votre parcours et gérez vos sessions", "Complete Account Verification":"Terminer la vérification du compte", "Email not verified":"E-mail non vérifié", "Get Verified":"Se faire vérifier", "Search":"Rechercher", "Language":"Langue", "Current level":"Niveau actuel", "Create Account":"Créer un compte", "Sign In":"Connexion", "Register":"S’inscrire", "Full name":"Nom complet", "Email address":"Adresse e-mail", "Password":"Mot de passe", "Confirm password":"Confirmer le mot de passe", "Save Changes":"Enregistrer", "Cancel":"Annuler", "Submit":"Envoyer", "Apply":"Postuler", "History":"Historique", "Available balance":"Solde disponible", "Request Payout":"Demander un paiement", "No notifications yet":"Aucune notification" },
  es: { "Tutor Portal":"Portal del tutor", "Learner Portal":"Portal del estudiante", "Welcome back":"Bienvenido de nuevo", "Track your learning journey and manage sessions":"Sigue tu aprendizaje y gestiona tus sesiones", "Complete Account Verification":"Completar verificación", "Email not verified":"Correo no verificado", "Get Verified":"Verificarse", "Search":"Buscar", "Language":"Idioma", "Current level":"Nivel actual", "Create Account":"Crear cuenta", "Sign In":"Iniciar sesión", "Register":"Registrarse", "Full name":"Nombre completo", "Email address":"Correo electrónico", "Password":"Contraseña", "Confirm password":"Confirmar contraseña", "Save Changes":"Guardar cambios", "Cancel":"Cancelar", "Submit":"Enviar", "Apply":"Solicitar", "History":"Historial", "Available balance":"Saldo disponible", "Request Payout":"Solicitar retiro", "No notifications yet":"Aún no hay notificaciones" },
  de: { "Tutor Portal":"Tutorenportal", "Learner Portal":"Lernportal", "Welcome back":"Willkommen zurück", "Track your learning journey and manage sessions":"Verfolge deinen Lernweg und verwalte Sitzungen", "Complete Account Verification":"Kontoverifizierung abschließen", "Email not verified":"E-Mail nicht bestätigt", "Get Verified":"Verifizieren", "Search":"Suchen", "Language":"Sprache", "Current level":"Aktuelles Niveau", "Create Account":"Konto erstellen", "Sign In":"Anmelden", "Register":"Registrieren", "Full name":"Vollständiger Name", "Email address":"E-Mail-Adresse", "Password":"Passwort", "Confirm password":"Passwort bestätigen", "Save Changes":"Änderungen speichern", "Cancel":"Abbrechen", "Submit":"Absenden", "Apply":"Bewerben", "History":"Verlauf", "Available balance":"Verfügbares Guthaben", "Request Payout":"Auszahlung beantragen", "No notifications yet":"Noch keine Benachrichtigungen" },
  hi: { "Tutor Portal":"शिक्षक पोर्टल", "Learner Portal":"विद्यार्थी पोर्टल", "Welcome back":"वापसी पर स्वागत है", "Track your learning journey and manage sessions":"अपनी सीखने की यात्रा और सत्र प्रबंधित करें", "Complete Account Verification":"खाता सत्यापन पूरा करें", "Email not verified":"ईमेल सत्यापित नहीं है", "Get Verified":"सत्यापित करें", "Search":"खोजें", "Language":"भाषा", "Current level":"वर्तमान स्तर", "Create Account":"खाता बनाएँ", "Sign In":"साइन इन", "Register":"पंजीकरण", "Full name":"पूरा नाम", "Email address":"ईमेल पता", "Password":"पासवर्ड", "Confirm password":"पासवर्ड की पुष्टि करें", "Save Changes":"बदलाव सहेजें", "Cancel":"रद्द करें", "Submit":"जमा करें", "Apply":"आवेदन करें", "History":"इतिहास", "Available balance":"उपलब्ध शेष", "Request Payout":"भुगतान अनुरोध", "No notifications yet":"अभी कोई सूचना नहीं" },
  "zh-CN": { "Tutor Portal":"教师平台", "Learner Portal":"学习者平台", "Welcome back":"欢迎回来", "Track your learning journey and manage sessions":"跟踪学习进度并管理课程", "Complete Account Verification":"完成账户验证", "Email not verified":"邮箱未验证", "Get Verified":"进行验证", "Search":"搜索", "Language":"语言", "Current level":"当前水平", "Create Account":"创建账户", "Sign In":"登录", "Register":"注册", "Full name":"全名", "Email address":"电子邮箱", "Password":"密码", "Confirm password":"确认密码", "Save Changes":"保存更改", "Cancel":"取消", "Submit":"提交", "Apply":"申请", "History":"历史记录", "Available balance":"可用余额", "Request Payout":"申请提现", "No notifications yet":"暂无通知" },
  ar: { "Tutor Portal":"بوابة المدرّس", "Learner Portal":"بوابة المتعلم", "Welcome back":"مرحبًا بعودتك", "Track your learning journey and manage sessions":"تابع رحلة تعلمك وأدر جلساتك", "Complete Account Verification":"أكمل توثيق الحساب", "Email not verified":"البريد غير موثق", "Get Verified":"وثّق حسابك", "Search":"بحث", "Language":"اللغة", "Current level":"المستوى الحالي", "Create Account":"إنشاء حساب", "Sign In":"تسجيل الدخول", "Register":"التسجيل", "Full name":"الاسم الكامل", "Email address":"البريد الإلكتروني", "Password":"كلمة المرور", "Confirm password":"تأكيد كلمة المرور", "Save Changes":"حفظ التغييرات", "Cancel":"إلغاء", "Submit":"إرسال", "Apply":"تقديم", "History":"السجل", "Available balance":"الرصيد المتاح", "Request Payout":"طلب سحب", "No notifications yet":"لا توجد إشعارات" }
};
for (const locale of Object.keys(shared)) copy[locale] = { ...copy[locale], ...shared[locale] };
const dashboardCopy: Record<string, Record<string,string>> = {
 sw:{"Wallet Balance":"Salio la Pochi","Available to spend":"Inapatikana kutumia","Sessions Booked":"Vipindi Vilivyohifadhiwa","All time":"Wakati wote",Upcoming:"Vinavyokuja",Confirmed:"Imethibitishwa","Total Spent":"Jumla Iliyotumika","Completed sessions":"Vipindi vilivyokamilika","Total Earned":"Jumla ya Mapato","Sessions Done":"Vipindi Vilivyofanywa","Active Jobs":"Kazi Zinazoendelea","Needs Response":"Zinahitaji Jibu","Pending Payout":"Malipo Yanayosubiri","Account Type":"Aina ya Akaunti","Languages Learning":"Lugha Unazojifunza","Completed Sessions":"Vipindi Vilivyokamilika","Total Practice Hours":"Jumla ya Saa za Mazoezi","No languages added yet":"Bado hujaongeza lugha","No transactions yet":"Bado hakuna miamala","No payouts yet":"Bado hakuna malipo","Recent Completed Sessions":"Vipindi Vilivyokamilika Hivi Karibuni","No completed sessions yet":"Bado hakuna vipindi vilivyokamilika",Pending:"Inasubiri",Approved:"Imeidhinishwa",Rejected:"Imekataliwa",Completed:"Imekamilika",Open:"Wazi",Basic:"Msingi",Pro:"Pro"},
 fr:{"Wallet Balance":"Solde du portefeuille","Available to spend":"Disponible à dépenser","Sessions Booked":"Sessions réservées","All time":"Depuis toujours",Upcoming:"À venir",Confirmed:"Confirmé","Total Spent":"Total dépensé","Completed sessions":"Sessions terminées","Total Earned":"Total gagné","Sessions Done":"Sessions effectuées","Active Jobs":"Travaux actifs","Needs Response":"Réponse requise","Pending Payout":"Paiement en attente","Account Type":"Type de compte","Languages Learning":"Langues apprises","Completed Sessions":"Sessions terminées","Total Practice Hours":"Heures de pratique","No languages added yet":"Aucune langue ajoutée","No transactions yet":"Aucune transaction","No payouts yet":"Aucun paiement",Pending:"En attente",Approved:"Approuvé",Rejected:"Rejeté",Completed:"Terminé",Open:"Ouvert",Basic:"Basique",Pro:"Pro"},
 es:{"Wallet Balance":"Saldo de billetera","Available to spend":"Disponible para gastar","Sessions Booked":"Sesiones reservadas","All time":"Todo el tiempo",Upcoming:"Próximas",Confirmed:"Confirmado","Total Spent":"Total gastado","Completed sessions":"Sesiones completadas","Total Earned":"Total ganado","Sessions Done":"Sesiones realizadas","Active Jobs":"Trabajos activos","Needs Response":"Requiere respuesta","Pending Payout":"Pago pendiente","Account Type":"Tipo de cuenta","Languages Learning":"Idiomas aprendidos","Completed Sessions":"Sesiones completadas","Total Practice Hours":"Horas de práctica","No languages added yet":"No hay idiomas añadidos","No transactions yet":"No hay transacciones","No payouts yet":"No hay pagos",Pending:"Pendiente",Approved:"Aprobado",Rejected:"Rechazado",Completed:"Completado",Open:"Abierto",Basic:"Básico",Pro:"Pro"},
 de:{"Wallet Balance":"Wallet-Guthaben","Available to spend":"Zum Ausgeben verfügbar","Sessions Booked":"Gebuchte Sitzungen","All time":"Gesamt",Upcoming:"Bevorstehend",Confirmed:"Bestätigt","Total Spent":"Gesamtausgaben","Completed sessions":"Abgeschlossene Sitzungen","Total Earned":"Gesamteinnahmen","Sessions Done":"Durchgeführte Sitzungen","Active Jobs":"Aktive Aufträge","Needs Response":"Antwort erforderlich","Pending Payout":"Ausstehende Auszahlung","Account Type":"Kontotyp","Languages Learning":"Lernsprachen","Completed Sessions":"Abgeschlossene Sitzungen","Total Practice Hours":"Gesamte Übungsstunden","No languages added yet":"Noch keine Sprachen","No transactions yet":"Noch keine Transaktionen","No payouts yet":"Noch keine Auszahlungen",Pending:"Ausstehend",Approved:"Genehmigt",Rejected:"Abgelehnt",Completed:"Abgeschlossen",Open:"Offen",Basic:"Basis",Pro:"Pro"},
 hi:{"Wallet Balance":"वॉलेट शेष","Available to spend":"खर्च के लिए उपलब्ध","Sessions Booked":"बुक किए गए सत्र","All time":"कुल",Upcoming:"आगामी",Confirmed:"पुष्टि की गई","Total Spent":"कुल खर्च","Completed sessions":"पूर्ण सत्र","Total Earned":"कुल कमाई","Sessions Done":"पूर्ण किए सत्र","Active Jobs":"सक्रिय कार्य","Needs Response":"उत्तर आवश्यक","Pending Payout":"लंबित भुगतान","Account Type":"खाता प्रकार","Languages Learning":"सीखी जा रही भाषाएँ","Completed Sessions":"पूर्ण सत्र","Total Practice Hours":"कुल अभ्यास घंटे","No languages added yet":"अभी कोई भाषा नहीं","No transactions yet":"अभी कोई लेनदेन नहीं","No payouts yet":"अभी कोई भुगतान नहीं",Pending:"लंबित",Approved:"स्वीकृत",Rejected:"अस्वीकृत",Completed:"पूर्ण",Open:"खुला",Basic:"बेसिक",Pro:"प्रो"},
 "zh-CN":{"Wallet Balance":"钱包余额","Available to spend":"可用余额","Sessions Booked":"已预约课程","All time":"全部时间",Upcoming:"即将开始",Confirmed:"已确认","Total Spent":"总支出","Completed sessions":"已完成课程","Total Earned":"总收入","Sessions Done":"已完成课程","Active Jobs":"进行中的工作","Needs Response":"需要回复","Pending Payout":"待处理提现","Account Type":"账户类型","Languages Learning":"学习中的语言","Completed Sessions":"已完成课程","Total Practice Hours":"练习总时长","No languages added yet":"尚未添加语言","No transactions yet":"暂无交易","No payouts yet":"暂无提现",Pending:"待处理",Approved:"已批准",Rejected:"已拒绝",Completed:"已完成",Open:"开放",Basic:"基础",Pro:"专业"},
 ar:{"Wallet Balance":"رصيد المحفظة","Available to spend":"متاح للإنفاق","Sessions Booked":"الجلسات المحجوزة","All time":"كل الوقت",Upcoming:"القادمة",Confirmed:"مؤكد","Total Spent":"إجمالي الإنفاق","Completed sessions":"الجلسات المكتملة","Total Earned":"إجمالي الأرباح","Sessions Done":"الجلسات المنجزة","Active Jobs":"الوظائف النشطة","Needs Response":"تحتاج إلى رد","Pending Payout":"دفعة معلقة","Account Type":"نوع الحساب","Languages Learning":"اللغات التي تتعلمها","Completed Sessions":"الجلسات المكتملة","Total Practice Hours":"إجمالي ساعات التدريب","No languages added yet":"لم تتم إضافة لغات","No transactions yet":"لا توجد معاملات","No payouts yet":"لا توجد دفعات",Pending:"قيد الانتظار",Approved:"مقبول",Rejected:"مرفوض",Completed:"مكتمل",Open:"مفتوح",Basic:"أساسي",Pro:"احترافي"}
};
for (const locale of Object.keys(dashboardCopy)) copy[locale] = { ...copy[locale], ...dashboardCopy[locale] };
Object.assign(copy.sw,{"Complete Your Verification":"Kamilisha Uthibitishaji Wako","How was your session?":"Kipindi chako kilikuwaje?","Meeting Link Added":"Kiungo cha Mkutano Kimeongezwa","New Bid Received":"Zabuni Mpya Imepokelewa","New Session Booking":"Uhifadhi Mpya wa Kipindi","Profile Viewed":"Wasifu Umeangaliwa","Session Completed":"Kipindi Kimekamilika","Translation completed":"Tafsiri imekamilika","Tutor Accepted!":"Mkufunzi Amekubali!","Tutor Unavailable":"Mkufunzi Hapatikani","You Got the Session!":"Umepata Kipindi!","You're Verified! 🎉":"Umethibitishwa! 🎉"});
Object.assign(copy.fr,{"Complete Your Verification":"Terminez votre vérification","How was your session?":"Comment s’est passée votre session ?","Meeting Link Added":"Lien de réunion ajouté","New Bid Received":"Nouvelle offre reçue","New Session Booking":"Nouvelle réservation","Profile Viewed":"Profil consulté","Session Completed":"Session terminée","Translation completed":"Traduction terminée","Tutor Accepted!":"Tuteur accepté !","Tutor Unavailable":"Tuteur indisponible","You Got the Session!":"Vous avez obtenu la session !","You're Verified! 🎉":"Vous êtes vérifié ! 🎉"});
Object.assign(copy.es,{"Complete Your Verification":"Completa tu verificación","How was your session?":"¿Cómo fue tu sesión?","Meeting Link Added":"Enlace de reunión añadido","New Bid Received":"Nueva oferta recibida","New Session Booking":"Nueva reserva de sesión","Profile Viewed":"Perfil visto","Session Completed":"Sesión completada","Translation completed":"Traducción completada","Tutor Accepted!":"¡Tutor aceptado!","Tutor Unavailable":"Tutor no disponible","You Got the Session!":"¡Conseguiste la sesión!","You're Verified! 🎉":"¡Estás verificado! 🎉"});
Object.assign(copy.de,{"Complete Your Verification":"Verifizierung abschließen","How was your session?":"Wie war deine Sitzung?","Meeting Link Added":"Meeting-Link hinzugefügt","New Bid Received":"Neues Gebot erhalten","New Session Booking":"Neue Sitzungsbuchung","Profile Viewed":"Profil angesehen","Session Completed":"Sitzung abgeschlossen","Translation completed":"Übersetzung abgeschlossen","Tutor Accepted!":"Tutor hat angenommen!","Tutor Unavailable":"Tutor nicht verfügbar","You Got the Session!":"Du hast die Sitzung erhalten!","You're Verified! 🎉":"Du bist verifiziert! 🎉"});
Object.assign(copy.hi,{"Complete Your Verification":"अपना सत्यापन पूरा करें","How was your session?":"आपका सत्र कैसा रहा?","Meeting Link Added":"मीटिंग लिंक जोड़ा गया","New Bid Received":"नई बोली प्राप्त हुई","New Session Booking":"नई सत्र बुकिंग","Profile Viewed":"प्रोफ़ाइल देखी गई","Session Completed":"सत्र पूरा हुआ","Translation completed":"अनुवाद पूरा हुआ","Tutor Accepted!":"शिक्षक ने स्वीकार किया!","Tutor Unavailable":"शिक्षक उपलब्ध नहीं","You Got the Session!":"आपको सत्र मिला!","You're Verified! 🎉":"आप सत्यापित हैं! 🎉"});
Object.assign(copy["zh-CN"],{"Complete Your Verification":"完成您的验证","How was your session?":"您的课程怎么样？","Meeting Link Added":"已添加会议链接","New Bid Received":"收到新报价","New Session Booking":"新的课程预约","Profile Viewed":"资料已被查看","Session Completed":"课程已完成","Translation completed":"翻译已完成","Tutor Accepted!":"教师已接受！","Tutor Unavailable":"教师不可用","You Got the Session!":"您获得了该课程！","You're Verified! 🎉":"您已通过验证！🎉"});
Object.assign(copy.ar,{"Complete Your Verification":"أكمل التحقق من حسابك","How was your session?":"كيف كانت جلستك؟","Meeting Link Added":"تمت إضافة رابط الاجتماع","New Bid Received":"تم استلام عرض جديد","New Session Booking":"حجز جلسة جديد","Profile Viewed":"تمت مشاهدة الملف","Session Completed":"اكتملت الجلسة","Translation completed":"اكتملت الترجمة","Tutor Accepted!":"وافق المدرّس!","Tutor Unavailable":"المدرّس غير متاح","You Got the Session!":"حصلت على الجلسة!","You're Verified! 🎉":"تم توثيقك! 🎉"});
type Value={language:string;setLanguage:(v:string)=>void;currency:string;setCurrency:(v:string)=>void;currencies:string[];formatMoney:(usd:number|string)=>string;t:(s:string)=>string;locale:string;timezone:string;translationStatus:"ready"|"translating"|"offline";setupComplete:boolean;completeInitialSetup:()=>void};
const Context=createContext<Value|null>(null);
export function LocalizationProvider({children}:{children:React.ReactNode}){
 const defaults=useMemo(detectDefaults,[]);
 const [language,setLanguageState]=useState(()=>localStorage.getItem("linguamarket_language")||defaults.language);
 const [currency,setCurrencyState]=useState(()=>localStorage.getItem("linguamarket_currency")||defaults.currency);
 const [timezone,setTimezone]=useState(()=>localStorage.getItem("linguamarket_timezone")||defaults.timezone);
 const [translationStatus,setTranslationStatus]=useState<"ready"|"translating"|"offline">("ready");
 const [setupComplete,setSetupComplete]=useState(()=>localStorage.getItem("linguamarket_localization_setup")==="complete");
 const ratesQ=trpc.system.currencyRates.useQuery(undefined,{staleTime:21600000,retry:1}); const currencies=useMemo(legalCurrencies,[]);
 const meQ=trpc.auth.me.useQuery(undefined,{staleTime:300000,retry:false});
 const savePreferences=trpc.user.updatePreferences.useMutation();
 useEffect(()=>{const user=meQ.data as any;if(!user?.id)return;const locallyChosen=localStorage.getItem("linguamarket_localization_setup")==="complete";const l=locallyChosen?language:(user.preferredLanguage||language);const c=locallyChosen?currency:(user.preferredCurrency||currency);const z=locallyChosen?timezone:(user.preferredTimezone||timezone);setLanguageState(l);setCurrencyState(c);setTimezone(z);localStorage.setItem("linguamarket_language",l);localStorage.setItem("linguamarket_currency",c);localStorage.setItem("linguamarket_timezone",z);if(locallyChosen&&(user.preferredLanguage!==l||user.preferredCurrency!==c||user.preferredTimezone!==z))savePreferences.mutate({language:l as any,currency:c,timezone:z})},[meQ.data]);
 const persist=(l:string,c:string)=>{if((meQ.data as any)?.id)savePreferences.mutate({language:l as any,currency:c,timezone})};
 const setLanguage=(v:string)=>{setLanguageState(v);localStorage.setItem("linguamarket_language",v);persist(v,currency)}; const setCurrency=(v:string)=>{setCurrencyState(v);localStorage.setItem("linguamarket_currency",v);persist(language,v)};
 useEffect(()=>{document.documentElement.lang=language;document.documentElement.dir=language==="ar"?"rtl":"ltr"},[language]);
 const completeInitialSetup=()=>{localStorage.setItem("linguamarket_localization_setup","complete");setSetupComplete(true);persist(language,currency)};
 const value=useMemo<Value>(()=>({language,setLanguage,currency,setCurrency,currencies,locale:language,timezone,translationStatus,setupComplete,completeInitialSetup,t:s=>copy[language]?.[s]||s,formatMoney:usd=>{const amount=Number(usd)||0;const rate=Number((ratesQ.data?.rates as any)?.[currency]||(currency==="USD"?1:0));const converted=rate?amount*rate:amount;try{return new Intl.NumberFormat(language,{style:"currency",currency:rate?currency:"USD",minimumFractionDigits:converted>0&&converted<1?2:undefined,maximumFractionDigits:converted>0&&converted<1?4:2}).format(converted)}catch{return `${rate?currency:"USD"} ${converted.toFixed(converted<1?4:2)}`}}}),[language,currency,currencies,ratesQ.data,timezone,translationStatus,setupComplete]);
 return <Context.Provider value={value}><PageCopyTranslator language={language} currency={currency} formatMoney={value.formatMoney} onStatus={setTranslationStatus}/>{children}</Context.Provider>;
}
export function useLocalization(){const v=useContext(Context);if(!v)throw new Error("LocalizationProvider missing");return v}

const originals = new WeakMap<Text, { source: string; output: string }>();
type TranslatedAttribute = "placeholder" | "title" | "aria-label";
const attributeOriginals = new WeakMap<HTMLElement, Partial<Record<TranslatedAttribute, { source: string; output: string }>>>();
function PageCopyTranslator({ language, currency, formatMoney, onStatus }: { language: string; currency: string; formatMoney: (value:number|string)=>string; onStatus:(status:"ready"|"translating"|"offline")=>void }) {
  const translationMutation = trpc.system.translateUi.useMutation();
  const remoteCopy = useRef<Record<string,string>>({});
  useEffect(() => {
    let timer = 0;
    let active = true;
    let pending = false;
    let retryAfter = 0;
    try { remoteCopy.current = JSON.parse(localStorage.getItem(`linguamarket_page_copy_${language}`) || "{}"); } catch { remoteCopy.current = {}; }
    const eligible = (text: string) => text.length > 1 && text.length <= 350 && /[A-Za-zÀ-ÿ؀-ۿऀ-ॿ一-鿿]/.test(text) && !/^https?:|^www\.|^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(text) && !/^[\s\d.,+%$€£¥₹()-]+$/.test(text);
    const requestMissing = (texts: string[]) => {
      if (language === "en" || pending || Date.now() < retryAfter || !texts.length) return;
      pending = true;
      onStatus("translating");
      let succeeded = false;
      translationMutation.mutateAsync({ locale: language as any, texts: texts.slice(0, 60) }).then(data => {
        if (!active) return;
        texts.slice(0, 60).forEach((text, index) => { remoteCopy.current[text] = data.translations[index] || text; });
        try { localStorage.setItem(`linguamarket_page_copy_${language}`, JSON.stringify(remoteCopy.current)); } catch { /* storage may be unavailable */ }
        succeeded = true;
      }).catch(() => { if (active){retryAfter = Date.now() + 60_000;onStatus("offline");} })
        .finally(() => { if (!active) return; pending = false; if (succeeded){onStatus("ready");apply();} });
    };
    const apply = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Text | null;
      const missing = new Set<string>();
      while ((node = walker.nextNode() as Text | null)) {
        const parent = node.parentElement;
        if (!parent || parent.closest("[data-no-translate]") || ["SCRIPT","STYLE","NOSCRIPT","TEXTAREA","OPTION"].includes(parent.tagName)) continue;
        const current = node.nodeValue || "";
        let record = originals.get(node);
        if (!record || (current !== record.output && current !== record.source)) {
          record = { source: current, output: current };
          originals.set(node, record);
        }
        const original = record.source;
        const trimmed = original.trim();
        if (!trimmed) continue;
        let translated = language === "en" ? trimmed : (copy[language]?.[trimmed] || remoteCopy.current[trimmed]);
        if (!translated && language !== "en" && trimmed.startsWith("Welcome back,")) translated = `${copy[language]?.["Welcome back"] || "Welcome back"},${trimmed.slice("Welcome back,".length)}`;
        let output = translated ? original.replace(trimmed, translated) : original;
        output = convertVisibleCurrency(output, currency, formatMoney);
        if (node.nodeValue !== output) node.nodeValue = output;
        record.output = output;
        if (language !== "en" && !translated && eligible(trimmed)) missing.add(trimmed);
      }
      document.querySelectorAll<HTMLElement>("input[placeholder],textarea[placeholder],[title],[aria-label]").forEach(element => {
        if (element.closest("[data-no-translate]")) return;
        const records = attributeOriginals.get(element) || {};
        attributeOriginals.set(element, records);
        for (const attr of ["placeholder","title","aria-label"] as const) {
          const current = element.getAttribute(attr); if (!current) continue;
          let record = records[attr];
          if (!record || (current !== record.source && current !== record.output)) {
            record = { source: current, output: current };
            records[attr] = record;
          }
          const original = record.source;
          const translated = translateFormText(original, language) || copy[language]?.[original] || remoteCopy.current[original];
          const output = language === "en" ? original : (translated || original);
          if (element.getAttribute(attr) !== output) element.setAttribute(attr, output);
          record.output = output;
          if (language !== "en" && !translated && eligible(original)) missing.add(original);
        }
      });
      requestMissing(Array.from(missing));
    };
    apply();
    const observer = new MutationObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(apply, 20); });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label"] });
    return () => { active = false; observer.disconnect(); window.clearTimeout(timer); };
  }, [language, currency, formatMoney]);
  return null;
}

const FORM_COPY: Record<string, Record<string,string>> = {
  sw: { "Search jobs, languages, countries, or words…":"Tafuta kazi, lugha, nchi au maneno…", "Search questions…":"Tafuta maswali…", "Search by name or language…":"Tafuta kwa jina au lugha…", "Search teaching and translation jobs…":"Tafuta kazi za kufundisha na kutafsiri…", "Search languages…":"Tafuta lugha…", "Search languages...":"Tafuta lugha…", "Search countries…":"Tafuta nchi…", "Search code or currency…":"Tafuta msimbo au sarafu…", "Search and add languages...":"Tafuta na uongeze lugha…", "Search...":"Tafuta…" },
  fr: { "Search jobs, languages, countries, or words…":"Rechercher des emplois, langues, pays ou mots…", "Search questions…":"Rechercher des questions…", "Search by name or language…":"Rechercher par nom ou langue…", "Search teaching and translation jobs…":"Rechercher des offres d’enseignement et de traduction…", "Search languages…":"Rechercher des langues…", "Search languages...":"Rechercher des langues…", "Search countries…":"Rechercher des pays…", "Search code or currency…":"Rechercher un code ou une devise…", "Search and add languages...":"Rechercher et ajouter des langues…", "Search...":"Rechercher…" },
  es: { "Search jobs, languages, countries, or words…":"Buscar trabajos, idiomas, países o palabras…", "Search questions…":"Buscar preguntas…", "Search by name or language…":"Buscar por nombre o idioma…", "Search teaching and translation jobs…":"Buscar trabajos de enseñanza y traducción…", "Search languages…":"Buscar idiomas…", "Search languages...":"Buscar idiomas…", "Search countries…":"Buscar países…", "Search code or currency…":"Buscar código o moneda…", "Search and add languages...":"Buscar y añadir idiomas…", "Search...":"Buscar…" },
  de: { "Search jobs, languages, countries, or words…":"Jobs, Sprachen, Länder oder Wörter suchen…", "Search questions…":"Fragen suchen…", "Search by name or language…":"Nach Name oder Sprache suchen…", "Search teaching and translation jobs…":"Lehr- und Übersetzungsjobs suchen…", "Search languages…":"Sprachen suchen…", "Search languages...":"Sprachen suchen…", "Search countries…":"Länder suchen…", "Search code or currency…":"Code oder Währung suchen…", "Search and add languages...":"Sprachen suchen und hinzufügen…", "Search...":"Suchen…" },
  ar: { "Search jobs, languages, countries, or words…":"ابحث عن وظائف أو لغات أو بلدان أو كلمات…", "Search questions…":"ابحث في الأسئلة…", "Search by name or language…":"ابحث بالاسم أو اللغة…", "Search teaching and translation jobs…":"ابحث عن وظائف التدريس والترجمة…", "Search languages…":"ابحث عن اللغات…", "Search languages...":"ابحث عن اللغات…", "Search countries…":"ابحث عن البلدان…", "Search code or currency…":"ابحث عن رمز أو عملة…", "Search and add languages...":"ابحث عن اللغات وأضفها…", "Search...":"بحث…" },
  hi: { "Search jobs, languages, countries, or words…":"काम, भाषाएँ, देश या शब्द खोजें…", "Search questions…":"प्रश्न खोजें…", "Search by name or language…":"नाम या भाषा से खोजें…", "Search teaching and translation jobs…":"शिक्षण और अनुवाद कार्य खोजें…", "Search languages…":"भाषाएँ खोजें…", "Search languages...":"भाषाएँ खोजें…", "Search countries…":"देश खोजें…", "Search code or currency…":"कोड या मुद्रा खोजें…", "Search and add languages...":"भाषाएँ खोजें और जोड़ें…", "Search...":"खोजें…" },
  "zh-CN": { "Search jobs, languages, countries, or words…":"搜索工作、语言、国家或词语…", "Search questions…":"搜索问题…", "Search by name or language…":"按姓名或语言搜索…", "Search teaching and translation jobs…":"搜索教学和翻译工作…", "Search languages…":"搜索语言…", "Search languages...":"搜索语言…", "Search countries…":"搜索国家…", "Search code or currency…":"搜索代码或货币…", "Search and add languages...":"搜索并添加语言…", "Search...":"搜索…" },
};
export function translateFormText(text:string, language:string) {
  if (language === "en") return text;
  const dynamic = text.match(/^(Type|Enter) the (.+) translation$/);
  if (dynamic) {
    const target = dynamic[2];
    const templates:Record<string,string>={sw:`Andika tafsiri ya ${target}`,fr:`Saisissez la traduction en ${target}`,es:`Escribe la traducción en ${target}`,de:`Gib die Übersetzung auf ${target} ein`,ar:`اكتب الترجمة إلى ${target}`,hi:`${target} अनुवाद लिखें`,"zh-CN":`输入${target}翻译`};
    return templates[language] || text;
  }
  return FORM_COPY[language]?.[text] || "";
}

function detectDefaults(){
 const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";const locale=navigator.language||"en";const region=(locale.split("-")[1]||"").toUpperCase();
 const currencyByRegion:Record<string,string>={KE:"KES",UG:"UGX",TZ:"TZS",RW:"RWF",BI:"BIF",CD:"CDF",NG:"NGN",GH:"GHS",ZA:"ZAR",ZM:"ZMW",IN:"INR",CN:"CNY",AE:"AED",GB:"GBP",US:"USD",CA:"CAD",AU:"AUD",JP:"JPY"};
 const timezoneCurrency:Record<string,string>={"Africa/Nairobi":"KES","Africa/Kampala":"UGX","Africa/Dar_es_Salaam":"TZS","Africa/Kigali":"RWF","Asia/Kolkata":"INR","Asia/Shanghai":"CNY","Asia/Dubai":"AED"};
 const base=locale.toLowerCase().startsWith("zh")?"zh-CN":locale.split("-")[0];const language=UI_LANGUAGES.some(item=>item.code===base)?base:"en";
 return{language,currency:currencyByRegion[region]||timezoneCurrency[timezone]||"USD",timezone};
}

function convertVisibleCurrency(text:string, currency:string, formatMoney:(value:number|string)=>string) {
  if (currency === "USD") return text;
  return text
    .replace(/(?:US)?\$\s*([0-9][0-9,]*(?:\.[0-9]+)?)/g, (_match, amount) => formatMoney(Number(String(amount).replace(/,/g,""))))
    .replace(/\bUSD\s+([0-9][0-9,]*(?:\.[0-9]+)?)/g, (_match, amount) => formatMoney(Number(String(amount).replace(/,/g,""))));
}

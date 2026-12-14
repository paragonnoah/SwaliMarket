import { useMemo, useState } from "react";
import { Check, Globe2, Search } from "lucide-react";
import { UI_LANGUAGES, useLocalization } from "@/contexts/LocalizationContext";

const setupCopy:Record<string,{tagline:string;language:string;currency:string;search:string;continue:string;later:string}>={
 en:{tagline:"Your language. Your currency. Your experience.",language:"Choose your language",currency:"Choose your display currency",search:"Search by currency code or name…",continue:"Continue to LinguaMarket",later:"You can change these preferences later from the header."},
 sw:{tagline:"Lugha yako. Sarafu yako. Uzoefu wako.",language:"Chagua lugha yako",currency:"Chagua sarafu ya kuonyesha",search:"Tafuta kwa msimbo au jina la sarafu…",continue:"Endelea kwenye LinguaMarket",later:"Unaweza kubadilisha mapendeleo haya baadaye kutoka kwenye kichwa cha ukurasa."},
 fr:{tagline:"Votre langue. Votre devise. Votre expérience.",language:"Choisissez votre langue",currency:"Choisissez votre devise d’affichage",search:"Rechercher par code ou nom de devise…",continue:"Continuer vers LinguaMarket",later:"Vous pourrez modifier ces préférences plus tard dans l’en-tête."},
 es:{tagline:"Tu idioma. Tu moneda. Tu experiencia.",language:"Elige tu idioma",currency:"Elige la moneda de visualización",search:"Buscar por código o nombre de moneda…",continue:"Continuar a LinguaMarket",later:"Puedes cambiar estas preferencias más tarde desde el encabezado."},
 de:{tagline:"Deine Sprache. Deine Währung. Dein Erlebnis.",language:"Wähle deine Sprache",currency:"Wähle deine Anzeigewährung",search:"Nach Währungscode oder -name suchen…",continue:"Weiter zu LinguaMarket",later:"Du kannst diese Einstellungen später im Kopfbereich ändern."},
 ar:{tagline:"لغتك. عملتك. تجربتك.",language:"اختر لغتك",currency:"اختر عملة العرض",search:"ابحث برمز العملة أو اسمها…",continue:"المتابعة إلى LinguaMarket",later:"يمكنك تغيير هذه التفضيلات لاحقًا من رأس الصفحة."},
 hi:{tagline:"आपकी भाषा। आपकी मुद्रा। आपका अनुभव।",language:"अपनी भाषा चुनें",currency:"प्रदर्शन मुद्रा चुनें",search:"मुद्रा के कोड या नाम से खोजें…",continue:"LinguaMarket पर जारी रखें",later:"आप इन प्राथमिकताओं को बाद में हेडर से बदल सकते हैं।"},
 "zh-CN":{tagline:"您的语言，您的货币，您的体验。",language:"选择您的语言",currency:"选择显示货币",search:"按货币代码或名称搜索…",continue:"继续前往 LinguaMarket",later:"您可以稍后在页面顶部更改这些偏好设置。"},
};
export default function InitialLocalizationSetup(){
 const{setupComplete,completeInitialSetup,language,setLanguage,currency,setCurrency,currencies}=useLocalization();const[query,setQuery]=useState("");
 const words=setupCopy[language]||setupCopy.en;
 const filtered=useMemo(()=>currencies.filter(code=>`${code} ${currencyName(code,language)} ${aliases[code]||""}`.toLowerCase().includes(query.toLowerCase().trim())),[currencies,language,query]);
 if(setupComplete)return null;
 return <div data-no-translate role="dialog" aria-modal="true" aria-label="Choose language and currency" style={{position:"fixed",inset:0,zIndex:10000,background:"linear-gradient(145deg,#eef2ff,#f8fafc 48%,#f5f3ff)",display:"grid",placeItems:"center",padding:16,fontFamily:"'DM Sans',sans-serif",overflowY:"auto"}}>
  <div style={{width:"100%",maxWidth:640,background:"white",border:"1px solid #e2e8f0",borderRadius:24,boxShadow:"0 24px 80px rgba(51,65,85,.18)",padding:"clamp(20px,5vw,38px)"}}>
   <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}><img src="/favicon.svg" alt="LinguaMarket" style={{width:44,height:44,borderRadius:12}}/><div><b style={{fontSize:18,color:"#111827"}}>LinguaMarket</b><p style={{fontSize:12,color:"#64748b",margin:2}}>{words.tagline}</p></div></div>
   <h1 style={{fontSize:"clamp(23px,5vw,32px)",lineHeight:1.18,color:"#111827",fontWeight:850,margin:"0 0 7px"}}>{words.language}</h1><p style={{color:"#64748b",fontSize:14,margin:"0 0 16px"}}>Chagua lugha · भाषा चुनें · 选择语言 · اختر لغتك</p>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(135px,1fr))",gap:8,marginBottom:24}}>{UI_LANGUAGES.map(item=><button key={item.code} onClick={()=>setLanguage(item.code)} style={{padding:"11px 12px",borderRadius:11,border:item.code===language?"2px solid #6366f1":"1px solid #e2e8f0",background:item.code===language?"#eef2ff":"white",color:"#1e293b",fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"space-between",gap:7}}><span>{item.label}</span>{item.code===language&&<Check size={15} color="#4f46e5"/>}</button>)}</div>
   <h2 style={{fontSize:18,color:"#111827",fontWeight:800,margin:"0 0 10px"}}>{words.currency}</h2>
   <div style={{position:"relative",marginBottom:9}}><Search size={16} style={{position:"absolute",left:13,top:13,color:"#94a3b8"}}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={words.search} style={{width:"100%",boxSizing:"border-box",padding:"11px 12px 11px 39px",borderRadius:11,border:"1px solid #cbd5e1",fontSize:14,outline:"none"}}/></div>
   <div style={{height:180,overflowY:"auto",border:"1px solid #e2e8f0",borderRadius:12,padding:5}}>{filtered.map(code=><button key={code} onClick={()=>setCurrency(code)} style={{width:"100%",display:"grid",gridTemplateColumns:"45px 1fr 18px",textAlign:"left",gap:8,padding:"9px 10px",border:0,borderRadius:8,background:code===currency?"#eef2ff":"transparent",color:"#334155",cursor:"pointer"}}><b>{code}</b><span>{currencyName(code,language)}</span>{code===currency&&<Check size={15} color="#4f46e5"/>}</button>)}</div>
   <button onClick={completeInitialSetup} style={{width:"100%",marginTop:18,padding:14,border:0,borderRadius:12,background:"linear-gradient(135deg,#6366f1,#8b5cf6)",color:"white",fontSize:15,fontWeight:800,cursor:"pointer",display:"flex",justifyContent:"center",alignItems:"center",gap:8}}><Globe2 size={18}/>{words.continue}</button>
   <p style={{fontSize:11,color:"#94a3b8",textAlign:"center",margin:"11px 0 0"}}>{words.later}</p>
  </div>
 </div>;
}
function currencyName(code:string,locale:string){try{return new Intl.DisplayNames([locale],{type:"currency"}).of(code)||code}catch{return code}}
const aliases:Record<string,string>={KES:"Kenya shilling KSh",UGX:"Uganda shilling",TZS:"Tanzania shilling TSh TSH",AED:"UAE dirham",INR:"India rupee",CNY:"China yuan renminbi"};

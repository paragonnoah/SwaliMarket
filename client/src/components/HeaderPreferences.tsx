import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalization, UI_LANGUAGES } from "@/contexts/LocalizationContext";
import { Check, ChevronDown, Coins, Languages, Search } from "lucide-react";

export default function HeaderPreferences({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, currency, setCurrency, currencies, translationStatus } = useLocalization();
  const [languageOpen, setLanguageOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const filtered = useMemo(() => currencies.filter(c => `${c} ${currencyName(c, language)} ${currencyAliases[c] || ""}`.toLowerCase().includes(query.trim().toLowerCase())), [currencies, query, language]);
  useEffect(() => { const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) { setCurrencyOpen(false); setLanguageOpen(false); } }; document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close); }, []);
  const control: React.CSSProperties = { color: "#e5e7eb", background: "#111827", border: "1px solid rgba(255,255,255,.14)", borderRadius: 7, padding: compact ? "4px" : "7px 8px", fontSize: compact ? 9 : 11, cursor: "pointer", height: compact ? 27 : 32 };
  return <div ref={root} data-no-translate aria-label="Language and currency" style={{ display: "flex", alignItems: "center", gap: compact ? 3 : 6, position: "relative", minWidth: 0 }}>
    <span aria-label={`Translation ${translationStatus}`} title={translationStatus === "translating" ? "Translating page…" : translationStatus === "offline" ? "Using saved translations; live translation temporarily unavailable" : "Translation ready"} style={{ width: 6, height: 6, flexShrink: 0, borderRadius: "50%", background: translationStatus === "translating" ? "#f59e0b" : translationStatus === "offline" ? "#ef4444" : "#22c55e", boxShadow: translationStatus === "translating" ? "0 0 0 3px rgba(245,158,11,.15)" : "none" }} />
    {!compact && <Languages size={14} color="#a5b4fc" />}
    <button type="button" aria-haspopup="listbox" aria-expanded={languageOpen} title="Platform language" onClick={() => { setLanguageOpen(v => !v); setCurrencyOpen(false); }} style={{ ...control, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, width: compact ? 46 : 58 }}>{languageShort(language)}<ChevronDown size={compact ? 9 : 12} /></button>
    {languageOpen && <div role="listbox" aria-label="Choose platform language" style={{ position: "absolute", zIndex: 501, right: compact ? 0 : 92, top: 38, width: 220, maxWidth: "calc(100vw - 24px)", padding: 8, borderRadius: 12, background: "#111827", border: "1px solid rgba(255,255,255,.16)", boxShadow: "0 18px 50px rgba(0,0,0,.45)" }}>
      {UI_LANGUAGES.map(item => <button type="button" key={item.code} onClick={() => { setLanguage(item.code); setLanguageOpen(false); }} style={{ width: "100%", display: "grid", gridTemplateColumns: "38px 1fr 16px", gap: 8, alignItems: "center", padding: "9px", border: 0, borderRadius: 7, color: "#e5e7eb", background: item.code === language ? "rgba(99,102,241,.22)" : "transparent", cursor: "pointer", textAlign: "left", fontSize: 12 }}><b>{languageShort(item.code)}</b><span>{item.label}</span>{item.code === language && <Check size={13} color="#a5b4fc" />}</button>)}
    </div>}
    {!compact && <Coins size={14} color="#a5b4fc" />}
    <button type="button" aria-haspopup="listbox" aria-expanded={currencyOpen} onClick={() => { setCurrencyOpen(v => !v); setLanguageOpen(false); }} style={{ ...control, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, width: compact ? 52 : 84 }}>{currency}<ChevronDown size={compact ? 9 : 12} /></button>
    {currencyOpen && <div role="listbox" aria-label="Choose display currency" style={{ position: "absolute", zIndex: 500, right: 0, top: 38, width: 270, maxWidth: "calc(100vw - 24px)", padding: 8, borderRadius: 12, background: "#111827", border: "1px solid rgba(255,255,255,.16)", boxShadow: "0 18px 50px rgba(0,0,0,.45)" }}>
      <div style={{ position: "relative", marginBottom: 7 }}><Search size={13} style={{ position: "absolute", left: 10, top: 10, color: "#9ca3af" }} /><input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Search code or currency…" style={{ width: "100%", boxSizing: "border-box", padding: "8px 8px 8px 30px", borderRadius: 8, border: "1px solid rgba(255,255,255,.13)", background: "#0b1220", color: "white", fontSize: 12, outline: "none" }} /></div>
      <div style={{ maxHeight: 280, overflowY: "auto" }}>{filtered.map(code => <button type="button" key={code} onClick={() => { setCurrency(code); setCurrencyOpen(false); setQuery(""); }} style={{ width: "100%", display: "grid", gridTemplateColumns: "42px 1fr 16px", gap: 7, alignItems: "center", padding: "8px", border: 0, borderRadius: 7, color: "#e5e7eb", background: code === currency ? "rgba(99,102,241,.22)" : "transparent", cursor: "pointer", textAlign: "left", fontSize: 11 }}><b>{code}</b><span style={{ color: "#aeb7c7", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currencyName(code, language)}</span>{code === currency && <Check size={13} color="#a5b4fc" />}</button>)}</div>
      {!filtered.length && <p style={{ color: "#9ca3af", padding: 14, textAlign: "center", fontSize: 12 }}>No currency found</p>}
    </div>}
  </div>;
}

function currencyName(code: string, locale: string) { try { return new Intl.DisplayNames([locale], { type: "currency" }).of(code) || code; } catch { return code === "KES" ? "Kenyan Shilling" : code; } }
const currencyAliases: Record<string,string> = { KES:"Kenyan shilling KSh", UGX:"Ugandan shilling USh", TZS:"Tanzanian shilling TSh TSH", RWF:"Rwandan franc", NGN:"Naira", GHS:"Cedi", ZAR:"Rand", BIF:"Franc", CDF:"Congolese franc", ETB:"Birr", SOS:"Shilling", SSP:"South Sudanese pound", SDG:"Sudanese pound", ZMW:"Kwacha", MWK:"Kwacha", MZN:"Metical", BWP:"Pula", NAD:"Namibian dollar", AOA:"Kwanza", XAF:"Central African CFA franc", XOF:"West African CFA franc" };
function languageShort(code:string) { return code === "zh-CN" ? "ZH" : code.toUpperCase(); }

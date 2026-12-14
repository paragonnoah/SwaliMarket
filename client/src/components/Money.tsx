import { useLocalization } from "@/contexts/LocalizationContext";

export default function Money({ amount, suffix, showBase = false, className, style }: { amount:number|string; suffix?:string; showBase?:boolean; className?:string; style?:React.CSSProperties }) {
  const { currency, formatMoney } = useLocalization();
  const usd=Number(amount)||0; const converted=formatMoney(usd);
  return <span className={className} style={style} title={currency === "USD" ? "Platform base currency: USD" : `${converted} · approximately US$${usd.toFixed(2)}. Your payment provider may use a slightly different rate.`}>
    {converted}{suffix || ""}{showBase && currency !== "USD" && <small style={{display:"block",opacity:.62,fontSize:".72em"}}>≈ US${usd.toFixed(2)}</small>}
  </span>;
}

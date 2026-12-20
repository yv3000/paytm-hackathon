"use client";
import {useCallback,useEffect,useState} from "react";
import {api,Data,money} from "./lib";
import {useAuth} from "./demo-access";

export default function MerchantGrowth({screen}:{screen:string}) {
  const {account}=useAuth();
  const [data,setData]=useState<Data|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [amount,setAmount]=useState("1000");
  const [rate,setRate]=useState("12");
  const [days,setDays]=useState("30");
  const [borrower,setBorrower]=useState("");
  const services=screen==="Business services";
  const load=useCallback(async()=>{
    const result=await api(services?"/growth/services":"/peer");
    setData(result);
  },[services]);
  useEffect(()=>{setData(null);setError("");setNotice("");load().catch(e=>setError(e.message));},[load,screen]);
  async function act(path:string,body:Data) {
    setBusy(true);setError("");setNotice("");
    try {await api(path,body);await load();setNotice("Demo update saved.");}
    catch(e){setError(e instanceof Error?e.message:"Request failed.");}
    finally{setBusy(false);}
  }
  return <div className="space">
    <div className="notice">Simulation only · No real payments, service activation or investment takes place.</div>
    {error && <div className="notice error" role="alert">{error}</div>}
    {notice && <div className="notice" role="status">{notice}</div>}
    <button className="button secondary" disabled={busy} onClick={()=>load().catch(e=>setError(e.message))}>Refresh activity</button>
    {!data && !error && <p>Loading…</p>}
    {data && services && <>
      <div className="card"><h3>Settlement-based recommendations</h3>
        <p>Average daily settlements · {money(data.metrics.average_daily_paise)}</p>
        <p>Suggestions use illustrative rules and synthetic transaction history. Gold and SIP cards let you record interest for further exploration.</p></div>
      <div className="grid3">{data.services.map((s:Data)=><div className="card" key={s.id}>
        <span className="badge">{s.recommended?"Recommended":"Explore"}</span>
        <h3>{s.name}</h3><p>{s.description}</p><p>{s.reason}</p>
        <button className="button secondary" disabled={busy||s.interested} onClick={()=>act("/growth/services/interest",{service:s.id})}>{s.interested?"Interest recorded":"Express interest"}</button>
      </div>)}</div>
    </>}
    {data && !services && <>
      {account.role==="merchant" && <div className="card">
        <h3>Offer surplus to another merchant</h3>
        <p>Estimated available surplus · {money(data.capacity.available_paise)}</p>
        <p>Estimate uses 30 days of settlements less a reserve, outstanding restock loans and committed peer offers. It does not represent a bank balance.</p>
        <form onSubmit={e=>{e.preventDefault();act("/peer/offers",{borrower_id:Number(borrower||data.peers[0]?.id),principal_paise:Math.round(Number(amount)*100),annual_rate_bps:Math.round(Number(rate)*100),days:Number(days)});}}>
          <div className="grid3">
            <label className="formfield">Borrower<select required value={borrower||String(data.peers[0]?.id||"")} onChange={e=>setBorrower(e.target.value)}>{data.peers.map((p:Data)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="formfield">Amount (₹)<input type="number" min=".01" step=".01" required value={amount} onChange={e=>setAmount(e.target.value)}/></label>
            <label className="formfield">Annual interest (%)<input type="number" min="0" max="24" step=".01" required value={rate} onChange={e=>setRate(e.target.value)}/></label>
            <label className="formfield">Term (days)<input type="number" min="7" max="90" required value={days} onChange={e=>setDays(e.target.value)}/></label>
          </div>
          <p>Estimated simple interest · {money(Math.round(Number(amount)*100*Number(rate)*Number(days)/36500))}</p>
          <button className="button" disabled={busy||!data.peers.length}>Create demo offer</button>
        </form>
      </div>}
      <div className="card"><h3>Peer lending activity</h3>
        {!data.loans.length && <p>No peer offers yet.</p>}
        {data.loans.map((l:Data)=>{
          const actions=account.role==="lender"?(l.status==="pending_review"?["approve","decline"]:[]):
            account.merchant_id===l.borrower_id?(l.status==="offered"?["accept","decline"]:l.status==="funded"?["repay"]:[]):
            l.status==="offered"?["cancel"]:[];
          return <div className="card soft space" key={l.id}>
            <strong>#{l.id} · {l.source_name} → {l.borrower_name}</strong>
            <p>{money(l.principal_paise)} · {(l.annual_rate_bps/100).toFixed(2)}% annual · {l.days} days</p>
            <p>Interest {money(l.interest_paise)} · Total {money(l.principal_paise+l.interest_paise)}</p>
            <p>Status · {l.status.replaceAll("_"," ")}</p><p>Offer → Borrower accepts terms → Lending partner reviews → Simulated funding → Repayment</p>
            {actions.map(a=><button key={a} className="button secondary" disabled={busy} onClick={()=>act(`/peer/${l.id}/decision`,{action:a})}>{a==="repay"?"Simulate repayment":a==="accept"?"Accept terms":a==="approve"?"Approve simulation":a[0].toUpperCase()+a.slice(1)}</button>)}
          </div>;
        })}
      </div>
    </>}
  </div>;
}

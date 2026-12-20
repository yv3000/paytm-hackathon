"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {Coins,TrendingUp,Wallet,Landmark,RefreshCw,ArrowRight} from "lucide-react";
import {api,Data,money} from "./lib";
import {useAuth} from "./demo-access";

export default function MerchantGrowth({screen}:{screen:string}) {
  const {account}=useAuth();
  const [data,setData]=useState<Data|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const [amount,setAmount]=useState("1000"),[rate,setRate]=useState("12"),[days,setDays]=useState("30"),[borrower,setBorrower]=useState("");
  const [kind,setKind]=useState("gold"),[months,setMonths]=useState("12"),[planAmount,setPlanAmount]=useState("1000");
  const [cash,setCash]=useState(""),[reserve,setReserve]=useState(""),[budgetOpen,setBudgetOpen]=useState(false);
  const [filter,setFilter]=useState("all");
  const pending=useRef<Record<string,string>>({});
  const working=useRef(false);
  const services=screen==="Business services";
  const load=useCallback(async()=>{
    const result=await api(services?"/growth/services":"/peer");
    setData(result);
  },[services]);
  useEffect(()=>{setData(null);setError("");setNotice("");setFilter("all");load().catch(e=>setError(e.message));},[load,screen]);
  useEffect(()=>{
    const timer=window.setInterval(()=>{if(!working.current)load().catch(()=>{});},8000);
    return ()=>window.clearInterval(timer);
  },[load]);
  async function act(path:string,body:Data) {
    if(working.current)return;
    working.current=true;setBusy(true);setError("");setNotice("");
    const signature=path+JSON.stringify(body);
    const key=pending.current[signature]||(pending.current[signature]=crypto.randomUUID());
    try {
      await api(path,body,key);
      delete pending.current[signature];
      setNotice("Saved. Your workspace has been updated.");
      await load();setBudgetOpen(false);
    } catch(e){setError(e instanceof Error?e.message:"Request failed.");}
    finally{working.current=false;setBusy(false);}
  }
  const capacity=data&&(services?data.metrics:data.capacity);
  const savings=data?.services?.filter((s:Data)=>["gold","sip"].includes(s.id))||[];
  const loans=(data?.loans||[]).filter((l:Data)=>filter==="all"||l.status===filter);
  return <div className="growth-section">
    <div className="growth-hero">
      <div><span className="tag">{services?"BUSINESS GROWTH":"MERCHANT NETWORK"}</span><h2>{services?"Put your next rupee to work.":"Connect surplus with a restock need."}</h2><p>{services?"Discover useful services and plan savings around your business commitments.":"Clear annual rates, borrower consent and a shared lending partner review."}</p></div>
      {services?<TrendingUp size={46}/>:<Landmark size={46}/>}
    </div>
    <div className="sectionhead"><p className="small muted">Demo workspace · Simulated money and investment plans · Updates every 8 seconds</p><button className="button secondary" disabled={busy} onClick={()=>{setError("");load().catch(e=>setError(e.message));}}><RefreshCw size={15}/> Refresh</button></div>
    {error&&<div className="notice error" role="alert">{error}</div>}
    {notice&&<div className="notice" role="status">{notice}</div>}
    {!data&&!error&&<p>Loading your workspace…</p>}
    {capacity&&<>
      <div className="grid3">
        <div className="card"><span className="small muted">Demo cash balance</span><h2>{money(capacity.cash_paise)}</h2><span className="small muted">Editable planning balance</span></div>
        <div className="card"><span className="small muted">Protected & committed</span><h2>{money(capacity.cash_paise-capacity.available_paise)}</h2><span className="small muted">Reserve, debt, peer offers, stock and savings</span></div>
        <div className="card"><span className="small muted">Available to allocate</span><h2>{money(capacity.available_paise)}</h2><button className="linkbtn" onClick={()=>{setCash(String(capacity.cash_paise/100));setReserve(String(capacity.operating_reserve_paise/100));setBudgetOpen(!budgetOpen);}}>Edit demo budget</button></div>
      </div>
      <details className="card"><summary>See where your budget goes</summary><p>Business reserve and outstanding restock loans · {money(capacity.reserve_paise)}</p><p>Open peer offers · {money(capacity.committed_paise)}</p><p>Stock purchase plans · {money(capacity.restock_paise)}</p><p>Gold plans and first SIP contributions · {money(capacity.savings_paise)}</p><p className="small muted">This balance is for the demo. It is not connected to a bank account.</p></details>
      {budgetOpen&&<form className="card" onSubmit={e=>{e.preventDefault();act("/growth/budget",{cash_paise:Math.round(Number(cash)*100),reserve_paise:Math.round(Number(reserve)*100)});}}><h3>Set your planning budget</h3><div className="grid3"><label className="formfield">Demo cash (₹)<input type="number" required min="0" step=".01" value={cash} onChange={e=>setCash(e.target.value)}/></label><label className="formfield">Business reserve (₹)<input type="number" required min="0" step=".01" value={reserve} onChange={e=>setReserve(e.target.value)}/></label></div><div className="growth-actions"><button className="button" disabled={busy}>Save budget</button><button className="button secondary" type="button" onClick={()=>setBudgetOpen(false)}>Close</button></div></form>}
    </>}
    {data&&services&&<>
      <div className="sectionhead"><div><h2>Services for your business</h2><p className="small muted">Based on the last 30 settlement days · {money(data.metrics.average_daily_paise)} daily average</p></div></div>
      <div className="growth-products">{data.services.filter((s:Data)=>!["gold","sip"].includes(s.id)).map((s:Data)=><div className="card" key={s.id}>
        <span className="tag">{s.recommended?"Suggested for this demo profile":"Explore"}</span><h3>{s.name}</h3><p>{s.description}</p><p className="small muted">{s.reason}</p>
        <button className="button secondary" disabled={busy||s.interested} onClick={()=>act("/growth/services/interest",{service:s.id})}>{s.interested?"Interest saved":"I'm interested"}<ArrowRight size={14}/></button>
      </div>)}</div>
      <div><h2>Plan beyond the next restock</h2><p className="small muted">Choose an option to explore. A saved plan reserves demo cash and does not place an investment order.</p></div>
      <div className="growth-products">{savings.map((s:Data)=><div className="card" key={s.id}>
        {s.id==="gold"?<Coins color="#b48220" size={28}/>:<TrendingUp color="#00a9db" size={28}/>}
        <h3>{s.id==="gold"?"Gold savings plan":"Monthly SIP plan"}</h3><p>{s.description}</p><p className="small muted">{s.reason}</p>
        <button className="button secondary" onClick={()=>{setKind(s.id);document.getElementById("savings-planner")?.scrollIntoView({behavior:"smooth",block:"center"});}}>Plan an amount</button>
      </div>)}</div>
      <form className="card" id="savings-planner" onSubmit={e=>{e.preventDefault();act("/growth/plans",{kind,amount_paise:Math.round(Number(planAmount)*100),months:Number(months)});}}>
        <h3><Wallet size={18}/> Build your demo plan</h3><div className="grid3">
        <label className="formfield">Plan type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="gold">Gold · one contribution</option><option value="sip">SIP · monthly contributions</option></select></label>
        <label className="formfield">{kind==="sip"?"Monthly contribution (₹)":"Contribution (₹)"}<input type="number" min=".01" step=".01" max={capacity.available_paise/100} required value={planAmount} onChange={e=>setPlanAmount(e.target.value)}/></label>
        {kind==="sip"&&<label className="formfield">Months<input type="number" min="1" max="120" required value={months} onChange={e=>setMonths(e.target.value)}/></label>}</div>
        <div className="growth-recommendation"><strong>Planned contributions · {money(Math.round(Number(planAmount)*100)*(kind==="sip"?Number(months):1))}</strong><span>Contribution total only. No investment return assumed. {kind==="sip"?"Only the first monthly contribution is reserved now. Future instalments need a new cash check.":"The contribution is reserved until you cancel the plan."}</span></div>
        <button className="button" disabled={busy||capacity.available_paise<=0}>Save demo plan</button>
      </form>
      <div className="card"><h3>Your saved plans</h3>{!data.plans.length&&<p>No plans yet. Choose an amount above to get started.</p>}{data.plans.map((p:Data)=><div className="growth-order" key={p.id}><strong>{p.kind==="sip"?"Monthly SIP":"Gold contribution"} · {money(p.amount_paise)}{p.kind==="sip"?" / month":""}</strong><p>{p.kind==="sip"?p.months+" months · ":""}Contributions {money(p.contributions_paise)} · {p.status}</p>{p.status==="planned"&&<button className="button secondary" disabled={busy} onClick={()=>act("/growth/plans/"+p.id+"/cancel",{})}>Cancel & release budget</button>}</div>)}</div>
    </>}
    {data&&!services&&<>
      {account.role==="merchant"&&<div className="card">
        <h3>Create a peer offer</h3><p className="small muted">The amount stays reserved while the borrower and lending partner review it.</p>
        <form onSubmit={e=>{e.preventDefault();act("/peer/offers",{borrower_id:Number(borrower||data.peers[0]?.id),principal_paise:Math.round(Number(amount)*100),annual_rate_bps:Math.round(Number(rate)*100),days:Number(days)});}}>
          <div className="grid3">
            <label className="formfield">Borrower<select required value={borrower||String(data.peers[0]?.id||"")} onChange={e=>setBorrower(e.target.value)}>{data.peers.map((p:Data)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="formfield">Amount (₹)<input type="number" min=".01" max={capacity.available_paise/100} step=".01" required value={amount} onChange={e=>setAmount(e.target.value)}/></label>
            <label className="formfield">Annual interest (%)<input type="number" min="0" max="24" step=".01" required value={rate} onChange={e=>setRate(e.target.value)}/></label>
            <label className="formfield">Term (days)<input type="number" min="7" max="90" required value={days} onChange={e=>setDays(e.target.value)}/></label>
          </div>
          <div className="growth-recommendation"><strong>Total due · {money(Math.round(Number(amount)*100)+Math.round(Number(amount)*100*Number(rate)*Number(days)/36500))}</strong><span>Simple interest {money(Math.round(Number(amount)*100*Number(rate)*Number(days)/36500))} · annual rate × term / 365 · demo rate range 0–24%</span></div>
          <button className="button" disabled={busy||!data.peers.length||capacity.available_paise<=0}>Create demo offer</button>
        </form>
      </div>}
      <div className="card"><div className="sectionhead"><h3>{account.role==="lender"?"Review merchant offers":"Your peer activity"}</h3><label className="formfield">Status<select value={filter} onChange={e=>setFilter(e.target.value)}>{["all","offered","pending_review","funded","repaid","declined","cancelled"].map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></label></div>
        {!loans.length&&<p>No offers with this status.</p>}
        {loans.map((l:Data)=>{
          const actions=account.role==="lender"?(l.status==="pending_review"?["approve","decline"]:[]):
            account.merchant_id===l.borrower_id?(l.status==="offered"?["accept","decline"]:l.status==="funded"?["repay"]:[]):
            l.status==="offered"?["cancel"]:[];
          return <div className="card soft space" key={l.id}>
            <span className="tag">{l.status.replaceAll("_"," ")}</span><h3>{l.source_name} → {l.borrower_name}</h3>
            <p>{money(l.principal_paise)} · {(l.annual_rate_bps/100).toFixed(2)}% annual · {l.days} days</p>
            <p>Interest {money(l.interest_paise)} · Total due {money(l.principal_paise+l.interest_paise)}</p>
            <p className="small muted">Offer → Borrower accepts terms → Partner reviews → Demo funding → Repayment</p>
            <div className="growth-actions">{actions.map(a=><button key={a} className={"button "+(["decline","cancel"].includes(a)?"secondary":"")} disabled={busy} onClick={()=>act(`/peer/${l.id}/decision`,{action:a})}>{a==="repay"?"Repay "+money(l.principal_paise+l.interest_paise)+" in demo":a==="accept"?"Accept these terms":a==="approve"?"Approve demo funding":a[0].toUpperCase()+a.slice(1)}</button>)}</div>
          </div>;
        })}
      </div>
    </>}
  </div>;
}

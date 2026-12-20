"use client";
import {useCallback,useEffect,useState} from "react";
import {Package,TrendingUp,Truck,RefreshCw} from "lucide-react";
import {api,Data,money} from "./lib";

export default function InventoryPlanner(){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const [editing,setEditing]=useState<Data|null>(null),[sales,setSales]=useState("");
 const load=useCallback(async()=>setData(await api("/inventory")),[]);
 useEffect(()=>{load().catch(e=>setError(e.message));},[load]);
 async function act(path:string,body:Data){setBusy(true);setError("");setNotice("");try{await api(path,body);await load();setEditing(null);setNotice("Inventory updated. Forecast and available budget have been recalculated.");}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <section className="growth-section">
  <div className="growth-hero"><div><span className="tag">INVENTORY PLANNER</span><h2>Know what to restock next.</h2><p>Turn product sales into a clear quantity, timing and cash requirement.</p></div><Package size={46}/></div>
  <div className="sectionhead"><p className="small muted">Synthetic demo products · Forecast recalculates when you update sales or stock.</p><button className="button secondary" onClick={()=>load().catch(e=>setError(e.message))}><RefreshCw size={15}/>Refresh</button></div>
  {error&&<p role="alert" className="notice error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
  {!data&&!error&&<p>Loading inventory…</p>}
  {data&&<>
   <div className="grid3">
    <div className="card"><span className="small muted">Products tracked</span><h2>{data.products.length}</h2></div>
    <div className="card"><span className="small muted">Need attention</span><h2>{data.products.filter((p:Data)=>["urgent","reorder"].includes(p.status)).length}</h2></div>
    <div className="card"><span className="small muted">Available demo budget</span><h2>{money(data.capacity.available_paise)}</h2></div>
   </div>
   <div className="growth-products">{data.products.map((p:Data)=><article className="card" key={p.id}>
    <div className="sectionhead"><span className="tag">{p.sku}</span><span className={"tag "+(p.status==="urgent"?"amber":"gray")}>{p.status.replaceAll("_"," ")}</span></div>
    <h3>{p.name}</h3>
    <div className="growth-metrics"><div><b>{p.stock}</b><span>units in stock</span></div><div><b>{p.daily_average}</b><span>sold per day</span></div><div><b>{p.days_left===null?"—":p.days_left}</b><span>days remaining</span></div></div>
    <div className="growth-bars" aria-label="Daily sales history">{p.daily_sales.map((v:number,i:number)=><span key={i} title={"Day "+(i+1)+" · "+v+" units"} style={{height:Math.max(3, v/Math.max(1,...p.daily_sales)*42)}}/>)}</div>
    <p className="small muted"><TrendingUp size={13}/> {p.trend_pct===null?"No previous sales baseline":p.trend_pct+"% vs previous week"} · <Truck size={13}/> {p.lead_days}-day supplier lead time</p>
    <div className="growth-recommendation"><strong>{p.recommended_units? "Plan "+p.recommended_units+" additional units":p.ordered_units?"Restock already planned":p.daily_average?"Stock covers the planning window":"Add sales history to estimate demand"}</strong><span>{money(p.estimated_cost_paise)} estimated purchase cost</span></div>
    <div className="growth-actions">
     <button className="button" disabled={busy||!p.recommended_units} onClick={()=>act("/inventory/"+p.id+"/plan",{units:p.ordered_units+p.recommended_units})}>Plan restock</button>
     <button className="button secondary" disabled={busy} onClick={()=>{setEditing({...p});setSales(p.daily_sales.join(", "));}}>Update stock & sales</button>
    </div>
    {p.ordered_units>0&&<div className="growth-order"><p>{p.ordered_units} units planned · {money(p.ordered_units*p.unit_cost_paise)} reserved</p><div className="growth-actions"><button className="button secondary" disabled={busy} onClick={()=>act("/inventory/"+p.id+"/receive",{})}>Simulate receipt</button><button className="linkbtn" disabled={busy} onClick={()=>act("/inventory/"+p.id+"/plan",{units:0})}>Cancel plan</button></div></div>}
   </article>)}</div>
   {editing&&<form className="card growth-editor" onSubmit={e=>{e.preventDefault();act("/inventory/"+editing.id,{stock:Number(editing.stock),lead_days:Number(editing.lead_days),daily_sales:sales.split(",").map(x=>Number(x.trim()))});}}>
    <h3>Update {editing.name}</h3><div className="grid3">
    <label className="formfield">Current stock<input type="number" required min="0" max="100000" value={editing.stock} onChange={e=>setEditing({...editing,stock:e.target.value})}/></label>
    <label className="formfield">Supplier lead time in days<input type="number" required min="1" max="60" value={editing.lead_days} onChange={e=>setEditing({...editing,lead_days:e.target.value})}/></label>
    <label className="formfield">Daily units sold, oldest first<input type="text" required value={sales} onChange={e=>setSales(e.target.value)}/><span>Enter 7–30 whole numbers separated by commas.</span></label></div>
    <div className="growth-actions"><button className="button" disabled={busy}>Save & recalculate</button><button type="button" className="button secondary" onClick={()=>setEditing(null)}>Close</button></div>
   </form>}
   <details className="card"><summary>How the forecast works</summary><p>{data.method}</p><p>Zero sales produces no demand estimate. Planned units reduce the next suggested order. Simulating a receipt adds stock and deducts the purchase cost from demo cash.</p></details>
  </>}
 </section>;
}

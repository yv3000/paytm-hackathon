'use client';
import {useState} from 'react';
import {api,Data} from './lib';
export default function NemotronReview({invoiceId}:{invoiceId:number}){
 const [busy,setBusy]=useState(false),[result,setResult]=useState<Data|null>(null),[error,setError]=useState('');
 return <div className="explainbox space"><h3>NVIDIA · Additional review</h3><p className="small muted">Nemotron checks whether the supplied findings need extra human attention. It cannot approve credit or trigger payments.</p><button className="button secondary space-sm" disabled={busy} onClick={async()=>{setBusy(true);setError('');setResult(null);try{setResult(await api(`/invoices/${invoiceId}/nemotron-review`,{}))}catch(e){setError(e instanceof Error?e.message:'Review unavailable')}finally{setBusy(false)}}}>{busy?'Checking with NVIDIA…':'Run Nemotron review'}</button>{error&&<p role="alert" className="notice error space-sm">{error}</p>}{result&&<div className="space-sm" role="status"><p>{result.message}</p>{result.available&&<p className="small muted">Model-estimated need for extra review: {(result.review_probability*100).toFixed(1)}% · Uncalibrated advisory estimate</p>}<span className="tag gray">{result.source||'AI unavailable'} · Advisory only</span></div>}</div>
}

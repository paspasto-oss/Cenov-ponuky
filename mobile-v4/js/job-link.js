/* Hlási Spektra Servisu stav obhliadok a ponúk, ktoré patria k zákazke.
 * Posiela sa iba číslo, stav, suma a počet fotiek, a iba do okna Servisu. */
(function(root){
  'use strict';
  const ORIGIN='https://spektra-servis.vercel.app';
  let timer=null;const sent=new Map();
  const best=(a,b)=>!a?b:((b.status==='approved')-(a.status==='approved')||(b.updated||0)-(a.updated||0))>0?b:a;
  function collect(quotes,inspections){
    const jobs=new Map(),at=id=>{if(!jobs.has(id))jobs.set(id,{jobId:id});return jobs.get(id);};
    const iso=t=>new Date(Number(t)||0).toISOString();
    for(const id of new Set(quotes.map(q=>q.service_job_id).filter(Boolean))){
      const mine=quotes.filter(q=>q.service_job_id===id),q=mine.reduce(best,null);
      at(id).quote={id:String(q.id),number:String(q.quote_no||''),status:String(q.status||'draft'),
        total:q.price_complete&&Number.isFinite(Number(q.total))?Number(q.total):null,count:mine.length,updatedAt:iso(q.updated)};
    }
    for(const id of new Set(inspections.map(i=>i.service_job_id).filter(Boolean))){
      const i=inspections.filter(x=>x.service_job_id===id).reduce((a,b)=>!a||(b.updated_local||0)>(a.updated_local||0)?b:a,null);
      at(id).inspection={id:String(i.local_id),status:String(i.status||'draft'),photos:(i.photos||[]).length,updatedAt:iso(i.updated_local)};
    }
    return [...jobs.values()];
  }
  const visible=l=>JSON.stringify(l,(k,v)=>k==='updatedAt'?undefined:v);
  function send(){
    timer=null;
    if(!root.parent||root.parent===root)return;
    let rows=[];try{rows=quotes;}catch(_){}
    const links=collect(rows,root.SpektraInspections?.links()||[]).filter(l=>sent.get(l.jobId)!==visible(l));
    if(!links.length)return;
    links.forEach(l=>sent.set(l.jobId,visible(l)));
    root.parent.postMessage({type:'spektra-links',links},ORIGIN);
  }
  function report(){if(timer===null)timer=setTimeout(send,150);}
  root.SpektraJobLink={collect,report};
})(typeof window!=='undefined'?window:globalThis);

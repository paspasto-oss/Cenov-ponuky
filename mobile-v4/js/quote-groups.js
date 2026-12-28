/* Zoznam ponúk po zákazkách: verzie tej istej ponuky pod jedným riadkom.
 * Iba číta uložené ponuky. Nič nemení, nečísluje ani nemaže. */
(function(root){
  'use strict';
  const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const revision=q=>q?.material_edits?.assemblies?.revision||null;
  const created=q=>Number(q?.created||q?.updated||0)||0;
  // Bez mena alebo bez adresy, telefónu a väzby na zákazníka sa ponuky radšej nespájajú.
  function subject(q){
    const c=q.customer||{},name=norm(c.name);
    if(!name||name==='bez mena')return null;
    const where=norm(c.address)||(String(c.phone||'').replace(/\D/g,'').slice(-9))||q.remote_customer_id||'';
    return where?[name,where,q.category||''].join('|'):null;
  }
  function build(quotes){
    const parent=new Map(),find=k=>{while(parent.get(k)!==k)k=parent.get(k);return k;};
    const add=k=>{if(!parent.has(k))parent.set(k,k);};
    const join=(a,b)=>{add(a);add(b);a=find(a);b=find(b);if(a!==b)parent.set(b,a);};
    for(const q of quotes){
      const own='q:'+q.id;add(own);
      const r=revision(q);if(r?.root_id)join('q:'+r.root_id,own);
      const s=subject(q);if(s)join('s:'+s,own);
    }
    const map=new Map();
    for(const q of quotes){const k=find('q:'+q.id);if(!map.has(k))map.set(k,[]);map.get(k).push(q);}
    return [...map.values()].map(list=>{
      list.sort((a,b)=>created(a)-created(b)||(Number(revision(a)?.number)||1)-(Number(revision(b)?.number)||1));
      const versions=list.map((quote,i)=>({quote,number:i+1}));
      // Kľúč je najstaršia ponuka: rozbalenie prežije pridanie ďalšej verzie.
      return {key:String(list[0].id),versions,latest:versions[versions.length-1]};
    }).sort((a,b)=>created(b.latest.quote)-created(a.latest.quote));
  }
  function plural(n){return n===1?'verzia':n>=2&&n<=4?'verzie':'verzií';}
  function barHtml(group,open,{status,date,money}){
    const n=group.versions.length,id='quoteVersions-'+esc(group.key),latest=group.latest;
    const older=group.versions.slice(0,-1).reverse();
    const approved=older.find(v=>v.quote.status==='approved');
    let out='<div class="quoteVersionBar">'+(n>1
      ?'<button type="button" class="quoteVersionToggle" data-quote-group="'+esc(group.key)+'" aria-expanded="'+!!open+'" aria-controls="'+id+'"><span aria-hidden="true">'+(open?'▾':'▸')+'</span> '+n+' '+plural(n)+'</button>'
      :'<span></span>')+
      '<button type="button" class="btn small ghost quoteNewVersionBtn" data-quote-id="'+esc(latest.quote.id)+'">+ Nová verzia</button></div>';
    if(approved&&latest.quote.status!=='approved')out+='<div class="quoteVersionNote">Schválená je verzia '+approved.number+' · '+esc(approved.quote.quote_no||'')+'</div>';
    if(n>1)out+='<div id="'+id+'" class="quoteVersionList"'+(open?'':' hidden')+'>'+older.map(v=>{
      const q=v.quote,device=[q.brand,q.device?.model||q.device?.name].filter(Boolean).join(' ');
      return '<div class="quoteVersionItem"><button type="button" class="quoteVersionOpen" data-quote-id="'+esc(q.id)+'">'+
        '<span class="quoteVersionHead"><b>Verzia '+v.number+'</b><strong>'+esc(q.price_complete===false||q.total==null?'Neúplná cena':money(q.total))+'</strong></span>'+
        '<span class="quoteVersionMeta">'+esc([q.quote_no,date(q),device].filter(Boolean).join(' · '))+'</span>'+
        '<span class="badge '+esc(q.status)+'">'+esc(status(q.status))+'</span></button>'+
        '<button type="button" class="btn small ghost quoteVersionPdf" data-quote-id="'+esc(q.id)+'" aria-label="PDF verzie '+v.number+'">PDF</button></div>';
    }).join('')+'</div>';
    return out;
  }
  const api={build,barHtml,plural,revision};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraQuoteGroups=api;
})(typeof window!=='undefined'?window:globalThis);

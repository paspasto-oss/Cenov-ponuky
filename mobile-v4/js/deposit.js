/* Záloha na materiál pri odsúhlasení ponuky. Základ = zariadenie a materiál, bez montáže, iných prác a dopravy. */
(function(root){
  'use strict';
  const RATE=60;
  const SERVICE=new Set(['installation','installation_service','zti_base_work','quote_manual_service','annual_service','heating_system_flush_cleaner_inhibitor']);
  const num=x=>x==null||x===''||!Number.isFinite(Number(x))?null:Number(x);
  function isMaterial(item,output){
    const kind=output.outputKind(item);
    if(kind)return !['labor','transport'].includes(kind);
    return !SERVICE.has(item?.role);
  }
  // null = ponuka nemá materiál; amount null = niektorá cena chýba, suma sa neuvádza.
  function calc(q,output,rate=RATE){
    const rows=(q?.items||[]).filter(i=>!output.isText(i)&&isMaterial(i,output)&&num(i.qty)!==0);
    if(!rows.length)return null;
    const prices=rows.map(i=>{const p=num(i.price),n=num(i.qty);return p==null||n==null?null:p*n;});
    if(prices.some(x=>x==null))return {rate,base:null,amount:null};
    const base=Math.round(prices.reduce((a,b)=>a+b,0)*(100+Number(q.vat_pct??23))+1e-6)/100;
    return base>0?{rate,base,amount:Math.round(base*rate+1e-6)/100}:null;
  }
  const ibanText=iban=>String(iban||'').replace(/\s/g,'').replace(/(.{4})(?=.)/g,'$1 ');
  // Čo ponuka obsahuje, podľa skutočných položiek.
  function scope(q,output,inspected){
    const rows=(q?.items||[]).filter(i=>!output.isText(i)&&num(i.qty)!==0),trade=!rows.some(i=>i.role==='device');
    const material=rows.some(i=>i.role!=='device'&&isMaterial(i,output)),work=rows.some(i=>!isMaterial(i,output)&&output.outputKind(i)!=='transport');
    const after=inspected?' po obhliadke zo dňa '+inspected:'';
    const parts=[...(trade?[]:['zariadenie, ktoré ste si vybrali'+after+(material||work?',':'')]),...(material?['inštalačný materiál']:[]),...(work?[trade?'montážne práce':'montáž',...(trade?[]:['spustenie do prevádzky'])]:[])];
    if(!parts.length)return '';
    const head=trade?parts:parts.slice(1),list=head.length>1?head.slice(0,-1).join(', ')+' a '+head[head.length-1]:head[0]||'';
    return 'Cenová ponuka'+(trade?after:'')+' obsahuje '+(trade?list:parts[0]+(list?(head.length===1?' a ':' ')+list:''))+'.';
  }
  const symbol=quoteNo=>String(quoteNo||'').replace(/\D/g,'').slice(-10);
  function html(deposit,{quoteNo,iban,money,esc,intro='',qr='',size='9px'}){
    if(!deposit)return '';
    const vs=symbol(quoteNo);
    return '<div data-pdf-deposit style="margin-top:10px;padding:6px 10px;border:1px solid #b9d9eb;border-left:3px solid #00539B;border-radius:6px;background:#f8fafc;page-break-inside:avoid;font-size:'+size+';line-height:1.45;display:flex;gap:12px;align-items:center">'+
      '<div style="flex:1;min-width:0">'+
        (intro?'<div style="margin-bottom:2px">'+esc(intro)+'</div>':'')+
        '<div>Ak s ponukou súhlasíte, prosíme o úhradu zálohy '+deposit.rate+' % na zariadenie a materiál. Po jej prijatí s vami dohodneme záväzný termín dodania a montáže. Po prijatí platby vám pošleme faktúru a celú zálohu odpočítame z konečnej ceny.</div>'+
        '<div style="margin-top:3px"><b>Záloha '+deposit.rate+' %'+(deposit.amount==null?'':': '+esc(money(deposit.amount))+' s DPH')+'</b></div>'+
        (iban?'<div>Účet: <b style="white-space:nowrap">'+esc(ibanText(iban))+'</b>'+(vs?' · variabilný symbol: <b>'+esc(vs)+'</b>':'')+'</div>':'')+
        (iban?'<div>Zaplatiť môžete prevodom na účet'+(qr?' alebo QR kódom v aplikácii vašej banky':'')+'.</div>':'')+
      '</div>'+
      (qr?'<div style="text-align:center;flex:none"><img data-pdf-pay-qr src="'+esc(qr)+'" alt="Platobný QR kód" style="display:block;width:24mm;height:24mm;image-rendering:pixelated"><div style="font-size:7px;color:#516474">PAY by square</div></div>':'')+
    '</div>';
  }
  const api={RATE,calc,scope,symbol,html,ibanText};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraDeposit=api;
})(typeof window!=='undefined'?window:globalThis);

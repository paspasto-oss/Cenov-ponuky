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
  function html(deposit,{quoteNo,iban,money,esc,size='9px'}){
    if(!deposit)return '';
    return '<div data-pdf-deposit style="margin-top:10px;padding:8px 10px;border:1px solid #b9d9eb;border-left:3px solid #00539B;border-radius:6px;background:#f8fafc;page-break-inside:avoid;font-size:'+size+';line-height:1.45">'+
      '<b>Záloha na zariadenie a materiál ('+deposit.rate+' %)'+(deposit.amount==null?'':': '+esc(money(deposit.amount))+' s DPH')+'</b><br>'+
      'Pri zákazkách s dodávkou zariadenia a materiálu je bežné uhradiť pred začatím prác zálohu. Po odsúhlasení ponuky vás preto poprosíme o jej úhradu, aby sme mohli zariadenie a materiál objednať a dohodnúť s vami termín montáže. Celú zálohu odpočítame z konečnej ceny.'+
      (iban?'<br>Účet na úhradu: <b style="white-space:nowrap">'+esc(ibanText(iban))+'</b>'+(quoteNo?' · do správy pre prijímateľa, prosím, uveďte číslo ponuky <b>'+esc(quoteNo)+'</b>':''):'')+
    '</div>';
  }
  const api={RATE,calc,html,ibanText};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraDeposit=api;
})(typeof window!=='undefined'?window:globalThis);

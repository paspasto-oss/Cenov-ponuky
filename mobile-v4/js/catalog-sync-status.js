// Stav automatického prenosu cien z POHODY a zoznam kariet, ktoré treba opraviť v POHODE.
(function(root){
  'use strict';
  const LABELS={
    no_code:'Chýba kód',
    duplicate:'Rovnaký kód v tom istom členení, iná cena, množstvo alebo MJ',
    ambiguous:'Rovnaký kód vo viacerých členeniach',
    bad_price:'Nezmyselná cena alebo množstvo'
  };
  const STALE_HOURS=72;
  const esc=v=>String(v??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
  const int=v=>Number(v||0).toLocaleString('sk-SK');
  function html(state,now=Date.now()){
    if(!state)return '';
    const s=state.summary||{},issues=Array.isArray(s.issues)?s.issues:[];
    const exported=new Date(state.exported_at),hours=(now-exported.getTime())/36e5;
    const stale=hours>STALE_HOURS;
    let out='<h2>Automatické ceny z POHODY</h2><div class="sub">Stav k '+esc(exported.toLocaleString('sk-SK'))+' · '+int(state.card_count)+' kariet</div>';
    if(stale)out+='<div class="notice warn" style="margin-top:10px">Ceny sú staršie ako '+STALE_HOURS+' hodín. Skontrolujte, či je zapnutý počítač s POHODOU a mServer.</div>';
    if(Number(s.skipped)>0){
      const groups=new Map();
      issues.forEach(x=>{if(!groups.has(x.issue))groups.set(x.issue,[]);groups.get(x.issue).push(x)});
      out+='<div class="notice" style="margin-top:10px">'+int(s.skipped)+' kariet sa neaktualizuje, kým ich neopravíte v POHODE.</div>';
      groups.forEach((rows,key)=>{
        out+='<details style="margin-top:8px"><summary>'+esc(LABELS[key]||key)+' ('+int(rows.length)+')</summary>'
          +rows.map(x=>'<div class="sub" style="padding:4px 0">'+esc([x.code,x.plu?'PLU '+x.plu:'',x.name].filter(Boolean).join(' · '))+'</div>').join('')+'</details>';
      });
    }
    return out;
  }
  const api={html};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraCatalogSyncStatus=api;
})(typeof window!=='undefined'?window:globalThis);

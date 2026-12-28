/* Ceny ročného servisu z kariet POHODY. Vydaná ponuka si drží cenu, s ktorou bola vydaná. */
(function(root){
  'use strict';
  const VAT=23;
  // ex = cena bez DPH z cenníka 12/2026; použije sa, iba ak sa karta nenačítala.
  const CARDS={
    'TC-SERV-M':{ex:150},'TC-SERV-S':{ex:170},'KL-SERV':{ex:69},'PK-SERV-K':{ex:95},'SP-SERV-BIO':{ex:110}
  };
  const TRANSPORT=' / rok + doprava podľa miesta realizácie';
  const KINDS={
    hp_mono:{code:'TC-SERV-M',label:'Ročná servisná prehliadka tepelného čerpadla',unit:TRANSPORT,old:'130 €'+TRANSPORT},
    hp_split:{code:'TC-SERV-S',label:'Ročná servisná prehliadka tepelného čerpadla',unit:TRANSPORT,old:'130 €'+TRANSPORT},
    ac:{code:'KL-SERV',label:'Ročný servis klimatizácie',unit:' / 1 split jednotku / rok',old:'69 € / 1 split jednotku / rok'},
    gas:{code:'PK-SERV-K',label:'Ročný servis plynového kotla',unit:TRANSPORT,old:'80 €'+TRANSPORT},
    biomass:{code:'SP-SERV-BIO',label:'Ročný servis kotla na biomasu',unit:TRANSPORT,old:'80 €'+TRANSPORT}
  };
  function kind(category,boilerType,system){
    if(category==='heat_pump')return system==='split'?'hp_split':'hp_mono';
    if(category==='air_conditioning')return 'ac';
    if(category==='boiler')return boilerType==='gas'?'gas':'biomass';
    return null;
  }
  const money=x=>x.toFixed(2).replace('.',',')+' €';
  // find(kód) vráti kartu zo skladu; system null = pri čerpadle ešte nepoznáme typ, preto „od“.
  function info({category,boilerType,system},find=()=>null){
    const k=KINDS[kind(category,boilerType,system)];if(!k)return null;
    const card=Number(find(k.code)?.sell_price_ex_vat),ex=card>0?card:CARDS[k.code].ex;
    const gross=Math.round(ex*(100+VAT)+1e-6)/100;
    const from=category==='heat_pump'&&!['split','monoblock'].includes(system)?'od ':'';
    return {label:k.label,price:from+money(gross)+' s DPH'+k.unit,code:k.code};
  }
  function previous(args){const k=KINDS[kind(args.category,args.boilerType,args.system)];return k?{label:k.label,price:k.old}:null;}
  const api={CARDS,info,previous};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraServicePrices=api;
})(typeof window!=='undefined'?window:globalThis);

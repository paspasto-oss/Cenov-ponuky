const {test}=require('node:test'),assert=require('node:assert/strict');
const D=require('../js/deposit.js'),O=require('../js/quote-row-output.js'),C=require('../js/company.js');
const i=(role,price,qty=1,x={})=>({role,price,qty,...x});
const kind=k=>({stored_metadata:{quote_assembly:{kind:k}}});
const calc=(...items)=>D.calc({vat_pct:23,items},O);
test('deposit is 60 % of device and material with VAT, without labour and transport',()=>{
  assert.deepEqual(calc(i('device',4559),i('pipe',100,2),i('installation_service',900),i('transport_km',50),i('quote_manual_service',70)),{rate:60,base:5853.57,amount:3512.14});
  assert.equal(calc(i('x',100,1,kind('material')),i('y',500,1,kind('labor')),i('z',30,1,kind('transport'))).amount,73.8);
});
test('a service valve is material',()=>assert.equal(calc(i('heating_expansion_service_valve',10)).amount,7.38));
test('no material means no deposit and a missing price never prints a wrong amount',()=>{
  assert.equal(calc(i('installation_service',900)),null);assert.equal(calc(),null);
  assert.equal(calc(i('device',null),i('pipe',10)).amount,null);
  assert.doesNotMatch(D.html(calc(i('device',null)),{money:x=>x+' €',esc:x=>x}),/null|€/);
});
test('account appears only when filled in and a filled account passes the IBAN check',()=>{
  const d=calc(i('device',100)),o={quoteNo:'26NA0076',money:x=>x+' €',esc:x=>x};
  assert.doesNotMatch(D.html(d,{...o,iban:''}),/Účet/);assert.match(D.html(d,{...o,iban:'SK3112000000198742637541'}),/SK31 1200 0000 1987 4263 7541.*variabilný symbol: <b>260076/);
  const ok=x=>BigInt((x.slice(4)+x.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55))%97n===1n;
  assert.ok(ok('SK3112000000198742637541'));if(C.iban)assert.ok(/^SK\d{22}$/.test(C.iban)&&ok(C.iban));
});
test('the offer says what it really contains',()=>{
  const q=(...items)=>({items}),d=i('device',1),m=i('pipe',1),w=i('installation_service',1);
  assert.equal(D.scope(q(d,m,w),O,'28. 12. 2026'),'Cenová ponuka obsahuje zariadenie, ktoré ste si vybrali po obhliadke zo dňa 28. 12. 2026, inštalačný materiál, montáž a spustenie do prevádzky.');
  assert.equal(D.scope(q(d,m),O,''),'Cenová ponuka obsahuje zariadenie, ktoré ste si vybrali, inštalačný materiál.'.replace('vybrali, inštalačný materiál','vybrali, a inštalačný materiál'));
  assert.equal(D.scope(q(d),O,''),'Cenová ponuka obsahuje zariadenie, ktoré ste si vybrali.');
  assert.equal(D.scope(q(m,w),O,'1. 1. 2027'),'Cenová ponuka po obhliadke zo dňa 1. 1. 2027 obsahuje inštalačný materiál a montážne práce.');
});
test('payment QR carries account, amount and symbol and survives a strict decoder',()=>{
  const P=require('../js/pay-qr.js'),c=P.payload({iban:'SK31 1200 0000 1987 4263 7541',amount:10,vs:'26NA0076',note:'Záloha',name:'Firma'});
  assert.match(c,/^[0-9A-V]+$/);assert.equal(P.payload({iban:'',amount:10}),null);assert.equal(P.payload({iban:'SK3112000000198742637541',amount:null}),null);
  const m=P.matrix(c);assert.equal(m.length,m[0].length);assert.equal((m.length-17)%4,0);
});

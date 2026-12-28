const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('../js/service-prices.js'),W=require('../js/warranty-terms.js'),C=require('../js/company.js');
test('service prices come from the POHODA cards with VAT',()=>{
  const p=(category,boilerType,system,find)=>S.info({category,boilerType,system},find).price;
  assert.match(p('boiler','pellet'),/^135,30 € s DPH \/ rok/);assert.match(p('boiler','gas'),/^116,85 €/);
  assert.match(p('air_conditioning'),/^84,87 € s DPH \/ 1 split/);
  assert.match(p('heat_pump',null,'split'),/^209,10 €/);assert.match(p('heat_pump',null,'monoblock'),/^184,50 €/);assert.match(p('heat_pump'),/^od 184,50 €/);
  assert.match(p('boiler','gas',null,code=>code==='PK-SERV-K'?{sell_price_ex_vat:'100'}:null),/^123,00 €/);
  assert.equal(S.info({category:'other'}),null);assert.match(S.previous({category:'boiler'}).price,/^80 €/);
});
test('an issued quote keeps the wording it was issued with',()=>{
  const q={status:'sent',issued_on:'2026-12-28',optional_services:{offer_terms:{warranty:W.V3}}};
  assert.equal(W.forQuote(q),W.V3);assert.equal(W.forQuote({...q,status:'draft',issued_on:'2027-08-01'}),W.V3+'-2027');
});
test('company VAT number passes the Slovak check',()=>assert.equal(Number(C.icdph.slice(2))%11,0));

const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const W=require('../js/warranty-terms.js');
const law=v=>W.rows(v)[5][1];
test('the law follows the quote date and its validity',()=>{
  assert.equal(W.forQuote({issued_on:'2026-12-28'}),W.V3);
  assert.equal(W.forQuote({issued_on:'2027-06-16'}),W.V3);
  assert.equal(W.forQuote({issued_on:'2027-06-17'}),W.V3+'-prechod');
  assert.equal(W.forQuote({issued_on:'2027-06-30',valid_until:'2027-06-30'}),W.V3);
  assert.equal(W.forQuote({issued_on:'2027-07-01'}),W.V3+'-2027');
  assert.match(law(W.V3),/§ 621/);assert.doesNotMatch(law(W.V3),/§ 813/);
  assert.match(law(W.V3+'-2027'),/§ 813.*260\/2026/);assert.doesNotMatch(law(W.V3+'-2027'),/§ 621/);
  assert.match(law(W.V3+'-prechod'),/§ 621.*§ 813/);
});
test('quotes the customer already received keep the previous wording',()=>{
  for(const status of ['sent','approved'])assert.equal(W.forQuote({status,issued_on:'2026-12-20'}),W.V2);
  assert.equal(W.forQuote({status:'ready',issued_on:'2026-12-20'}),W.V3);
  assert.match(W.consent(W.V2),/^Súhlasím s podmienkami/);assert.match(W.consent(W.V3,true),/^Beriem na vedomie.*poslednej strane/);
});
test('the previous wording is unchanged to the letter',()=>{
  const {createHash}=require('node:crypto');
  assert.equal(createHash('sha256').update(JSON.stringify(W.rows(W.V2,'80 €'))).digest('hex'),'d521bcaea377ec519474ede8e5b580375992085973b4411bfa702af8a31b7965');
});
test('app loads the terms before they are used',()=>{
  const app=fs.readFileSync(path.join(__dirname,'../app.html'),'utf8');
  assert.match(app,/js\/warranty-terms\.js/);assert.doesNotMatch(app,/SPEKTRA_CONSENT|SPEKTRA_WARRANTY_TERMS_VERSION/);
});
test('voluntary cover names the main parts and never limits statutory rights',()=>{
  const ac=W.rows(W.V3,'','air_conditioning'),boiler=W.rows(W.V3,'','boiler');
  assert.match(ac[2][1],/kompresor, ventilátor.*chladiva/);assert.match(boiler[2][1],/kotlové teleso/);assert.doesNotMatch(boiler[2][1]+boiler[3][1],/chladiv/);
  assert.match(ac[0][1],/Prvé 2 roky.*aj bez ročného servisu/);assert.match(ac[3][1],/tesnenia, škrabance.*neobmedzujú zákonné práva/);
  assert.match(W.headline(W.V3),/hlavné časti/);assert.doesNotMatch(W.headline(W.V2),/hlavné časti/);
});

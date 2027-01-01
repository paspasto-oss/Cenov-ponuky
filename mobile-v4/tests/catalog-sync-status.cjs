const {test}=require('node:test');
const assert=require('node:assert/strict');
const {html}=require('../js/catalog-sync-status.js');
const at='2026-12-27T08:00:00Z',now=Date.parse('2026-12-27T09:00:00Z');
test('nothing is shown until the price transfer is enabled',()=>assert.equal(html(null,now),''));
test('skipped cards are grouped and escaped',()=>{
  const out=html({exported_at:at,card_count:3,summary:{skipped:2,issues:[
    {issue:'no_code',plu:'63',name:'Montáž <b>'},{issue:'duplicate',code:'A1',name:'Ventil'}]}},now);
  assert.match(out,/Chýba kód \(1\)/);assert.match(out,/PLU 63 · Montáž &lt;b&gt;/);assert.match(out,/A1 · Ventil/);
  assert.doesNotMatch(out,/staršie ako/);
});
test('old prices raise a warning',()=>assert.match(html({exported_at:at,card_count:1,summary:{}},now+73*36e5),/staršie ako 72 hodín/));

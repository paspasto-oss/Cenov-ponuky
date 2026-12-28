const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../js/quote-groups.js');
const q=(id,created,extra={})=>({id,quote_no:'26NA'+id,created,status:'ready',category:'heat_pump',total:100,price_complete:true,customer:{name:'Lukáč Juro',address:'Rajecká Lesná'},...extra});
const rev=(root,number)=>({material_edits:{assemblies:{revision:{root_id:root,number}}}});
const view=groups=>groups.map(g=>g.versions.map(v=>v.quote.id));
test('versions of one customer, place and category form one entry with the newest first',()=>{
  const g=G.build([q('74',1),q('75',2,{customer:{name:'lukac juro ',address:'Rajecka Lesna'}}),q('70',0,{customer:{name:'Skuta',address:'Konská'}})]);
  assert.deepEqual(view(g),[['74','75'],['70']]);assert.equal(g[0].latest.quote.id,'75');assert.equal(g[0].latest.number,2);
});
test('different category, place or an unknown customer stays separate',()=>{
  const none={customer:{name:'Bez mena',address:'Rajec'}},bare={customer:{name:'Novák'}};
  assert.equal(G.build([q('1',1),q('2',2,{category:'ac'}),q('3',3,{customer:{name:'Lukáč Juro',address:'Žilina'}}),q('4',4,none),q('5',5,none),q('6',6,bare),q('7',7,bare)]).length,7);
});
test('a linked version stays together even after the customer or address was corrected',()=>{
  const g=G.build([q('a',1),q('b',2,{...rev('a',2),customer:{name:'Juro Lukáč',address:'Lesná 5'}}),q('c',3,{...rev('a',3),category:'ac'})]);
  assert.deepEqual(view(g),[['a','b','c']]);
  assert.deepEqual(view(G.build([q('b',2,{...rev('gone',2),customer:{}}),q('c',3,{...rev('gone',3),customer:{}})])),[['b','c']]);
});
test('older versions are listed newest first, escaped, and an approved older version is announced',()=>{
  const g=G.build([q('1',1,{status:'approved',quote_no:'<b>'}),q('2',2),q('3',3)])[0];
  const html=G.barHtml(g,true,{status:x=>x,date:()=>'d',money:x=>x+' €'});
  assert.match(html,/3 verzie/);assert.match(html,/Schválená je verzia 1/);assert.doesNotMatch(html,/<b><\/|· <b>/);
  assert.ok(html.indexOf('Verzia 2')<html.indexOf('Verzia 1</b>'));assert.doesNotMatch(html,/Verzia 3/);
  assert.doesNotMatch(G.barHtml(G.build([q('1',1)])[0],false,{status:x=>x,date:()=>'',money:x=>x}),/quoteVersionToggle/);
});

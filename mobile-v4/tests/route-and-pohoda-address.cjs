const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const pick=(src,name,indent)=>{const a=src.indexOf(indent+'function '+name+'(');assert.ok(a>=0,name);const end='\n'+indent+'}';return src.slice(a,src.indexOf(end,a)+end.length);};
test('route length recalculates pipes but keeps quantities typed by the technician',()=>{
 const f=vm.runInNewContext('('+pick(read('js/inspections.js'),'applyRouteToMaterials','  ').trim()+')');
 const m=[{role:'copper_pipe_d28',source:'calculated',qty:10,original_qty:10},{role:'pipe_insulation_13x28',source:'calculated',qty:14,original_qty:10},{role:'refrigerant_pipe_pair',source:'calculated',qty:5,original_qty:5},{role:'copper_pipe_d28',source:'pohoda',qty:3,original_qty:3},{role:'power_cable_cyky_5x2_5',source:'calculated',qty:12,original_qty:12}];
 f(m,12);assert.deepEqual(m.map(x=>x.qty),[24,14,12,3,12]);
});
test('customer address is split for POHODA and the total is not rounded',()=>{
 const app=read('app.html'),f=vm.runInNewContext('('+pick(app,'pohodaAddress','')+')'),j=x=>JSON.parse(JSON.stringify(f(x)));
 assert.deepEqual(j('Hlavná 1, 013 13 Rajec'),{street:'Hlavná 1',zip:'013 13',city:'Rajec'});
 assert.deepEqual(j('Rajec 1'),{street:'Rajec 1',zip:'',city:''});
 assert.match(app,/<ofr:roundingDocument>none</);
});

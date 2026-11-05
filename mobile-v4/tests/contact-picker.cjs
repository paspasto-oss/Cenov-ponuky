const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('selection binds the lexical quote to its shared customer and a manually entered new name clears that binding',async()=>{
 const nodes=new Map();let document;
 function node(id=''){
  const el={id,value:'',dataset:{},children:[],listeners:{},hidden:false,parentElement:{addEventListener(){},contains:()=>true},setAttribute(){},after(x){this.box=x;},append(...v){this.children.push(...v);},replaceChildren(){this.children=[];},addEventListener(k,fn){this.listeners[k]=fn;},dispatchEvent(e){this.listeners[e.type]?.(e);},focus(){document.activeElement=this;},querySelector:()=>null};
  return el;
 }
 for(const field of ['Name','Phone','Email','Address'])nodes.set('c'+field,node('c'+field));
 document={body:{},activeElement:null,getElementById:id=>nodes.get(id)||null,createElement:()=>node(),addEventListener(){},querySelectorAll:()=>[]};
 const context={document,localStorage:{getItem:()=>null},MutationObserver:class{observe(){}},Event:class{constructor(type){this.type=type}},setTimeout,Date,console,SpektraDB:{getUser:()=>({id:'owner'}),listCustomers:async()=>[{id:'shared-1',name:'Ján Test',phone:'0900123456',email:'test@example.test',address:'Rajec 1'}]}};
 context.window=context;vm.createContext(context);vm.runInContext('let current={customer:{}};',context);
 vm.runInContext(fs.readFileSync(__dirname+'/../js/contacts.js','utf8'),context);
 await context.SpektraContacts.refresh();
 const name=nodes.get('cName');name.value='Ján';name.dispatchEvent({type:'input'});
 name.box.children[1].onclick();
 a.equal(vm.runInContext('current.remote_customer_id',context),'shared-1');a.equal(nodes.get('cPhone').value,'0900123456');a.equal(context.current,undefined);
 name.value='Iný zákazník';name.dispatchEvent({type:'input'});a.equal(vm.runInContext('current.remote_customer_id',context),null);
});

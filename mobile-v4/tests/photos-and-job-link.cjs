const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const load=(file,extra={})=>{const window=extra.window||{};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),{window,setTimeout,...extra});return window;};
const photo=(n,source='upload')=>({url:'https://x/'+n,source});
test('own photos are optional and limited to six; stock pictures do not count',()=>{
 const p=load('quote-photos.js').SpektraQuotePhotos;
 assert.equal(p.allow({},[1,2,3]).list.length,3);
 const q={pdf_images_enabled:true,pdf_images:[photo('s','pohoda'),photo('d','default'),...[1,2,3,4].map(n=>photo(n))]};
 const r=p.allow(q,[1,2,3,4]);assert.equal(r.list.length,2);assert.equal(r.skipped,2);
 assert.equal((p.pdfHtml(q).match(/<img/g)||[]).length,4);
 assert.equal(p.pdfHtml({...q,pdf_images_enabled:false}),'');assert.equal(p.pdfHtml({}),'');
 assert.match(p.html({},false),/uložiť aj bez nich/);assert.doesNotMatch(p.html({},true),/type="file"/);
});
test('photos taken offline are uploaded before the quote is sent',async()=>{
 const uploads=[];const w=load('quote-photos.js',{File,Blob,fetch,SpektraDB:{uploadQuoteImage:async(f,k)=>{uploads.push(k);return {url:'https://x/up',path:'p'}}}});
 const local={url:'data:image/jpeg;base64,AAAA',source:'local'},q={id:'q',pdf_images:[local]},editor={id:'q',pdf_images:[{...local}]};
 await w.SpektraQuotePhotos.uploadPending(q,editor);
 assert.deepEqual(uploads,['q']);assert.equal(q.pdf_images[0].source,'upload');assert.equal(editor.pdf_images[0].url,'https://x/up');
});
test('job link prefers the approved quote and exposes no customer data',()=>{
 const {collect}=load('job-link.js').SpektraJobLink;
 const rows=[{id:'a',quote_no:'CP-1',status:'approved',service_job_id:'j',updated:1,total:10,price_complete:true,customer:{name:'Tajné'}},{id:'b',quote_no:'CP-2',status:'draft',service_job_id:'j',updated:9,total:5,price_complete:false},{id:'c',updated:3}];
 const out=collect(rows,[{local_id:'i',service_job_id:'j',status:'completed',photos:[{},{}],updated_local:5}]);
 assert.equal(out.length,1);assert.equal(out[0].quote.number,'CP-1');assert.equal(out[0].quote.count,2);assert.equal(out[0].inspection.photos,2);
 assert.doesNotMatch(JSON.stringify(out),/Tajné/);
});

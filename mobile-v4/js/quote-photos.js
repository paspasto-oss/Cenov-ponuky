/* Fotografie v cenovej ponuke: nepovinné, odporúčané 3, najviac 6 vlastných.
 * Ukladajú sa do existujúceho poľa pdf_images; obrázky zariadení zo skladu a
 * predvolený banner sa do limitu nepočítajú. Ponuka sa dá uložiť aj bez nich. */
(function(root){
  'use strict';
  const LIMIT=6,RECOMMENDED=3,OWN=new Set(['upload','local']);
  const own=q=>(Array.isArray(q?.pdf_images)?q.pdf_images:[]).filter(i=>i?.url&&OWN.has(i.source));
  const count=q=>own(q).length;
  const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let busy=false,message='';
  // canvas.toBlob čaká na voľný čas prehliadača a vo vloženom okne trvá aj sekundy na fotku.
  function jpegBlob(canvas,quality){
    const [head,body]=canvas.toDataURL('image/jpeg',quality).split(',');
    if(!body||!head.includes('image/jpeg'))return null;
    const raw=root.atob(body),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return new Blob([bytes],{type:'image/jpeg'});
  }
  function allow(q,files){
    const all=Array.from(files||[]),list=all.slice(0,Math.max(0,LIMIT-count(q)));
    return {list,skipped:all.length-list.length};
  }
  /** Prezentačné PDF; technické PDF má vlastnú galériu z rovnakého zoznamu. */
  function pdfHtml(q){
    const photos=q?.pdf_images_enabled?own(q):[];
    if(!photos.length)return '';
    return '<div data-pdf-gallery style="margin-top:4mm"><div style="font-weight:900;color:#00539B;margin-bottom:2mm">Fotografie</div>'+
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:2.5mm">'+photos.map(p=>'<div style="height:38mm;border:1px solid #dbe6ee;border-radius:5px;background:#f8fafc;display:flex;align-items:center;justify-content:center;overflow:hidden"><img crossorigin="anonymous" src="'+safe(p.url)+'" style="width:100%;height:100%;object-fit:contain;display:block"></div>').join('')+'</div></div>';
  }
  function html(q,locked){
    const photos=own(q),free=LIMIT-photos.length,off=busy||free<=0;
    const picker=(label,attrs,cls)=>'<label class="btn '+cls+' full" style="display:block;text-align:center;cursor:pointer'+(cls==='primary'?';color:#fff!important':'')+''+(off?';opacity:.5;pointer-events:none':'')+'">'+label+
      '<input type="file" accept="image/*" '+attrs+' style="display:none" '+(off?'disabled':'')+' onchange="SpektraQuotePhotos.add(this.files);this.value=\'\'"></label>';
    return '<h2>Fotografie '+photos.length+' / '+LIMIT+'</h2><div class="sub" style="margin-bottom:10px">Nepovinné, odporúčame aspoň '+RECOMMENDED+'. Ponuku môžete uložiť aj bez nich a doplniť ich neskôr.</div>'+
      (photos.length?'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px">'+photos.map((p,n)=>'<div style="position:relative;height:100px;border-radius:8px;overflow:hidden;background:#f0f6f9"><img src="'+safe(p.url)+'" alt="Fotografia '+(n+1)+'" style="width:100%;height:100%;object-fit:cover;display:block">'+
        (locked||busy?'':'<button type="button" aria-label="Odstrániť fotografiu '+(n+1)+'" onclick="SpektraQuotePhotos.remove('+n+')" style="position:absolute;right:4px;top:4px;width:30px;height:30px;border:0;border-radius:50%;background:#173247;color:#fff;font-weight:900">×</button>')+'</div>').join('')+'</div>':'')+
      (locked?'<div class="notice">Schválená ponuka je uzamknutá. Fotografie zmeníte po jej odomknutí.</div>':
        '<div style="display:grid;gap:8px">'+picker('Vybrať z galérie','multiple','primary')+picker('Odfotiť','capture="environment"','ghost')+
        (q.inspection_id?'<button type="button" class="btn ghost full" '+(off?'disabled':'')+' onclick="SpektraQuotePhotos.fromInspection()">Prevziať fotky z obhliadky</button>':'')+'</div>')+
      (photos.length&&!locked?'<label class="row" style="cursor:pointer;margin-top:10px"><div><b>Vložiť fotografie do PDF</b><small>Uvidí ich zákazník.</small></div><input type="checkbox" style="width:24px;height:24px" '+(q.pdf_images_enabled?'checked':'')+' onchange="SpektraQuotePhotos.toggle(this.checked)"></label>':'')+
      (q.inspection_id?'<button type="button" class="btn ghost full" style="margin-top:8px" onclick="SpektraInspections.openRemote(\''+safe(q.inspection_id)+'\')">Otvoriť obhliadku</button>':'')+
      '<div class="sub" role="status" style="margin-top:8px">'+safe(message)+'</div>';
  }
  function render(){
    const box=root.document.getElementById('quotePhotosCard');
    if(box&&current)box.innerHTML=html(current,isQuotePriceLocked());
  }
  function reveal(){message='';render();root.document.getElementById('quotePhotosCard')?.scrollIntoView({block:'start'});}
  async function store(files,keys=[]){
    if(!current||busy||isQuotePriceLocked())return;
    const quote=current,{list,skipped}=allow(quote,files);
    if(!list.length){message=skipped?'Ponuka už má '+LIMIT+' fotografií. Najprv niektorú odstráňte.':'';render();return;}
    let added=0;const failed=[];
    busy=true;
    try{
      if(!Array.isArray(quote.pdf_images))quote.pdf_images=[];
      for(let n=0;n<list.length;n++){
        message='Spracúvam fotografiu '+(n+1)+' z '+list.length+'…';render();
        try{
          const image=await compressQuoteImage(list[n]);
          let url,path=null;
          if(root.SpektraDB?.isAuthenticated()){const up=await SpektraDB.uploadQuoteImage(image,quote.id);url=up.url;path=up.path;}
          else url=await fileToDataUrl(image);
          quote.pdf_images.push({url,path,name:list[n].name||'Fotografia',source:path?'upload':'local',...(keys[n]?{inspection_photo:keys[n]}:{})});
          added++;
        }catch(e){console.error(e);failed.push((list[n].name||'fotka')+': '+(e.message||String(e)));}
      }
      if(added){quote.pdf_images_enabled=true;quote.pdf_images_user_disabled=false;}
      // Ak medzitým technik otvoril inú ponuku, ulož tú, do ktorej fotky patria.
      const result=added?(current===quote?await upsertCurrent():await quoteStorage().save(quote)):null;
      message=[added?'Pridané: '+added+'.':'',skipped?'Nad limit '+LIMIT+' sa nepridalo: '+skipped+'.':'',
        failed.length?'Nepodarilo sa: '+failed.join('; ')+'.':'',
        added&&!result?.ok?'Uloženie sa nepodarilo: '+(result?.error||'skúste znova')+'.':
        added&&!result.synced?'Uložené v tomto zariadení. Online sa odošle po prihlásení.':''].filter(Boolean).join(' ');
    }finally{busy=false;render();}
  }
  async function fromInspection(){
    if(busy||!current?.inspection_id)return;
    const quote=current;
    try{
      busy=true;message='Načítavam fotky z obhliadky…';render();
      const have=new Set(own(quote).map(p=>p.inspection_photo).filter(Boolean));
      const photos=(await SpektraInspections.photoFiles(quote.inspection_id)).filter(p=>!have.has(p.key));
      busy=false;
      if(current!==quote)return;
      if(!photos.length){message='V obhliadke nie sú ďalšie dostupné fotografie.';render();return;}
      await store(photos.map(p=>p.file),photos.map(p=>p.key));
    }catch(e){message='Fotky sa nepodarilo prevziať: '+(e.message||String(e));}
    finally{busy=false;render();}
  }
  /** Pred odoslaním ponuky nahrá fotky, ktoré vznikli bez prihlásenia. */
  async function uploadPending(quote,editor){
    for(const p of quote?.pdf_images||[]){
      if(p?.source!=='local'||!String(p.url).startsWith('data:'))continue;
      const local=p.url,blob=await (await fetch(local)).blob();
      const up=await SpektraDB.uploadQuoteImage(new File([blob],'foto.jpg',{type:blob.type||'image/jpeg'}),quote.id);
      Object.assign(p,{url:up.url,path:up.path,source:'upload'});
      if(editor?.id===quote.id)for(const e of editor.pdf_images||[])if(e.url===local)Object.assign(e,{url:up.url,path:up.path,source:'upload'});
    }
  }
  async function remove(n){
    if(busy||!current||isQuotePriceLocked())return;
    const target=own(current)[n];if(!target)return;
    current.pdf_images=current.pdf_images.filter(p=>p!==target);message='Fotografia odstránená.';render();
    await upsertCurrent();
  }
  async function toggle(on){
    if(!current||isQuotePriceLocked())return;
    current.pdf_images_enabled=!!on;current.pdf_images_user_disabled=!on;render();await upsertCurrent();
  }
  root.SpektraQuotePhotos={LIMIT,RECOMMENDED,jpegBlob,count,allow,pdfHtml,html,render,reveal,add:files=>store(files),fromInspection,uploadPending,remove,toggle};
})(typeof window!=='undefined'?window:globalThis);

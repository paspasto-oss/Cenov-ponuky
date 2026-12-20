/* Spektra · zapne spoločnú tému, keď je agenda otvorená zo Spektra Servis (?spektra=1 alebo vložená),
   a prevezme svetlý/tmavý vzhľad zo Spektry (?theme=dark|light a správa {type:'spektra-theme'}).
   Pôvodná kópia: Spektra-Servis/docs/spektra-theme.js */
(function(){
 'use strict';
 var SPEKTRA_ORIGIN='https://spektra-servis.vercel.app';
 var root=document.documentElement,params=new URLSearchParams(location.search);
 var embedded=false;try{embedded=window.self!==window.top;}catch(e){embedded=true;}
 var flag=params.get('spektra')==='1',theme=params.get('theme');
 try{
  if(flag)sessionStorage.setItem('spektra-mode','1');
  flag=flag||sessionStorage.getItem('spektra-mode')==='1';
  if(theme==='dark'||theme==='light')sessionStorage.setItem('spektra-theme',theme);else theme=sessionStorage.getItem('spektra-theme');
 }catch(e){}
 if(!(embedded||flag))return;
 root.classList.add('in-spektra');
 if(embedded)root.classList.add('in-spektra-frame');
 function apply(t){if(t!=='dark'&&t!=='light')return;theme=t;root.setAttribute('data-theme',t);try{sessionStorage.setItem('spektra-theme',t);}catch(e){}}
 apply(theme);
 // Vlastný prepínač agendy sa môže spustiť neskôr; vzhľad zo Spektry má prednosť.
 document.addEventListener('DOMContentLoaded',function(){apply(theme);});
 window.addEventListener('load',function(){apply(theme);});
 // Jednotné texty ovládania: TLAČIDLÁ VEĽKÝMI PÍSMENAMI → „Tlačidlá ako v Spektre“, bez emoji na začiatku.
 // Dokumenty, náhľady, PDF a tlač sa nemenia.
 var DOCS='.report-page,.report,.page,.print-area,.paper-print,.sheetA4,.wbPreview,.quotePdfPage,.inspectionPdfPage,[data-pdf-render],[data-pdf-layout],[data-pdf-pagination-stage],[data-spektra-keep]';
 var CONTROLS='button,.btn,a.btn,[role="button"],summary,.homeToolbarButton,label';
 var KEEP=/^(PDF|QR|DPH|RS2|SPP|SMS|IČO|DIČ|IČ|OK|CO|CO₂|O₂|SN|S\/N|A4|A5|A6|OCR|ID|IBAN|VS|PSČ|DIČ|SK|EUR|POHODA|POHODY|PPD|ICS|GPS|USB|PIN|WIFI|HP|TČ|VZT)$/;
 var EMOJI=/^[\s\u00a0]*(?:[\u2190-\u21ff\u2300-\u27bf\u2b00-\u2bff\u3030\u303d\u3297\u3299]|\ud83c[\udc00-\udfff]|\ud83d[\udc00-\udfff]|\ud83e[\udc00-\udfff])[\ufe0f\u200d]*[\s\u00a0]*/;
 function sentence(text,first){
  var letters=text.replace(/[^A-Za-zÀ-ž]/g,''),upper=letters.replace(/[^A-ZÀ-ÖØ-ÞĀ-Ž]/g,'').length;
  if(letters.length<3||upper/letters.length<0.75)return text;
  var started=!first;
  return text.replace(/[A-Za-zÀ-ž₂\/0-9-]+/g,function(w){
   var keep=KEEP.test(w)||/\d/.test(w)&&w.length<=4,out=keep?w:w.toLocaleLowerCase('sk');
   if(!started){started=true;if(!keep)out=out.charAt(0).toLocaleUpperCase('sk')+out.slice(1);}
   return out;
  });
 }
 function tidy(el){
  if(el.closest(DOCS))return;
  var walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null),node,first=true;
  while((node=walker.nextNode())){
   if(node.parentNode&&node.parentNode.closest&&node.parentNode.closest('svg'))continue;
   var v=node.nodeValue,next=v;
   if(first&&/\S/.test(v)){var stripped=next.replace(EMOJI,'');if(/[A-Za-zÀ-ž0-9]/.test(stripped))next=stripped;}
   next=sentence(next,first&&/[A-Za-zÀ-ž]/.test(next));
   if(/[A-Za-zÀ-ž]/.test(next))first=false;
   if(next!==v)node.nodeValue=next;
  }
 }
 var queued=false;
 function sweep(){queued=false;var list=document.querySelectorAll(CONTROLS);for(var i=0;i<list.length;i++)tidy(list[i]);}
 function queue(){if(!queued){queued=true;(window.requestAnimationFrame||setTimeout)(sweep);}}
 document.addEventListener('DOMContentLoaded',function(){
  sweep();
  try{new MutationObserver(function(records){for(var i=0;i<records.length;i++){var t=records[i].target;var el=t.nodeType===3?t.parentNode:t;if(el&&el.closest&&(el.closest(CONTROLS)||el.querySelector&&el.querySelector(CONTROLS))){queue();return;}}}).observe(document.body,{subtree:true,childList:true,characterData:true});}catch(e){}
 });
 window.addEventListener('message',function(ev){
  if((ev.origin!==SPEKTRA_ORIGIN&&ev.origin!==location.origin)||!ev.data||ev.data.type!=='spektra-theme')return;
  apply(ev.data.theme);
 });
})();

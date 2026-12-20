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
 window.addEventListener('message',function(ev){
  if((ev.origin!==SPEKTRA_ORIGIN&&ev.origin!==location.origin)||!ev.data||ev.data.type!=='spektra-theme')return;
  apply(ev.data.theme);
 });
})();

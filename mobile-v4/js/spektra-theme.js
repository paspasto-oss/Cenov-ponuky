/* Spektra · zapne spoločnú tému, keď je agenda otvorená zo Spektra Servis (?spektra=1 alebo vložená).
   Pôvodná kópia: Spektra-Servis/docs/spektra-theme.js */
(function(){
 'use strict';
 var embedded=false;try{embedded=window.self!==window.top;}catch(e){embedded=true;}
 var flag=/[?&]spektra=1(&|$)/.test(location.search);
 try{if(flag)sessionStorage.setItem('spektra-mode','1');flag=flag||sessionStorage.getItem('spektra-mode')==='1';}catch(e){}
 if(embedded||flag)document.documentElement.classList.add('in-spektra');
 if(embedded)document.documentElement.classList.add('in-spektra-frame');
})();

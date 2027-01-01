/* Firemné údaje podľa spektrainstall.sk/kontakt-spektra-install. Jediné miesto, kde sa menia. */
(function(root){
  'use strict';
  const api={name:'Spektra install s.r.o.',seat:'Rajecká Lesná 98, 013 15 Rajecká Lesná',shop:'Hollého 210/57, 015 01 Rajec',
    ico:'53690036',icdph:'SK2121459450',phone:'0918 109 234',email:'spektrainstall@gmail.com',
    iban:'SK5875000000004034450550'}; // účet na zálohy
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraCompany=api;
})(typeof window!=='undefined'?window:globalThis);

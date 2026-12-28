/* Podmienky 5-ročnej záruky: znenia, výber znenia a prepnutie na nový Občiansky zákonník.
 * Podpísaná alebo už odoslaná ponuka si drží znenie, ktoré zákazník videl. */
(function(root){
  'use strict';
  const V2='2026-10-11-v2',V3='2026-12-29-v3';
  const RELEASE='2026-12-29';      // od tohto dňa sa používa znenie V3
  const NEW_CODE='2027-07-01';     // účinnosť zákona č. 260/2026 Z. z.
  const CONTACT={phone:'0918 109 234',email:'spektrainstall@gmail.com',web:'www.spektrainstall.sk'};
  const VERSIONS=[V2,V3,V3+'-prechod',V3+'-2027'];
  const day=x=>{
    if(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}/.test(x)&&x.length===10)return x;
    const d=new Date(x);if(Number.isNaN(d.getTime()))return '';
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  };
  function dates(q){
    const issued=day(q?.issued_on||q?.created||Date.now());
    const end=new Date(issued+'T12:00:00');end.setDate(end.getDate()+14);
    return {issued,valid:q?.valid_until?day(q.valid_until):day(end)};
  }
  function forQuote(q){
    const {issued,valid}=dates(q);
    if(['sent','approved'].includes(q?.status)&&issued<RELEASE)return V2;
    // Rozhoduje deň uzavretia zmluvy. Ak platnosť ponuky presahuje 1. 7. 2027, uvedú sa obidva zákony.
    return issued>=NEW_CODE?V3+'-2027':valid>=NEW_CODE?V3+'-prechod':V3;
  }
  function signedVersion(consent){
    try{const v=JSON.parse(consent?.offer_key||'{}').warranty_terms_version;return VERSIONS.includes(v)?v:null;}catch(e){return null;}
  }
  function consent(version,last){
    const page=last?'poslednej':'2.';
    return version===V2
      ?'Súhlasím s podmienkami 5-ročnej záruky Spektra na zariadenie uvedenými na '+page+' strane tejto ponuky a s pravidelným ročným servisom počas 5 rokov.'
      :'Beriem na vedomie podmienky 5-ročnej záruky Spektra na zariadenie uvedené na '+page+' strane tejto ponuky. Podmienkou tejto záruky je ročný servis zariadenia.';
  }
  const COVER='Pri vade krytej touto zárukou Spektra bezplatne zabezpečí diagnostiku, opravu vrátane potrebných náhradných dielov a práce. Ak oprava nie je možná alebo primeraná, zabezpečí výmenu vadného zariadenia za rovnaké alebo porovnateľné zariadenie. Spôsob vybavenia oznámi zákazníkovi po posúdení vady.';
  const EXCLUDE='Záruka nekryje bežné opotrebovanie a pravidelnú údržbu (napr. filtre, čistenie, nastavenie), ani poškodenie spôsobené nesprávnym používaním, neodborným zásahom, zanedbaním údržby, nevhodným médiom alebo palivom, mrazom, prepätím či inou vonkajšou príčinou. Vylúčenie sa uplatní len v rozsahu, v akom táto okolnosť spôsobila reklamovanú vadu. Záruka sa nevzťahuje na škody na iných veciach alebo následné škody.';
  const START='Spektra Install s.r.o. poskytuje na nové zariadenie uvedené v tejto cenovej ponuke, ktoré dodala a odborne nainštalovala, dobrovoľnú záruku 5 rokov. Plynutie záruky začína dňom dokončenia montáže a odovzdania zariadenia zákazníkovi, uvedeným v odovzdávacom alebo montážnom protokole. Záruka sa vzťahuje na vady samotného zariadenia, ktoré sa prejavia pri používaní v súlade s návodom. ';
  function rowsV2(price){return [
    ['Rozsah a trvanie',START+'Nevzťahuje sa na ostatné práce a materiál, ak nie je výslovne uvedené inak.'],
    ['Podmienka ročného servisu','Počas celej 5-ročnej doby musí byť na zariadení vykonaný odborný servis najmenej raz v každom 12-mesačnom období od jeho odovzdania, v rozsahu predpísanom výrobcom. Servis vykoná odborne spôsobilá osoba; zákazník uchová doklady o dátume a rozsahu každého servisu a pri uplatnení záruky ich predloží. Ročný servis je platená služba, účtovaná pri vykonaní podľa dohodnutej ceny. '+price+'Ak pravidelný servis nie je preukázaný, nárok z tejto dobrovoľnej 5-ročnej záruky za obdobie po zmeškanom servise nevzniká; zákonné práva zákazníka tým nie sú dotknuté.'],
    ['Čo záruka zahŕňa',COVER],['Čo záruka nezahŕňa',EXCLUDE],
    ['Ako uplatniť záruku','Vadu oznámte bez zbytočného odkladu spoločnosti Spektra Install s.r.o. na adrese uvedenej vyššie alebo cez kontaktné údaje v ponuke. Uveďte číslo ponuky, označenie a sériové číslo zariadenia, opis vady a kontakt; priložte doklad o kúpe alebo odovzdaní a záznamy o ročných servisoch. Umožnite obhliadku a prístup k zariadeniu. O prijatí a vybavení uplatnenia dostanete potvrdenie.'],
    ['Zákonné práva zákazníka','Táto dobrovoľná spotrebiteľská záruka je nad rámec práv zo zodpovednosti predávajúceho za vady. Zákazník má voči predávajúcemu zákonné práva zo zodpovednosti za vady podľa § 621 Občianskeho zákonníka. Podmienky ročného servisu, výluky ani uplynutie tejto 5-ročnej záruky tieto zákonné práva neobmedzujú.']];}
  function law(version){
    if(version===V3+'-2027')return 'podľa § 813 Občianskeho zákonníka (zákon č. 260/2026 Z. z.)';
    if(version===V3+'-prechod')return 'podľa § 621 Občianskeho zákonníka (zákon č. 40/1964 Zb.), ak je zmluva uzavretá do 30. 6. 2027, a podľa § 813 Občianskeho zákonníka (zákon č. 260/2026 Z. z.), ak je uzavretá od 1. 7. 2027';
    return 'podľa § 621 Občianskeho zákonníka (zákon č. 40/1964 Zb.)';
  }
  function rowsV3(version,price){return [
    ['Rozsah a trvanie',START+'Na ostatné práce a materiál sa táto dobrovoľná záruka nevzťahuje; zákonné práva podľa bodu 6 platia aj pre ne. Čas od nahlásenia vady do vykonania opravy sa do záručnej doby nepočíta.'],
    ['Podmienka ročného servisu','Podmienkou záruky je odborný servis zariadenia najmenej raz v každom 12-mesačnom období od jeho odovzdania, v rozsahu predpísanom výrobcom. Servis môže vykonať Spektra alebo iná odborne spôsobilá osoba; zákazník nie je povinný objednať ho u nás. Doklady o servise si uchovajte a predložte pri uplatnení záruky. Servis je platená služba. '+price+'Ak sa servis v termíne nevykoná, dobrovoľná záruka sa nevzťahuje na vady, ktoré sa prejavia po tomto termíne, okrem vád, ktoré s vynechaným servisom preukázateľne nesúvisia. Vady nahlásené pred týmto termínom zostávajú kryté.'],
    ['Čo záruka zahŕňa',COVER],['Čo záruka nezahŕňa',EXCLUDE],
    ['Ako uplatniť záruku','Vadu nahláste čo najskôr po zistení, najneskôr do konca záručnej doby: telefón '+CONTACT.phone+', e-mail '+CONTACT.email+', alebo písomne na adresu uvedenú vyššie. Uveďte číslo ponuky, označenie a sériové číslo zariadenia, opis vady a kontakt; priložte doklad o kúpe alebo odovzdaní a doklady o ročných servisoch. Umožnite obhliadku a prístup k zariadeniu. Dostanete písomné potvrdenie o tom, kedy ste záruku uplatnili, a po oprave o jej vykonaní a trvaní.'],
    ['Zákonné práva zákazníka','Zákazník, ktorý je spotrebiteľom, má voči predávajúcemu práva zo zodpovednosti za vady '+law(version)+'. Predávajúci zodpovedá za vady, ktoré má vec pri dodaní a ktoré sa prejavia do 2 rokov; po prvej oprave sa táto doba raz predĺži o 12 mesiacov. Zákazník má právo na bezplatnú opravu alebo výmenu, primeranú zľavu z ceny alebo odstúpenie od zmluvy za podmienok zákona. Tieto práva nie sú dobrovoľnou 5-ročnou zárukou dotknuté: neobmedzuje ich podmienka ročného servisu, výluky ani uplynutie záruky.']];}
  function rows(version,price=''){
    return version===V2?rowsV2(price&&'Cena ročného servisu: '+price+'. Doprava sa účtuje samostatne podľa miesta realizácie. ')
      :rowsV3(version,price&&'Cena ročného servisu: '+price+'. ');
  }
  const api={V2,V3,RELEASE,NEW_CODE,CONTACT,VERSIONS,dates,forQuote,signedVersion,consent,rows};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraWarrantyTerms=api;
})(typeof window!=='undefined'?window:globalThis);

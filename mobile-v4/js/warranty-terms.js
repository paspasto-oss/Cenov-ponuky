/* Podmienky 5-ročnej záruky: znenia, výber znenia a prepnutie na nový Občiansky zákonník.
 * Podpísaná alebo už odoslaná ponuka si drží znenie, ktoré zákazník videl. */
(function(root){
  'use strict';
  const V2='2026-10-11-v2',V3='2026-12-29-v3';
  const RELEASE='2026-12-29';      // od tohto dňa sa používa znenie V3
  const NEW_CODE='2027-07-01';     // účinnosť zákona č. 260/2026 Z. z.
  const CONTACT=typeof module!=='undefined'&&module.exports?require('./company.js'):root.SpektraCompany;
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
    const saved=q?.optional_services?.offer_terms?.warranty;
    if(q?.status&&q.status!=='draft'&&VERSIONS.includes(saved))return saved;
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
  // Hlavné časti kryté dobrovoľnou zárukou podľa druhu zariadenia.
  function parts(kind){
    const cooling='kompresor, ventilátor, elektrické a elektronické časti a chladivový okruh vrátane chladiva';
    const boiler='kotlové teleso, ventilátor, elektrické a elektronické časti';
    return kind==='boiler'?boiler:['heat_pump','air_conditioning'].includes(kind)?cooling
      :'pri klimatizácii a tepelnom čerpadle '+cooling+'; pri kotle '+boiler;
  }
  function rowsV3(version,price,kind){return [
    ['Rozsah a trvanie','Prvé 2 roky zodpovedá predávajúci za vady zo zákona, aj bez ročného servisu (bod 6). Nad rámec zákona poskytuje Spektra Install s.r.o. na nové zariadenie z tejto cenovej ponuky, ktoré dodala a odborne nainštalovala, dobrovoľnú záruku až do 5 rokov, ak je zariadenie pravidelne servisované. Doba plynie odo dňa odovzdania zariadenia uvedeného v odovzdávacom alebo montážnom protokole. Čas od nahlásenia vady do vykonania opravy sa do nej nepočíta. Na ostatné práce a materiál sa dobrovoľná záruka nevzťahuje; zákonné práva platia aj pre ne.'],
    ['Podmienka ročného servisu','Podmienkou dobrovoľnej záruky je odborný servis najmenej raz v každom 12-mesačnom období od odovzdania, v rozsahu predpísanom výrobcom. Zariadenie sa pri ňom skontroluje a vyčistí. Servis môže vykonať Spektra alebo iná odborne spôsobilá osoba; servisná zmluva s nami je dobrovoľná. Doklady o servise si uchovajte. Servis a prehliadka sú platené služby aj v záručnej dobe. '+price+'Ak sa servis v termíne nevykoná, dobrovoľná záruka sa nevzťahuje na vady, ktoré sa prejavia po tomto termíne, okrem vád, ktoré s vynechaným servisom preukázateľne nesúvisia. Vady nahlásené skôr zostávajú kryté.'],
    ['Čo dobrovoľná záruka zahŕňa','Kryté sú hlavné časti zariadenia: '+parts(kind)+'. '+COVER],
    ['Čo dobrovoľná záruka nezahŕňa','Nekryje bežné opotrebovanie, tesnenia, škrabance a iné vzhľadové poškodenia, pravidelnú údržbu, elektrické časti poškodené preukázateľným kolísaním napätia alebo prepätím v sieti a mechanické poškodenie'+(kind==='boiler'?'':' vrátane úniku chladiva, ktorý spôsobilo')+'. Nekryje ani poškodenie spôsobené nesprávnym používaním, neodborným zásahom, zanedbaním údržby, nevhodným médiom alebo palivom, mrazom či inou vonkajšou príčinou, a to v rozsahu, v akom táto okolnosť vadu spôsobila. Výluky v tomto bode neobmedzujú zákonné práva podľa bodu 6.'],
    ['Ako uplatniť záruku','Vadu nahláste čo najskôr po zistení, najneskôr do konca záručnej doby: telefón '+CONTACT.phone+', e-mail '+CONTACT.email+', alebo písomne na adresu sídla či prevádzky. Uveďte číslo ponuky, označenie a sériové číslo zariadenia, opis vady a kontakt; priložte doklad o kúpe alebo odovzdaní a pri dobrovoľnej záruke doklady o ročných servisoch. Umožnite obhliadku a prístup k zariadeniu. Dostanete písomné potvrdenie o tom, kedy ste záruku uplatnili, a po oprave o jej vykonaní a trvaní.'],
    ['Zákonné práva zákazníka','Zákazník, ktorý je spotrebiteľom, má voči predávajúcemu práva zo zodpovednosti za vady '+law(version)+'. Predávajúci zodpovedá za vady, ktoré má vec pri dodaní a ktoré sa prejavia do 2 rokov; po prvej oprave sa táto doba raz predĺži o 12 mesiacov. Zákazník má právo na bezplatnú opravu alebo výmenu, primeranú zľavu z ceny alebo odstúpenie od zmluvy za podmienok zákona. Tieto práva nie sú dobrovoľnou zárukou dotknuté: neobmedzuje ich podmienka ročného servisu, výluky ani uplynutie záruky.']];}
  // Text na 1. strane musí sedieť s podmienkami: výhodnejšia reklama by mala prednosť pred záručným listom.
  function headline(version){
    return version===V2?'ZÁRUKA SPEKTRA 5 rokov na zariadenia pri pravidelnom ročnom servise.'
      :'ZÁRUKA SPEKTRA až 5 rokov na hlavné časti zariadenia pri pravidelnom ročnom servise.';
  }
  function subtitle(version){return version===V2?'ZÁRUKA SPEKTRA na zariadenie pri pravidelnom ročnom servise':'ZÁRUKA SPEKTRA na hlavné časti zariadenia pri pravidelnom ročnom servise';}
  function rows(version,price='',kind=''){
    return version===V2?rowsV2(price&&'Cena ročného servisu: '+price+'. Doprava sa účtuje samostatne podľa miesta realizácie. ')
      :rowsV3(version,price&&'Cena ročného servisu: '+price+'. ',kind);
  }
  const api={V2,V3,RELEASE,NEW_CODE,CONTACT,VERSIONS,dates,forQuote,signedVersion,consent,headline,subtitle,rows};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraWarrantyTerms=api;
})(typeof window!=='undefined'?window:globalThis);

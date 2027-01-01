/* Platobný QR kód PAY by square 1.1.0 (Slovenská banková asociácia). Bez siete a bez cudzej knižnice. */
(function(root){
  'use strict';
  const bytes=s=>Array.from(new TextEncoder().encode(s));
  const plain=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\t\r\n]+/g,' ').replace(/[^\x20-\x7e]/g,'').trim();
  function crc32(data){
    let c=0xffffffff;
    for(const b of data){c^=b;for(let k=0;k<8;k++)c=c&1?(c>>>1)^0xedb88320:c>>>1;}
    return (c^0xffffffff)>>>0;
  }
  // LZMA1 (lc 3, lp 0, pb 2) iba z literálov: krátky text by zhody takmer nezmenšili a dekodér to číta rovnako.
  function lzma(data){
    const out=[];let low=0,range=0xffffffff,cache=0,size=1;
    const shift=()=>{
      if(low<0xff000000||low>=0x100000000){
        const carry=low>=0x100000000?1:0;
        do{out.push((cache+carry)&255);cache=255;}while(--size);
        cache=Math.floor(low/0x1000000)&255;
      }
      size++;low=(low%0x1000000)*256;
    };
    const bit=(p,i,b)=>{
      const bound=Math.floor(range/2048)*p[i];
      if(b){low+=bound;range-=bound;p[i]-=p[i]>>5;}else{range=bound;p[i]+=(2048-p[i])>>5;}
      while(range<0x1000000){range*=256;shift();}
    };
    const match=new Array(4).fill(1024),lit=Array.from({length:8},()=>new Array(0x300).fill(1024));
    let prev=0;
    data.forEach((b,pos)=>{
      bit(match,pos&3,0);
      const p=lit[prev>>5];let m=1;
      for(let k=7;k>=0;k--){const x=(b>>k)&1;bit(p,m,x);m=m*2+x;}
      prev=b;
    });
    for(let k=0;k<5;k++)shift();
    return out;
  }
  function payload({iban,amount,vs='',note='',name='',street='',city=''}){
    const account=String(iban||'').replace(/\s/g,'').toUpperCase();
    if(!/^SK\d{22}$/.test(account)||!(amount>0))return null;
    const text=['','1','1',Number(amount).toFixed(2),'EUR','',String(vs).replace(/\D/g,'').slice(-10),'','','',plain(note).slice(0,140),
      '1',account,'','0','0',plain(name).slice(0,70),plain(street).slice(0,70),plain(city).slice(0,70)].join('\t');
    const body=bytes(text),crc=crc32(body),data=[crc&255,(crc>>>8)&255,(crc>>>16)&255,crc>>>24,...body];
    const all=[0x01,0x00,data.length&255,data.length>>8,...lzma(data)];
    let bits='',code='';
    for(const b of all)bits+=b.toString(2).padStart(8,'0');
    while(bits.length%5)bits+='0';
    for(let i=0;i<bits.length;i+=5)code+='0123456789ABCDEFGHIJKLMNOPQRSTUV'[parseInt(bits.slice(i,i+5),2)];
    return code;
  }

  // QR kód, alfanumerický režim, oprava chýb M, verzie 1–20.
  const ECC=[10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26],BLOCKS=[1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16];
  const ALNUM='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  const aligned=v=>{
    if(v===1)return [];
    const n=Math.floor(v/7)+2,step=Math.ceil((v*4+4)/(n*2-2))*2,r=[6];
    for(let p=v*4+10;r.length<n;p-=step)r.splice(1,0,p);
    return r;
  };
  const rawModules=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;};
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x;}return z;};
  function remainder(data,degree){
    const div=new Array(degree-1).fill(0).concat(1);let r=1;
    for(let i=0;i<degree;i++){for(let j=0;j<degree;j++){div[j]=mul(div[j],r);if(j+1<degree)div[j]^=div[j+1];}r=mul(r,2);}
    const res=new Array(degree).fill(0);
    for(const b of data){const f=b^res.shift();res.push(0);div.forEach((c,i)=>{res[i]^=mul(c,f);});}
    return res;
  }
  function matrix(text){
    if(![...text].every(c=>ALNUM.includes(c)))throw new Error('Nepodporovaný znak v QR kóde.');
    let v=0,capacity=0,need=0;
    for(v=1;v<=20;v++){
      capacity=(Math.floor(rawModules(v)/8)-ECC[v-1]*BLOCKS[v-1])*8;
      need=4+(v<10?9:11)+Math.floor(text.length/2)*11+(text.length%2)*6;
      if(need<=capacity)break;
    }
    if(v>20)throw new Error('Údaje sa do QR kódu nezmestia.');
    let bits='0010'+text.length.toString(2).padStart(v<10?9:11,'0');
    for(let i=0;i<text.length;i+=2)bits+=i+1<text.length
      ?(ALNUM.indexOf(text[i])*45+ALNUM.indexOf(text[i+1])).toString(2).padStart(11,'0'):ALNUM.indexOf(text[i]).toString(2).padStart(6,'0');
    bits+='0'.repeat(Math.min(4,capacity-bits.length));bits+='0'.repeat((8-bits.length%8)%8);
    for(let pad=0xec;bits.length<capacity;pad^=0xec^0x11)bits+=pad.toString(2).padStart(8,'0');
    const data=bits.match(/.{8}/g).map(x=>parseInt(x,2)),raw=Math.floor(rawModules(v)/8),nb=BLOCKS[v-1],ne=ECC[v-1];
    const short=nb-raw%nb,len=Math.floor(raw/nb),blocks=[];
    for(let i=0,k=0;i<nb;i++){
      const d=data.slice(k,k+len-ne+(i<short?0:1));k+=d.length;
      const e=remainder(d,ne);if(i<short)d.push(null);
      blocks.push(d.concat(e));
    }
    const code=[];
    for(let i=0;i<blocks[0].length;i++)for(const b of blocks)if(b[i]!==null)code.push(b[i]);
    const size=v*4+17,m=Array.from({length:size},()=>new Array(size).fill(false)),f=Array.from({length:size},()=>new Array(size).fill(false));
    const set=(x,y,d)=>{m[y][x]=d;f[y][x]=true;};
    for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
    for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
      const x=cx+dx,y=cy+dy,d=Math.max(Math.abs(dx),Math.abs(dy));
      if(x>=0&&x<size&&y>=0&&y<size)set(x,y,d!==2&&d!==4);
    }
    const al=aligned(v),last=al.length-1;
    al.forEach((x,i)=>al.forEach((y,j)=>{
      if((i===0&&j===0)||(i===0&&j===last)||(i===last&&j===0))return;
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(x+dx,y+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
    }));
    const format=mask=>{
      let r=mask;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);
      const b=((mask<<10)|r)^0x5412,g=i=>((b>>>i)&1)===1;
      for(let i=0;i<=5;i++)set(8,i,g(i));
      set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));
      for(let i=9;i<15;i++)set(14-i,8,g(i));
      for(let i=0;i<8;i++)set(size-1-i,8,g(i));
      for(let i=8;i<15;i++)set(8,size-15+i,g(i));
      set(8,size-8,true);
    };
    format(0);
    if(v>=7){
      let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1f25);
      const b=(v<<12)|r;
      for(let i=0;i<18;i++){const d=((b>>>i)&1)===1,a=size-11+i%3,c=Math.floor(i/3);set(a,c,d);set(c,a,d);}
    }
    let k=0;
    for(let right=size-1;right>=1;right-=2){
      if(right===6)right=5;
      for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){
        const x=right-j,y=((right+1)&2)===0?size-1-vert:vert;
        if(!f[y][x]&&k<code.length*8){m[y][x]=((code[k>>>3]>>>(7-(k&7)))&1)===1;k++;}
      }
    }
    const MASKS=[(x,y)=>(x+y)%2,(x,y)=>y%2,(x)=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
    const apply=i=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!f[y][x]&&MASKS[i](x,y)===0)m[y][x]=!m[y][x];};
    const penalty=()=>{
      let p=0,dark=0;
      const lines=[...m,...m[0].map((_,x)=>m.map(r=>r[x]))].map(r=>r.map(c=>c?'1':'0').join(''));
      for(const l of lines){
        for(const run of l.match(/0+|1+/g))if(run.length>=5)p+=run.length-2;
        for(const t of ['10111010000','00001011101'])for(let i=l.indexOf(t);i>=0;i=l.indexOf(t,i+1))p+=40;
      }
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        if(m[y][x])dark++;
        if(x&&y&&m[y][x]===m[y-1][x]&&m[y][x]===m[y][x-1]&&m[y][x]===m[y-1][x-1])p+=3;
      }
      return p+Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10;
    };
    let best=0,min=Infinity;
    for(let i=0;i<8;i++){apply(i);format(i);const p=penalty();if(p<min){min=p;best=i;}apply(i);}
    apply(best);format(best);
    return m;
  }
  function dataUrl(text,scale=6){
    if(typeof document==='undefined')return '';
    const m=matrix(text),quiet=4,canvas=document.createElement('canvas'),n=(m.length+quiet*2)*scale;
    canvas.width=canvas.height=n;
    const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,n,n);c.fillStyle='#000';
    m.forEach((r,y)=>r.forEach((d,x)=>{if(d)c.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale);}));
    return canvas.toDataURL('image/png');
  }
  const api={payload,matrix,dataUrl};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SpektraPayQr=api;
})(typeof window!=='undefined'?window:globalThis);

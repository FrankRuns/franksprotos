// Builds the workshop dataset: ~180 stores, 1,500 suppliers, 104 weeks of demand.
// Synthetic but grounded in real US cities (GeoNames via all-the-cities). Seeded, so it is reproducible.
import fs from 'fs';
import {createRequire} from 'module';
import {feature} from 'topojson-client';
import {geoAlbersUsa} from 'd3-geo';
const require=createRequire(import.meta.url);
const ALL=require('all-the-cities').filter(c=>c.country==='US'&&c.population>0&&c.featureCode!=='PPLX');
const OUT=process.argv[2]||'out';fs.mkdirSync(OUT,{recursive:true});

// ---------- rng ----------
let seed=20261201;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=(arr,w)=>{const s=w.reduce((a,b)=>a+b,0);let r=rnd()*s;for(let i=0;i<arr.length;i++){r-=w[i];if(r<=0)return arr[i]}return arr[arr.length-1]};
const gauss=()=>{let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
const R=Math.PI/180;
const miles=(a,b)=>{const dl=(a.lat-b.lat)*R,dn=(a.lon-b.lon)*R;const q=Math.sin(dl/2)**2+Math.cos(a.lat*R)*Math.cos(b.lat*R)*Math.sin(dn/2)**2;return 3959*2*Math.atan2(Math.sqrt(q),Math.sqrt(1-q))*1.17};
const C=c=>({name:c.name,st:c.adminCode,lat:+c.loc.coordinates[1].toFixed(4),lon:+c.loc.coordinates[0].toFixed(4),pop:c.population});
const cities=ALL.map(C).filter(c=>!['Sheepshead Bay','Gravesend','Midwood','Flatbush','Bay Ridge','Coney Island','Williamsburg','Harlem','Greenburgh','East New York','Bushwick','Flushing','Borough Park','Canarsie','Astoria','Jamaica','Bensonhurst'].includes(c.name));
const find=(n,st)=>cities.filter(c=>c.name===n&&c.st===st).sort((a,b)=>b.pop-a.pop)[0];

// ---------- projection (same as the lab base map) ----------
const us=JSON.parse(fs.readFileSync('node_modules/us-atlas/states-10m.json'));
const lower48={type:'FeatureCollection',features:feature(us,us.objects.states).features.filter(f=>!['02','15','72','78','60','66','69'].includes(f.id))};
const proj=geoAlbersUsa().fitExtent([[24,24],[1176,696]],lower48);
const xy=(lat,lon)=>{const p=proj([lon,lat]);return p?[+p[0].toFixed(1),+p[1].toFixed(1)]:null};

// ---------- stores ----------
const CHI={lat:41.8781,lon:-87.6298};
function choose(pool,n,spacing){const out=[];for(const c of pool.sort((a,b)=>b.pop-a.pop)){if(out.length>=n)break;if(out.every(o=>miles(o,c)>spacing))out.push(c)}return out}
const MW_ST=['IL','WI','MN','IA','MO','IN','MI','OH','KY','NE','KS','ND','SD'];
const mwPool=cities.filter(c=>MW_ST.includes(c.st)&&c.pop>=30000&&c.lon<-82.4&&!(c.st==='KY'&&c.lon>-84));
const near=(anchors,r)=>cities.filter(c=>c.pop>=45000&&anchors.some(a=>miles(a,c)<r));
const WA=[['Seattle','WA'],['Portland','OR'],['San Francisco','CA'],['San Jose','CA'],['Sacramento','CA'],['Los Angeles','CA'],['San Diego','CA']].map(a=>find(...a));
const EA=[['Boston','MA'],['Providence','RI'],['Hartford','CT'],['New York City','NY'],['Philadelphia','PA'],['Baltimore','MD'],['Washington, D.C.','DC'],['Richmond','VA'],['Raleigh','NC'],['Charlotte','NC']].map(a=>find(...a));
if(WA.includes(undefined)||EA.includes(undefined))throw new Error('anchor missing');
const mw=choose(mwPool,122,9),west=choose(near(WA,45),26,8),east=choose(near(EA,35),34,7);
const REG={Midwest:13920,'West Coast':1640,'East Coast':1600};
const stores=[];
for(const [region,list] of [['Midwest',mw],['West Coast',west],['East Coast',east]]){
  const w=list.map(c=>Math.pow(c.pop,0.42)*Math.exp(0.22*gauss()));const ws=w.reduce((a,b)=>a+b,0);
  list.forEach((c,i)=>stores.push({...c,region,plan:REG[region]*w[i]/ws}));
}
// round plans to whole loads while keeping regional totals
for(const r of Object.keys(REG)){const ss=stores.filter(s=>s.region===r);ss.forEach(s=>s.plan=Math.max(20,Math.round(s.plan)));const d=REG[r]-ss.reduce((a,s)=>a+s.plan,0);ss.sort((a,b)=>b.plan-a.plan)[0].plan+=d}
stores.sort((a,b)=>(a.region==='Midwest'?0:a.region==='West Coast'?1:2)-(b.region==='Midwest'?0:b.region==='West Coast'?1:2)||b.plan-a.plan);
const W0=new Date(Date.UTC(2024,10,25)); // Monday, 104 weeks ending Nov 16, 2026
const wkDate=w=>new Date(W0.getTime()+w*7*864e5);
stores.forEach((s,i)=>{
  s.id='S'+String(i+1).padStart(3,'0');
  s.format=s.plan>=200?'Flagship':s.plan>=90?'Standard':'Express';
  s.sqft=s.format==='Flagship'?Math.round((150+60*rnd())*1e3):s.format==='Standard'?Math.round((95+35*rnd())*1e3):Math.round((45+30*rnd())*1e3);
  if(s.region==='Midwest'){const y=1994+Math.floor(rnd()*26);s.open=`${y}-${String(1+Math.floor(rnd()*12)).padStart(2,'0')}-01`}
  else{const y=pick([2021,2022,2023,2024,2025,2026],[1,3,4,4,3,2]);const m=y===2026?1+Math.floor(rnd()*8):1+Math.floor(rnd()*12);s.open=`${y}-${String(m).padStart(2,'0')}-01`}
  s.miles=Math.round(miles(CHI,s));s.xy=xy(s.lat,s.lon);
});

// ---------- weekly demand ----------
const season=d=>{const doy=(d-Date.UTC(d.getUTCFullYear(),0,1))/864e5,woy=doy/7;
  return 1+0.42*Math.exp(-(((woy-49.5)/2.6)**2))+0.16*Math.exp(-(((woy-46.5)/1.2)**2))+0.14*Math.exp(-(((woy-33)/2.4)**2))-0.16*Math.exp(-(((woy-3)/3)**2))+0.05*Math.sin(2*Math.PI*(woy-12)/52)};
let sm=0;for(let w=0;w<52;w++)sm+=season(wkDate(w+52));sm/=52;
const weekly=[];
stores.forEach(s=>{
  const open=Date.parse(s.open),g=s.region==='Midwest'?(0.005+0.02*gauss()*0.5):s.region==='West Coast'?(0.05+0.025*gauss()):(0.25+0.05*gauss());
  // Coastal plans are the year-ahead forecast; actuals so far run a bit behind it
  const behind=s.region==='Midwest'?1:(0.8+0.1*rnd());
  s.act52=0;
  for(let w=0;w<104;w++){const d=wkDate(w);let v=0;
    if(d.getTime()>=open){const age=(d.getTime()-open)/(7*864e5),ramp=Math.min(1,0.45+0.55*age/26);
      const trend=Math.pow(1+g,(w-103)/52);
      v=s.plan/52*season(d)/sm*trend*ramp*behind*Math.exp(0.09*gauss());}
    v=Math.round(v*10)/10;weekly.push([s.id,d.toISOString().slice(0,10),v]);if(w>=52)s.act52+=v}
  s.act52=Math.round(s.act52);s.growth=Math.round(g*1000)/10;
});

// ---------- suppliers ----------
const PORT={la:['Port of Los Angeles/Long Beach','CA',33.74,-118.26],oak:['Port of Oakland','CA',37.80,-122.32],tac:['Port of Tacoma/Seattle','WA',47.27,-122.41],sav:['Port of Savannah','GA',32.08,-81.09],hou:['Port of Houston','TX',29.73,-95.27],nynj:['Port of NY/NJ','NJ',40.68,-74.15]};
const RS={'West ports':{n:470,share:35,imp:0.8,ports:[['la',63],['oak',17],['tac',20]],st:['CA','WA','OR','NV','AZ','UT'],anch:[]},
  'Southeast':{n:330,share:23,imp:0.5,ports:[['sav',1]],st:['GA','NC','SC','TN','AL'],anch:[['Dalton','GA',30],['Hickory','NC',30],['Greenville','SC',8],['Atlanta','GA',10]]},
  'Gulf':{n:200,share:12,imp:0.6,ports:[['hou',1]],st:['TX','LA','OK','AR'],anch:[['Dallas','TX',25],['Fort Worth','TX',10],['San Antonio','TX',5],['Bentonville','AR',6]]},
  'Northeast':{n:210,share:13,imp:0.7,ports:[['nynj',1]],st:['NJ','PA','NY','CT','MA'],anch:[['Allentown','PA',25],['Bethlehem','PA',12],['Edison','NJ',8]]},
  'Great Lakes':{n:290,share:17,imp:0,ports:[],st:['MI','OH','IL','IN','WI','MN'],anch:[['Grand Rapids','MI',20],['Columbus','OH',18],['Elk Grove Village','IL',22],['Toledo','OH',8],['Fort Wayne','IN',8]]}};
const CATS=['Home goods','Apparel','Electronics','Furniture','Toys & seasonal','Health & beauty','Hardware & garden','Consumables','Sporting goods','Kitchen'];
const CATW={'West ports':[18,22,22,6,16,6,4,2,4,10],'Southeast':[24,8,2,26,4,6,10,10,4,6],'Gulf':[10,4,8,6,6,10,20,26,6,4],'Northeast':[14,16,8,4,10,22,6,12,4,4],'Great Lakes':[12,4,4,12,6,10,22,18,8,4]};
const ORIG=[['China',55],['Vietnam',18],['India',8],['Bangladesh',6],['Indonesia',6],['Taiwan',4],['Mexico',3]];
const A1=['Apex','Blue Ridge','Cedar','Summit','Harbor','Northline','Keystone','Prairie','Redwood','Silverline','Ironwood','Lakeshore','Meridian','Granite','Pioneer','Coastal','Heritage','Evergreen','Liberty','Crescent','Westbrook','Oakmont','Pinnacle','Riverbend','Sterling','Trailhead','Union','Valley','Willow','Bright','Copper','Golden','Highland','Juniper','Maple','Atlas','Brookfield','Canyon','Delta','Everline','Foxhall','Glacier','Horizon','Indigo','Kestrel','Lumen','Mosaic','Nova','Orchard','Pacific','Quarry','Sandstone','Tidewater','Vista','Zenith','Birch','Cobalt','Driftwood','Elm','Fairway'];
const A2={'Home goods':['Home','Living','Housewares','Décor'],'Apparel':['Apparel','Threads','Outfitters','Textiles'],'Electronics':['Electronics','Digital','Tech','Audio'],'Furniture':['Furniture','Woodworks','Seating','Casegoods'],'Toys & seasonal':['Toys','Seasonal','Play','Holiday'],'Health & beauty':['Beauty','Wellness','Personal Care','Labs'],'Hardware & garden':['Hardware','Garden','Tools','Outdoor'],'Consumables':['Foods','Paper','Household','Brands'],'Sporting goods':['Sports','Athletics','Outdoors','Fitness'],'Kitchen':['Kitchen','Cookware','Tableware','Housewares']};
const A3=['Co.','Inc.','LLC','Group','Corp.','Ltd.','Mfg.','Supply','Industries','International'];
const used=new Set();const nameFor=cat=>{for(;;){const n=`${A1[Math.floor(rnd()*A1.length)]} ${A2[cat][Math.floor(rnd()*4)]} ${A3[Math.floor(rnd()*A3.length)]}`;if(!used.has(n)){used.add(n);return n}}};
const suppliers=[];
for(const [region,c] of Object.entries(RS)){
  const domPool=cities.filter(x=>c.st.includes(x.st)&&x.pop>=15000);
  const anchors=c.anch.map(([n,st,w])=>[find(n,st),w]).filter(a=>a[0]);
  const list=[];
  for(let k=0;k<c.n;k++){
    const imp=rnd()<c.imp;const cat=pick(CATS,CATW[region]);
    let loc,type,origin;
    if(imp){const p=PORT[pick(c.ports.map(x=>x[0]),c.ports.map(x=>x[1]))];loc={name:p[0],st:p[1],lat:p[2],lon:p[3]};type='Import';origin=pick(ORIG.map(o=>o[0]),ORIG.map(o=>o[1]))}
    else{type='Domestic';origin='USA';
      if(anchors.length&&rnd()<0.45){loc=pick(anchors.map(a=>a[0]),anchors.map(a=>a[1]))}
      else loc=pick(domPool,domPool.map(x=>Math.pow(x.pop,0.6)))}
    // heavy tail: a few vendors carry most of the volume
    const wgt=Math.pow(rnd(),-1/0.9);
    list.push({region,type,origin,cat,city:loc.name,st:loc.st,lat:loc.lat,lon:loc.lon,w:wgt});
  }
  const ws=list.reduce((a,s)=>a+s.w,0);
  list.forEach(s=>{s.loads=Math.max(1,Math.round(11000*c.share/100*s.w/ws))});
  suppliers.push(...list);
}
suppliers.sort((a,b)=>b.loads-a.loads);
suppliers.forEach((s,i)=>{s.id='V'+String(i+1).padStart(4,'0');s.name=nameFor(s.cat);
  s.lead=s.type==='Import'?Math.round(38+30*rnd()+(s.origin==='India'||s.origin==='Bangladesh'?10:0)):Math.round(3+16*rnd());
  s.ontime=Math.round(Math.min(99.5,(s.type==='Import'?84:92)+6*gauss()*0.6)*10)/10;
  s.fill=Math.round(Math.min(100,(s.type==='Import'?93:96)+3*gauss()*0.6)*10)/10;
  s.miles=Math.round(miles(CHI,s));s.xy=xy(s.lat,s.lon)});

// ---------- write CSVs ----------
const csv=(rows,head)=>head.join(',')+'\n'+rows.map(r=>r.map(v=>typeof v==='string'&&/[",]/.test(v)?`"${v.replace(/"/g,'""')}"`:v).join(',')).join('\n')+'\n';
fs.writeFileSync(`${OUT}/stores.csv`,csv(stores.map(s=>[s.id,`${s.name}, ${s.st}`,s.st,s.region,s.format,s.sqft,s.open,s.lat,s.lon,s.miles,s.plan,s.act52,s.growth]),['store_id','store','state','region','format','sqft','open_date','lat','lon','road_miles_from_chicago_dc','plan_loads_next_12mo','actual_loads_last_52wk','yoy_growth_pct']));
fs.writeFileSync(`${OUT}/suppliers.csv`,csv(suppliers.map(s=>[s.id,s.name,s.cat,s.type,s.origin,s.city,s.st,s.region,s.lat,s.lon,s.miles,s.loads,s.lead,s.ontime,s.fill]),['supplier_id','supplier','category','type','origin_country','ship_from_city','ship_from_state','supply_region','lat','lon','road_miles_to_chicago_dc','inbound_loads_per_yr','lead_time_days','on_time_pct','fill_rate_pct']));
fs.writeFileSync(`${OUT}/weekly_demand.csv`,csv(weekly,['store_id','week_start','truckloads']));
const CAPW=18400/52;const dcRows=[];
for(let w=0;w<104;w++){const d=wkDate(w).toISOString().slice(0,10);const v=weekly.filter(r=>r[1]===d).reduce((a,r)=>a+r[2],0);dcRows.push([d,Math.round(v*10)/10,Math.round(CAPW*10)/10,Math.round(v/CAPW*1000)/10,Math.round(Math.max(0,v-CAPW)*10)/10])}
fs.writeFileSync(`${OUT}/chicago_dc_weekly.csv`,csv(dcRows,['week_start','outbound_loads','capacity_loads','utilization_pct','overflow_loads']));

// ---------- compact JS for the web pages ----------
const D={generated:'2026-11-29',week0:'2024-11-25',
  stores:stores.map(s=>[s.id,s.name,s.st,s.region,s.format,s.lat,s.lon,s.plan,s.act52,s.growth,s.open,s.xy]),
  suppliers:suppliers.map(s=>[s.id,s.name,s.cat,s.type,s.origin,s.city,s.st,s.region,s.lat,s.lon,s.loads,s.lead,s.ontime,s.xy]),
  weeklyByStore:Object.fromEntries(stores.map(s=>[s.id,weekly.filter(r=>r[0]===s.id).map(r=>r[2])]))};
fs.writeFileSync(`${OUT}/network.js`,'// Generated by assets/build-data.mjs. Synthetic data on real US cities.\nwindow.MMD_DATA='+JSON.stringify(D)+';\n');

// ---------- report ----------
const by=(arr,k,v)=>arr.reduce((m,x)=>(m[x[k]]=(m[x[k]]||0)+(v?x[v]:1),m),{});
console.log('stores',stores.length,by(stores,'region'),by(stores,'region','plan'));
console.log('act52',by(stores,'region','act52'));
console.log('suppliers',suppliers.length,by(suppliers,'region','loads'),'top50 share',(suppliers.slice(0,50).reduce((a,s)=>a+s.loads,0)/suppliers.reduce((a,s)=>a+s.loads,0)).toFixed(2));
console.log('peak util',Math.max(...dcRows.map(r=>r[3])),'weeks over',dcRows.filter(r=>r[4]>0).length,'null xy',stores.filter(s=>!s.xy).length+suppliers.filter(s=>!s.xy).length);
console.log('stores per state',JSON.stringify(by(stores,'st')));
console.log('suppliers per state',JSON.stringify(by(suppliers,'st')));
console.log('west',west.map(c=>c.name).join('|'));console.log('east',east.map(c=>c.name).join('|'));
console.log('mw tail',mw.slice(-25).map(c=>c.name+' '+c.st).join('|'));
console.log('size network.js',fs.statSync(`${OUT}/network.js`).size,'weekly csv',fs.statSync(`${OUT}/weekly_demand.csv`).size);

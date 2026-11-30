import fs from 'fs';
import {feature,mesh} from 'topojson-client';
import {geoAlbersUsa,geoPath} from 'd3-geo';
const us=JSON.parse(fs.readFileSync('node_modules/us-atlas/states-10m.json'));
const W=1200,H=720;
const nation=feature(us,us.objects.nation);
const proj=geoAlbersUsa().fitExtent([[20,20],[W-20,H-20]],nation);
const path=geoPath(proj);
const borders=path(mesh(us,us.objects.states,(a,b)=>a!==b));
// stores come from data/network.js (plan loads/8 keeps the old visual scale)
const D=JSON.parse(fs.readFileSync('../data/network.js','utf8').replace(/^[^=]*=/s,'').replace(/;\s*$/,''));
const stores=D.stores.map(s=>[s[1],s[5],s[6],s[7]/8]);
const sites=[['Reno',39.53,-119.81],['Salt Lake City',40.76,-111.89],['Phoenix',33.45,-112.07],['Denver',39.74,-104.99],['Dallas',32.78,-96.8],['Atlanta',33.75,-84.39],['Allentown',40.6,-75.47],['Richmond',37.54,-77.44]];
const P=(lat,lon)=>proj([lon,lat]);
const chi=P(41.88,-87.63);
const arc=(a,b,bend=.18)=>{const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1];const cx=mx-dy*bend,cy=my+dx*bend;return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`};
let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<defs><radialGradient id="g" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#c8102e" stop-opacity=".16"/><stop offset="1" stop-color="#c8102e" stop-opacity="0"/></radialGradient>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="${W}" height="${H}" fill="#0d0f14"/><rect width="${W}" height="${H}" fill="url(#g)"/>
<path d="${path(nation)}" fill="#171a22" stroke="#3a3f4c" stroke-width="1.5"/>
<path d="${borders}" fill="none" stroke="#2a2e38" stroke-width="1"/>`;
// (candidate sites removed from the slide map)
if(false)// candidate-to-store web (the "what if" network)
for(const s of sites){const a=P(s[1],s[2]);for(const t of stores){const b=P(t[1],t[2]);const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d<260&&d>4)o+=`<path d="${arc(a,b,.12)}" fill="none" stroke="#f0b632" stroke-opacity=".09" stroke-width="1" stroke-dasharray="3 4"/>`}}
// Chicago flows today
for(const t of stores){const b=P(t[1],t[2]);if(Math.hypot(chi[0]-b[0],chi[1]-b[1])<5)continue;const w=(0.35+t[3]/45).toFixed(2);o+=`<path d="${arc(chi,b)}" fill="none" stroke="#c8102e" stroke-opacity=".7" stroke-width="${w}"/>`}
// Supplier freight into Chicago (only in the FLOWS=1 variant used on slide 7)
const FLOWS=process.env.FLOWS==='1';
const pts=(()=>{const m=new Map();for(const v of D.suppliers){const k=v[5]+'|'+v[6];if(!m.has(k))m.set(k,{lat:v[8],lon:v[9],l:0});m.get(k).l+=v[10]}return [...m.values()]})();
if(FLOWS){for(const q of pts){const a=P(q.lat,q.lon);if(!a||Math.hypot(chi[0]-a[0],chi[1]-a[1])<5)continue;o+=`<path d="${arc(a,chi,-.14)}" fill="none" stroke="#9d8cff" stroke-opacity=".4" stroke-dasharray="4 5" stroke-width="${(0.4+q.l/260).toFixed(2)}"/>`}}
for(const t of stores){const b=P(t[1],t[2]);const r=(2.2+Math.sqrt(t[3])*0.95).toFixed(1);o+=`<circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="${r}" fill="#3478c9" fill-opacity=".9" stroke="#0d0f14" stroke-width="2"/>`}
if(false)for(const s of sites){const a=P(s[1],s[2]);const x=a[0].toFixed(1),y=a[1].toFixed(1);o+=`<circle cx="${x}" cy="${y}" r="13" fill="#0d0f14" stroke="#f0b632" stroke-width="2.5"/><text x="${x}" y="${(a[1]+6.5).toFixed(1)}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="19" font-weight="900" fill="#f0b632">?</text>`}
if(FLOWS){for(const q of pts){const a=P(q.lat,q.lon);if(!a)continue;const z=(3+Math.sqrt(q.l)*0.5).toFixed(1);o+=`<rect x="${(a[0]-z/2).toFixed(1)}" y="${(a[1]-z/2).toFixed(1)}" width="${z}" height="${z}" fill="#9d8cff" stroke="#0d0f14" stroke-width="1"/>`}
  o+=`<g font-family="Inter,Arial,sans-serif" font-size="19" font-weight="800" fill="#fff"><rect x="36" y="628" width="420" height="62" rx="12" fill="#0d0f14" fill-opacity=".85"/><path d="M56 648h40" stroke="#c8102e" stroke-width="4"/><text x="108" y="655">Store deliveries</text><circle cx="290" cy="648" r="7" fill="#3478c9"/><text x="304" y="655">Stores</text><path d="M56 674h40" stroke="#9d8cff" stroke-width="4" stroke-dasharray="6 5"/><text x="108" y="681">Supplier freight</text><rect x="283" y="667" width="14" height="14" fill="#9d8cff"/><text x="304" y="681">Suppliers</text></g>`}
o+=`<circle cx="${chi[0]}" cy="${chi[1]}" r="26" fill="#c8102e" filter="url(#glow)" opacity=".8"/><circle cx="${chi[0]}" cy="${chi[1]}" r="14" fill="#c8102e" stroke="#fff" stroke-width="3"/>`;
{const lx=chi[0]+150,ly=chi[1]-112;o+=`<path d="M${chi[0]+12} ${chi[1]-10}L${lx-40} ${ly+15}" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.5" fill="none"/><rect x="${lx-62}" y="${ly}" width="124" height="30" rx="15" fill="#0d0f14" stroke="#c8102e" stroke-width="1.5"/><text x="${lx}" y="${ly+20.5}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="15" font-weight="800" fill="#fff" letter-spacing="1.5">CHICAGO DC</text>`;}
o+=`</svg>`;
fs.writeFileSync(FLOWS?'network-map-flows.svg':'network-map.svg',o);console.log('ok',o.length);

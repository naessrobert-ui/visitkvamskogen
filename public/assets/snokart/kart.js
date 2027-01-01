(async()=>{
const fetchObservation=async()=>{try {const r=await fetch('https://prisanalyse.no/ver/api/snodybde/kvamskogen',{cache:'no-cache',signal:AbortSignal.timeout(5000)});return r.ok?await r.json():null;}catch{return null;}};
const [response, livePayload]=await Promise.all([fetch('./grid.json',{cache:'no-cache'}),fetchObservation()]);
if(!response.ok)throw new Error('Kartdata utilgjengelig');
const dataset=await response.json();
if(!Array.isArray(dataset.cells)||dataset.cells.length!==208)throw new Error('Ufullstendig snøkart');
const localToday=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const snapshotDate=dataset.date;
const isCurrent=snapshotDate===localToday;
const now=Date.now(),snapshotAge=(now-Date.parse(dataset.retrieved))/3600000;
const stale=!Number.isFinite(snapshotAge)||snapshotAge>36||snapshotAge< -1;

const places=[{"name":"Ved målestasjonen","short":"Målestasjon","lat":60.3983,"lon":5.9728,"x":3000,"y":6729000,"sub":"Kartcelle ved SN50310 (modell)","group":"Daler"},{"name":"Mødalsgrenda","short":"Mødalsgrenda","lat":60.34961,"lon":5.97499,"x":2000,"y":6724000,"sub":"Mødal / Mødalssetrene – seterpunkt fra Kartverket","group":"Daler"},{"name":"Steinskvanndalen (ved vatnet)","short":"Steinskvanndalen","lat":60.39718,"lon":6.01468,"x":5000,"y":6729000,"sub":"Punkt ved Steinskvanndalsvatnet","group":"Daler"},{"name":"Øvre Steinskvanndalen","short":"Øvre Steinskv.","lat":60.41523,"lon":6.01689,"x":6000,"y":6731000,"sub":"Enden av skiløypa fra Aktiven, ca. 591 moh. (tursporets punkt)","group":"Daler"},{"name":"Byrkjefjell","short":"Byrkjefjell","lat":60.4090314,"lon":5.9730868,"x":3000,"y":6731000,"sub":"Byrkjefjellet · topp 1047 moh.","group":"Fjell"},{"name":"Såta","short":"Såta","lat":60.3371437,"lon":5.9665027,"x":2000,"y":6723000,"sub":"Såta sør · topp 802 moh.","group":"Fjell"},{"name":"Tveitakvitingen","short":"Tveitakvitingen","lat":60.32527,"lon":5.90835,"x":-2000,"y":6722000,"sub":"Topp 1299 moh.","group":"Fjell"},{"name":"Fotasperrnuten","short":"Fotasperrnuten","lat":60.41844,"lon":6.03393,"x":7000,"y":6731000,"sub":"Topp 1194 moh.","group":"Fjell"},{"name":"Iendafjellet","short":"Iendafjellet","lat":60.4313656,"lon":5.9900051,"x":5000,"y":6733000,"sub":"Såta nord · topp 1260 moh.","group":"Fjell"},{"name":"Fuglafjellet","short":"Fuglafjellet","lat":60.4423701,"lon":6.0456846,"x":8000,"y":6734000,"sub":"Topp 1334 moh.","group":"Fjell"},{"name":"Høganova","short":"Høganova","lat":60.34821,"lon":5.93255,"x":0,"y":6724000,"sub":"Fjellområdet sørvest for Mødalen","group":"Fjell"},{"name":"Gråskorvenuten","short":"Gråskorvenuten","lat":60.33649,"lon":5.95199,"x":1000,"y":6723000,"sub":"Topp mellom Såta og Tveitakvitingen","group":"Fjell"},{"name":"Byrkjesete","short":"Byrkjesete","lat":60.38033,"lon":6.03742,"x":6000,"y":6727000,"sub":"Setertun · ca. 502 moh.","group":"Øst"},{"name":"Myklavatnet","short":"Myklavatnet","lat":60.41289,"lon":6.07239,"x":9000,"y":6730000,"sub":"Området ved vatnet · 814 moh. · ikke måling på isen","group":"Øst"},{"name":"Geitafjellet","short":"Geitafjellet","lat":60.39838,"lon":6.07738,"x":9000,"y":6729000,"sub":"Topp 970 moh.","group":"Øst"},{"name":"Torefjell","short":"Torefjell","lat":60.4099894,"lon":6.1290596,"x":12000,"y":6729000,"sub":"Topp 1050 moh.","group":"Øst"},{"name":"Sjusete","short":"Sjusete","lat":60.39111,"lon":6.12833,"x":12000,"y":6727000,"sub":"Seterområdet ved skianlegget","group":"Øst"}];
const $=id=>document.getElementById(id),todayIndex=Math.round((Date.parse(dataset.date)-Date.parse(dataset.start))/86400000), maxIndex=dataset.cells[0].values.length-1;
let index=todayIndex,mode='depth',selected=places.find(p=>p.name===(new URLSearchParams(location.search).get('sted')==='byrkjefjell'?'Byrkjefjell':'Byrkjesete')),selectedCell=null,calibrated=true;
const finite=v=>Number.isFinite(v),fmt=v=>finite(v)?Math.round(v)+' cm':'—',signed=v=>finite(v)?(Math.round(v)>0?'+':'')+Math.round(v)+' cm':'—',diff=(a,b)=>finite(a)&&finite(b)?a-b:null;
const day=i=>{let d=new Date(dataset.start+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10)};
const dmy=s=>s.slice(8,10)+'.'+s.slice(5,7)+'.', fullDate=s=>dmy(s)+s.slice(0,4),forecast=()=>index>todayIndex;
const byXY=new Map(dataset.cells.map((c,i)=>[c.x+':'+c.y,i]));
const getCell=(x,y)=>{const n=byXY.get(x+':'+y);return n==null?null:dataset.cells[n]};
const find=p=>getCell(p.x,p.y);
const previous=dataset.observation||{};
const liveStamp=Date.parse(livePayload?.malt_tid);
const priorStamp=Date.parse(previous.measuredAt);
const priorValid=previous.station==='SN50310'&&previous.alt===500&&finite(previous.cm)&&previous.cm>=0&&Number.isFinite(priorStamp)&&priorStamp<=now&&now-priorStamp<=48*3600000;
const liveValid=livePayload?.frost_id==='SN50310'&&livePayload.moh===500&&finite(livePayload.malt_cm)&&livePayload.malt_cm>=0&&Number.isFinite(liveStamp)&&liveStamp<=now&&now-liveStamp<=48*3600000;
const localDate=liveValid?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(liveStamp)):null;
const localLabel=liveValid?new Date(liveStamp).toLocaleString('nb-NO',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Oslo'}):null;
const obs=liveValid&&(!priorValid||liveStamp>=priorStamp)?{station:'SN50310',cm:livePayload.malt_cm,measuredAt:livePayload.malt_tid,localDate,localLabel,alt:500,x:3000,y:6729000,lat:60.3983,lon:5.9728}:previous;
const anchor=getCell(obs.x,obs.y), obsIndex=Array.from({length:maxIndex+1},(_,i)=>i).find(i=>day(i)===obs.localDate);
const hours=(now-Date.parse(obs.measuredAt))/3600000; const validObs=obs.station==='SN50310'&&obs.alt===500&&finite(obs.cm)&&obs.cm>=0&&Number.isFinite(hours)&&hours>=0&&hours<=48; const reserveObs=validObs&&hours>6; const freshObs=validObs&&!stale&&isCurrent;
const residual=freshObs&&obsIndex!=null&&finite(anchor?.values[obsIndex])?obs.cm-anchor.values[obsIndex]:null; calibrated=finite(residual); $('adjusted').checked=calibrated; $('adjusted').disabled=!calibrated;
function correction(c,i){
 if(!calibrated||!c||!finite(residual)||!finite(c.values[i])||i<obsIndex||!finite(c.alt))return 0;
 const distance=Math.hypot(c.x-anchor.x,c.y-anchor.y)/1000, height=Math.abs(c.alt-anchor.alt);
 if(distance>4||height>300)return 0;
 // One observed point is not a regional calibration. Restrict propagation, and taper forecasts.
 const w=Math.exp(-.5*(distance/2)**2-.5*(height/150)**2);
 const decay=i>todayIndex?2**(-(i-todayIndex)/2):1;
 return residual*w*decay;
}
function shown(c,i){return c&&finite(c.values[i])?Math.max(0,c.values[i]+correction(c,i)):null}
const val=c=>!c?null:mode==='delta'?diff(shown(c,index),shown(c,index-1)):mode==='forecast'?diff(shown(c,index),shown(c,todayIndex)):shown(c,index);
const measuredPin=(p)=>freshObs&&p.x===obs.x&&p.y===obs.y&&p.name==='Ved målestasjonen'&&(index===obsIndex||index===todayIndex);

const depthRamp=[[0,[248,250,249]],[20,[175,218,243]],[50,[105,181,230]],[100,[49,132,200]],[150,[36,79,155]],[220,[62,51,123]]];
const changeRamp=[[-35,[190,94,43]],[-10,[232,163,102]],[0,[239,244,240]],[10,[126,197,224]],[35,[48,125,192]],[75,[46,60,132]]];
function rgba(v) {
 const stops=mode==='depth'?depthRamp:changeRamp;
 if(v<=stops[0][0])return stops[0][1];if(v>=stops.at(-1)[0])return stops.at(-1)[1];
 for(let j=1;j<stops.length;j++) if(v<=stops[j][0]){let a=stops[j-1],b=stops[j],t=(v-a[0])/(b[0]-a[0]);return a[1].map((x,i)=>Math.round(x+(b[1][i]-x)*t))}
}
const map=L.map('map',{scrollWheelZoom:false,zoomSnap:.25,zoomDelta:.5});
L.tileLayer('https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png',{maxZoom:18,attribution:'© <a href="https://kartverket.no">Kartverket</a> · NVE/seNorge'}).addTo(map);
L.control.scale({imperial:false,position:'topright'}).addTo(map);
const bounds=L.latLngBounds(dataset.cells.flatMap(c=>c.polygon));
const reset=()=>map.fitBounds(bounds,{padding:[20,25]});reset();
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>map.invalidateSize()).observe($('map'));
map.createPane('snowTint');map.getPane('snowTint').style.zIndex=350;map.getPane('snowTint').style.pointerEvents='none';
const mapCanvas=document.createElement('canvas');mapCanvas.width=420;mapCanvas.height=470;const context=mapCanvas.getContext('2d');const raster=L.imageOverlay('',bounds,{pane:'snowTint',opacity:.8,interactive:false}).addTo(map);
const cells=L.layerGroup().addTo(map),pins=L.layerGroup().addTo(map),poly=[];
dataset.cells.forEach(c=>{const p=L.polygon(c.polygon,{fillOpacity:0,fillColor:'#fff',color:'#173e61',weight:0,opacity:0}).addTo(cells);p.on('click',e=>showPoint(c,null,e.latlng));poly.push([p,c])});
function utm33(lat,lon){
 const a=6378137,f=1/298.257222101,k=.9996,n=f/(2-f),A=a/(1+n)*(1+n*n/4+n**4/64),e=Math.sqrt(f*(2-f));
 const rad=Math.PI/180,phi=lat*rad,lam=(lon-15)*rad,t=Math.sinh(Math.atanh(Math.sin(phi))-e*Math.atanh(e*Math.sin(phi))),xi=Math.atan2(t,Math.cos(lam)),eta=Math.atanh(Math.sin(lam)/Math.sqrt(1+t*t));
 const coeff=[n/2-2*n*n/3+5*n**3/16,13*n*n/48-3*n**3/5,61*n**3/240];let xx=xi,yy=eta;
 coeff.forEach((b,i)=>{const j=i+1;xx+=b*Math.sin(2*j*xi)*Math.cosh(2*j*eta);yy+=b*Math.cos(2*j*xi)*Math.sinh(2*j*eta)});
 return [500000+k*A*yy,k*A*xx]
}
const W=mapCanvas.width,H=mapCanvas.height,gridN=W*H,owner=new Int16Array(gridN).fill(-1),neighbors=new Int16Array(gridN*4).fill(-1),weights=new Float32Array(gridN*4);
const sw=L.CRS.EPSG3857.project(bounds.getSouthWest()),ne=L.CRS.EPSG3857.project(bounds.getNorthEast());
for(let row=0;row<H;row++)for(let col=0;col<W;col++){
 const px=row*W+col,coord=L.CRS.EPSG3857.unproject(L.point(sw.x+(col+.5)/W*(ne.x-sw.x),ne.y-(row+.5)/H*(ne.y-sw.y))),[x,y]=utm33(coord.lat,coord.lng);
 const own=byXY.get(Math.floor(x/1000)*1000+':'+Math.floor(y/1000)*1000);if(own==null)continue;owner[px]=own;
 const gx=(x-500)/1000,gy=(y-500)/1000,ix=Math.floor(gx),iy=Math.floor(gy),u=gx-ix,v=gy-iy;
 [[ix,iy,(1-u)*(1-v)],[ix+1,iy,u*(1-v)],[ix,iy+1,(1-u)*v],[ix+1,iy+1,u*v]].forEach(([xx,yy,w],j)=>{const n=byXY.get(xx*1000+':'+yy*1000);if(n!=null){neighbors[px*4+j]=n;weights[px*4+j]=w}})
}
function paint(){
 const data=context.createImageData(W,H),values=dataset.cells.map(val);
 for(let p=0;p<gridN;p++){
  const own=owner[p];if(own<0||!finite(values[own]))continue;let sum=0,den=0;
  for(let j=0;j<4;j++){const i=neighbors[p*4+j],w=weights[p*4+j];if(i>=0&&finite(values[i])){sum+=w*values[i];den+=w}}
  const v=den>0?sum/den:values[own],rgb=rgba(v),a=mode==='depth'?(v<=0?20:Math.min(175,55+Math.sqrt(Math.max(0,v))*9)):(Math.abs(v)<.5?22:Math.min(190,55+Math.sqrt(Math.abs(v))*13));
  let at=p*4;data.data[at]=rgb[0];data.data[at+1]=rgb[1];data.data[at+2]=rgb[2];data.data[at+3]=a;
 }
 context.putImageData(data,0,0);raster.setUrl(mapCanvas.toDataURL());raster.setOpacity($('layer').checked?.84:0);
}
const detailValue=(c,t,i)=>c?.detail?.[t]?.[i]??null;
const pct=(v,places=0)=>finite(v)?v.toLocaleString('nb-NO',{maximumFractionDigits:places})+' %':'—';
const preciseCm=v=>finite(v)?v.toLocaleString('nb-NO',{maximumFractionDigits:1})+' cm':'—';
function moisture(c,i){
 const w=detailValue(c,'lwc',i),raw=c.values[i];
 if(!finite(raw))return ['—','Modellverdi mangler'];
 if(raw===0)return ['Barmark','Ingen modellert snø'];
 if(!finite(w)||w<0||w>9.9)return ['—','Modellverdi mangler'];
 return [w===0?'Tørr':w<5?'Fuktig':'Våt',pct(w,1)+' fritt vann'];
}
function pointDetails(c,i){
 const [state,water]=moisture(c,i);
 const v=detailValue(c,'sdfsw',i),week=detailValue(c,'sdfsw7d',i),normal=detailValue(c,'swepr',i);
 const card=(label,value,sub)=>'<div class="snowfact"><span>'+label+'</span><b>'+value+'</b><small>'+sub+'</small></div>';
 return '<div class="factheading"><b>'+(i>todayIndex?'NVE-prognose':'Flere snødata')+'</b><small>Original seNorge</small></div><div class="snowfacts">'+
 card('Nysnø siste døgn',preciseCm(v),'Snø som har falt')+
 card('Nysnø siste 7 døgn',preciseCm(week),'Sum nysnø')+
 card('Mot normalen',pct(normal),'Snømengde i vann')+
 card('Snøtilstand',state,water)+'</div>';
}
function showPoint(c,p,latlng){
 choose(c,p);
 if(window.matchMedia('(max-width: 850px)').matches){
  const node=document.createElement('div'); node.className='pointpopup';
  node.innerHTML='<strong>'+(p?p.name:'Valgt område')+'</strong><p><b>'+fmt(shown(c,index))+'</b> · '+dmy(day(index))+'</p>'+pointDetails(c,index);
  const b=document.createElement('button');b.className='smallbutton';b.textContent='Se alle detaljer';b.onclick=()=>{map.closePopup();$('detail').scrollIntoView({behavior:'smooth',block:'start'})};node.appendChild(b);
  L.popup({maxWidth:300,minWidth:210}).setLatLng(latlng).setContent(node).openOn(map);
 }
}
function choose(c,p){
 if(!c)return;selected=p;selectedCell=c;poly.forEach(([layer,cell])=>layer.setStyle({weight:cell===c?2:0,opacity:cell===c?.8:0,dashArray:'4 6',fillOpacity:0}));
 const v=shown(c,index),prev=shown(c,index-1),week=shown(c,index-7),today=shown(c,todayIndex),raw=c.values[index],adj=diff(v,raw),isAnchor=c===anchor;
 const span=forecast()?Array.from({length:maxIndex-todayIndex+1},(_,j)=>j+todayIndex):Array.from({length:Math.min(index+1,8)},(_,j)=>Math.max(0,index-7)+j);
 const mx=Math.max(1,...span.map(i=>shown(c,i)).filter(finite));
 $('detail').innerHTML='<span class="tag '+(forecast()?'forecast':'')+'">'+(forecast()?'Prognose':calibrated?'Målejustert estimat':'Beregnet døgndata')+' · '+dmy(day(index))+'</span><h2>'+(p?p.name:'Valgt område')+'</h2><p class="muted">'+(p?p.sub:'Opprinnelig kartrute, 1 km²')+'</p><div class="value">'+fmt(v)+'</div><p class="muted">'+(forecast()?'Forventet snødybde':calibrated?'Målejustert snødybde':'Beregnet snødybde')+'</p>'+pointDetails(c,index)+(index===todayIndex&&isCurrent&&!stale?'<div class="forecastsummary"><span>Prognose om 3 døgn<strong>'+fmt(shown(c,todayIndex+3))+'</strong></span><span>Om 7 døgn<strong>'+fmt(shown(c,todayIndex+7))+'</strong></span><span class="forecastnew">Nysnø neste 7 døgn <strong>'+preciseCm(detailValue(c,'sdfsw7d',todayIndex+7))+'</strong></span></div>':'')+(isAnchor&&validObs&&index>=obsIndex&&index<=todayIndex?'<div class="measurement-card"><b>'+(reserveObs?'Sist målt: ':'Faktisk måling: ')+fmt(obs.cm)+'</b><small>'+obs.localLabel+' · 500 moh. · MET/Frost'+(reserveObs?' · venter på ny måling':'')+'</small></div>':'')+'<div class="metric"><span>Original seNorge</span><b>'+fmt(raw)+'</b></div><div class="metric"><span>Lokal målejustering</span><b>'+signed(adj)+'</b></div><div class="metric"><span>Rutens snitthøyde</span><b>'+(finite(c.alt)?Math.round(c.alt)+' moh.':'—')+'</b></div><div class="metric"><span>Endring siste døgn</span><b>'+signed(diff(v,prev))+'</b></div><div class="metric"><span>'+(forecast()?'Endring fra modelldato':'Endring siste 7 døgn')+'</span><b>'+signed(diff(v,forecast()?today:week))+'</b></div><p style="margin-top:16px;font-weight:750">'+(forecast()?'Snødybde fremover':'Snødybde fram til valgt dato')+'</p><div class="chart">'+span.map(i=>{let z=shown(c,i);return '<div class="bar '+(i>todayIndex?'forecast ':'')+(i===index?'sel':'')+'" style="height:'+(finite(z)?Math.max(2,z/mx*100):0)+'%"><span>'+(finite(z)?Math.round(z):'—')+'</span></div>'}).join('')+'</div><div class="dates">'+span.map(i=>'<span>'+dmy(day(i))+'</span>').join('')+'</div>'+(forecast()?'<div class="chartkey"><span>Modelldato</span><span>Prognose</span></div>':'')+'<p class="muted">Endring i total snødybde er ikke det samme som nysnø.</p>';
 for(const button of [...$('places').querySelectorAll('button'),...$('mountains').querySelectorAll('button'),...$('eastPlaces').querySelectorAll('button')])button.classList.toggle('selected',p!=null&&button.dataset.name===p.name);
}
function draw(){
 map.closePopup();paint();pins.clearLayers();$('places').replaceChildren();$('mountains').replaceChildren();$('eastPlaces').replaceChildren();places.forEach(p=>{const c=find(p);if(!c)return;
 const v=shown(c,index),isMeasured=measuredPin(p),mapv=isMeasured?fmt(obs.cm)+(reserveObs?' sist målt':' målt'):mode==='depth'?fmt(v):signed(val(c));let marker=L.marker([p.lat,p.lon],{icon:L.divIcon({className:'',html:'<span class="pin '+(isMeasured?'measured':'')+'"><i></i>'+mapv+'</span>',iconSize:[0,0],iconAnchor:[0,14]}),title:p.name+(isMeasured?' · '+obs.localLabel:'')}).addTo(pins);
 marker.bindTooltip(p.short||p.name,{direction:'top',offset:[0,-13],permanent:$('names').checked,className:'place-label'});marker.on('click',()=>showPoint(c,p,marker.getLatLng()));
 let b=document.createElement('button');b.className='place';b.dataset.name=p.name;b.innerHTML='<strong>'+p.name+'</strong><b>'+(isMeasured?fmt(obs.cm)+(reserveObs?' sist målt':' målt'):fmt(v))+'</b><small>'+(isMeasured?obs.localLabel+' · 500 moh.':finite(c.alt)?Math.round(c.alt)+' moh. · kartcellens snitt':'Høyde mangler')+'</small>';b.onclick=()=>{choose(c,p);$('detail').scrollIntoView({behavior:'smooth',block:'nearest'})};(p.group==='Øst'?$('eastPlaces'):p.group==='Fjell'?$('mountains'):$('places')).appendChild(b)
 });
 const label=mode==='depth'?'Snødybde (cm)':mode==='delta'?'Døgnendring (cm)':'Endring fra modelldato (cm)';
 $('legendTitle').textContent=label+(calibrated?' · målejustert':' · original');$('calibrationState').textContent=calibrated?'Målejustert modell (forsøk)':finite(residual)?'Original seNorge':'Original seNorge · ingen fersk målejustering';
 $('ramp').style.background=mode==='depth'?'linear-gradient(90deg,#f8faf9,#afdaf3,#69b5e6,#3184c8,#244f9b,#3e337b)':'linear-gradient(90deg,#be5e2b,#e8a366,#eff4f0,#7ec5e0,#307dc0,#2e3c84)';
 $('rampLabels').innerHTML=(mode==='depth'?['0','20','50','100','150','220+']:['−35','−10','0','+10','+35','+75']).map(s=>'<span>'+s+'</span>').join('');
 $('date').value=index;$('dateSlider').value=index;$('selectedDateLabel').textContent=(forecast()?'Prognose · ':!isCurrent&&index===todayIndex?'Siste modell · ':'')+fullDate(day(index));
 ['depth','delta','forecast'].forEach(m=>{$(m).classList.toggle('active',m===mode);$(m).setAttribute('aria-pressed',m===mode)});
 choose(selectedCell||find(selected||places[4]),selected||(!selectedCell?places[4]:null));
}
for(let i=0;i<=maxIndex;i++){const o=document.createElement('option');o.value=i;o.textContent=fullDate(day(i))+(i===todayIndex?(isCurrent?' · i dag':' · siste modell'):i>todayIndex?' · prognose':'');$('date').appendChild(o)}
$('adjusted').onchange=()=>{calibrated=$('adjusted').checked;draw()};$('names').onchange=draw;$('dateSlider').max=maxIndex;$('rangeStart').textContent=dmy(day(0));$('rangeEnd').textContent=dmy(day(maxIndex));
function selectIndex(i){index=i;if(index<=todayIndex&&mode==='forecast')mode='depth';draw()}
$('date').onchange=()=>selectIndex(Number($('date').value));$('dateSlider').oninput=()=>selectIndex(Number($('dateSlider').value));
$('today').onclick=()=>{index=todayIndex;mode='depth';draw()};$('depth').onclick=()=>{mode='depth';draw()};$('delta').onclick=()=>{mode='delta';draw()};$('forecast').onclick=()=>{mode='forecast';index=maxIndex;draw()};$('layer').onchange=()=>raster.setOpacity($('layer').checked?.84:0);$('reset').onclick=reset;$('eastFocus').onclick=()=>map.fitBounds(L.latLngBounds(dataset.cells.filter(c=>c.x>=6000&&c.y>=6726000&&c.y<=6732000).flatMap(c=>c.polygon)),{padding:[18,20]});
$('status').textContent='NVE/seNorge · '+fullDate(dataset.date)+' · '+dataset.cells.filter(c=>finite(c.values[todayIndex])).length+' km²';
$('snapshotLabel').textContent=Number.isFinite(snapshotAge)?'Oppdatert '+new Date(dataset.eastRetrieved||dataset.retrieved).toLocaleString('nb-NO',{timeZone:'Europe/Oslo',dateStyle:'short',timeStyle:'short'}):'';
$('obsValue').textContent=validObs?'● '+(reserveObs?'Sist målt':'Målt')+' på Kvamskogen 500 moh.: '+fmt(obs.cm):'Ingen gyldig snømåling siste 48 timer';
$('obsTime').textContent=validObs?obs.localLabel+(reserveObs?' · venter på ny måling':'')+(freshObs?'':' · ikke brukt til justering'):'';
$('measurementSummary').textContent=finite(residual)?'Måling '+fmt(obs.cm)+' · modell samme døgn '+fmt(anchor?.values[obsIndex])+' · lokalt avvik '+signed(residual):'Målejustering krever en fersk måling på samme stasjon';
if(!isCurrent||stale){$('dataWarning').hidden=false;$('dataWarning').textContent='Viser siste tilgjengelige modell fra '+fullDate(dataset.date)+'. Prognosene gjelder denne modellkjøringen, ikke nye oppdateringer.';$('today').textContent='Siste modell';}
draw();
const sendHeight=()=>{if(window.parent!==window)window.parent.postMessage({type:'visit-snokart-size',height:Math.ceil(document.querySelector('main').getBoundingClientRect().height+12)},location.origin)};
if(typeof ResizeObserver!=='undefined')new ResizeObserver(sendHeight).observe(document.querySelector('main'));
sendHeight();
})().catch(e=>{console.error(e);const status=document.getElementById('status');status.textContent='Snøkartet er midlertidig utilgjengelig';document.querySelector('.workbench').hidden=true;document.getElementById('dataWarning').hidden=false;document.getElementById('dataWarning').textContent='Prøv igjen litt senere.';});

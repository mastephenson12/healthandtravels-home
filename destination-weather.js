(function(){
'use strict';
// Approximate destination reference points, not trailhead or route locations.
const points={'Papago Park':[33.459,-111.949],'Estrella Mountain Regional Park':[33.294,-112.376],'Boyce Thompson Arboretum':[33.279,-111.159],'Tonto Natural Bridge State Park':[34.322,-111.453],'Woods Canyon Lake':[34.334,-110.944],'Bell Rock Pathway':[34.806,-111.766],'Jerome':[34.749,-112.113],'Out of Africa Wildlife Park':[34.57,-111.86],'Riparian Preserve at Water Ranch':[33.363,-111.735]};
function azDate(value){const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Phoenix',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
function periodsForDate(data,date,now=Date.now()){
 const updated=Date.parse(data?.properties?.updateTime);
 if(!Number.isFinite(updated)||now-updated>12*3600000||updated>now+300000)throw Error('Forecast is unavailable or older than 12 hours.');
 const periods=data?.properties?.periods;
 if(!Array.isArray(periods))throw Error('Forecast response is incomplete.');
 return periods.filter(p=>Number.isFinite(Date.parse(p.startTime))&&azDate(p.startTime)===date);
}
async function json(url){
 const u=new URL(url);
 if(u.origin!=='https://api.weather.gov')throw Error('Unsupported weather source.');
 const r=await fetch(u.href,{headers:{Accept:'application/geo+json'},referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Weather service unavailable.');
 return r.json();
}
function mount(parent,name,date){
 const coords=points[name];if(!coords)return;
 const box=document.createElement('section');box.setAttribute('aria-label','Destination weather and alerts');parent.appendChild(box);
 function add(tag,text){const n=document.createElement(tag);n.textContent=text;box.appendChild(n);return n;}
 add('h3','Destination weather and alerts');
 add('p','Approximate destination forecast, not trail conditions. Weather alerts apply now, not necessarily on your outing date. UV and live trail closures are not provided.');
 const source=add('a','Open official NWS forecast and alerts');source.href='https://forecast.weather.gov/MapClick.php?lat='+coords[0]+'&lon='+coords[1];source.target='_blank';source.rel='noopener noreferrer';
 const button=add('button','Check weather for this outing date');button.type='button';button.className='button button-secondary';
 const output=add('div','Not checked. Choose Check weather to request current data from the National Weather Service. Only the destination reference point is sent; your notes are not sent.');output.setAttribute('role','status');
 button.addEventListener('click',async()=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')){output.textContent='Choose an outing date, then Update My Day before checking weather.';return;}
  button.disabled=true;output.textContent='Checking NWS forecast and current alerts…';
  const stamp=()=>new Intl.DateTimeFormat('en-US',{timeZone:'America/Phoenix',dateStyle:'medium',timeStyle:'short'}).format(new Date())+' Arizona time';
  const lines=[];
  const results=await Promise.allSettled([
   (async()=>{const point=await json('https://api.weather.gov/points/'+coords.join(','));return json(point.properties.forecastHourly);})(),
   json('https://api.weather.gov/alerts/active?point='+coords.join(','))
  ]);
  if(results[0].status==='fulfilled'){
   try{const data=results[0].value;const periods=periodsForDate(data,date);
    if(!periods.length)lines.push('No hourly forecast returned for '+date+'. The date may be outside the available forecast window; check again closer to departure.');
    else{
     lines.push('Forecast data updated: '+stampFor(data.properties.updateTime)+'.');
     const sample=periods.filter(p=>Number.isFinite(p.temperature)&&['F','C'].includes(p.temperatureUnit));
     if(!sample.length)throw Error('Temperature data unavailable.');
     const temps=sample.map(p=>p.temperatureUnit==='F'?(p.temperature-32)*5/9:p.temperature);
     const max=Math.max(...temps);lines.push('Forecast hourly high for '+date+': '+Math.round(max)+'°C / '+Math.round(max*9/5+32)+'°F. Coverage: '+sample.length+' hourly periods; not necessarily the full day.');
     lines.push(...sample.filter((p,i)=>i%3===0).slice(0,8).map(p=>new Intl.DateTimeFormat('en-US',{timeZone:'America/Phoenix',hour:'numeric',minute:'2-digit'}).format(new Date(p.startTime))+' Arizona: '+p.temperature+'°'+p.temperatureUnit+' — '+p.shortForecast));
    }
   }catch(_){lines.push('Forecast unavailable or stale. Use the official source and recheck before leaving.');}
  }else lines.push('Forecast request failed. Use the official source; no forecast has been verified.');
  if(results[1].status==='fulfilled'&&Array.isArray(results[1].value.features)){
   const features=results[1].value.features;
   lines.push(features.length?'Current NWS alerts returned: '+features.length+'.':'No active NWS alerts returned for this reference point. This does not mean the route is safe or open.');
   for(const item of features.slice(0,10)){const p=item.properties||{};lines.push((p.event||'Weather alert')+': '+(p.headline||'Read official source')+' Expires: '+(p.expires?stampFor(p.expires):'not supplied'));}
  }else lines.push('Alert check failed or response incomplete. Alert status is unknown; use the official source.');
  lines.push('Last checked: '+stamp()+'. Snapshot only; refresh before departure. Check park/trail closures separately. Never use this panel as an all-clear.');
  output.replaceChildren();for(const line of lines){const p=document.createElement('p');p.textContent=line;output.appendChild(p);}
  button.disabled=false;button.textContent='Refresh weather and alerts';
 });
}
function stampFor(value){return new Intl.DateTimeFormat('en-US',{timeZone:'America/Phoenix',dateStyle:'medium',timeStyle:'short'}).format(new Date(value))+' Arizona time';}
if(typeof module==='object'&&module.exports){module.exports={azDate,periodsForDate,points};return;}
window.HTWeather={mount};
})();

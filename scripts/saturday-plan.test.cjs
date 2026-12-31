const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {model, planText, calendarFile, calendarLink} = require('../saturday-plan.js');
const html = fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source = fs.readFileSync(require('node:path').join(__dirname,'../saturday-plan.js'),'utf8');
// Read this known script fixture by its literal boundaries; this is not an HTML parser.
const finderStart=html.indexOf("    document.getElementById('finderForm').addEventListener");
const finderEnd=html.indexOf('  </script>',finderStart);
assert.ok(finderStart>=0 && finderEnd>finderStart);
const finder=fs.readFileSync(require('node:path').join(__dirname,'../adventure-finder-core.js'),'utf8')+'\n'+html.slice(finderStart,finderEnd);
const context = vm.createContext({URLSearchParams, Date,window:{}});
vm.runInContext(finder.split("document.getElementById('finderForm').addEventListener")[0],context);
const api = vm.runInContext('({adventures,rankAdventures,driveMinutes,sageUrl,matchDetails,originLabels,destinationGuides})',context);
const prefs = {origin:'phoenix',group:'elementary',time:'half',drive:'90',activity:'hiking',dietary:'Gluten-free',shade:true,bathrooms:true,easyWalking:true,stroller:false};
const a = api.adventures[0];
const inputs = {date:'2026-12-05',depart:'08:00',hours:'5',budget:'75',fees:'',food:'20',fuel:'10',meal:'Packed lunch',backup:'Head home'};
test('a five-hour Phoenix outing includes return travel and a usable schedule',()=>{
 const result = model(a,prefs,inputs,api);
 assert.equal(result.warning,''); assert.match(result.schedule[0],/^08:00/); assert.match(result.schedule.at(-1),/^13:00/);
 assert.match(result.schedule[1],/^08:30/); assert.match(result.schedule[4],/^12:30/);
 assert.match(result.costText,/Some costs are unknown/); assert.match(result.costText,/Budget fit is not confirmed/);
});
test('a mountain outing cannot squeeze a four-hour drive into three hours',()=>{
 const lake = api.adventures.find(a=>a.name==='Woods Canyon Lake');
 const result = model(lake,{...prefs,drive:'120'}, {...inputs,hours:'3'},api);
 assert.ok(result.warning); assert.equal(result.schedule.length,0);
 assert.throws(()=>model(lake,{...prefs,origin:'tucson'},inputs,api),/No route estimate/);
});
test('budget distinguishes free, unknown, and over-budget totals',()=>{
 assert.match(model(a,prefs,{...inputs,fees:'0'},api).costText,/estimated total: \$30.00/);
 assert.match(model(a,prefs,{...inputs,fees:'60'},api).costText,/exceed the limit by \$15.00/);
 assert.throws(()=>model(a,prefs,{...inputs,depart:'25:00'},api),/valid departure/);
 assert.match(model(a,prefs,{...inputs,depart:'23:00'},api).schedule.at(-1),/04:00 \(next day\)/);
});
test('shared text contains the whole plan, preferences, packing and usable public links',()=>{
 const result = model(a,prefs,inputs,api);
 const text = planText(a,prefs,inputs,result,[{value:'Water',checked:true}],api);
 for(const value of ['2026-12-05','Elementary-age kids','Gluten-free','Packed lunch','Head home','[x] Water','13:00','https://healthandtravels.com/papago-park-with-kids','google.com/maps/dir/'])assert.ok(text.includes(value),value);
 assert.match(text,/not verified prices/);
});
function runtime(saved, blocked=false, navigator={}, hash='') {
 class Element {
  constructor(id=''){this.id=id;this.value='';this.checked=false;this.hidden=true;this.children=[];this.listeners={};}
  addEventListener(type,fn){this.listeners[type]=fn;}
  appendChild(child){this.children.push(child);return child;}
  replaceChildren(){this.children=[];}
  querySelectorAll(){return pack;}
  reportValidity(){return true;}
  focus(){} scrollIntoView(){} select(){} remove(){}
  click(){return this.listeners.click?.({preventDefault(){}});}
 }
 const opened = [];
 const nodes = new Map(), pack = ['Forecast','Water','Directions','Bathrooms'].map(value=>Object.assign(new Element(),{value}));
 const get = id => {if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id);};
 const storage = new Map(saved ? [['healthTravelsDayPlan.v1',JSON.stringify(saved)]] : []);
 const document = {getElementById:get,createElement:()=>new Element(),body:new Element()};
 const ctx = vm.createContext({window:{location:{hash,pathname:'/',search:''},history:{replaceState(_state,_title,url){ctx.window.location.hash=new URL(url,'https://healthandtravels.com').hash;}},HTDayPlanner:{...api,validPreferences:p=>p?.origin==='phoenix'},matchMedia:()=>({matches:true}),print(){},open:(...args)=>opened.push(args)},document,currentShortlist:{preferences:prefs},localStorage:{getItem:k=>{if(blocked)throw Error();return storage.get(k)||null;},setItem:(k,v)=>{if(blocked)throw Error();storage.set(k,v);},removeItem:k=>storage.delete(k)},navigator,URL,URLSearchParams,Blob,setTimeout:()=>{}});
 const events = {};
 ctx.window.addEventListener = (type, fn) => { events[type] = fn; };
 function navigate(hash) {
  const oldURL = 'https://healthandtravels.com/' + ctx.window.location.hash;
  ctx.window.location.hash = hash;
  events.hashchange({oldURL});
 }
 vm.runInContext(source,ctx);
 function build(){navigate('#draft='+encodeURIComponent(JSON.stringify({name:a.name,prefs})));}
 return {get,pack,storage,build,opened,navigate,location:ctx.window.location};
}
test('choose, edit, save and reload restores schedule, food, costs and packing',()=>{
 const r=runtime();r.build();assert.equal(r.get('saturday-plan').hidden,false);
 Object.entries(inputs).forEach(([key,value])=>r.get('day-'+key).value=value);
 r.pack[0].checked=true;r.get('day-save').click();
 const saved=JSON.parse(r.storage.get('healthTravelsDayPlan.v1'));
 const restored=runtime(saved);
 assert.equal(restored.get('saturday-plan').hidden,false);
 assert.equal(restored.get('day-meal').value,'Packed lunch');assert.equal(restored.pack[0].checked,true);
 assert.match(restored.get('day-status').textContent,/saved day plan is back/);
 assert.equal(new URL(restored.get('day-sage').href).searchParams.get('season'),'winter');
});
test('blocked storage and copying fail visibly without losing the plan',async()=>{
 const r=runtime(null,true);r.build();r.get('day-save').click();assert.match(r.get('day-status').textContent,/blocked saving/);
 await r.get('day-copy').click();assert.equal(r.get('day-copy-fallback').hidden,false);
 assert.match(r.get('day-copy-text').value,/YOUR ARIZONA DAY PLAN/);
});
test('invalid saved data cannot reopen a plan and canceled sharing is quiet',async()=>{
 const bad=runtime({version:1,prefs,inputs:{...inputs,hours:'bad'},name:a.name,checked:[false,false,false,false]});assert.equal(bad.get('saturday-plan').hidden,true);
 const r=runtime(null,false,{share:async()=>{const e=Error();e.name='AbortError';throw e;}});r.build();const before=r.get('day-status').textContent;await r.get('day-share').click();assert.equal(r.get('day-status').textContent,before);
});

test('calendar uses Arizona time, preserves the plan and folds UTF-8 lines',()=>{
 const custom = {...inputs,depart:'23:00',meal:'Lunch, snacks; water\n' + '🌵'.repeat(50)};
 const result = model(a,prefs,custom,api);
 const ics = calendarFile(a,prefs,custom,result,[{value:'Water',checked:true}],api,new Date('2026-12-03T12:00:00Z'));
 const unfolded = ics.replace(/\r\n /g,'');
 assert.match(unfolded,/DTSTART:20261206T060000Z/);
 assert.match(unfolded,/DTEND:20261206T110000Z/);
 assert.match(unfolded,/TRIGGER:-PT1H/);
 assert.ok(unfolded.includes('Lunch\\, snacks\\; water\\n'));
 assert.ok(unfolded.includes('[x] Water'));
 assert.ok(unfolded.includes('🌵'.repeat(50)));
 for(const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
 assert.throws(()=>calendarFile(a,prefs,{...inputs,date:''},result,[],api),/Choose an outing date/);
 assert.throws(()=>calendarFile(a,prefs,{...inputs,date:'2026-02-30'},result,[],api),/valid outing date/);
 assert.throws(()=>calendarFile(a,prefs,inputs,{...result,warning:'Too far'},[],api),/closer outing/);
});
test('calendar button gives a useful message when no date is chosen',()=>{
 const r=runtime(); r.build(); r.get('day-calendar').click();
 assert.match(r.get('day-status').textContent,/Choose an outing date/);
});

test('Google draft preserves edited notes and exact UTC times',()=>{
 const custom = {...inputs,depart:'23:00',meal:'Lunch & snacks; café 🌵\nBring water'};
 const result = model(a,prefs,custom,api);
 for(const provider of ['google']) {
  const url = new URL(calendarLink(provider,a,prefs,custom,result,[{value:'Water',checked:true}],api));
  const google = provider === 'google';
  assert.equal(url.hostname, google ? 'calendar.google.com' : provider === 'outlook' ? 'outlook.live.com' : 'outlook.office.com');
  if(google) { assert.equal(url.searchParams.get('dates'),'20261206T060000Z/20261206T110000Z'); assert.equal(url.searchParams.get('ctz'),'America/Phoenix'); }
  else { assert.equal(url.searchParams.get('startdt'),'2026-12-06T06:00:00.000Z'); assert.equal(url.searchParams.get('enddt'),'2026-12-06T11:00:00.000Z'); }
  const description = url.searchParams.get(google ? 'details' : 'body');
  for(const value of [custom.meal,'Head home','[x] Water','google.com/maps/dir/']) assert.ok(description.includes(value),value);
  assert.throws(()=>calendarLink(provider,a,prefs,{...custom,date:''},result,[],api),/Choose an outing date/);
  assert.throws(()=>calendarLink(provider,a,prefs,custom,{...result,warning:'Too far'},[],api),/closer outing/);
 }
});
test('provider buttons validate before opening and use latest edits',()=>{
 const r=runtime();r.build();
 for(const provider of ['google']) r.get('day-calendar-'+provider).click();
 assert.equal(r.opened.length,0);
 Object.entries(inputs).forEach(([key,value])=>r.get('day-'+key).value=value);
 r.get('day-meal').value='My new lunch';
 for(const provider of ['google']) r.get('day-calendar-'+provider).click();
 assert.equal(r.opened.length,1);
 assert.ok(new URL(r.opened[0][0]).searchParams.get('details').includes('My new lunch'));
 assert.equal(r.opened[0][2],'noopener,noreferrer');
 assert.match(r.get('day-status').textContent,/then save/);
});

test('plan links reopen Unicode notes and checks without replacing the recipient save',async()=>{
 let copied;
 const sender=runtime(null,false,{clipboard:{writeText:async text=>{copied=text;}}});sender.build();
 Object.entries({...inputs,meal:'Café 🌵 & snacks',backup:'<img src=x onerror=alert(1)>'}).forEach(([key,value])=>sender.get('day-'+key).value=value);
 sender.pack[1].checked=true;await sender.get('day-link').click();
 assert.equal(new URL(copied).origin,'https://healthandtravels.com');
 const previous={version:1,name:a.name,prefs,inputs:{...inputs,meal:'My existing lunch'},checked:[false,false,false,false]};
 const recipient=runtime(previous,true,{},new URL(copied).hash);
 assert.equal(recipient.get('day-meal').value,'Café 🌵 & snacks');
 assert.equal(recipient.get('day-backup').value,'<img src=x onerror=alert(1)>');
 assert.equal(recipient.pack[1].checked,true);
 assert.match(recipient.get('day-status').textContent,/shared day plan is open/);
 assert.equal(JSON.parse(recipient.storage.get('healthTravelsDayPlan.v1')).inputs.meal,'My existing lunch');
});
test('malformed, oversized and unsupported shared links keep the saved plan',()=>{
 const previous={version:1,name:a.name,prefs,inputs,checked:[false,false,false,false]};
 for(const hash of ['#day-plan=%broken','#day-plan='+ 'x'.repeat(12001),'#day-plan='+encodeURIComponent(JSON.stringify({...previous,version:2}))]) {
  const r=runtime(previous,false,{},hash);
  assert.match(r.get('day-status').textContent,/incomplete or invalid/);
  assert.equal(r.get('day-meal').value,inputs.meal);
  assert.deepEqual(JSON.parse(r.storage.get('healthTravelsDayPlan.v1')),previous);
 }
});
test('plan-link copy failure offers the same usable URL for manual copying',async()=>{
 const r=runtime();r.build();await r.get('day-link').click();
 assert.equal(r.get('day-copy-fallback').hidden,false);
 const hash=new URL(r.get('day-copy-text').value).hash;
 const recipient=runtime(null,false,{},hash);
 assert.match(recipient.get('day-status').textContent,/shared day plan is open/);
});

test('native sharing sends a trip URL that opens a focused recipient view and calendar',async()=>{
 let payload;
 const sender=runtime(null,false,{share:async value=>{payload=value;}});sender.build();
 Object.entries(inputs).forEach(([key,value])=>sender.get('day-'+key).value=value);
 await sender.get('day-share').click();
 assert.ok(payload.url.startsWith('https://healthandtravels.com/day-plan#day-plan='));
 const previous={version:1,name:a.name,prefs,inputs:{...inputs,meal:'My own saved lunch'},checked:[false,false,false,false]};
 const recipient=runtime(previous,false,{},new URL(payload.url).hash);
 assert.equal(recipient.get('main-content').className,'shared-trip');
 assert.equal(recipient.get('day-shared-welcome').hidden,false);
 assert.equal(recipient.get('day-plan-form').hidden,true);
 recipient.get('day-calendar-google').click();
 const calendar=new URL(recipient.opened[0][0]);
 assert.equal(calendar.searchParams.get('dates'),'20261205T150000Z/20261205T200000Z');
 assert.ok(calendar.searchParams.get('details').includes('Packed lunch'));
 assert.equal(JSON.parse(recipient.storage.get('healthTravelsDayPlan.v1')).inputs.meal,'My own saved lunch');
 recipient.get('day-edit-shared').click();
 assert.equal(recipient.get('day-plan-form').hidden,false);
 assert.equal(recipient.get('day-shared-welcome').hidden,true);
 assert.equal(recipient.get('main-content').className,'');
 assert.match(recipient.get('day-status').textContent,/organizer’s plan is unchanged/);
});
test('unavailable sharing falls back to a usable trip link instead of plain itinerary text',async()=>{
 const r=runtime(null,false,{share:async()=>{throw Error('Unavailable');}});r.build();
 Object.entries(inputs).forEach(([key,value])=>r.get('day-'+key).value=value);
 await r.get('day-share').click();
 assert.equal(r.get('day-copy-fallback').hidden,false);
 const recipient=runtime(null,false,{},new URL(r.get('day-copy-text').value).hash);
 assert.equal(recipient.get('day-shared-welcome').hidden,false);
});

test('Google and ICS link back to a reopenable snapshot of the latest itinerary',()=>{
 const r=runtime();r.build();
 const latest={...inputs,meal:'Café & picnic 🌵',backup:'Rest in town'};
 Object.entries(latest).forEach(([key,value])=>r.get('day-'+key).value=value);
 r.pack[2].checked=true;
 const result=model(a,prefs,latest,api);
 const descriptions=['google'].map(provider=>{
  const url=new URL(calendarLink(provider,a,prefs,latest,result,r.pack,api));
  return url.searchParams.get(provider==='google'?'details':'body');
 });
 const ics=calendarFile(a,prefs,latest,result,r.pack,api).replace(/\r\n /g,'');
 descriptions.push(ics.match(/DESCRIPTION:(.*)\r\nBEGIN:VALARM/)[1].replace(/\\n/g,'\n').replace(/\\([,;\\])/g,'$1'));
 for(const description of descriptions) {
  const link=description.match(/https:\/\/healthandtravels.com\/day-plan#day-plan=[^\s]+/)[0];
  const reopened=runtime(null,false,{},new URL(link).hash);
  assert.equal(reopened.get('day-meal').value,latest.meal);
  assert.equal(reopened.get('day-backup').value,latest.backup);
  assert.equal(reopened.pack[2].checked,true);
  assert.equal(reopened.get('day-shared-welcome').hidden,false);
  assert.match(description,/ask the organizer for a new link/);
 }
});

test('group meeting details survive sharing, saving, calendar export and email without changing travel times',()=>{
 const r=runtime(); r.build();
 Object.entries({...inputs,meeting:'Visitor center — north entrance',meetTime:'09:15',groupNote:'Reply with headcount & bring lunch'}).forEach(([key,value])=>r.get('day-'+key).value=value);
 r.get('day-save').click();
 const saved=JSON.parse(r.storage.get('healthTravelsDayPlan.v1'));
 const {tripLink,emailLink}=require('../saturday-plan.js');
 const link=tripLink(a,prefs,saved.inputs,r.pack);
 const restored=runtime(null,false,{},new URL(link).hash);
 assert.equal(restored.get('day-meeting').value,saved.inputs.meeting);
 assert.equal(restored.get('day-meetTime').value,'09:15');
 const result=model(a,prefs,saved.inputs,api);
 const description=new URL(calendarLink('google',a,prefs,saved.inputs,result,[],api)).searchParams.get('details');
 assert.match(description,/Visitor center — north entrance/);
 assert.match(description,/09:15/);
 assert.match(calendarFile(a,prefs,saved.inputs,result,[],api).replace(/\r\n /g,''),/Reply with headcount & bring lunch/);
 assert.equal(new URL(calendarLink('google',a,prefs,saved.inputs,result,[],api)).searchParams.get('dates'),'20261205T150000Z/20261205T200000Z');
 const email=new URL(emailLink(a,prefs,saved.inputs,r.pack));
 assert.equal(email.pathname,'');
 assert.ok(email.searchParams.get('body').includes(link));
 assert.ok(email.searchParams.get('body').includes(saved.inputs.groupNote));
 r.get('day-email').click();
 assert.match(r.get('day-email').href,/^mailto:\?subject=/);
});

test('old saved plans remain usable and malformed meeting times are rejected',()=>{
 const old={version:1,name:a.name,prefs,inputs,checked:[false,false,false,false]};
 const r=runtime(old); assert.equal(r.get('day-meeting').value,'');
 assert.equal(r.get('saturday-plan').hidden,false);
 const invalid=runtime({...old,inputs:{...inputs,meetTime:'28:80'}});
 assert.equal(invalid.get('saturday-plan').hidden,true);
});

test('outdoor links survive save, shared import, email, Google and ICS',()=>{
 const {tripLink,emailLink,outdoorLinks}=require('../saturday-plan.js');
 const attached={...inputs,hikeLink:'https://www.alltrails.com/trail/us/arizona/example',campLink:'https://www.recreation.gov/camping/campgrounds/12345',offroadLink:'https://webmap.onxmaps.com/offroad/map?share=crew%26route'};
 const r=runtime();r.build();
 Object.entries(attached).forEach(([key,value])=>r.get('day-'+key).value=value);
 r.get('day-save').click();
 const saved=JSON.parse(r.storage.get('healthTravelsDayPlan.v1'));
 const restored=runtime(null,false,{},new URL(tripLink(a,prefs,saved.inputs,r.pack)).hash);
 for(const key of ['hikeLink','campLink','offroadLink'])assert.equal(restored.get('day-'+key).value,attached[key]);
 const result=model(a,prefs,attached,api);
 for(const item of outdoorLinks(attached)) {
  assert.ok(planText(a,prefs,attached,result,[],api).includes(item.url));
  assert.ok(new URL(emailLink(a,prefs,attached,[])).searchParams.get('body').includes(item.url));
  for(const provider of ['google']) {
   const url=new URL(calendarLink(provider,a,prefs,attached,result,[],api));
   assert.ok((url.searchParams.get('details')||url.searchParams.get('body')).includes(item.url));
  }
  assert.ok(calendarFile(a,prefs,attached,result,[],api).replace(/\r\n /g,'').includes(item.url));
 }
});

test('outdoor URLs reject unsafe hosts and protocols before saving or shared import',()=>{
 const {outdoorLinks}=require('../saturday-plan.js');
 for(const value of ['javascript:alert(1)','http://www.onxmaps.com/offroad','https://onxmaps.com.evil.test/','https://onxmaps.com@evil.test/','https://www.onxmaps.com:8443/','https://www.onxmaps.com/'+'x'.repeat(2048)])assert.throws(()=>outdoorLinks({offroadLink:value}));
 assert.throws(()=>outdoorLinks({campLink:'https://www.strava.com/routes/123'}));
 assert.deepEqual(outdoorLinks({}),[]);
 const r=runtime();r.build();r.get('day-offroadLink').value='https://evil.test/';r.get('day-save').click();
 assert.equal(r.storage.has('healthTravelsDayPlan.v1'),false);
 assert.match(r.get('day-status').textContent,/4×4 route/);
 const invalid={version:1,name:a.name,prefs,inputs:{...inputs,offroadLink:'https://evil.test/'},checked:[false,false,false,false]};
 const restored=runtime(null,false,{},'#day-plan='+encodeURIComponent(JSON.stringify(invalid)));
 assert.match(restored.get('day-status').textContent,/invalid/);
});

test('fresh and same-tab links use the incoming trip for Google and preserve the saved outing',()=>{
 const saved={version:1,name:a.name,prefs,inputs:{...inputs,date:'2027-01-09',meeting:'Trailhead A'},checked:[true,false,false,false]};
 const hash='#day-plan='+encodeURIComponent(JSON.stringify({...saved,inputs:{...saved.inputs,date:'2027-01-16',meeting:'Visitor Center B'}}));
 for(const fresh of [true,false]){
  const r=runtime(saved,false,{},fresh?hash:'');
  if(!fresh) r.navigate(hash);
  assert.equal(r.get('day-date').value,'2027-01-16');
  assert.equal(r.get('day-meeting').value,'Visitor Center B');
  r.get('day-calendar-google').click();
  const params=new URL(r.opened[0][0]).searchParams;
  assert.equal(params.get('dates'),'20270116T150000Z/20270116T200000Z');
  assert.match(params.get('details'),/Visitor Center B/);
  r.navigate('#day-plan=%broken');
  r.get('day-calendar-outlook').click();
  assert.equal(r.opened.length,1);
  r.navigate('');
  assert.equal(r.get('day-date').value,'2027-01-09');
  assert.equal(r.get('day-meeting').value,'Trailhead A');
  assert.deepEqual(JSON.parse(r.storage.get('healthTravelsDayPlan.v1')),saved);
 }
});

test('shared view keeps the dedicated planner visible',()=>{
 const css=fs.readFileSync(require('node:path').join(__dirname,'../saturday-plan.css'),'utf8').replace(/\s/g,'');
 assert.ok(css.includes('#main-content.shared-trip>#day-plan-empty'));
 assert.ok(!css.includes('#main-content.shared-trip>:not(#saturday-plan)'));
});

test('oversized Outlook handoffs stay on the planner and offer a complete ICS fallback',()=>{
 const custom={...inputs,date:'2027-01-16',hours:'8',meeting:'Visitor Center B',groupNote:'Keep every note 🌵'};
 const result=model(a,prefs,custom,api);
 for(const provider of ['outlook','outlook-work']) {
  assert.throws(()=>calendarLink(provider,a,prefs,custom,result,[],api),/Download Calendar File \(\.ics\)/);
 }
 const r=runtime(); r.build();
 Object.entries(custom).forEach(([key,value])=>r.get('day-'+key).value=value);
 r.get('day-calendar-outlook').click();
 assert.equal(r.opened.length,0);
 assert.match(r.get('day-status').textContent,/complete plan/);
 const ics=calendarFile(a,prefs,custom,result,[],api).replace(/\r\n /g,'');
 for(const expected of ['Visitor Center B','Keep every note 🌵','DTSTART:20270116T150000Z','DTEND:20270116T230000Z','#day-plan=']) assert.ok(ics.includes(expected),expected);
});

test('Fountain Park matches a half-day Phoenix lake outing and keeps the official park link in shared text',()=>{
 const choices={...prefs,time:'half',activity:'water',drive:'60'};
 const park=api.rankAdventures(choices).find(outing=>outing.name==='Fountain Park');
 assert.ok(park);
 assert.equal(api.rankAdventures({...choices,drive:'30'}).includes(park),false);
 assert.equal(api.rankAdventures({...choices,origin:'tucson'}).includes(park),false);
 const result=model(park,choices,{...inputs,hours:'4',backup:''},api);
 assert.equal(result.warning,'');
 assert.match(result.backup,/playground/);
 assert.match(new URL(result.directions).searchParams.get('destination'),/12925 N Saguaro Blvd/);
 const text=planText(park,choices,inputs,result,[],api);
 assert.match(text,/Guide: https:\/\/www\.fountainhillsaz\.gov\/696\/Fountain-Park/);
 assert.match(text,/windy conditions/);
 assert.equal(new URL(api.sageUrl(park,choices)).searchParams.get('location'),'fountain-park-fountain-hills');
});

test('draft handoff preserves group choices and leaves a saved plan untouched',()=>{
 const saved={version:1,name:a.name,prefs,inputs,checked:[true,false,false,false]};
 const draftPrefs={...prefs,group:'adults',shade:false,dietary:'Vegan'};
 const r=runtime(saved,false,{},'#draft='+encodeURIComponent(JSON.stringify({name:a.name,prefs:draftPrefs})));
 assert.match(r.get('day-plan-intro').textContent,/Adults only/);
 assert.equal(r.get('day-date').value,'');
 assert.equal(r.get('day-hours').value,'5');
 assert.equal(r.get('day-shared-welcome').hidden,true);
 assert.equal(r.get('day-plan-empty').hidden,true);
 assert.deepEqual(JSON.parse(r.storage.get('healthTravelsDayPlan.v1')),saved);
});

test('invalid drafts never substitute a saved trip or a different destination',()=>{
 const saved={version:1,name:a.name,prefs,inputs,checked:[true,false,false,false]};
 for(const hash of ['#draft=%broken','#draft='+encodeURIComponent(JSON.stringify({name:'Unknown destination',prefs}))]){
  const r=runtime(saved,false,{},hash);
  assert.equal(r.get('saturday-plan').hidden,true);
  assert.equal(r.get('day-plan-empty').hidden,false);
  assert.match(r.get('day-empty-status').textContent,/incomplete or no longer matches/);
  assert.deepEqual(JSON.parse(r.storage.get('healthTravelsDayPlan.v1')),saved);
 }
});

test('homepage has no planner form; old links redirect with the complete fragment',()=>{
 assert.doesNotMatch(html,/id="day-plan-form"/);
 const source=fs.readFileSync(require('node:path').join(__dirname,'../planner-home.js'),'utf8');
 for(const hash of ['#day-plan='+encodeURIComponent(JSON.stringify({notes:'Friends 🌵'})),'#saturday-plan','#adventure-finder','']){
  const redirects=[],events={};const savedLink={hidden:true};
  vm.runInNewContext(source,{window:{location:{hash,replace:url=>redirects.push(url)},addEventListener:(name,fn)=>events[name]=fn},document:{getElementById:()=>savedLink},localStorage:{getItem:()=>JSON.stringify({version:1})}});
  assert.deepEqual(redirects,hash.startsWith('#day-plan=')||hash==='#saturday-plan'?['/day-plan'+hash]:[]);
  assert.equal(savedLink.hidden,false);
  assert.equal(typeof events.hashchange,'function');
 }
});

test('saving a customized draft replaces the draft fragment so reload restores edits',()=>{
 const r=runtime();r.build();
 Object.entries({...inputs,meeting:'Visitor Center',groupNote:'Bring snacks'}).forEach(([key,value])=>r.get('day-'+key).value=value);
 r.pack[1].checked=true;r.get('day-save').click();
 assert.equal(r.location.hash,'#saturday-plan');
 const saved=JSON.parse(r.storage.get('healthTravelsDayPlan.v1'));
 const reloaded=runtime(saved,false,{},r.location.hash);
 assert.equal(reloaded.get('day-date').value,inputs.date);
 assert.equal(reloaded.get('day-meeting').value,'Visitor Center');
 assert.equal(reloaded.get('day-groupNote').value,'Bring snacks');
 assert.equal(reloaded.pack[1].checked,true);
});

test('WhatsApp group survives sharing, saving, email and calendar and renders a join button',()=>{
 const {whatsappGroup, whatsappShareLink, tripLink, emailLink} = require('../saturday-plan.js');
 const invite = 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv?mode=gi_t';
 const data = {...inputs,whatsappLink:invite};
 assert.equal(whatsappGroup(data),invite);
 const link = tripLink(a,prefs,data,[]);
 const snapshot = JSON.parse(decodeURIComponent(new URL(link).hash.slice(10)));
 assert.equal(snapshot.inputs.whatsappLink,invite);
 assert.ok(decodeURIComponent(emailLink(a,prefs,data,[])).includes(invite));
 const result = model(a,prefs,data,api);
 assert.ok(calendarFile(a,prefs,data,result,[],api).replace(/\r\n /g,'').includes(invite));
 const message = new URL(whatsappShareLink(a,prefs,data,[])).searchParams.get('text');
 assert.ok(message.includes(invite)); assert.ok(message.includes(link));
 const r = runtime(); r.build(); r.get('day-whatsappLink').value=invite;
 r.get('day-save').click();
 const saved=JSON.parse(r.storage.get('healthTravelsDayPlan.v1'));
 const restored=runtime(saved);
 assert.equal(restored.get('day-whatsappLink').value,invite);
 assert.ok(restored.get('day-plan-preview').children.some(x=>x.textContent==='Join Trip WhatsApp Group' && x.href===invite));
 const shared=runtime(null,false,{},new URL(tripLink(a,prefs,data,r.pack)).hash);
 assert.ok(shared.get('day-plan-preview').children.some(x=>x.href===invite));
 r.get('day-whatsapp').click();
 assert.equal(new URL(r.opened[0][0]).hostname,'wa.me');
 assert.equal(r.opened[0][2],'noopener,noreferrer');
});
test('WhatsApp rejects misleading or unsafe invites before opening or saving',()=>{
 const {whatsappGroup} = require('../saturday-plan.js');
 for(const link of ['javascript:alert(1)','http://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv','https://chat.whatsapp.com.evil.test/AbCdEfGhIjKlMnOpQrStUv','https://user@chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv','https://chat.whatsapp.com/','https://wa.me/12345','https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv#bad']) {
   assert.throws(()=>whatsappGroup({whatsappLink:link}),/WhatsApp group/);
   const r=runtime();r.build();r.get('day-whatsappLink').value=link;r.get('day-save').click();r.get('day-whatsapp').click();
   assert.equal(r.storage.size,0);assert.equal(r.opened.length,0);
 }
 assert.equal(whatsappGroup({}),'');
});

test('Google group links survive share, save, recipient view, invite, email and calendars',async()=>{
 const {googleGroupLinks,groupInviteText,tripLink,emailLink,whatsappShareLink}=require('../saturday-plan.js');
 const chat='https://mail.google.com/mail/u/2/#chat/space/AAAAXYZ';
 const room='https://chat.google.com/room/AAAAXYZ';
 const album='https://photos.app.goo.gl/ExampleAlbum123';
 const data={...inputs,googleChatLink:chat,googlePhotosLink:album,whatsappLink:'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv'};
 assert.deepEqual(googleGroupLinks(data).map(x=>x.url),[room,album]);
 assert.equal(googleGroupLinks({googleChatLink:'https://mail.google.com/chat/u/2/#chat/space/AAAAXYZ'})[0].url,room);
 assert.equal(googleGroupLinks({googleChatLink:'https://mail.google.com/mail/u/0/#chat/space/AAAAAAAAA'})[0].url,'https://chat.google.com/room/AAAAAAAAA');
 const r=runtime(null,false,{clipboard:{writeText:async t=>{r.copied=t;}}});r.build();
 Object.entries(data).forEach(([k,v])=>r.get('day-'+k).value=v);
 r.get('day-save').click();
 const saved=JSON.parse(r.storage.get('healthTravelsDayPlan.v1'));
 const copiedLink=tripLink(a,prefs,saved.inputs,r.pack);
 const result=model(a,prefs,data,api);
 const recipient=runtime(null,false,{},new URL(copiedLink).hash);
 assert.equal(recipient.get('day-googleChatLink').value,chat);
 assert.equal(recipient.get('day-googlePhotosLink').value,album);
 for (const url of [room,album]) {
   assert.ok(recipient.get('day-plan-preview').children.some(x=>x.href===url && x.rel==='noopener noreferrer'));
   assert.ok(groupInviteText(a,prefs,data,[]).includes(url));
   assert.ok(new URL(whatsappShareLink(a,prefs,data,[])).searchParams.get('text').includes(url));
   assert.ok(new URL(emailLink(a,prefs,data,[])).searchParams.get('body').includes(url));
   assert.ok(new URL(calendarLink('google',a,prefs,data,result,[],api)).searchParams.get('details').includes(url));
   assert.ok(calendarFile(a,prefs,data,result,[],api).replace(/\r\n /g,'').includes(url));
 }
 await r.get('day-invite').click();
 assert.ok(r.copied.split('\n').some(line=>line===copiedLink));
 assert.ok(r.copied.split('\n').some(line=>line==='GOOGLE CHAT SPACE: '+room));
 assert.ok(r.copied.split('\n').some(line=>line==='GOOGLE PHOTOS ALBUM: '+album));
 const stored=runtime(saved);
 assert.equal(stored.get('day-googlePhotosLink').value,album);
 await stored.get('day-invite').click();
 assert.equal(stored.get('day-copy-fallback').hidden,false);
 assert.ok(stored.get('day-copy-text').value.split('\n').some(line=>line==='GOOGLE PHOTOS ALBUM: '+album));
 assert.equal(stored.opened.length,0);
});

test('Google link validation rejects impersonations and malformed links before sharing',()=>{
 const {googleGroupLinks,tripLink}=require('../saturday-plan.js');
 assert.deepEqual(googleGroupLinks({}),[]);
 assert.equal(googleGroupLinks({googlePhotosLink:'https://photos.google.com/share/AF1QipExample?key=ABCD_123'})[0].url,'https://photos.google.com/share/AF1QipExample?key=ABCD_123');
 for(const [key, values] of Object.entries({
  googleChatLink:['javascript:alert(1)','https://chat.google.com.evil.test/room/ABCDE','http://chat.google.com/room/ABCDE','https://user@chat.google.com/room/ABCDE','https://chat.google.com:8443/room/ABCDE','https://chat.google.com/','https://mail.google.com/mail/u/0/#inbox','https://chat.google.com/mail/u/0/#chat/space/AAAAAAA'],
  googlePhotosLink:['javascript:alert(1)','https://photos.app.goo.gl.evil.test/ExampleAlbum','https://photos.google.com/album/PrivateAlbum','https://photos.google.com/share/Example?key=https://evil.test','https://photos.google.com/share/Example?redirect=https://evil.test','https://user@photos.app.goo.gl/ExampleAlbum','http://photos.app.goo.gl/ExampleAlbum']
 })){
   for(const value of values) {
     assert.throws(()=>googleGroupLinks({[key]:value}),/Google/);
     assert.throws(()=>tripLink(a,prefs,{...inputs,[key]:value},[]),/Google/);
     const r=runtime();r.build();r.get('day-'+key).value=value;r.get('day-save').click();
     assert.equal(r.storage.size,0);assert.match(r.get('day-status').textContent,/Google/);
   }
 }
 const previous={version:1,name:a.name,prefs,inputs,checked:[false,false,false,false]};
 const bad={...previous,inputs:{...inputs,googlePhotosLink:'https://evil.test/'}};
 const recipient=runtime(previous,false,{},'#day-plan='+encodeURIComponent(JSON.stringify(bad)));
 assert.match(recipient.get('day-status').textContent,/incomplete or invalid/);
 assert.deepEqual(JSON.parse(recipient.storage.get('healthTravelsDayPlan.v1')),previous);
});

test('personal day-plan page includes group hub controls and no third-party tracking scripts',()=>{
 const page=fs.readFileSync(require('node:path').join(__dirname,'../day-plan.html'),'utf8');
 for (const id of ['day-googleChatLink','day-googlePhotosLink','day-invite','day-whatsappLink']) assert.ok(page.includes('id="'+id+'"'));
 assert.match(page,/anyone with that information can forward it/);
 assert.doesNotMatch(page,/googletagmanager|adsbygoogle|datamoon\.com|ai-referral-tracking\.js/);
});

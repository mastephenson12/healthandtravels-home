const test=require('node:test');
const assert=require('node:assert/strict');
const {normaliseLink,readSaved,allTrailsEmbed}=require('../trail-apps.js');

test('provider links retain only the activity or trail identity, excluding query and fragment data',()=>{
 const a=normaliseLink(' https://strava.com/activities/123456789?token=private#location ');
 assert.equal(a.url,'https://www.strava.com/activities/123456789');assert.equal(a.kind,'activity');
 assert.equal(normaliseLink('https://www.strava.com/routes/987654321/').kind,'route');
 const t=normaliseLink('https://www.alltrails.com/trail/us/arizona/gila-trail--2?u=private#photos');
 assert.equal(t.url,'https://www.alltrails.com/trail/us/arizona/gila-trail--2');
 assert.equal(allTrailsEmbed(t.url),'https://www.alltrails.com/widget/trail/us/arizona/gila-trail--2');
});

test('untrusted protocols, credentials, ports, lookalike hosts and executable paths cannot produce previews',()=>{
 for(const u of ['javascript:alert(1)','data:text/html,test','http://strava.com/activities/123','https://strava.com.evil.test/activities/123','https://alltrails.com.evil.test/trail/us/arizona/test','https://strava.com@evil.test/activities/123','https://user:secret@strava.com/activities/123','https://strava.com:8443/activities/123','https://www.strava.com/athletes/123','https://www.alltrails.com/widget/trail/us/arizona/test','https://alltrails.com/trail/us/arizona/%3Cscript%3E','https://strava.com/activities/123%0Aalert','https://evil.test/route'])assert.throws(()=>normaliseLink(u),u);
});

test('recorded and custom AllTrails links open on AllTrails without claiming a supported trail embed',()=>{
 for(const path of ['explore/recording/desert-morning-123','explore/map/family-walk-456','maps/abc_123','activities/test-456']){
  const url='https://www.alltrails.com/'+path;assert.equal(normaliseLink(url).kind,'shared-map');assert.equal(allTrailsEmbed(url),null);
 }
 assert.equal(normaliseLink('https://www.alltrails.com/en-GB/trail/us/arizona/gila-trail--2').url,'https://www.alltrails.com/trail/us/arizona/gila-trail--2');
 assert.equal(allTrailsEmbed('https://strava.com/activities/123'),null);
});

test('short app URLs give an actionable full-link message instead of making an untrusted fetch',()=>{
 for(const u of ['https://strava.app.link/abc','https://alltrails.app.link/abc'])assert.throws(()=>normaliseLink(u),/Open this short link in your browser/);
});

test('restoring saved links revalidates hosts and types, deduplicates canonical links and bounds stored values',()=>{
 const list=readSaved(JSON.stringify([null,{url:'javascript:alert(1)'},{url:'https://strava.com/activities/123',provider:'AllTrails',title:'x'.repeat(1000)},{url:'https://www.strava.com/activities/123?secret=yes'},{url:'https://www.alltrails.com/trail/us/arizona/gila-trail--2',title:'Park walk'}]));
 assert.equal(list.length,2);assert.equal(list[0].provider,'Strava');assert.equal(list[0].title.length,80);assert.equal(list[1].title,'Park walk');
 assert.deepEqual(readSaved('{bad'),[]);assert.deepEqual(readSaved('{}'),[]);
 assert.equal(readSaved(JSON.stringify(Array.from({length:30},(_,i)=>({url:'https://strava.com/activities/'+(i+1)})))).length,20);
});

test('onX hiking listings save canonical links without using a provider embed',()=>{
 const url='https://www.onxmaps.com/backcountry/trails/hiking/us/arizona/hole-in-the-rock-trail-g8zly540eq1w';
 const item=normaliseLink(url+'?tracking=test#map');
 assert.equal(item.provider,'onX Backcountry');assert.equal(item.url,url);
 assert.equal(allTrailsEmbed(url),null);
 assert.equal(readSaved(JSON.stringify([{url:item.url,title:'Papago'}]))[0].provider,'onX Backcountry');
 for(const bad of ['https://onxmaps.com.evil.test/backcountry/trails/hiking/us/arizona/test','https://www.onxmaps.com/offroad/trails/us/arizona/test','https://www.onxmaps.com/backcountry/trails/hiking/us/arizona/%3Cscript%3E','https://webmap.onxmaps.com/backcountry/share/test'])assert.throws(()=>normaliseLink(bad));
});

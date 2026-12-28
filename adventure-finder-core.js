// Shared outing catalog and planning rules. Loaded before homepage or day planner UI.
    const adventures = [
      {name:'Papago Park',area:'Phoenix',activities:['hiking','scenic'],groups:['kids','adults','mixed'],times:['short','half'],drive:30,difficulty:'Easy–moderate',bathrooms:'Nearby',shade:'Limited',kid:'Good',season:'Best in cooler hours during hot months.',why:'Short trails, desert scenery, and an easy way to fit an outdoor stop into a busy day.'},
      {name:'Estrella Mountain Regional Park',area:'Goodyear',activities:['hiking','scenic'],groups:['kids','adults','mixed'],times:['short','half'],drive:60,difficulty:'Easy–moderate',bathrooms:'Confirm current facilities',shade:'Limited',kid:'Check route and facilities',season:'Check the current park alert before choosing a route.',why:'A short cool-season desert outing. Playground and some ramadas remain closed in the county alert checked October 24, 2026.',conditionsUrl:'https://www.maricopacountyparks.net/estrella---temporary-playground-and-ramada-closures/'},
      {name:'Boyce Thompson Arboretum',area:'Superior',activities:['hiking','scenic','cooler'],groups:['kids','adults','mixed'],times:['half','full'],drive:90,difficulty:'Easy–moderate',bathrooms:'Yes',shade:'Some',kid:'Very good',season:'Check seasonal hours and heat conditions.',why:'A family-friendly mix of walking paths, desert plants, shade pockets, and scenery.'},
      {name:'Tonto Natural Bridge State Park',area:'Payson area',activities:['hiking','scenic','cooler'],groups:['kids','adults','mixed'],times:['full'],drive:120,difficulty:'Moderate',bathrooms:'Yes',shade:'Some',kid:'Good with supervision',season:'Trail conditions can change after storms.',why:'A dramatic natural bridge and cooler high-country setting that feels very different from Phoenix.'},
      {name:'Woods Canyon Lake',area:'Mogollon Rim',activities:['water','cooler','scenic'],groups:['kids','adults','mixed'],times:['full','weekend'],drive:120,difficulty:'Easy–moderate',bathrooms:'Available seasonally',shade:'Good',kid:'Very good',season:'Mountain weather changes quickly; check road and seasonal access.',why:'Pines, lake views, picnic potential, and cooler temperatures make this a strong family escape.'},
      {name:'Bell Rock Pathway',area:'Sedona',activities:['hiking','scenic'],groups:['kids','adults','mixed'],times:['half','full','weekend'],drive:120,difficulty:'Easy–moderate',bathrooms:'Trailhead area',shade:'Limited',kid:'Good',season:'Start early for heat and parking.',why:'Classic red-rock scenery with flexible distance options for families and mixed groups.'},
      {name:'Jerome',area:'Verde Valley',activities:['town','scenic'],groups:['kids','adults','mixed'],times:['full','weekend'],drive:120,difficulty:'Easy walking',bathrooms:'Yes',shade:'Varies',kid:'Good',season:'Check weather before mountain driving.',why:'Historic streets, views, food stops, and an easy pairing with other Verde Valley adventures.'},
      {name:'Out of Africa Wildlife Park',area:'Camp Verde',activities:['wildlife'],groups:['kids','adults','mixed'],times:['full'],drive:120,difficulty:'Easy walking',bathrooms:'Yes',shade:'Some',kid:'Very good',season:'Warm-weather sun protection matters.',why:'A full-day wildlife option when the group wants an adventure without a trail-centered day.'},
      {name:'Riparian Preserve at Water Ranch',area:'Gilbert',activities:['wildlife','hiking'],groups:['kids','adults','mixed'],times:['short','half'],drive:60,difficulty:'Easy',bathrooms:'Nearby',shade:'Some',kid:'Very good',season:'Early morning is excellent for wildlife and warmer months.',why:'Easy paths and birding make this one of the simplest nature outings for families.'},
      {name:'Fountain Park',area:'Fountain Hills',activities:['water','town'],groups:['kids','adults','mixed'],times:['half'],drive:60,difficulty:'Easy walking',bathrooms:'Yes',shade:'Limited',kid:'Very good',season:'Choose a cool part of the day. The fountain normally runs for 15 minutes on the hour from 9 am to 9 pm, but does not run in windy conditions. Check the town’s park page before leaving.',why:'Walk the paved lakeside path (about a mile) or turn back early and spend more time at the playground. Pack water for exposed stretches.',address:'12925 N Saguaro Blvd, Fountain Hills, AZ 85268',backup:'If the fountain is off, try a short lakeside walk and the playground instead. If heat or conditions make the walk uncomfortable, skip it.'}
    ];


    const originLabels={phoenix:'Phoenix metro',tucson:'Tucson',flagstaff:'Flagstaff / Northern Arizona',sedona:'Sedona / Verde Valley',prescott:'Prescott'};
    // Same broad area estimates as Sage tripOrigins.ts. Unknown routes stay unknown.
    const originDrives={"tucson":{"Papago Park":115,"Estrella Mountain Regional Park":125,"Boyce Thompson Arboretum":85,"Tonto Natural Bridge State Park":200,"Bell Rock Pathway":220},"flagstaff":{"Papago Park":145,"Estrella Mountain Regional Park":170,"Boyce Thompson Arboretum":180,"Tonto Natural Bridge State Park":110,"Bell Rock Pathway":50},"sedona":{"Papago Park":120,"Estrella Mountain Regional Park":145,"Boyce Thompson Arboretum":155,"Tonto Natural Bridge State Park":90,"Bell Rock Pathway":15},"prescott":{"Papago Park":105,"Estrella Mountain Regional Park":110,"Boyce Thompson Arboretum":145,"Tonto Natural Bridge State Park":90,"Bell Rock Pathway":80}};
    function driveMinutes(adventure,origin){return origin==='phoenix'?adventure.drive:originDrives[origin]?.[adventure.name]??null;}
    const timeOrder={short:0,half:1,full:2,weekend:3};
    function minimumTime(adventure){return Math.min(...adventure.times.map(time=>timeOrder[time]));}
    function timeFit(adventure,time){
      if(adventure.times.includes(time)) return 'Fits your time choice';
      return minimumTime(adventure)>timeOrder[time]?'Needs more time than you selected':'Shorter stop; plan the rest of your day separately';
    }
    function rankAdventures(prefs){
      return adventures.filter(a=>{const drive=driveMinutes(a,prefs.origin);return drive!==null&&drive<=Number(prefs.drive)&&minimumTime(a)<=timeOrder[prefs.time]&&a.activities.includes(prefs.activity);})
        .sort((a,b)=>scoreAdventure(b,prefs)-scoreAdventure(a,prefs)).slice(0,3);
    }
    function readPreferences(){
      const prefs=Object.fromEntries(['origin','group','time','drive','activity','dietary'].map(id=>[id,document.getElementById(id).value]));
      ['shade','bathrooms','stroller'].forEach(id=>{prefs[id]=document.getElementById(id).checked;});
      prefs.easyWalking=document.getElementById('easyWalking').checked;
      return prefs;
    }

    const activityLabels={hiking:'Hiking',water:'Water and lake scenery',scenic:'Scenic views',wildlife:'Wildlife',town:'Town exploring',cooler:'Cooler-weather setting'};
    function shadeLevel(a){return a.shade==='Good'?2:a.shade==='Some'?1:0;}
    function isEasyWalk(a){return ['Easy','Easy walking'].includes(a.difficulty);}
    function matchDetails(a,prefs){
      const reasons=[activityLabels[prefs.activity],driveMinutes(a,prefs.origin)+' min estimated one way from '+originLabels[prefs.origin],timeFit(a,prefs.time)];
      const tradeoffs=[];
      if(prefs.shade) tradeoffs.push(shadeLevel(a)===0?'Shade is limited or variable. Choose another outing if continuous shade is essential.':a.shade==='Some'?'Some shade is listed; expect exposed stretches and confirm the route.':'Shade is listed, but continuous shade is not verified. Check your route and weather.');
      if(prefs.bathrooms) tradeoffs.push(a.bathrooms==='Yes'?'Bathrooms are listed; confirm opening hours and access before leaving.':'Bathrooms: '+a.bathrooms+'. Confirm an open restroom before choosing this outing.');
      if(prefs.easyWalking){
        if(isEasyWalk(a)) reasons.push('Easy walking listed. Check the specific route.');
        else tradeoffs.push('Some routes may be more demanding. Check distance, grade and footing before choosing a short walk.');
      }
      if(prefs.stroller) tradeoffs.push('Step-free access is not verified here; confirm the specific route before planning.');
      if(prefs.group==='toddlers' && /moderate/i.test(a.difficulty)) tradeoffs.push('Toddlers: check footing and choose a short turnaround. Route suitability is not verified.');
      if(!a.times.includes(prefs.time)) tradeoffs.push(timeFit(a,prefs.time)+'.');
      return {reasons,tradeoffs};
    }
    function shadeAlternative(a,prefs,ranked){
      if(!prefs.shade||shadeLevel(a)>0)return null;
      return ranked.find(other=>other!==a&&shadeLevel(other)>shadeLevel(a))||null;
    }
    function cardId(a){return 'outing-'+adventures.indexOf(a);}

    function scoreAdventure(a, prefs){
      let score=0;
      if(a.activities.includes(prefs.activity)) score+=6;
      if(a.groups.includes(prefs.group==='adults'?'adults':'kids')) score+=3;
      if(a.times.includes(prefs.time)) score+=3;
      const selectedDrive=Number(prefs.drive);
      if(driveMinutes(a,prefs.origin)<=selectedDrive) score+=4;
      if(prefs.group!=='adults' && /Very good|Good/.test(a.kid)) score+=2;
      if(prefs.easyWalking && isEasyWalk(a)) score+=6;
      if(prefs.shade) score+=shadeLevel(a)*3;
      if(prefs.bathrooms && a.bathrooms==='Yes') score+=2;
      return score;
    }

    function sageUrl(a,prefs){
      const locations={
        'Papago Park':'papago-park',
        'Estrella Mountain Regional Park':'estrella-mountain-regional-park',
        'Boyce Thompson Arboretum':'boyce-thompson-arboretum',
        'Tonto Natural Bridge State Park':'tonto-natural-bridge-state-park',
        'Woods Canyon Lake':'woods-canyon-lake',
        'Bell Rock Pathway':'bell-rock-pathway',
        'Jerome':'jerome',
        'Out of Africa Wildlife Park':'out-of-africa-wildlife-park',
        'Riparian Preserve at Water Ranch':'riparian-preserve-at-water-ranch',
        'Fountain Park':'fountain-park-fountain-hills'
      };
      const lengths={short:'half-day',half:'half-day',full:'full-day',weekend:'weekend'};
      const activities={hiking:'hike',water:'relax',scenic:'explore',wildlife:'explore',town:'explore',cooler:'explore'};
      const month=new Date().getMonth();
      const season=month>=2&&month<=4?'spring':month>=5&&month<=8?'summer':month>=9&&month<=10?'fall':'winter';
      const q=new URLSearchParams({
        location:locations[a.name]||'arizona',
        origin:prefs.origin,
        kids:prefs.group==='adults'?'no':'yes',
        activity:activities[prefs.activity]||'explore',
        length:lengths[prefs.time]||'full-day',
        season,
        ages:prefs.group==='adults'?'mixed':prefs.group,
        shade:String(prefs.shade),
        bathrooms:String(prefs.bathrooms),
        stroller:String(prefs.stroller),
        drive:prefs.drive,
        source:'health-travels-matcher',
        utm_source:'healthandtravels',
        utm_medium:'adventure_finder',
        utm_campaign:'homepage_match'
      });
      if(prefs.easyWalking) q.set('easyWalking','true');
      if(prefs.dietary) q.set('needs',prefs.dietary);
      return 'https://sage.healthandtravels.com/trip-builder?'+q.toString();
    }

    const destinationGuides = {
      "Papago Park": "/papago-park-with-kids",
      "Estrella Mountain Regional Park": "/estrella-mountain-regional-park-family-guide",
      "Tonto Natural Bridge State Park": "/tonto-natural-bridge-with-kids",
      "Woods Canyon Lake": "/woods-canyon-lake-with-kids",
      "Bell Rock Pathway": "/sedona-with-kids-family-trip-guide",
      "Fountain Park": "https://www.fountainhillsaz.gov/696/Fountain-Park"
};

    function card(a,prefs,index,ranked=rankAdventures(prefs)){
      const details=matchDetails(a,prefs);
      const alternative=shadeAlternative(a,prefs,ranked);
      return `<article class="result-card" id="${cardId(a)}" tabindex="-1">
        <div class="result-top"><div class="result-kicker">Match ${index+1}</div><h3>${a.name}</h3><div class="result-location">📍 ${a.area}</div></div>
        <div class="result-body">
          <p class="result-copy">${a.why}</p><h4 class="fit-heading">Why it made your shortlist</h4><p class="small-note">${details.reasons.join(' · ')}</p>
          ${details.tradeoffs.length?`<h4 class="fit-heading">Before you choose</h4><ul class="tradeoff-list">${details.tradeoffs.map(note=>`<li>${note}</li>`).join('')}</ul>`:''}
          ${alternative?`<a class="compare-link" href="#${cardId(alternative)}" data-compare="${cardId(alternative)}">Want more shade? Compare ${alternative.name} →</a><p class="small-note">Same activity, within your drive and time limits. Continuous shade is not verified.</p>`:prefs.shade&&shadeLevel(a)===0?'<p class="small-note">No more-shaded option is in this shortlist. Try another activity or drive range above; we have kept your limits.</p>':''}
          <details class="route-details"><summary>Route and facility summary</summary><ul class="result-meta"><li>👨‍👩‍👧‍👦 <strong>Kids:</strong> ${a.kid}</li><li>🚻 <strong>Bathrooms:</strong> ${a.bathrooms}</li><li>🌳 <strong>Shade:</strong> ${a.shade}</li><li>🥾 <strong>Difficulty:</strong> ${a.difficulty}</li></ul></details>
          <div class="safety">${a.season}${a.conditionsUrl?` <a href="${a.conditionsUrl}" target="_blank" rel="noopener">Current park alert ↗</a>`:""}</div>
          <div class="result-actions"><a class="button button-primary" href="${dayPlanUrl(a,prefs)}" data-day-plan="${adventures.indexOf(a)}">Build My Day Plan</a><a class="button button-secondary" href="${sageUrl(a,prefs)}" data-sage-match="${a.name}">Refine with Sage</a><a class="guide-link" href="${destinationGuides[a.name] || '/arizona'}">${destinationGuides[a.name]?.startsWith('https://') ? 'Official Park Details' : destinationGuides[a.name] ? 'Read Family Guide' : 'Browse Guides'}</a></div>
        </div>
      </article>`;
    }

    let currentShortlist=null;

    function shortlistText(ranked,prefs){
      const preferenceLabels={toddlers:'Toddlers / preschoolers',elementary:'Elementary-age kids',teens:'Tweens / teens',adults:'Adults',mixed:'Mixed ages',short:'2–3 hours',half:'Half day',full:'Full day',weekend:'Weekend',hiking:'Hiking',water:'Water',scenic:'Scenic drive / views',wildlife:'Wildlife',town:'Small town',cooler:'Cooler weather'};
      const lines=ranked.map((a,index)=>`${index+1}. ${a.name} (${a.area})\n   ${a.why}\n   Why it fits: ${matchDetails(a,prefs).reasons.join('; ')}\n   Before choosing: ${[...matchDetails(a,prefs).tradeoffs,a.season].join(' ')}\n   Build this trip with Sage: ${sageUrl(a,prefs)}`);
      return `My Health & Travels Arizona shortlist\n\nGroup: ${preferenceLabels[prefs.group]||prefs.group}\nTime: ${preferenceLabels[prefs.time]||prefs.time}\nActivity: ${preferenceLabels[prefs.activity]||prefs.activity}\nStarting area: ${originLabels[prefs.origin]}\nDrive range: up to ${prefs.drive} minutes${prefs.shade?'\nPrioritize shade':''}${prefs.bathrooms?'\nBathrooms matter':''}${prefs.easyWalking?'\nPrefer easy walking':''}${prefs.stroller?'\nStep-free access matters':''}${prefs.dietary?`\nFood needs: ${prefs.dietary}`:''}\n\n${lines.join('\n\n')}\n\nFind another adventure: https://healthandtravels.com/#adventure-finder`;
    }

    function updateSaveOptions(ranked,prefs){
      const text=shortlistText(ranked,prefs);
      currentShortlist={version:2,savedAt:new Date().toISOString(),preferences:prefs,destinations:ranked.map(a=>({name:a.name,area:a.area,sageUrl:sageUrl(a,prefs)}))};
      document.getElementById('emailShortlist').href='mailto:?subject='+encodeURIComponent('My Arizona family adventure shortlist')+'&body='+encodeURIComponent(text);
      document.getElementById('saveStatus').textContent='';
    }

    function rememberVisit(){
      try{sessionStorage.setItem('healthTravelsVisit',JSON.stringify(currentShortlist));return true;}catch{return false;}
    }
    function clearRememberedChoices(){
      // Attempt both stores even if one is unavailable.
      let cleared=true;
      for(const [store,key] of [['localStorage','healthTravelsShortlist'],['sessionStorage','healthTravelsVisit']]){
        try{window[store].removeItem(key);}catch{cleared=false;}
      }
      return cleared;
    }
    function applyFountainPick(doc){
      // A deliberate shortcut, not a saved trip: keep group and comfort choices.
      const suggested={origin:'phoenix',time:'half',drive:'60',activity:'water'};
      Object.entries(suggested).forEach(([id,value])=>{doc.getElementById(id).value=value;});
      doc.getElementById('group').focus({preventScroll:true});
    }

    const preferenceOptions = {
      origin:['phoenix','tucson','flagstaff','sedona','prescott'],
      group:['toddlers','elementary','teens','mixed','adults'],
      time:['short','half','full','weekend'], drive:['30','60','90','120'],
      activity:['hiking','water','scenic','wildlife','town','cooler'],
      dietary:['','Vegetarian','Vegan','Gluten-free','Dairy-free','Nut allergy','Multiple needs']
    };
    function validSavedChoices(saved){
      if(!saved||saved.version!==2||!saved.preferences||!Array.isArray(saved.destinations))return false;
      const prefs=saved.preferences;
      return (prefs.easyWalking === undefined || typeof prefs.easyWalking === 'boolean') &&
        ['shade','bathrooms','stroller'].every(key=>typeof prefs[key]==='boolean') &&
        Object.entries(preferenceOptions).every(([key,options])=>options.includes(prefs[key]));
    }
    function dayPlanUrl(a,prefs){
      return '/day-plan#draft=' + encodeURIComponent(JSON.stringify({name:a.name,prefs}));
    }
    window.HTDayPlanner = {adventures, rankAdventures, driveMinutes, sageUrl, matchDetails, originLabels, destinationGuides, validPreferences:prefs=>validSavedChoices({version:2,preferences:prefs,destinations:[]})};

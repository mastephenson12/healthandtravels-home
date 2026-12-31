(function () {
  'use strict';
  const KEY = 'healthTravelsDayPlan.v1';
  const costKeys = ['fees', 'food', 'fuel'];
  function money(value) { return value === '' || value == null ? null : Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100000 ? Number(value) : null; }
  function clock(minutes) { const day = Math.floor(minutes / 1440); const h = Math.floor(minutes % 1440 / 60); return String(h).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0') + (day ? ' (next day)' : ''); }
  function model(a, prefs, inputs, api) {
    const drive = api.driveMinutes(a, prefs.origin);
    if (drive == null) throw new Error('No route estimate for this starting area.');
    const hours = Number(inputs.hours);
    if (!Number.isFinite(hours) || hours < 1 || hours > 16 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(inputs.depart)) throw new Error('Choose a valid departure time and 1–16 hours for the day.');
    const [h, m] = inputs.depart.split(':').map(Number), start = h * 60 + m, total = Math.round(hours * 60);
    const onSite = total - drive * 2 - 30; // Allow time to park and get the group settled.
    const warning = onSite < 60 ? 'The round-trip drive and 30-minute arrival buffer leave less than an hour on site. Increase your time or choose a closer outing. This schedule is not ready to use.' : '';
    const costs = costKeys.map(key => money(inputs[key])), known = costs.filter(v => v !== null).reduce((a, b) => a + b, 0), budget = money(inputs.budget);
    const costText = (costs.every(v => v !== null) ? 'Your estimated total: $' : 'Known estimates so far: $') + known.toFixed(2) + '. ' + (costs.some(v => v === null) ? 'Some costs are unknown. ' : '') + (budget === null ? 'No spending limit entered.' : 'Family limit: $' + budget.toFixed(2) + '. ' + (known > budget ? 'Your entered costs exceed the limit by $' + (known - budget).toFixed(2) + '.' : costs.every(v => v !== null) ? '$' + (budget - known).toFixed(2) + ' remains in your estimate.' : 'Budget fit is not confirmed until all costs are entered.'));
    const meal = inputs.meal || 'Pack familiar food and water; confirm any restaurant before leaving.';
    const backup = inputs.backup || a.backup || 'If access, weather or energy is unsuitable, shorten the outing or head home. Pick and check any indoor alternative before leaving.';
    const schedule = warning ? [] : [
      clock(start) + ' — Leave home. Allow about ' + drive + ' minutes one way; use live directions for your actual starting point.',
      clock(start + drive) + ' — Arrive, park, check facilities and conditions. Allow 30 minutes to get settled.',
      clock(start + drive + 30) + ' — Explore at your family’s pace. Choose the route and turnaround before setting off.',
      clock(start + drive + 30 + Math.floor(onSite / 2)) + ' — Food and energy check. ' + meal,
      clock(start + total - drive) + ' — Leave the destination. Adjust earlier if the group needs it.',
      clock(start + total) + ' — Estimated home arrival, before unexpected traffic or delays.'
    ];
    const details = api.matchDetails(a, prefs);
    const groupLabels = {toddlers:'Toddlers / preschoolers',elementary:'Elementary-age kids',teens:'Tweens / teens',mixed:'Mixed ages',adults:'Adults only'};
    const needs = [prefs.shade && 'Prioritize shade',prefs.bathrooms && 'Bathrooms matter',prefs.easyWalking && 'Prefer easy walking',prefs.stroller && 'Step-free access matters',prefs.dietary && 'Food needs: ' + prefs.dietary].filter(Boolean);
    return {warning, costText, schedule, meal, backup, needs, group:groupLabels[prefs.group], tradeoffs:details.tradeoffs.concat(a.season), directions:'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(a.address || a.name + ', ' + a.area + ', Arizona'), guide:api.destinationGuides[a.name] || '/arizona'};
  }
  const outdoorProviders = {
    hikeLink: {label:'Hiking route', hosts:['alltrails.com','www.alltrails.com','strava.com','www.strava.com','onxmaps.com','www.onxmaps.com']},
    campLink: {label:'Campground', hosts:['recreation.gov','www.recreation.gov','thedyrt.com','www.thedyrt.com']},
    offroadLink: {label:'4×4 route', hosts:['onxmaps.com','www.onxmaps.com','webmap.onxmaps.com']}
  };
  function outdoorLinks(inputs) {
    return Object.entries(outdoorProviders).flatMap(([key, provider]) => {
      const value = inputs[key];
      if (value === undefined || value === '') return [];
      if (typeof value !== 'string' || value.length > 2048) throw new Error(provider.label + ': use a link under 2,048 characters.');
      let url;
      try { url = new URL(value.trim()); } catch (_) { throw new Error(provider.label + ': paste a complete https:// link.'); }
      const hasCredentials = url.username.length + url.password.length > 0;
      const supportedHost = provider.hosts.includes(url.hostname);
      if (url.protocol !== 'https:' || hasCredentials || url.port || !supportedHost) {
        throw new Error(provider.label + ': use an https:// link from ' + provider.hosts.filter(h => !h.startsWith('www.')).join(', ') + '.');
      }
      return [{label:provider.label, url:url.href}];
    });
  }
  function outdoorText(inputs) { return outdoorLinks(inputs).map(item => item.label + ': ' + item.url); }
  function whatsappGroup(inputs) {
    const value = inputs.whatsappLink;
    if (value === undefined || value === '') return '';
    const error = 'WhatsApp group: paste an invite link starting with https://chat.whatsapp.com/.';
    if (typeof value !== 'string' || value.length > 300) throw new Error(error);
    let url;
    try { url = new URL(value.trim()); } catch (_) { throw new Error(error); }
    const hasCredentials = url.username.length + url.password.length > 0;
    if (url.protocol !== 'https:' || url.hostname !== 'chat.whatsapp.com' || hasCredentials || url.port || !/^\/(?:J\/)?[A-Za-z0-9_-]{10,100}\/?$/.test(url.pathname) || url.hash) throw new Error(error);
    return url.href;
  }
  // Only accept known HTTPS room/album URLs; do not fetch or follow them.
  function googleGroupLink(inputs, key) {
    const value = inputs[key];
    if (value === undefined || value === '') return '';
    const chat = key === 'googleChatLink';
    const error = chat
      ? 'Google Chat: copy the Space link from chat.google.com or Gmail Chat.'
      : 'Google Photos: use the shared album link from photos.app.goo.gl or photos.google.com/share/.';
    if (typeof value !== 'string' || value.length > 300) throw new Error(error);
    let url;
    try { url = new URL(value.trim()); } catch (_) { throw new Error(error); }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error(error);
    if (chat) {
      let room = url.hostname === 'chat.google.com' && !url.hash && url.pathname.match(/^\/room\/([A-Za-z0-9_-]{4,120})\/?$/);
      // Gmail Chat URLs contain the signed-in account index. Drop it and use
      // the same room's account-neutral Chat URL so recipients can choose an account.
      if (!room && (url.hostname === 'mail.google.com' || url.hostname === 'chat.google.com') &&
          (/^\/chat(?:\/u\/\d+)?\/?$/.test(url.pathname) || /^\/u\/\d+\/?$/.test(url.pathname) ||
           (url.hostname === 'mail.google.com' && /^\/mail\/u\/\d+\/?$/.test(url.pathname)))) {
        room = url.hash.match(/^#chat\/space\/([A-Za-z0-9_-]{4,120})\/?$/);
      }
      if (!room) throw new Error(error);
      return 'https://chat.google.com/room/' + room[1];
    }
    if (url.hash) throw new Error(error);
    if (url.hostname === 'photos.app.goo.gl' && /^\/[A-Za-z0-9_-]{5,120}\/?$/.test(url.pathname) && !url.search) return url.href;
    if (url.hostname === 'photos.google.com' && /^\/share\/[A-Za-z0-9_-]{5,200}\/?$/.test(url.pathname) &&
        [...url.searchParams.keys()].every(k => k === 'key') && url.searchParams.getAll('key').length <= 1 &&
        (!url.searchParams.has('key') || /^[A-Za-z0-9_-]{1,200}$/.test(url.searchParams.get('key')))) return url.href;
    throw new Error(error);
  }
  function googleGroupLinks(inputs) {
    return [
      {label:'Open Trip Google Chat', textLabel:'GOOGLE CHAT SPACE', url:googleGroupLink(inputs,'googleChatLink')},
      {label:'Open Shared Photo Album', textLabel:'GOOGLE PHOTOS ALBUM', url:googleGroupLink(inputs,'googlePhotosLink')}
    ].filter(item => item.url);
  }
  function groupInviteText(a, prefs, inputs, checks) {
    return 'Join our Arizona adventure: ' + a.name + '\nDate: ' + (inputs.date || 'Please confirm') + '\n' + groupDetails(inputs).join('\n') + '\n\nOpen the itinerary and add it to your calendar:\n' + tripLink(a,prefs,inputs,checks) + '\n\nThis plan is a snapshot; ask for a new link if plans change.';
  }
  function whatsappShareLink(a, prefs, inputs, checks) {
    return 'https://wa.me/?text=' + encodeURIComponent(groupInviteText(a,prefs,inputs,checks));
  }
  function groupDetails(inputs) {
    return ['MEETING POINT: ' + (inputs.meeting || 'Confirm with the organizer'),
      'MEET AT: ' + (inputs.meetTime || 'Confirm with the organizer') + ' (Arizona time; separate from leave-home time)',
      'GROUP NOTES: ' + (inputs.groupNote || 'Confirm who is coming, rides and shared costs with the organizer'),
      ...(whatsappGroup(inputs) ? ['WHATSAPP GROUP: ' + whatsappGroup(inputs)] : []),
      ...googleGroupLinks(inputs).map(item => item.textLabel + ': ' + item.url)];
  }
  function emailLink(a, prefs, inputs, checks) {
    const body = 'Join our Arizona adventure: ' + a.name + '\nDate: ' + (inputs.date || 'Please confirm') + '\n' + groupDetails(inputs).concat(outdoorText(inputs)).join('\n') + '\n\nOpen the full itinerary and add it to your calendar:\n' + tripLink(a,prefs,inputs,checks) + '\n\nReply to this email to coordinate. This is a snapshot; ask for a new link if plans change.';
    return 'mailto:?subject=' + encodeURIComponent('Arizona trip: ' + a.name) + '&body=' + encodeURIComponent(body);
  }
  function planText(a, prefs, inputs, result, checks, api) {
    return ['YOUR ARIZONA DAY PLAN',a.name + ' — ' + a.area,'Date: ' + (inputs.date || 'Not chosen'),'Starting area: ' + api.originLabels[prefs.origin],'Group: ' + result.group,result.needs.join(' · '),'Planning draft: confirm route, access, hours, fees and conditions before leaving.',result.warning,'',...groupDetails(inputs),'',...outdoorText(inputs),'',...result.schedule,'','FOOD: ' + result.meal,'BUDGET: ' + result.costText,'Costs are your estimates, not verified prices.','BACKUP: ' + result.backup,'','BEFORE YOU CHOOSE',...result.tradeoffs,'','PACK / CHECK',...checks.map(x => (x.checked ? '[x] ' : '[ ] ') + x.value),'','Directions (confirm the correct entrance): ' + result.directions,'Guide: ' + new URL(result.guide, 'https://healthandtravels.com').href,'Full packing list: https://healthandtravels.com/plan-and-pack#day-hike','Safety: https://healthandtravels.com/arizona-family-hiking-safety-guide','Backup ideas: https://healthandtravels.com/arizona-family-backup-plans'].filter(x => x !== false && x != null).join('\n');
  }
  function tripLink(a, prefs, inputs, checks) {
    outdoorLinks(inputs);
    whatsappGroup(inputs);
    googleGroupLinks(inputs);
    const snapshot = {version:1,name:a.name,prefs,inputs,checked:checks.map(x => x.checked)};
    const link = 'https://healthandtravels.com/day-plan#day-plan=' + encodeURIComponent(JSON.stringify(snapshot));
    if (link.length > 12000) throw new Error('This plan is too long for a link. Use Copy Day Plan or Download Text Copy.');
    return link;
  }
  function calendarDescription(a, prefs, inputs, result, checks, api) {
    return 'Open this shared itinerary for directions, packing and calendar options:\n' + tripLink(a,prefs,inputs,checks) + '\n\nThis link is a snapshot; ask the organizer for a new link if plans change.\nTimes are based on Arizona (America/Phoenix). Recheck conditions before leaving.\n' + planText(a,prefs,inputs,result,checks,api);
  }
  function calendarTimes(inputs, result) {
    if (result.warning) throw new Error('Increase your time or choose a closer outing before adding this plan to your calendar.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inputs.date)) throw new Error('Choose an outing date before adding your plan to your calendar.');
    const start = new Date(inputs.date + 'T' + inputs.depart + ':00-07:00');
    if (!Number.isFinite(start.getTime()) || new Date(start.getTime() - 7 * 3600000).toISOString().slice(0,10) !== inputs.date) throw new Error('Choose a valid outing date.');
    return {start, end:new Date(start.getTime() + Number(inputs.hours) * 3600000)};
  }
  const calendarStamp = date => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  function calendarLink(provider, a, prefs, inputs, result, checks, api) {
    const {start, end} = calendarTimes(inputs,result);
    const title = 'Arizona adventure: ' + a.name;
    const location = a.name + ', ' + a.area + ', Arizona';
    const description = calendarDescription(a,prefs,inputs,result,checks,api);
    let url;
    if (provider === 'google') {
      url = new URL('https://calendar.google.com/calendar/render');
      url.search = new URLSearchParams({action:'TEMPLATE',text:title,dates:calendarStamp(start) + '/' + calendarStamp(end),ctz:'America/Phoenix',details:description,location}).toString();
    } else if (provider === 'outlook' || provider === 'outlook-work') {
      url = new URL(provider === 'outlook' ? 'https://outlook.live.com/calendar/deeplink/compose' : 'https://outlook.office.com/calendar/deeplink/compose');
      url.search = new URLSearchParams({path:'/calendar/action/compose',rru:'addevent',allday:'false',subject:title,startdt:start.toISOString(),enddt:end.toISOString(),body:description,location}).toString();
    } else { throw new Error('Choose a supported calendar.'); }
    // Leave room for Microsoft sign-in redirects, which encode the URL again.
    // Never silently truncate notes or remove the shared itinerary.
    if ((provider === 'outlook' || provider === 'outlook-work') && url.href.length > 1800) {
      throw new Error('This trip is too detailed for the Outlook web link. Choose Download Calendar File (.ics) instead, then open the .ics file in Outlook and review it before saving. The file keeps your complete plan.');
    }
    return url.href;
  }
  function calendarFile(a, prefs, inputs, result, checks, api, now = new Date()) {
    const {start, end} = calendarTimes(inputs,result);
    const stamp = calendarStamp;
    const escape = value => String(value).replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
    const description = calendarDescription(a,prefs,inputs,result,checks,api);
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Health and Travels//Arizona Day Plan//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
      'UID:' + stamp(start) + '-' + encodeURIComponent(a.name) + '@healthandtravels.com','DTSTAMP:' + stamp(now),'DTSTART:' + stamp(start),'DTEND:' + stamp(end),
      'SUMMARY:' + escape('Arizona adventure: ' + a.name),'LOCATION:' + escape(a.name + ', ' + a.area + ', Arizona'),'DESCRIPTION:' + escape(description),
      'BEGIN:VALARM','TRIGGER:-PT1H','ACTION:DISPLAY','DESCRIPTION:Check conditions and pack for your Arizona adventure','END:VALARM','END:VEVENT','END:VCALENDAR'];
    // Fold by UTF-8 byte length so long notes import correctly in calendar apps.
    return lines.map(line => {
      let folded = '', bytes = 0;
      for (const char of line) {
        const code = char.codePointAt(0), size = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
        if (bytes + size > 75) { folded += '\r\n '; bytes = 1; }
        folded += char; bytes += size;
      }
      return folded;
    }).join('\r\n') + '\r\n';
  }
  if (typeof module === 'object' && module.exports) { module.exports = {model, planText, calendarFile, calendarLink, tripLink, emailLink, groupDetails, outdoorLinks, whatsappGroup, whatsappShareLink, googleGroupLinks, groupInviteText, money, clock}; return; }
  const api = window.HTDayPlanner;
  if (!api || !document.getElementById('saturday-plan')) return;
  const el = id => document.getElementById(id), panel = el('saturday-plan'), status = el('day-status');
  const optionalFields = ['meeting','meetTime','groupNote','whatsappLink','googleChatLink','googlePhotosLink',...Object.keys(outdoorProviders)];
  const fields = ['date','depart','hours','budget','fees','food','fuel','meal','backup',...optionalFields];
  let selected = null, prefs = null;
  function sharedView(active) {
    el('main-content').className = active ? 'shared-trip' : '';
    el('day-shared-welcome').hidden = !active;
    el('day-plan-form').hidden = active;
    el('day-plan-title').textContent = active ? 'Your shared Arizona trip' : 'Your Arizona day, sorted.';
    el('day-calendar-title').textContent = 'Add to My Calendar';
  }
  el('day-edit-shared').addEventListener('click', () => {
    sharedView(false);
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#saturday-plan'); } catch (_) {}
    status.textContent = 'You are editing your own copy. The organizer’s plan is unchanged. Save or share a new link after your edits.';
    el('day-date').focus();
  });
  const track = action => { if (typeof window.gtag === 'function') window.gtag('event', 'day_plan_' + action, {destination:selected?.name}); };
  const checks = () => [...el('day-pack').querySelectorAll('input')];
  const values = () => Object.fromEntries(fields.map(key => [key, el('day-' + key).value]));
  function node(tag, text, parent) { const n = document.createElement(tag); n.textContent = text; parent.appendChild(n); return n; }
  function current() { return model(selected, prefs, values(), api); }
  function render() {
    if (!selected || !el('day-plan-form').reportValidity()) return false;
    let attachments, groupLink, googleLinks;
    try { attachments = outdoorLinks(values()); groupLink = whatsappGroup(values()); googleLinks = googleGroupLinks(values()); } catch (error) { status.textContent = error.message; return false; }
    const result = current(), preview = el('day-plan-preview');
    preview.replaceChildren();
    el('day-plan-intro').textContent = selected.name + ' · ' + api.originLabels[prefs.origin] + ' · ' + result.group;
    node('p', 'Outing date: ' + (values().date || 'Not chosen') + ' · ' + values().hours + ' hours door to door', preview);
    if (result.needs.length) node('p', result.needs.join(' · '), preview);
    if (result.warning) node('p', result.warning, preview).className = 'day-warning';
    node('h3', 'Meet your group', preview);
    groupDetails(values()).filter(detail => !/^(WHATSAPP GROUP|GOOGLE CHAT SPACE|GOOGLE PHOTOS ALBUM):/.test(detail)).forEach(detail => node('p',detail,preview));
    if (groupLink) {
      const join = node('a','Join Trip WhatsApp Group',preview);
      join.href = groupLink; join.target = '_blank'; join.rel = 'noopener noreferrer'; join.className = 'button button-primary';
      node('p','Share photos, messages and meetup updates in WhatsApp. Joining may require admin approval. Your phone number is visible to other group members.',preview);
    }
    if (googleLinks.length) {
      googleLinks.forEach(item => {
        const link = node('a',item.label,preview);
        link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.className = 'button button-secondary';
        node('p',item.textLabel === 'GOOGLE CHAT SPACE' ? 'Sign in with your invited Google account; ask the organizer for access if needed.' : 'View or contribute photos as allowed by the album owner. Share only with your crew.',preview);
      });
    }
    node('p','The schedule below starts from the organizer’s area. Plan your own travel to the meeting point; meeting details do not change the schedule or calendar start time.',preview);
    if (attachments.length) {
      node('h3','Your outdoor apps',preview);
      const appLinks = node('div','',preview); appLinks.className = 'day-links';
      attachments.forEach(item => { const a = node('a','Open ' + item.label,appLinks); a.href = item.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; });
      node('p','Links open the provider website; app opening depends on your device. Confirm route access, vehicle suitability and camping reservations with the provider. Download offline maps in your app before leaving service.',preview);
    }
    node('h3', 'Your flexible schedule', preview);
    const list = node('ol', '', preview); result.schedule.forEach(text => node('li', text, list));
    node('h3', 'Food and spending', preview); node('p', result.meal, preview);
    if (prefs.dietary) node('p', 'Food needs: ' + prefs.dietary + '. Confirm ingredients and preparation directly with the food provider; this plan does not verify dietary suitability.', preview);
    node('p', result.costText, preview); node('p', 'Costs are your estimates, not verified prices. The finder does not filter destinations by price.', preview);
    node('h3', 'If the day changes', preview); node('p', result.backup, preview);
    node('h3', 'Before you choose', preview); const tradeoffs = node('ul', '', preview); result.tradeoffs.forEach(text => node('li', text, tradeoffs));
    const links = node('div', '', preview); links.className = 'day-links';
    [['Directions: confirm entrance',result.directions],['Read destination guide',result.guide],['Check Arizona road conditions','https://www.az511.gov/']].forEach(([label,url]) => { node('a',label,links).href = url; });
    if (selected.conditionsUrl) node('a','Check current park alert',links).href = selected.conditionsUrl;
    const sage = new URL(api.sageUrl(selected,prefs));
    if (/^\d{4}-\d{2}-\d{2}$/.test(values().date)) { const month = Number(values().date.slice(5,7)); sage.searchParams.set('season',month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 9 ? 'summer' : month >= 10 && month <= 11 ? 'fall' : 'winter'); }
    el('day-sage').href = sage.href;
    return true;
  }
  function text() { return planText(selected,prefs,values(),current(),checks(),api); }
  function fallback(message) { el('day-copy-fallback').hidden = false; el('day-copy-text').value = text(); el('day-copy-text').focus(); el('day-copy-text').select(); status.textContent = message + ' Your complete plan is shown below; select and copy it manually.'; }
  function buildDraft(draft) {
    if (!draft || !api.validPreferences(draft.prefs)) return false;
    const item = api.adventures.find(a => a.name === draft.name);
    if (!item || !api.rankAdventures(draft.prefs).includes(item)) return false;
    panel.className = 'day-plan'; sharedView(false); selected = item; prefs = {...draft.prefs};
    fields.forEach(key => { el('day-' + key).value = ''; });
    el('day-depart').value = '08:00'; el('day-hours').value = {short:'3',half:'5',full:'8',weekend:'8'}[prefs.time];
    checks().forEach(x => { x.checked = false; });
    panel.hidden = false; render(); status.textContent = 'Draft ready. Adjust the date, timing, food and costs, then save it.';
    el('day-plan-empty').hidden = true;
    el('day-copy-fallback').hidden = true; el('day-plan-title').focus({preventScroll:true}); track('built');
    return true;
  }
  el('day-plan-form').addEventListener('submit', event => { event.preventDefault(); if (render()) { status.textContent = 'Day plan updated. Save again to keep these changes on this device.'; track('updated'); } });
  el('day-plan-form').addEventListener('input', () => { status.textContent = 'You have changes. Update or save your plan before leaving.'; });
  const snapshot = () => ({version:1,name:selected.name,prefs,inputs:values(),checked:checks().map(x => x.checked)});
  function shareLink() {
    return tripLink(selected,prefs,values(),checks());
  }
  function linkFallback(link) {
    el('day-copy-fallback').hidden = false; el('day-copy-text').value = link; el('day-copy-text').focus(); el('day-copy-text').select();
    status.textContent = 'Select and copy the plan link below. Friends can open the itinerary and add it to their calendars. Anyone with the link can read your notes.';
  }
  el('day-link').addEventListener('click', async () => {
    if (!render()) return;
    let link;
    try { link = shareLink(); } catch (error) { status.textContent = error.message; return; }
    try { await navigator.clipboard.writeText(link); status.textContent = 'Plan link copied. Send it to your group; anyone with the link can open these notes. Later edits need a new link.'; track('link_copied'); }
    catch (_) { linkFallback(link); }
  });
  el('day-invite').addEventListener('click', async () => {
    if (!render()) return;
    let message;
    try { message = groupInviteText(selected,prefs,values(),checks()); } catch (error) { status.textContent = error.message; return; }
    try { await navigator.clipboard.writeText(message); status.textContent = 'Group invite copied. Paste it into your chosen group chat or message, review the details and send it yourself.'; }
    catch (_) {
      el('day-copy-fallback').hidden = false; el('day-copy-text').value = message;
      el('day-copy-text').focus(); el('day-copy-text').select();
      status.textContent = 'Select and copy the group invite below, then paste it into your group chat. Share only with your crew.';
    }
  });
  el('day-email').addEventListener('click', event => {
    if (!render()) { event.preventDefault(); return; }
    try {
      el('day-email').href = emailLink(selected,prefs,values(),checks());
      status.textContent = 'Email draft requested. Add recipients, review the shared details and send in your email app. If it does not open, use Copy Plan Link.';
      track('email_requested');
    } catch (error) { event.preventDefault(); status.textContent = error.message; }
  });
  el('day-save').addEventListener('click', () => {
    if (!render()) return;
    try { localStorage.setItem(KEY,JSON.stringify(snapshot()));
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#saturday-plan'); } catch (_) {}
      status.textContent = 'Saved in this browser. Return to the day planner to reopen your day plan. Save again after edits.'; track('saved'); }
    catch (_) { status.textContent = 'This browser blocked saving. Download or copy your plan to keep it.'; }
  });
  el('day-copy').addEventListener('click', async () => { if (!render()) return; try { await navigator.clipboard.writeText(text()); status.textContent = 'Complete plan copied. Paste it into a message or note.'; track('copied'); } catch (_) { fallback('Automatic copying is unavailable.'); } });
  el('day-whatsapp').addEventListener('click', () => {
    if (!render()) return;
    try {
      const url = whatsappShareLink(selected,prefs,values(),checks());
      window.open(url,'_blank','noopener,noreferrer');
      status.textContent = 'WhatsApp requested. Choose your trip group or contacts, review the message and tap Send. If it did not open, use Copy Group Invite and paste it into WhatsApp. This button does not create a group.';
      track('whatsapp_opened');
    } catch (error) { status.textContent = error.message; }
  });
  el('day-share').addEventListener('click', async () => {
    if (!render()) return;
    let link;
    try { link = shareLink(); } catch (error) { status.textContent = error.message; return; }
    try {
      if (!navigator.share) { el('day-link').click(); return; }
      await navigator.share({title:'Our Arizona day plan',text:'Join our Arizona trip! Open the itinerary and add it to your calendar.',url:link});
      status.textContent = 'Trip link shared. Friends can review the itinerary and add it to their calendars.'; track('shared');
    } catch (error) { if (error.name !== 'AbortError') linkFallback(link); }
  });
  el('day-download').addEventListener('click', () => { if (!render()) return; try { const url = URL.createObjectURL(new Blob([text()],{type:'text/plain;charset=utf-8'})); const a = document.createElement('a'); a.href = url; a.download = 'arizona-day-plan.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),60000); status.textContent = 'Text download requested. Check Downloads; if it did not appear, use Copy Day Plan or Print / Save PDF.'; track('download_requested'); } catch (_) { fallback('The download could not start.'); } });
  ['google','outlook','outlook-work'].forEach(provider => {
    el('day-calendar-' + provider).addEventListener('click', () => {
      if (!render()) return;
      try {
        const url = calendarLink(provider,selected,prefs,values(),current(),checks(),api);
        window.open(url,'_blank','noopener,noreferrer');
        status.textContent = 'Calendar editor requested in a new tab. Sign in if needed, choose your calendar, review the time and reminder, then save. If it did not open, allow pop-ups or use Download Calendar File (.ics).';
        track('calendar_' + provider + '_opened');
      } catch (error) { status.textContent = error.message; }
    });
  });
  el('day-calendar').addEventListener('click', () => {
    if (!render()) return;
    try {
      const content = calendarFile(selected,prefs,values(),current(),checks(),api);
      const url = URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
      const link = document.createElement('a'); link.href = url; link.download = 'arizona-day-plan.ics'; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url),60000);
      status.textContent = 'Calendar file requested. Open it in your calendar app and confirm the event. It includes your plan and a one-hour reminder; times use Arizona time. If your phone cannot import it, use Share Day Plan or Download Text Copy.';
      track('calendar_requested');
    } catch (error) { status.textContent = error.message; }
  });
  el('day-print').addEventListener('click', () => { if (render()) { window.print(); track('print_requested'); } });
  el('day-sage').addEventListener('click', event => { if (!render()) event.preventDefault(); else track('sage_opened'); });
  checks().forEach(x => x.addEventListener('change', () => { status.textContent = 'Packing checks changed. Save again to keep them.'; }));
  el('day-clear').addEventListener('click', () => { try { localStorage.removeItem(KEY); status.textContent = 'Saved day plan removed from this browser. Your current draft is still open.'; } catch (_) { status.textContent = 'The browser could not remove the saved plan. Use browser site-data controls.'; } });
  function restore(saved, shared = false) {
    if (saved?.version === 1 && api.validPreferences(saved.prefs) && saved.inputs && fields.every(key => (optionalFields.includes(key) && saved.inputs[key] === undefined) || (typeof saved.inputs[key] === 'string' && saved.inputs[key].length <= (outdoorProviders[key] ? 2048 : 300))) && (!saved.inputs.meetTime || /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.inputs.meetTime)) && Array.isArray(saved.checked) && saved.checked.length === checks().length && saved.checked.every(x => typeof x === 'boolean')) {
      const item = api.adventures.find(a => a.name === saved.name);
      if (item && api.rankAdventures(saved.prefs).includes(item)) {
        outdoorLinks(saved.inputs); whatsappGroup(saved.inputs); googleGroupLinks(saved.inputs); model(item,saved.prefs,saved.inputs,api); selected = item; prefs = saved.prefs;
        fields.forEach(key => { el('day-' + key).value = saved.inputs[key] || '';  }); checks().forEach((x,i) => { x.checked = saved.checked[i]; }); panel.hidden = false; if (!render()) return false; el('day-plan-empty').hidden = true; status.textContent = shared ? 'A shared day plan is open. Review it, then Save on This Device to keep your own copy. Recheck current conditions before leaving.' : 'Your saved day plan is back. Recheck current access, prices and conditions before leaving.';
        if (shared) { sharedView(true); status.textContent += ' Choose Add to My Calendar above; sign in to your calendar provider and save the event. Packing checks reflect the shared copy, so review them for yourself.'; el('day-plan-title').focus({preventScroll:true}); panel.scrollIntoView({behavior:'auto'}); }
        return true;
      }
    }
    return false;
  }
  function openLocation() {
    const hash = window.location?.hash || '';
    const shared = hash.startsWith('#day-plan=');
    panel.className = 'day-plan';
    el('day-copy-fallback').hidden = true;
    el('day-plan-empty').hidden = false;
    el('day-empty-status').textContent = '';
    if (hash.startsWith('#draft=')) {
      try { if (hash.length <= 12000 && buildDraft(JSON.parse(decodeURIComponent(hash.slice(7))))) return; } catch (_) {}
      sharedView(false); selected = null; panel.hidden = true;
      el('day-empty-status').textContent = 'This outing link is incomplete or no longer matches your choices. Choose an adventure again. Your saved plan has been kept.';
      return;
    }
    if (shared) {
      try {
        if (hash.length <= 12000 && restore(JSON.parse(decodeURIComponent(hash.slice(10))), true)) return;
      } catch (_) { /* Never use a different outing for a broken link. */ }
    }
    sharedView(false);
    selected = null;
    panel.hidden = true;
    try { restore(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (_) {}
    if (shared) {
      selected = null;
      el('day-plan-empty').hidden = false;
      panel.className = 'day-plan invalid-trip';
      panel.hidden = false;
      status.textContent = 'This shared plan link is incomplete or invalid. Ask for a new link, or choose a different outing. Any saved plan on this device has been kept.';
      panel.scrollIntoView({behavior:'auto'});
    }
  }
  openLocation();
  window.addEventListener('hashchange', event => {
    const hash = window.location.hash;
    if (!hash || hash.startsWith('#draft=') || hash.startsWith('#day-plan=') || new URL(event.oldURL).hash.startsWith('#day-plan=')) openLocation();
  });
}());

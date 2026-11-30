(function (root) {
  'use strict';
  const STORAGE_KEY = 'ht-trail-app-links-v1';
  function normaliseLink(value) {
    if (typeof value !== 'string' || value.length > 2048) throw new Error('Paste a complete Strava, AllTrails or onX Backcountry trail link.');
    let u;
    try { u = new URL(value.trim()); } catch (_) { throw new Error('Paste a complete link beginning with https://.'); }
    if (u.protocol !== 'https:' || u.username || u.password || u.port) throw new Error('Use an https:// link without sign-in details or a custom port.');
    const host = u.hostname.toLowerCase(), path = u.pathname.replace(/\/$/, '');
    if (host === 'strava.app.link' || host === 'alltrails.app.link') throw new Error('Open this short link in your browser, then copy the full strava.com or alltrails.com address.');
    if (host === 'strava.com' || host === 'www.strava.com') {
      const m = path.match(/^\/(activities|routes)\/([1-9][0-9]{0,24})$/);
      if (!m) throw new Error('Use a Strava activity or route link, such as strava.com/activities/ followed by its number.');
      return {provider:'Strava', url:'https://www.strava.com/' + m[1] + '/' + m[2], kind:m[1] === 'activities' ? 'activity' : 'route', id:m[2]};
    }
    if (host === 'alltrails.com' || host === 'www.alltrails.com') {
      const m = path.match(/^(?:\/[a-z]{2}(?:-[A-Z]{2})?)?\/(trail\/(?:[a-z0-9-]+\/){2,4}[a-z0-9-]+|explore\/(?:recording|map)\/[a-zA-Z0-9_-]+|maps\/[a-zA-Z0-9_-]+|activities\/[a-zA-Z0-9_-]+)$/);
      if (!m) throw new Error('Use an AllTrails trail, recorded activity or custom-map link copied from its Share menu.');
      return {provider:'AllTrails', url:'https://www.alltrails.com/' + m[1], kind:m[1].startsWith('trail/') ? 'trail' : 'shared-map', path:m[1]};
    }
    if (host === 'onxmaps.com' || host === 'www.onxmaps.com') {
      const m = path.match(/^\/backcountry\/trails\/hiking\/us\/[a-z-]+\/[a-z0-9-]+$/);
      if (!m) throw new Error('Use a full onX Backcountry hiking trail listing. Shared Markup links can be opened directly in onX.');
      return {provider:'onX Backcountry', url:'https://www.onxmaps.com' + path, kind:'trail'};
    }
    throw new Error('Choose a supported strava.com, alltrails.com or onxmaps.com trail link.');
  }
  function readSaved(raw) {
    try {
      const list = JSON.parse(raw || '[]');
      if (!Array.isArray(list)) return [];
      const out = [];
      for (const entry of list.slice(0,20)) {
        try {
          const item = normaliseLink(entry.url);
          if (!out.some(x => x.url === item.url)) out.push({...item, title:typeof entry.title === 'string' ? entry.title.slice(0,80) : item.provider + ' adventure'});
        } catch (_) { /* Ignore invalid or obsolete saved links. */ }
      }
      return out;
    } catch (_) { return []; }
  }
  function allTrailsEmbed(value) {
    const item = normaliseLink(value);
    return item.provider === 'AllTrails' && item.kind === 'trail' ? 'https://www.alltrails.com/widget/' + item.path : null;
  }
  const api = {normaliseLink, readSaved, allTrailsEmbed, STORAGE_KEY};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root || !root.document) return;
  const doc = root.document;
  function node(tag, text, className) { const el=doc.createElement(tag); if (text) el.textContent=text; if (className) el.className=className; return el; }
  function link(text, url) { const el=node('a',text); el.href=url; el.target='_blank'; el.rel='noopener noreferrer'; return el; }
  function frame(src, title) { const el=node('iframe'); el.src=src; el.title=title; el.loading='lazy'; el.referrerPolicy='no-referrer'; el.className='trail-app-frame'; return el; }
  let stravaLoader;
  function loadStrava() {
    if (typeof root.__STRAVA_EMBED_BOOTSTRAP__ === 'function') { root.__STRAVA_EMBED_BOOTSTRAP__(); return Promise.resolve(); }
    if (stravaLoader) return stravaLoader;
    stravaLoader = new Promise((resolve,reject) => {
      const s=node('script'); s.src='https://strava-embeds.com/embed.js'; s.async=true;
      s.onload=()=>resolve(); s.onerror=()=>{s.remove();stravaLoader=null;reject(new Error('Strava preview could not load. Use the direct link instead.'));}; doc.head.appendChild(s);
    });
    return stravaLoader;
  }
  function previewControls(item, container) {
    if (item.provider === 'onX Backcountry') {
      container.append(node('p','Open this trail on onX using the link above. Download offline maps in the onX Backcountry app before leaving service; saving a link here does not download a map.'));
      return;
    }
    if (item.provider === 'AllTrails' && item.kind !== 'trail') {
      container.append(node('p','Open this activity or custom map in AllTrails using the link above. In-page previews are available for trail pages.')); return;
    }
    const button=node('button','Load ' + item.provider + ' map','trail-app-button'); button.type='button';
    const notice=node('p','Loading a map connects to ' + item.provider + '. If it is private, unavailable or blocked, use the direct link instead.','trail-app-note');
    const holder=node('div'); container.append(button,notice,holder);
    button.addEventListener('click',async()=>{
      if (holder.childNodes.length) {holder.replaceChildren();button.textContent='Load ' + item.provider + ' map';return;}
      button.disabled=true;
      try {
        if(item.provider==='AllTrails') {
          const canvas=doc.createElement('canvas');
          let gl=null;
          try {gl=canvas.getContext('webgl2',{failIfMajorPerformanceCaveat:true}) || canvas.getContext('webgl',{failIfMajorPerformanceCaveat:true});} catch (_) {}
          if(!gl) holder.append(node('p','This browser cannot display the interactive map. Open the trail in AllTrails using the link above.'));
          else {
            const release=gl.getExtension('WEBGL_lose_context');if(release)release.loseContext();
            const map=frame(allTrailsEmbed(item.url),'AllTrails trail map');
            map.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation');
            holder.append(map);
          }
        }
        else {
          const placeholder=node('div');placeholder.className='strava-embed-placeholder'; placeholder.dataset.embedType=item.kind;placeholder.dataset.embedId=item.id;placeholder.dataset.fullWidth='true';placeholder.dataset.style='standard';holder.append(placeholder);
          await loadStrava();
          // A second card may have been added while the provider script was loading.
          if (typeof root.__STRAVA_EMBED_BOOTSTRAP__ === 'function') root.__STRAVA_EMBED_BOOTSTRAP__();
          holder.querySelectorAll('iframe').forEach(el=>{el.title='Strava ' + item.kind + ' map';el.style.maxWidth='100%';});
        }
        button.textContent='Hide map';
      } catch(err) {holder.replaceChildren();notice.textContent=err.message;}
      finally {button.disabled=false;}
    });
  }
  function init() {
    doc.querySelectorAll('[data-trail-app-map]').forEach(section=>{
      try {const a=section.querySelector('a[data-trail-url]'); previewControls(normaliseLink(a.href),section.querySelector('[data-map-controls]'));} catch (_) { /* Direct links remain available. */ }
    });
    const form=doc.getElementById('trail-link-form');if(!form)return;
    const input=doc.getElementById('trail-link'),title=doc.getElementById('trail-title'),status=doc.getElementById('trail-link-status'),result=doc.getElementById('trail-link-result'),savedList=doc.getElementById('trail-saved-list'),manual=doc.getElementById('trail-manual-copy');
    let saved=[];
    try {saved=readSaved(root.localStorage.getItem(STORAGE_KEY));} catch (_) {status.textContent='Device storage is unavailable. You can still preview, copy and share links.';}
    function fallbackCopy(item){manual.value=item.url;manual.hidden=false;manual.focus();manual.select();status.textContent='Copy this selected link manually.';}
    function persist(next,message){try{root.localStorage.setItem(STORAGE_KEY,JSON.stringify(next));saved=next;renderSaved();status.textContent=message;return true;}catch(_){status.textContent='Your browser could not save this change. The link is still available to copy or share.';return false;}}
    async function copy(item){try{if(!root.navigator.clipboard)throw new Error();await root.navigator.clipboard.writeText(item.url);manual.hidden=true;status.textContent='Adventure link copied.';}catch(_){fallbackCopy(item);}}
    function action(text,fn){const b=node('button',text,'trail-app-button trail-app-button-secondary');b.type='button';b.addEventListener('click',fn);return b;}
    function renderItem(item,allowSave){
      result.replaceChildren();manual.hidden=true;
      const card=node('div',null,'trail-app-result');card.append(node('h3',item.title || item.provider + ' adventure'),link('Open in ' + item.provider + ' ↗',item.url));
      previewControls(item,card);
      const buttons=node('div',null,'trail-app-actions');
      if(allowSave)buttons.append(action('Save on this device',()=>{
        if(saved.some(x=>x.url===item.url)){status.textContent='This link is already saved on this device.';return;}
        if(saved.length>=20){status.textContent='You have 20 saved links. Remove one before saving another.';return;}
        persist([...saved,item],'Saved in this browser only.');
      }));
      buttons.append(action('Copy link',()=>copy(item)),action('Share adventure',async()=>{
        if(!root.navigator.share){await copy(item);return;}
        try{await root.navigator.share({title:item.title||'My Arizona adventure',url:item.url});status.textContent='Sharing options opened.';}catch(err){if(err.name!=='AbortError')await copy(item);}
      }));
      card.append(buttons);
      const body=['Adventure: '+(item.title||item.provider+' adventure'),item.url,'','Please review this adventure link. Nothing should be published without confirming permission with me.','My notes about the outing: '].join('\n');
      const email=node('a','Email this link to Health & Travels');email.href='mailto:helpme@healthandtravels.com?subject='+encodeURIComponent('Arizona adventure link for review')+'&body='+encodeURIComponent(body);card.append(email,node('p','Opens your email app. Review and send the message yourself; this page does not submit or publish it.','trail-app-note'));
      result.append(card);
    }
    function renderSaved(){savedList.replaceChildren();if(!saved.length){savedList.append(node('p','No links saved on this device yet.'));return;}
      saved.forEach(item=>{const row=node('li');row.append(link(item.title || item.provider+' adventure',item.url),action('View',()=>{renderItem(item,false);status.textContent='Saved link opened. Choose Load map to preview it.';result.scrollIntoView({behavior:'smooth',block:'start'});}),action('Remove',()=>persist(saved.filter(x=>x.url!==item.url),'Saved link removed.')));savedList.append(row);});
    }
    form.addEventListener('submit',event=>{event.preventDefault();input.setAttribute('aria-invalid','false');try{const item={...normaliseLink(input.value),title:title.value.trim().slice(0,80)};renderItem(item,true);status.textContent='Link ready. Choose Load map to connect to the provider, or save/share the link.';}catch(err){result.replaceChildren();manual.hidden=true;input.setAttribute('aria-invalid','true');status.textContent=err.message;}});
    doc.getElementById('trail-clear-saved').addEventListener('click',()=>{try{root.localStorage.removeItem(STORAGE_KEY);saved=[];renderSaved();status.textContent='All saved adventure links removed from this browser.';}catch(_){status.textContent='The browser could not remove saved links. Use its site-data controls.';}});
    renderSaved();
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init);else init();
})(typeof window !== 'undefined' ? window : null);

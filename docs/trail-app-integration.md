# Strava and AllTrails integration

The `/trail-apps` page combines curated AllTrails maps and a browser-only activity-link tool. Destination guides for Papago, Estrella and Woods Canyon include the same click-to-load maps and a link to the tool. No OAuth app or provider credentials are required. This is public-link and embed integration, not API synchronization or GPS recording on Health & Travels.

## Sources checked November 29, 2026

- Strava embed help: https://support.strava.com/en-us/articles/15402053-sharing-your-activities-and-routes-with-a-strava-embed
- Strava official embed template: https://partners.strava.com/pb/resources/how-to-embed-a-strava-activity
- AllTrails sharing and embeds: https://support.alltrails.com/hc/en-us/articles/360019246111-How-to-share-a-trail
- AllTrails custom routes: https://support.alltrails.com/hc/en-us/articles/360029314591-How-to-share-a-custom-route

The official AllTrails connector confirmed trail identity and location (not just similar trail names): Hole in the Rock Trail, Papago Park, ID 10263781; Gila Trail, Estrella Mountain Regional Park, ID 10266463; Woods Canyon Lake Loop, Apache Sitgreaves National Forest, ID 10005460. Their `/widget/trail/us/arizona/...` embed endpoints all returned HTML with HTTP 200. No provider rating, review text, photos, API key or personal activity data was copied into the site.

## Behavior and boundaries

- All maps require an explicit Load map click. Destination links work without JavaScript.
- Strava uses the official `strava-embeds.com/embed.js` placeholder/bootstrap mechanism, not the retired `/activities/.../embed/...` URL format. Public visibility may be required by Strava. Private or removed activities retain a direct-link fallback.
- The link tool accepts full HTTPS Strava activity/route URLs and supported AllTrails trail, activity or custom-map URLs. It drops query/fragment data and rejects credentials, unusual ports, lookalike domains and unsupported paths. Short app links must first be opened by the visitor and copied as full URLs. No server-side URL fetching occurs.
- AllTrails trail URLs support in-page previews. Recorded activities and custom-map URLs remain direct links; the site does not invent their embed URLs.
- Saving is explicit and local: at most 20 canonical URLs and optional 80-character titles under `ht-trail-app-links-v1`. Restored records are revalidated. Blocked storage, clipboard and native-share failures get visible fallbacks. Share cancellation is quiet.
- The tools page deliberately has no Google Analytics script to avoid automatic outbound-link or form measurement of visitor-entered activity links. Existing destination-page measurement remains unchanged.
- Email opens a mailto draft for the visitor to review and send. It is not a backend submission or a public contribution feed. Permission must be confirmed before featuring someone’s activity publicly.
- Site HTML, scripts and privacy copy distinguish a trail listing from a recorded Health & Travels field visit. The integration does not establish trail safety, accessibility, opening status or offline navigation.

## Validation

Run `node --test scripts/*.test.cjs tests/*.test.cjs`. The new parser/storage tests exercise unsafe URLs, normalized identities, unsupported embed types, actionable short-link handling and corrupted/restored local data. Also check provider previews, save/reload/remove and sharing fallbacks in a browser. No production user account is required to test the curated AllTrails maps. A real authorized public Strava activity is still required to validate that activity’s content, rather than just the loader.

## Live verification

Released in PR #148. Confirmed the tools page, script, homepage entry and three guide integrations respond with HTTP 200. Browser-tested canonical link preview, save/reload/view/copy/remove, lookalike-host rejection, and the official Strava documentation example embed. No example activity was saved or published as Health & Travels content.

The test browser reported no MapboxGL graphics support for AllTrails. The follow-up checks graphics support on explicit Load map, offers a direct-link fallback when unavailable, and sandboxes AllTrails widgets without modal permission so provider compatibility alerts cannot interrupt the entire page. AllTrails trail URLs remain available without graphics support or JavaScript. Mobile hardware is not yet tested.

The protected preview remained protected: automatic approval review rejected creation of an additional public preview-sharing URL. No sharing link or access-control change was made.

## onX Backcountry first version — November 30, 2026

Five public hiking trail listings added to /trail-apps, with entries in the Papago, Sedona and Grand Canyon guides. The parser accepts only HTTPS onxmaps.com Backcountry hiking listings, strips query/fragment data and uses direct links without a map embed. Existing local save/copy/share behavior applies. Shared Markup tokens and account synchronization are intentionally unsupported until their URL and permission contracts are verified.

Verified provider listings:
- Hole-in-the-Rock at Papago Park: https://www.onxmaps.com/backcountry/trails/hiking/us/arizona/hole-in-the-rock-trail-g8zly540eq1w
- Double Butte Loop at Papago Park: https://www.onxmaps.com/backcountry/trails/hiking/us/arizona/double-butte-loop-d7861vr306lm
- Tempe Town Lake North Bank: https://www.onxmaps.com/backcountry/trails/hiking/us/arizona/tempe-town-lake-north-bank-trail-x06pmogwj6ko
- Bell Rock Pathway near Sedona: https://www.onxmaps.com/backcountry/trails/hiking/us/arizona/bell-rock-pathway-7062m9mpnq8e
- Grand Canyon South Rim Trail: https://www.onxmaps.com/backcountry/trails/hiking/us/arizona/rim-trail-9069d3x0xzew

Offline map source: https://onxbackcountry.zendesk.com/hc/en-us/articles/4420353475981-How-to-use-Offline-Maps
Sharing source: https://onxbackcountry.zendesk.com/hc/en-us/articles/360052209311-Sharing-Markups-with-other-onX-Backcountry-users

### Later Sage integration
- Add an optional verified onX listing URL and checked date to each matched trail record. Unknown matches stay absent.
- Include that direct URL and the offline preparation help link in itinerary and emailed trip packs. Do not substitute the whole mapped route for the shorter family itinerary.
- Verify Sage's current repository and email renderer before implementation; no Sage changes in this release.
- Verify developer/partner access, terms and visitor authorization before any route transfer or account connection. Do not imply a public API is available.
- Test Android link opening and actual offline downloading using an authorized onX account; those provider behaviors are not verified by parser tests.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => readFileSync(path.join(root, file), 'utf8');
const html = read('page-arizona-with-kids.html');
const catalog = JSON.parse(read('data/cloudinary-images.json'));

test('Page family guide is discoverable and both original photos have reliable metadata', () => {
  assert.match(read('arizona.html'), /href="\/page-arizona-with-kids"/);
  assert.match(read('sitemap.xml'), /<loc>https:\/\/healthandtravels.com\/page-arizona-with-kids<\/loc>/);
  assert.equal(catalog.assetCount, catalog.assets.length);
  for (const name of ['horseshoe-bend', 'glen-canyon-bridge']) {
    const a = catalog.assets.find(asset => asset.publicId === 'health-and-travels/arizona/page/2019-fall/' + name);
    assert.ok(a);
    assert.equal(a.credit, 'Mark Stephenson');
    assert.equal(a.rights, 'user-owned');
    assert.deepEqual(a.warnings, []);
    assert.ok(html.includes(a.publicId + '.webp'));
    assert.ok(html.includes('alt="' + a.alt + '"'));
    assert.ok(html.includes('width="' + a.width + '" height="' + a.height + '"'));
  }
});
test('Page guide links to official logistics and the planner without hidden ready-plan assumptions', () => {
  assert.match(html, /1\.5 miles round trip/);
  assert.match(html, /no drinking water along the trail/);
  assert.match(html, /railed viewing area/);
  assert.match(html, /dam tours closed/);
  assert.match(html, /New Year's Day/);
  assert.match(html, /https:\/\/www\.nps\.gov\/glca\/planyourvisit\/horseshoe-bend\.htm/);
  assert.match(html, /https:\/\/horseshoebend\.co\//);
  assert.match(html, /https:\/\/www\.nps\.gov\/glca\/planyourvisit\/seasonalhours\.htm/);
  const links = [...html.matchAll(/href="(https:\/\/sage\.healthandtravels\.com\/trip-builder[^"]*)"/g)];
  assert.ok(links.length >= 2);
  for (const match of links) {
    const u = new URL(match[1].replaceAll('&amp;', '&'));
    assert.equal(u.searchParams.get('location'), 'page');
    for (const name of ['plan', 'season', 'date', 'ages', 'stroller', 'drive']) assert.equal(u.searchParams.has(name), false);
  }
});

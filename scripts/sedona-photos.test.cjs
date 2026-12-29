const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const catalog = JSON.parse(readFileSync(path.join(root, 'data/cloudinary-images.json'), 'utf8'));
const guide = readFileSync(path.join(root, 'sedona-with-kids-family-trip-guide.html'), 'utf8');
const prefix = 'health-and-travels/arizona/sedona/2015-summer/';

test('Sedona original photos have usable catalog metadata and no missing-field warnings', () => {
  assert.equal(catalog.assetCount, catalog.assets.length);
  for (const name of ['red-rock-formation', 'red-rock-panorama']) {
    const asset = catalog.assets.find(entry => entry.publicId === prefix + name);
    assert.ok(asset);
    assert.equal(asset.location, 'Sedona, Arizona');
    assert.equal(asset.credit, 'Mark Stephenson');
    assert.equal(asset.rights, 'user-owned');
    assert.ok(asset.usage.includes('article'));
    assert.ok(asset.alt);
    assert.match(asset.caption, /Exact trail unconfirmed/);
    assert.deepEqual(asset.warnings, []);
  }
});

test('Sedona guide uses responsive original images, with source and dates, while retaining planner link', () => {
  const images = [...guide.matchAll(/<img class="(?:hero-photo|guide-photo)"[^>]+>/g)].map(match => match[0]);
  assert.equal(images.length, 2);
  for (const [index, name] of ['red-rock-formation', 'red-rock-panorama'].entries()) {
    const asset = catalog.assets.find(entry => entry.publicId === prefix + name);
    assert.ok(images[index].includes(asset.publicId + '.webp'));
    assert.ok(images[index].includes('alt="' + asset.alt + '"'));
    assert.ok(images[index].includes('width="' + asset.width + '" height="' + asset.height + '"'));
    assert.match(images[index], /srcset="[^"]+ 720w, [^"]+ (?:1400|1500)w"/);
  }
  assert.match(images[0], /fetchpriority="high"/);
  assert.match(images[1], /loading="lazy"/);
  assert.match(guide, /Original photograph by Mark Stephenson/);
  assert.match(guide, /Original panorama by Mark Stephenson/);
  assert.match(guide, /Exact trail not confirmed/);
  assert.match(guide, /Build a Sedona Plan/);
  const metadata = JSON.parse(guide.match(/<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/)[1]);
  const article = metadata['@graph'].find(entry => entry['@type'] === 'Article');
  assert.ok(article.image.some(url => url.includes(prefix + 'red-rock-formation')));
  assert.ok(article.image.some(url => url.includes(prefix + 'red-rock-panorama')));
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);

test('sitemap URLs resolve to unique, indexable, self-canonical HTML pages', () => {
  assert.equal(new Set(urls).size, urls.length, 'duplicate sitemap URL');
  for (const url of urls) {
    const parsed = new URL(url);
    assert.equal(parsed.origin, 'https://healthandtravels.com');
    const file = parsed.pathname === '/' ? 'index.html' : decodeURIComponent(parsed.pathname.slice(1)) + '.html';
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const canonical = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
    assert.equal(canonical, url, file + ': canonical disagrees with sitemap');
    assert.doesNotMatch(html, /<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i, file);
    assert.equal([...html.matchAll(/<h1\b/gi)].length, 1, file + ': expected one H1');
    assert.match(html, /<title>[^<]+<\/title>/i, file);
    assert.match(html, /<meta[^>]*name=["']description["'][^>]*content=["'][^"']+/i, file);
    for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      assert.doesNotThrow(() => JSON.parse(match[1]), file + ': invalid structured data');
    }
  }
});

test('family discovery hub is in the primary sitemap and linked from home and Arizona directory', () => {
  const url = 'https://healthandtravels.com/arizona-family-adventures';
  assert.ok(new Set(urls).has(url));
  for (const file of ['index.html', 'arizona.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /<a\b[^>]*href="\/arizona-family-adventures"[^>]*>[^<]+<\/a>/i, file);
  }
});


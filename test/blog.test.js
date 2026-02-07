const http = require('http');
const assert = require('assert');
const app = require('../app');

let server;
let baseUrl;

function get(path) {
  return new Promise((resolve, reject) => {
    http.get(`${baseUrl}${path}`, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    }).on('error', reject);
  });
}

async function runTests() {
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    return fn().then(() => {
      console.log(`  PASS: ${name}`);
      passed++;
    }).catch(err => {
      console.log(`  FAIL: ${name}`);
      console.log(`        ${err.message}`);
      failed++;
    });
  }

  // Start server
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });

  console.log('Blog tests\n');

  await test('Homepage returns 200', async () => {
    const res = await get('/');
    assert.strictEqual(res.status, 200);
  });

  await test('Homepage contains post titles', async () => {
    const res = await get('/');
    assert(res.body.includes('Getting Started with Node.js'), 'Missing Node.js post');
    assert(res.body.includes('The Art of Sourdough Bread'), 'Missing sourdough post');
    assert(res.body.includes('Understanding CSS Grid Layout'), 'Missing CSS Grid post');
    assert(res.body.includes('Building a Morning Routine'), 'Missing morning routine post');
  });

  await test('Homepage shows category filter tags', async () => {
    const res = await get('/');
    assert(res.body.includes('Technology'), 'Missing Technology category');
    assert(res.body.includes('Lifestyle'), 'Missing Lifestyle category');
    assert(res.body.includes('Tutorials'), 'Missing Tutorials category');
    assert(res.body.includes('Food'), 'Missing Food category');
  });

  await test('Category filtering works', async () => {
    const res = await get('/?category=Technology');
    assert.strictEqual(res.status, 200);
    assert(res.body.includes('Getting Started with Node.js'), 'Should include Node.js post');
    assert(res.body.includes('Understanding CSS Grid Layout'), 'Should include CSS Grid post');
    assert(!res.body.includes('The Art of Sourdough Bread'), 'Should not include sourdough post');
  });

  await test('Category filtering - Lifestyle', async () => {
    const res = await get('/?category=Lifestyle');
    assert.strictEqual(res.status, 200);
    assert(res.body.includes('The Art of Sourdough Bread'), 'Should include sourdough post');
    assert(res.body.includes('Building a Morning Routine'), 'Should include morning routine post');
    assert(!res.body.includes('Understanding CSS Grid Layout'), 'Should not include CSS Grid post');
  });

  await test('Individual post page returns 200', async () => {
    const res = await get('/post/getting-started-with-node');
    assert.strictEqual(res.status, 200);
  });

  await test('Individual post page has full content', async () => {
    const res = await get('/post/art-of-sourdough');
    assert.strictEqual(res.status, 200);
    assert(res.body.includes('The Art of Sourdough Bread'), 'Missing title');
    assert(res.body.includes('The Starter'), 'Missing content heading');
    assert(res.body.includes('Tips for Beginners'), 'Missing content section');
  });

  await test('Post page has clean typography elements', async () => {
    const res = await get('/post/getting-started-with-node');
    assert(res.body.includes('post-content'), 'Missing post-content class');
    assert(res.body.includes('post-header__title'), 'Missing post header title');
  });

  await test('404 for nonexistent post', async () => {
    const res = await get('/post/does-not-exist');
    assert.strictEqual(res.status, 404);
    assert(res.body.includes('404'), 'Should show 404 message');
  });

  await test('Category shorthand route redirects', async () => {
    const res = await get('/category/Technology');
    assert.strictEqual(res.status, 302);
    assert(res.headers.location.includes('category=Technology'), 'Should redirect with category param');
  });

  await test('CSS stylesheet is served', async () => {
    const res = await get('/css/style.css');
    assert.strictEqual(res.status, 200);
    assert(res.body.includes('--max-width'), 'Should contain CSS custom properties');
    assert(res.body.includes('line-height'), 'Should have line-height for readability');
  });

  await test('Posts are sorted newest first on homepage', async () => {
    const res = await get('/');
    const morningIdx = res.body.indexOf('Building a Morning Routine');
    const nodeIdx = res.body.indexOf('Getting Started with Node.js');
    assert(morningIdx < nodeIdx, 'Newer post should appear before older post');
  });

  // Cleanup
  server.close();

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  if (server) server.close();
  process.exit(1);
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/analytics.js'), 'utf8');
const key = 'getscrawny-analytics-consent-v1';

function fixture({ saved = null, hostname = 'getscrawny.com', embedded = false, storageBlocked = false } = {}) {
  class Element {
    constructor() { this.children = []; this.listeners = {}; }
    append(child) { this.children.push(child); }
    setAttribute() {}
    addEventListener(type, callback) { this.listeners[type] = callback; }
    querySelector() { return new Element(); }
    focus() {}
  }
  const document = new Element();
  document.head = new Element();
  document.body = new Element();
  document.referrer = 'https://example.com/path?email=private#secret';
  document.createElement = () => new Element();
  document.querySelector = () => null;
  const clearedCookies = [];
  Object.defineProperty(document, 'cookie', {
    get: () => '_ga=test; _ga_K0P06K8BH9=session; game=keep',
    set: (value) => clearedCookies.push(value)
  });
  const window = new Element();
  window.self = window;
  window.top = embedded ? {} : window;
  const stored = new Map(saved ? [[key, saved]] : []);
  let reloads = 0;
  const location = {
    hostname, origin: `https://${hostname}`, pathname: '/lessons.html',
    href: `https://${hostname}/lessons.html?private=value`, reload: () => reloads++
  };
  vm.runInNewContext(source, {
    window, document, location, URL, Date,
    localStorage: {
      getItem: (name) => { if (storageBlocked) throw Error('blocked'); return stored.get(name); },
      setItem: (name, value) => { if (storageBlocked) throw Error('blocked'); stored.set(name, value); }
    }
  });
  return {
    window, document, stored, clearedCookies,
    reloads: () => reloads,
    commands: () => Array.from(window.dataLayer || [], (args) => Array.from(args)),
    choose(value) {
      document.body.children[0].listeners.click({ target: { closest: () => ({ dataset: { analyticsChoice: value } }) } });
    },
    lesson(download, href = 'https://getscrawny.com/assets/lessons/Example%20Lesson.pdf?v=1') {
      document.listeners.click({ target: { closest: () => ({
        href, closest: () => ({ dataset: { title: 'Example Lesson' } }), hasAttribute: () => download
      }) } });
    }
  };
}

const fresh = fixture();
assert.equal(fresh.document.head.children.length, 0);
assert.equal(fresh.document.body.children[0].hidden, false);
fresh.lesson(true);
assert.equal(fresh.commands().length, 0);
fresh.choose('denied');
assert.equal(fresh.document.head.children.length, 0);
assert.equal(fresh.stored.get(key), 'denied');
fresh.choose('granted');
assert.equal(fresh.document.head.children.length, 1);
assert.equal(fresh.window['ga-disable-G-K0P06K8BH9'], false);
assert.equal(fresh.document.head.children[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-K0P06K8BH9');
assert.equal(fresh.commands()[0][0], 'consent');
assert.equal(fresh.commands()[0][2].ad_storage, 'denied');
assert.equal(fresh.commands()[2][2].page_location, 'https://getscrawny.com/lessons.html');
assert.equal(fresh.commands()[2][2].page_referrer, 'https://example.com/path');
fresh.choose('granted');
assert.equal(fresh.document.head.children.length, 1);
fresh.lesson(true);
fresh.lesson(false);
fresh.lesson(true, 'https://elsewhere.com/file.pdf');
fresh.lesson(true, 'https://getscrawny.com/file.png');
assert.deepEqual(fresh.commands().filter((args) => args[0] === 'event').map((args) => args[1]), ['lesson_download', 'lesson_open']);
assert.equal(fresh.commands()[3][2].file_name, 'Example Lesson.pdf');
assert.equal(fresh.commands()[3][2].link_url.includes('?'), false);
fresh.choose('denied');
assert.equal(fresh.window['ga-disable-G-K0P06K8BH9'], true);
assert.equal(fresh.reloads(), 1);
assert.equal(fresh.clearedCookies.some((cookie) => cookie.startsWith('game=')), false);
const count = fresh.commands().length;
fresh.lesson(true);
assert.equal(fresh.commands().length, count);

assert.equal(fixture({ saved: 'granted' }).document.head.children.length, 1);
assert.equal(fixture({ saved: 'denied' }).document.head.children.length, 0);
assert.equal(fixture({ hostname: 'www.getscrawny.com', saved: 'granted' }).document.head.children.length, 1);
assert.equal(fixture({ hostname: 'localhost', saved: 'granted' }).document.head.children.length, 0);
assert.equal(fixture({ embedded: true, saved: 'granted' }).document.head.children.length, 0);
const blocked = fixture({ storageBlocked: true });
blocked.choose('granted');
assert.equal(blocked.document.head.children.length, 1);

for (const file of fs.readdirSync(root).filter((file) => file.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  if (/http-equiv="refresh"/i.test(html)) continue;
  assert.equal((html.match(/src="assets\/analytics.js\?v=1"/g) || []).length, 1, file);
}
console.log('PASS: consent gating, persistence, revoke, storage failure, tag configuration, lesson events, local/iframe exclusion, and page coverage.');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/library-holiday.js'), 'utf8');

function fixture({ reduced = false, observer = true, heroPresent = true } = {}) {
  class Element {
    children = [];
    events = {};
    classes = new Set();
    properties = {};
    classList = {
      add: (name) => this.classes.add(name),
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name)
    };
    style = { setProperty: (name, value) => { this.properties[name] = value; } };
    append(child) { this.children.push(child); }
    addEventListener(name, callback) { this.events[name] = callback; }
  }
  const hero = new Element();
  const snow = new Element();
  hero.querySelector = () => snow;
  const document = new Element();
  document.hidden = false;
  document.querySelector = () => heroPresent ? hero : null;
  document.createElement = document.createDocumentFragment = () => new Element();
  const motion = new Element();
  motion.matches = reduced;
  const window = { matchMedia: () => motion };
  let visibility;
  class IntersectionObserver {
    constructor(callback) { visibility = callback; }
    observe(element) { assert.equal(element, hero); }
  }
  if (observer) window.IntersectionObserver = IntersectionObserver;
  vm.runInNewContext(source, { document, window, IntersectionObserver });
  return {
    hero, snow, document, motion,
    running: () => hero.classes.has('is-snow-running'),
    visible: (value) => visibility([{ isIntersecting: value }])
  };
}

const normal = fixture();
assert.equal(normal.snow.children[0].children.length, 48);
assert.equal(normal.running(), false);
normal.visible(true);
assert.equal(normal.running(), true);
normal.visible(false);
assert.equal(normal.running(), false);
normal.visible(true);
assert.equal(normal.running(), true);
normal.document.hidden = true;
normal.document.events.visibilitychange();
assert.equal(normal.running(), false);
normal.document.hidden = false;
normal.document.events.visibilitychange();
assert.equal(normal.running(), true);
normal.motion.matches = true;
normal.motion.events.change();
assert.equal(normal.running(), false);
normal.motion.matches = false;
normal.motion.events.change();
assert.equal(normal.running(), true);
const still = fixture({ reduced: true });
still.visible(true);
assert.equal(still.running(), false);
assert.equal(fixture({ observer: false }).running(), true);
assert.equal(fixture({ heroPresent: false }).snow.children.length, 0);

const html = fs.readFileSync(path.join(root, 'lessons.html'), 'utf8');
assert.equal((html.match(/class="library-holiday-strand"/g) || []).length, 3);
assert.equal((html.match(/<i><\/i>/g) || []).length, 21);
assert.equal((html.match(/src="assets\/library-holiday.js\?v=2"/g) || []).length, 1);
assert.equal((html.match(/vector-effect="non-scaling-stroke"/g) || []).length, 3);
assert.ok(!html.includes('library-holiday-toggle'));
const css = fs.readFileSync(path.join(root, 'assets/library-holiday.css'), 'utf8');
assert.equal(new Set(Array.from(css.matchAll(/--bulb-color: (#[a-f0-9]+)/g), (match) => match[1])).size, 7);
assert.ok(css.includes('nth-child(n + 25)'));
for (const file of fs.readdirSync(root).filter((name) => name.endsWith('.html') && name !== 'lessons.html')) {
  assert.ok(!fs.readFileSync(path.join(root, file), 'utf8').includes('library-holiday'), `Holiday effect leaked to ${file}`);
}
console.log('PASS: 48 flakes (24 on mobile), off-screen and hidden-tab suspension, reduced motion, observer fallback, 21 lights in 7 colors, constant-width wires, no pause button, and Library-only loading.');

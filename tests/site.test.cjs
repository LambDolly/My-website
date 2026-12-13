// Run from the repository root with node --test tests/site.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const bytes = file => fs.statSync(path.join(root, file)).size;
const html = read('index.html');
const album = read('aboutme.html');

test('every same-origin reference resolves, including 2x, CSS and both routes', () => {
  for (const page of [html, album]) {
    assert.equal((page.match(/<main[ >]/g) || []).length, 1);
    const ref = [...page.matchAll(/\b(href|src|srcset)="([^"]+)"/g)];
    for (const [, attr, value] of ref) {
      if (/^(https:|mailto:)/.test(value)) {
        assert.equal(attr, 'href');
        continue;
      }
      for (const candidate of value.split(',')) {
        const file = candidate.trim().split(' ')[0];
        assert.ok(!file.startsWith('/') && !file.includes('..') && bytes(file) > 0, file);
      }
    }
    assert.doesNotMatch(page, /<(?:link|script|img)\b[^>]*(?:src|href)="https?:/i);
    for (const [img] of page.matchAll(/<img\s+[^>]*src=[^>]*>/g)) {
      for (const tag of ['width=', 'height=', 'alt=']) assert.ok(img.includes(tag), img);
    }
  }
  for (const name of fs.readdirSync(path.join(root, 'css'))) {
    const css = read('css/' + name);
    for(const [, ref] of css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
      assert.ok(bytes(path.join('css', ref)) > 0, ref);
    }
  }
  assert.equal((album.match(/aria-haspopup="dialog"/g) || []).length, 12);
  assert.doesNotMatch(album, /(?:src|srcset)="[^"]*-full\.webp/);
  assert.equal((album.match(/loading="lazy"/g) || []).length, 8);
  assert.equal((html.match(/class="sheep-icon"/g) || []).length, 1);
});

test('gallery budget, original order, unique files, and no WebP EXIF or XMP chunks', () => {
  let small = 0, retina = 0;
  for (let i = 1; i <= 12; i++) {
    const id = String(i).padStart(2, '0');
    const entry = album.split('aria-haspopup="dialog"')[i].split('</a>')[0];
    const file = 'assets/gallery/' + id;
    assert.ok(entry.includes('src="' + file + '.webp"'));
    assert.ok(entry.includes('srcset="' + file + '@2x.webp 2x"'));
    assert.ok(album.includes('href="' + file + '-full.webp"'));
    small += bytes(file + '.webp');
    retina += bytes(file + '@2x.webp');
  }
  assert.ok(small < 525000 && retina < 2000000);
  assert.ok(bytes('assets/fonts/edu.woff2') + bytes('assets/fonts/special.woff2') < 100000);
  for (const folder of ['assets/gallery','assets/images']) {
    for (const file of fs.readdirSync(path.join(root, folder))) {
      if (file === 'lamb.png') continue;
      const data = fs.readFileSync(path.join(root, folder, file));
      assert.equal(data.toString('ascii', 8, 12), 'WEBP');
      for (let off = 12; off < data.length;) {
        const type = data.toString('ascii', off, off + 4);
        assert.ok(!['EXIF', 'XMP '].includes(type), file);
        const size = data.readUInt32LE(off + 4);
        off += 8 + size + (size % 2);
      }
    }
  }
});

class Element {
  constructor() {
    this.handlers = {};
    const values = new Set();
    this.style = {};
    this.classList = {
      add: x => values.add(x), remove: x => values.delete(x),
      contains: x => values.has(x), toggle: (x,on) => on ? values.add(x) : values.delete(x)
    };
  }
  addEventListener(type, cb) { this.handlers[type] = cb; }
  removeEventListener(type) { delete this.handlers[type]; }
  emit(type, e = {}) { return this.handlers[type]?.(e); }
  setAttribute(name, value) { this[name] = value; }
  removeAttribute(name) { delete this[name]; }
  appendChild(item) { this.child = item; }
  remove() {}
}
function harness() {
  const document = new Element();
  const window = new Element();
  const root = new Element();
  document.body = new Element();
  document.documentElement = root;
  document.getElementById = () => null;
  document.createElement = () => new Element();
  const frames = new Map();
  let nextId = 1, now = 0;
  const tick = () => {
    now += 1000 / 120;
    const queue = [...frames.values()];
    frames.clear();
    queue.forEach(fn => fn(now));
    return queue.length;
  };
  const run = (script, extra = {}) => vm.runInNewContext(read('js/' + script + '.js'), {
    document, window, performance: { now: () => now },
    requestAnimationFrame: fn => { const id = nextId++; frames.set(id, fn); return id; },
    cancelAnimationFrame: id => frames.delete(id), ...extra,
  });
  return { window, document, root, frames, tick, run };
}

test('120 Hz pointer rests for 10s without a frame and renders only the latest position', () => {
  const {document, root, frames, run, tick} = harness();
  const media = new Element();
  media.matches = true;
  run('cursor', {matchMedia: () => media});
  for (let i=0; i<1200; i++) assert.equal(tick(), 0);
  for (let i=0; i<500; i++) document.emit('pointermove', {clientX:i,clientY:42,pointerType:'mouse'});
  assert.equal(frames.size, 1);
  assert.equal(tick(), 1);
  assert.equal(document.body.child.style.transform, 'translate(499px, 42px) rotate(-45deg)');
  assert.ok(root.classList.contains('custom-pointer'));
  for (let i=0; i<1200; i++) assert.equal(tick(), 0);
  document.emit('pointermove', {clientX:501,clientY:40,pointerType:'mouse'});
  document.emit('pointerleave');
  assert.equal(tick(), 0);
  assert.ok(!root.classList.contains('custom-pointer'));
  media.matches = false;
  media.emit('change');
  assert.ok(!document.handlers.pointermove);
});

test('touch-only devices never install the mouse loop', () => {
  const {run, document, frames} = harness();
  run('cursor', { matchMedia: () => new Element() });
  assert.ok(!document.handlers.pointermove);
  assert.equal(frames.size, 0);
});

test('scroll bursts keep the final offset, only measure on geometry changes', () => {
  const {run,document,window,tick,frames} = harness();
  const button = new Element();
  const meta = {content:'#ffec1c'};
  let reads = 0;
  window.scrollY = 0;
  const hero = {getBoundingClientRect(){ reads++; return {bottom:901-window.scrollY}; }};
  document.querySelector = s => s === '.header-section' ? hero : meta;
  document.getElementById = s => s === 'backToTop' ? button : null;
  run('core');
  tick();
  for (const y of [70,301,849,852]) {window.scrollY = y; window.emit('scroll');}
  assert.equal(frames.size,1);
  tick(); tick();
  assert.equal(meta.content, '#000000');
  assert.equal(reads,1);
  assert.equal(button.disabled,false);
  window.scrollY = 0;
  window.emit('scroll');
  tick(); tick();
  assert.equal(meta.content, '#ffec1c');
  assert.equal(button.disabled,true);
  assert.equal(frames.size,0);
});

test('gallery skips home theme and tracks back-to-top threshold', () => {
  const {run,document,window,tick} = harness();
  document.querySelector = () => null;
  const button = new Element();
  document.getElementById = s => s === 'backToTop' ? button : null;
  window.scrollY = 300;
  run('core'); tick();
  assert.equal(button.disabled,true);
  window.scrollY = 301;
  window.emit('scroll'); tick();
  assert.equal(button.disabled,false);
  let action;
  window.scrollTo = data => {action=data;};
  button.emit('click');
  assert.equal(action.behavior,'smooth');
  assert.equal(action.top,0);
});

test('modal decodes only on demand and ignores stale decodes after close or reopen', async () => {
  const {run,document,root} = harness();
  const grid = new Element(), modal = new Element(), close = new Element(), status = new Element();
  const decodes = [];
  let screen = new Element(), focused = '';
  screen.replaceWith = next => {screen=next;};
  document.querySelector = () => grid;
  document.getElementById = () => modal;
  document.dispatchEvent = () => {};
  modal.querySelector = s => s === 'img' ? screen : s === '.status' ? status : close;
  modal.showModal = () => {modal.open = true;};
  modal.close = () => { modal.open=false; modal.emit('close'); };
  class Picture extends Element {
    decode() {return new Promise((resolve,reject) => decodes.push({resolve,reject}));}
    replaceWith(next) {screen=next;}
  }
  run('gallery', {Image: Picture, Event: class {}});
  const click = (id, ctrlKey=false) => {
    const link = {href:id, focus(){focused=id;}, querySelector(){return {alt:id, currentSrc:id+'-thumb'};}};
    return grid.emit('click', {button:0, ctrlKey, target:{closest:()=>link},preventDefault(){}});
  };
  await click('a',true);
  assert.equal(decodes.length,0);
  const a=click('a');
  assert.equal(screen.src,'a-thumb');
  close.emit('click');
  assert.equal(focused,'a');
  const b=click('b');
  decodes[1].resolve(); await b;
  decodes[0].resolve(); await a;
  assert.equal(screen.src,'b');
  modal.emit('click',{target:modal});
  assert.ok(!root.classList.contains('viewing'));
  const c=click('c');
  decodes[2].reject(); await c;
  assert.equal(screen.src,'c-thumb');
  assert.ok(status.textContent);
});

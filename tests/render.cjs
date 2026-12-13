// Optional browser regression suite for the actual static pages, without a deployment.
// Prerequisite: playwright-core and Chrome, or Playwright's WebKit build.
const { chromium, webkit } = require('playwright-core');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const port = 8765;
const url = 'http://127.0.0.1:' + port;
const serve = spawn('python3', ['-u','-m','http.server',String(port),'--bind','127.0.0.1'], {
  cwd:root, stdio:['ignore','pipe','ignore']
});
const ready = new Promise((resolve,reject) => {
  serve.stdout.once('data', resolve);
  serve.once('exit', code => reject(new Error('HTTP server exited with ' + code)));
  serve.once('error',reject);
});
const snapshot = async (page, name) => {
  if (!process.env.SNAPSHOTS) return;
  fs.mkdirSync(process.env.SNAPSHOTS, {recursive:true});
  await page.screenshot({ path:path.join(process.env.SNAPSHOTS,name+'.png'),fullPage:true });
};
const allReady = async page => {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.evaluate(() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
};
async function check(browser,width,height,scale) {
  const context = await browser.newContext({
    viewport:{width,height}, deviceScaleFactor:scale, hasTouch:scale>1
  });
  const page = await context.newPage();
  const errors=[], full=[];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', resp => {
    if(resp.status() >= 400) errors.push(resp.url()+' '+resp.status());
  });
  page.on('request', req => {
    if (req.url().includes('-full.webp')) full.push(req.url());
    if (!req.url().startsWith(url+'/') && !req.url().startsWith('data:')) errors.push(req.url());
  });
  // One cold phone-sized load per route, leaving the regular matrix unthrottled.
  if (width === 430 && browser.browserType().name() === 'chromium') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', {cacheDisabled:true});
    await cdp.send('Network.emulateNetworkConditions', {
      offline:false, latency:80, downloadThroughput:1250000, uploadThroughput:250000
    });
    for (const file of ['index.html','aboutme.html']) {
      await page.goto(url+'/'+file);
      const result = await page.evaluate(async () => {
        const visible = [...document.images].filter(img => img.getBoundingClientRect().top < innerHeight
          && img.getBoundingClientRect().height > 0);
        await Promise.all([document.fonts.ready,...visible.map(img=>img.decode())]);
        await new Promise(done => requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
        return {
          visible:visible.length,
          fcpMs:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
          loadMs:performance.getEntriesByType('navigation')[0].loadEventEnd,
          readyMs:Math.round(performance.now())
        };
      });
      console.log('Limited network',file,JSON.stringify(result));
    }
    assert.equal(full.length,0);
    await cdp.detach();
  }
  await page.goto(url+'/index.html');
  await allReady(page);
  const layout = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const left = box('#my-address'), right = box('.intro-text');
    const last = box('.main-text-section p:last-of-type');
    return {
      width:document.documentElement.scrollWidth,
      overlap:left.right > right.left && left.bottom > right.top && left.top < right.bottom,
      cutOff:last.bottom > box('.main-text-section').bottom + 1,
      navWidth:box('nav .logo').width,
      navClipped:box('.nav-right').right > innerWidth+1 || box('.nav-left').left < 0,
      headingHeight:box('h1').height,
      fonts:Array.from(document.fonts,f=>f.status),
      sheep:document.querySelector('.sheep-icon img').naturalWidth,
      timings:performance.getEntriesByType('paint').map(x=>[x.name,Math.round(x.startTime)])
    };
  });
  console.log(width, height, scale, layout);
  assert.ok(layout.width <= width && !layout.overlap && !layout.cutOff && !layout.navClipped);
  assert.ok(layout.fonts.length >= 2 && layout.fonts.every(s=>s==='loaded'));
  assert.ok(layout.sheep > 0);
  if (width >= 1200) {
    assert.ok(Math.abs(layout.navWidth-224.89)<2);
    assert.equal(layout.headingHeight,192);
  }
  await snapshot(page,'home-'+width);
  if (scale===1) {
    await page.locator('.sheep-icon').hover();
    const motion=await page.locator('.sheep-icon').evaluate(i=>getComputedStyle(i).animationName);
    assert.equal(motion,'rotate');
    await page.locator('nav .logo').hover();
    if (await page.evaluate(()=>matchMedia('(any-hover:hover) and (any-pointer:fine)').matches)) {
      await page.waitForSelector('.curzr-arrow-pointer.invert:visible');
    }
  }
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await page.waitForSelector('#backToTop.show');
  await page.locator('.me-image').evaluate(img=>img.decode());
  await page.locator('#backToTop').click();
  await page.waitForFunction(()=>scrollY===0);
  await page.locator('nav .logo').click();
  await page.waitForURL('**/aboutme.html');
  await allReady(page);
  assert.equal(await page.locator('.gallery-grid img').count(),12);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(full.length,0);
  for (const card of await page.locator('.gallery-grid img').all()) {
    await card.scrollIntoViewIfNeeded();
    await card.evaluate(img=>img.decode());
  }
  assert.equal(full.length,0);
  await snapshot(page,'gallery-'+width);
  const first = page.locator('.gallery-grid a').first();
  await first.click();
  await page.waitForSelector('dialog[open] img[src$="01-full.webp"]');
  assert.equal(full.length,1);
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog',{state:'hidden'});
  await page.waitForFunction(()=>document.activeElement===document.querySelector('.gallery-grid a'));
  await first.press('Enter');
  await page.locator('dialog .close').click();
  await page.waitForSelector('dialog',{state:'hidden'});
  await page.locator('.gallery-grid a').last().click();
  await page.waitForSelector('dialog[open] img[src$="12-full.webp"]');
  await page.mouse.click(2,2);
  await page.waitForSelector('dialog',{state:'hidden'});
  assert.deepEqual(errors,[]);
  await context.close();
}
(async()=>{
  await ready;
  const browser = process.env.ENGINE === 'webkit' ? await webkit.launch() :
    await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
  try {
    for(const viewport of [[1363,936,1],[1920,1080,1],[1024,768,1],[768,1024,2],[430,932,3],[390,844,3],[320,568,2]]) {
      await check(browser,...viewport);
    }
  } finally {
    await browser.close();
  }
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>serve.kill());

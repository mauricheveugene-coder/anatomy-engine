const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

const url = process.env.ANATOMY_TEST_URL || 'http://127.0.0.1:8000';
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));

async function check(browser, name) {
  const page = await browser.newPage({
    viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      // Observe the actual overlay draw calls without changing hit testing or pose.
      const proto = CanvasRenderingContext2D.prototype;
      window.ikMarks = [];
      const original = Object.fromEntries(['clearRect','beginPath','arc','fill','stroke'].map(key => [key, proto[key]]));
      let arc;
      proto.clearRect = function (...args) {
        if (this.canvas.id === 'r') window.ikMarks = [];
        return original.clearRect.apply(this, args);
      };
      proto.beginPath = function (...args) {
        if (this.canvas.id === 'r') arc = null;
        return original.beginPath.apply(this, args);
      };
      proto.arc = function (x, y, radius, start, end, ...rest) {
        if (this.canvas.id === 'r' && start === 0 && end === 2 * Math.PI) arc = { x, y, radius };
        return original.arc.call(this, x, y, radius, start, end, ...rest);
      };
      for (const style of ['stroke','fill']) proto[style] = function (...args) {
        if (this.canvas.id === 'r' && arc && !arc.style) {
          window.ikMarks.push(Object.assign(arc, { style, color: this[style + 'Style'] }));
          if (style === 'fill') window.ikDrawnJawAngle = window.anatomyJaw().angle;
        }
        return original[style].apply(this, args);
      };
    });
    await page.goto(url + '/index.html', { timeout: 120000 });
    await page.waitForFunction(() => window.anatomyDental?.().vertices > 0);
    await page.evaluate(() => document.getElementById('zoom').click());
    await page.waitForFunction(() => window.ikMarks.length === 12);
    const snapshot = () => page.evaluate(() => {
      const canvas = document.getElementById('c'), rect = canvas.getBoundingClientRect();
      return {
        marks: window.ikMarks.map(p => ({ ...p, x: p.x + rect.x, y: p.y + rect.y })),
        canvas: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        jaw: window.anatomyJaw(), teeth: window.anatomyDental().teeth
      };
    });
    await page.evaluate(() => {
      const canvas = document.getElementById('c');
      window.ikCaptureEvents = [];
      for (const type of ['gotpointercapture', 'lostpointercapture', 'pointercancel']) {
        canvas.addEventListener(type, event => window.ikCaptureEvents.push(event.type));
      }
    });
    const rest = await snapshot();
    const dot = rest.marks.find(mark => mark.style === 'fill');
    const rings = rest.marks.filter(mark => mark.style === 'stroke');
    assert.equal(rings.length, 11);
    assert.equal(rings.filter(mark => Math.abs(mark.radius - 26.4) < 1e-8).length, 8);
    assert.equal(rings.filter(mark => mark.radius === 30).length, 3);
    assert.equal(await page.locator('#opacityTrack').getAttribute('aria-valuenow'), '6');
    assert.equal(dot.radius, 3);

    const cdp = name === 'chromium' ? await page.context().newCDPSession(page) : null;
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const point = (x, y, id = 1) => ({ x, y, id });
    async function drag(x, y, dy, finish, secondTouch = false) {
      if (cdp) {
        await touch('touchStart', [point(x, y)]);
        if (secondTouch) await touch('touchStart', [point(x, y), point(x + 65, y + 40, 2)]);
        await touch('touchMove', secondTouch ? [point(x, y + dy), point(x + 100, y + 65, 2)] : [point(x, y + dy)]);
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + dy, { steps: 4 });
      }
      await page.waitForFunction(finish);
      if (cdp) await touch('touchEnd', []);
      else await page.mouse.up();
    }

    // Chromium uses actual touch input outside the small dot target and a second finger.
    await drag(dot.x + (cdp ? 16 : 0), dot.y + (cdp ? 16 : 0), 55,
      () => window.ikDrawnJawAngle === 30, !!cdp);
    await page.waitForFunction(before => window.anatomyDental().teeth.filter(t => t.parent === 102).every(t =>
      Math.hypot(...t.center.map((v, k) => v - before.find(p => p.id === t.id).center[k])) > 1), rest.teeth);
    await page.waitForFunction(() => window.ikCaptureEvents.includes('lostpointercapture'));
    assert((await page.evaluate(() => window.ikCaptureEvents)).includes('gotpointercapture'));
    const open = await snapshot();
    const openDot = open.marks.find(mark => mark.style === 'fill');
    assert(openDot.y > dot.y + 3);
    assert.equal(open.jaw.angle, 30);
    assert.deepEqual(open.jaw.command.shift, [0, -11, -5]);
    assert(open.jaw.condyles.every(c => distance(c.delta, open.jaw.command.shift) < 0.02));
    const lower = open.teeth.filter(t => t.parent === 102), upper = open.teeth.filter(t => t.parent !== 102);
    assert.equal(lower.length, 14);
    assert.equal(upper.length, 14);
    assert(upper.every(t => distance(t.center, rest.teeth.find(p => p.id === t.id).center) < 0.01));
    assert(lower.every(t => distance(t.center, rest.teeth.find(p => p.id === t.id).center) > 1));
    const beforeIncisor = rest.teeth.filter(t => t.parent === 102).sort((a, b) => a.center[1] - b.center[1])[0];
    const incisor = lower.find(t => t.id === beforeIncisor.id);
    const rotationDisplacement = incisor.center.map((v, k) => v - beforeIncisor.center[k] - open.jaw.condyles[0].delta[k]);
    assert(Math.hypot(...rotationDisplacement) > 10, 'The lower teeth must rotate as well as translate');
    open.marks.filter(mark => mark.style === 'stroke').forEach((mark, i) => assert(distance([mark.x, mark.y], [rings[i].x, rings[i].y]) < 0.01, 'The camera and rings must stay fixed during a jaw drag'));

    await drag(openDot.x, openDot.y, -55, () => window.ikDrawnJawAngle === 0);
    await page.waitForFunction(before => window.anatomyDental().teeth.every(t =>
      Math.hypot(...t.center.map((v, k) => v - before.find(p => p.id === t.id).center[k])) < 0.01), rest.teeth);
    if (cdp) {
      await touch('touchStart', [point(dot.x, dot.y)]);
      await touch('touchMove', [point(dot.x, dot.y + 16)]);
      await page.waitForFunction(() => window.ikDrawnJawAngle > 0);
      await touch('touchCancel', []);
      await page.waitForFunction(() => window.ikCaptureEvents.includes('pointercancel') &&
        window.ikCaptureEvents.at(-1) === 'lostpointercapture');
      const cancelled = await snapshot();
      const cancelledDot = cancelled.marks.find(mark => mark.style === 'fill');
      await drag(cancelledDot.x, cancelledDot.y, -55, () => window.ikDrawnJawAngle === 0);
      const { left, top, width, height } = rest.canvas;
      const centerX = left + width / 2, centerY = top + height * .48;
      const spread = width * .36;
      await touch('touchStart', [point(centerX - spread, centerY), point(centerX + spread, centerY, 2)]);
      await touch('touchMove', [point(centerX - spread * .65, centerY), point(centerX + spread * .65, centerY, 2)]);
      await touch('touchEnd', []);
    } else {
      await page.evaluate(() => {
        const canvas = document.getElementById('c'), rect = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 215, cancelable: true, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 }));
      });
    }
    await page.waitForFunction(before => {
      const marks = window.ikMarks, p = marks.at(-1), head = marks[8];
      return p && head && Math.hypot(p.x - head.x, p.y - head.y) < before * .8;
    }, distance([dot.x, dot.y], [rings[8].x, rings[8].y]));
    const zoomed = await snapshot();
    const zoomDot = zoomed.marks.find(mark => mark.style === 'fill'), head = zoomed.marks[8];
    const overlap = { x: zoomDot.x + (head.x - zoomDot.x) * .3, y: zoomDot.y + (head.y - zoomDot.y) * .3 };
    assert(distance([overlap.x, overlap.y], [head.x, head.y]) < head.radius + 9, 'Jaw and head targets must overlap in this fixture');
    assert(distance([overlap.x, overlap.y], [zoomDot.x, zoomDot.y]) <= (cdp ? 22 : 12));
    await drag(overlap.x, overlap.y, 20, () => window.anatomyJaw().angle > 5);
    const overlapOpen = await snapshot();
    assert(distance([head.x, head.y], [overlapOpen.marks[8].x, overlapOpen.marks[8].y]) < .01);

    // Holding jaw angle constant, moving the head changes the condyle reference and dot.
    await page.locator('#joint').selectOption('12');
    await page.locator('#bend').fill('20');
    await page.waitForFunction(before => {
      const current = window.ikMarks.find(mark => mark.style === 'fill'), rect = document.getElementById('c').getBoundingClientRect();
      return window.anatomyJointSpec()[12].m[0].value === 20 && current &&
        Math.hypot(current.x + rect.x - before.x, current.y + rect.y - before.y) > 1;
    }, overlapOpen.marks.at(-1));
    const tilted = await snapshot();
    assert.equal(tilted.jaw.angle, overlapOpen.jaw.angle);
    assert(distance(tilted.jaw.condyles[0].reference, overlapOpen.jaw.condyles[0].reference) > 1);
    const tiltedDot = tilted.marks.find(mark => mark.style === 'fill');
    assert(distance([tiltedDot.x, tiltedDot.y], [overlapOpen.marks.at(-1).x, overlapOpen.marks.at(-1).y]) > 1);

    await page.evaluate(() => document.getElementById('resetView').click());
    await page.waitForFunction(() => window.anatomyJaw().angle === 0 && window.anatomyJointSpec()[12].m[0].value === 0);
    await page.waitForFunction(before => window.anatomyDental().teeth.every(t =>
      Math.hypot(...t.center.map((v, k) => v - before.find(p => p.id === t.id).center[k])) < 0.01), rest.teeth);
    await page.evaluate(() => document.getElementById('opacityTrack').dispatchEvent(new KeyboardEvent('keydown', { key: 'End' })));
    await page.waitForFunction(before => document.getElementById('opacityTrack').getAttribute('aria-valuenow') === '100' &&
      window.ikMarks.some(mark => mark.style === 'fill' && mark.color !== before), dot.color);
    const beforeTwist = await snapshot();
    const headRing = beforeTwist.marks[8];
    await drag(headRing.x + headRing.radius, headRing.y, 12, () => Math.abs(window.anatomyJointSpec()[12].m[2].value) > 5);
    const twisted = await snapshot();
    assert.equal(twisted.jaw.angle, 0);
    assert(distance([twisted.marks[9].x, twisted.marks[9].y], [beforeTwist.marks[9].x, beforeTwist.marks[9].y]) < .01);
    assert.deepEqual(errors, []);
    console.log(name + ' PASS IK ' + JSON.stringify({
      input: cdp ? 'CDP touch, including a second finger' : 'native mouse in mobile viewport',
      rings: rings.length, dot: 1, jawAngle: open.jaw.angle, condyleShiftMm: open.jaw.command.shift,
      lowerTeethMoved: 14, upperTeethFixed: 14, overlap: true, reset: true, headRingTwist: true
    }));
  } finally {
    await page.close();
  }
}

if (require.main === module) {
  (async () => {
    for (const [name, type] of Object.entries({ chromium, webkit })) {
      if (process.env.ANATOMY_BROWSER && name !== process.env.ANATOMY_BROWSER) continue;
      const browser = await type.launch(name === 'chromium' ? {
        args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      } : {});
      try { await check(browser, name); }
      finally { await browser.close(); }
    }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = check;

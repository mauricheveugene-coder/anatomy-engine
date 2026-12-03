const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

const timeout = 4000;
const overviewBand = 'thorax:right:R12-RAD';

async function run(browser, name, baseURL = 'http://127.0.0.1:8000') {
  const page = await browser.newPage({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 3,
    hasTouch: true,
    serviceWorkers: 'block'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      const NativeWorker = window.Worker;
      window.heldLigamentJob = { submitted: false, terminated: false };
      window.Worker = class extends NativeWorker {
        constructor(url, options) {
          super(url, options);
          this.ligamentWorker = new URL(url, location.href).pathname.endsWith('/ligament-contact-worker.js');
        }
        postMessage(message, ...args) {
          if (this.ligamentWorker && !window.heldLigamentJob.submitted && message.kind === 'geometry') {
            this.holding = true;
            window.heldLigamentJob.submitted = true;
            return;
          }
          super.postMessage(message, ...args);
        }
        terminate() {
          if (this.holding) window.heldLigamentJob.terminated = true;
          super.terminate();
        }
      };
    });
    // Isolate filter recovery from background regional SDF downloads.
    await page.route('**/sdf-regions/manifest.json', route => route.abort());
    await page.goto(baseURL + '/index.html?ligamentGeometryWorker=3', { timeout: 120000 });
    await page.waitForFunction(() => document.getElementById('filterList-ligament').querySelector('input'));
    await page.locator('#filterList-ligament input[value="knee:left:ACL"]').evaluate(input => input.click());
    await page.waitForFunction(() => window.heldLigamentJob.submitted && window.anatomyLigamentWorker().active);
    await page.evaluate(key => {
      window.filterSwitchStarted = performance.now();
      const list = document.getElementById('filterList-ligament');
      list.querySelector('input[value="' + key + '"]').click();
      list.querySelector('input[value="knee:left:ACL"]').click();
    }, overviewBand);

    let settled = null;
    try {
      const handle = await page.waitForFunction(() => {
        const perf = window.anatomyLigamentPerformance();
        return perf.pending === 0 && perf.readyTriangles === 260 &&
          performance.now() - window.filterSwitchStarted;
      }, null, { timeout });
      settled = await handle.jsonValue();
    } finally {
      const stats = await page.evaluate(() => ({
        heldWorkerTerminated: window.heldLigamentJob.terminated,
        queue: window.anatomyLigamentWorker(),
        overview: window.anatomyLigamentPerformance()
      }));
      console.log(name + ' FILTER_RECOVERY ' + JSON.stringify({
        settledMs: settled, cutoffMs: timeout, terminated: stats.heldWorkerTerminated,
        active: stats.queue.activeJobs, canceled: stats.queue.filterCancellations,
        pending: stats.overview.pending
      }));
      if (settled !== null) {
        assert(stats.heldWorkerTerminated);
        assert.equal(stats.queue.filterCancellations, 1);
        assert.equal(stats.queue.activeJobs, 0);
        assert.equal(stats.overview.residentFibreVertices, 0);
        assert.equal(stats.overview.fibreVertices, 780);
      }
    }

    await page.evaluate(() => {
      const canvas = document.getElementById('c'), rect = canvas.getBoundingClientRect();
      document.getElementById('zoom').click();
      canvas.dispatchEvent(new WheelEvent('wheel', {
        deltaY: -1200, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2, cancelable: true
      }));
    });
    await page.waitForFunction(() => window.anatomyLigamentPerformance().residentFibreVertices === 780);
    const audit = await page.evaluate(() => ({
      fibreVertices: window.anatomyLigamentPerformance().residentFibreVertices,
      triangles: window.anatomyLigamentPerformance().readyTriangles,
      webglError: document.getElementById('c').getContext('webgl').getError()
    }));
    assert.deepEqual(audit, { fibreVertices: 780, triangles: 260, webglError: 0 });
    assert.deepEqual(errors, []);
    console.log(name + ' FIBRE_DETAIL ' + JSON.stringify(audit));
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
      try {
        await run(browser, name, process.env.ANATOMY_TEST_URL);
      } finally {
        await browser.close();
      }
    }
  })().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
module.exports = run;

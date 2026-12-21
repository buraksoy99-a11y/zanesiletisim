// Renders the still images shown before the 3D phone loads, and instead of it where WebGL is unavailable.
// Run after changing src/stage: node posters.cjs
const {chromium} = require('playwright');
const esbuild = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const js = (await esbuild.build({absWorkingDir:__dirname, bundle:true, write:false, format:'iife', logLevel:'error', stdin:{resolveDir:path.join(__dirname, 'src'), contents:`
    import {mount} from './stage/stage.js';
    import {stage} from './stage-state';
    Object.assign(stage, {layer:0, label:'Puanınız?'});
    Promise.all(['Zanes Sans', 'Zanes Sans Wide'].map(name => document.fonts.load('800 80px "' + name + '"', 'ığşİ'))).then(() => mount(document.querySelector('canvas'), stage, () => () => {}, {reduced:true, onReady:() => { document.body.dataset.ready = 1; }}));
  `}})).outputFiles[0].text;
  const font = fs.readFileSync(path.join(__dirname, 'public/assets/zanes-sans.woff2')).toString('base64');
  const size = 1000;
  const chapters = [['hero', 'anasayfa'], ['layers', 'hizmetler'], ['stores', 'magazalar'], ['feedback', 'geribildirim'], ['call', 'iletisim']];
  const browser = await chromium.launch({channel:'chromium', args:['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']});
  const page = await browser.newPage({viewport:{width:1500, height:1300}});
  page.on('pageerror', error => { throw error; });
  await page.setContent(`<style>@font-face{font-family:"Zanes Sans";src:url(data:font/woff2;base64,${font});font-weight:200 900;font-stretch:75% 125%}@font-face{font-family:"Zanes Sans Wide";src:url(data:font/woff2;base64,${font});font-weight:200 900;font-stretch:125%}
    body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}section{height:1300px;display:grid;place-items:center}section div{width:${size}px;height:${size}px}</style>
    <canvas></canvas>${chapters.map(([id, section]) => `<section id="${section}"><div data-slot="${id}"></div></section>`).join('')}`);
  await page.addScriptTag({content:js});
  await page.waitForSelector('body[data-ready]');
  fs.mkdirSync(path.join(__dirname, 'public/poster'), {recursive:true});
  for (const [i, [id]] of chapters.entries()) {
    await page.evaluate(y => scrollTo(0, y), i * 1300);
    await page.waitForTimeout(500);
    const w = id === 'layers' ? 1500 : 1200, h = 1240;
    const png = await page.screenshot({omitBackground:true, clip:{x:750 - w / 2, y:650 - h / 2, width:w, height:h}});
    const webp = await page.evaluate(async ([data, w, h]) => {
      const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = w * .9; canvas.height = h * .9;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', .84).split(',')[1];
    }, [png.toString('base64'), w, h]);
    fs.writeFileSync(path.join(__dirname, `public/poster/${id}.webp`), Buffer.from(webp, 'base64'));
    console.log(id, Math.round(webp.length * .75 / 1024) + ' KB');
  }
  await browser.close();
})();

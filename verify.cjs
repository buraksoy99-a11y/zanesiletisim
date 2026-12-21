const {chromium, webkit} = require('playwright');
const esbuild = require('esbuild');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const output = path.join(__dirname,'artifacts');
fs.mkdirSync(output,{recursive:true});
let base = process.env.BASE_URL;
let localServer;
const plainPosts=[];
const originalMaps = require('./tests/map-links.json');
const report = {design:'tek-telefon',productionBuild:true,engines:[]};

async function startLocalServer() {
  const dist=path.join(__dirname,'dist');
  const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain','.xml':'application/xml'};
  localServer=http.createServer((request,response)=>{
    if(request.method==='POST'){let body='';request.on('data',part=>{body+=part;}).on('end',()=>{plainPosts.push({url:request.url,body});response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});response.end('<h1>Teşekkürler</h1>');});return;}
    const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    const file=path.resolve(dist,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){response.writeHead(404);response.end();return;}
    response.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    fs.createReadStream(file).pipe(response);
  });
  await new Promise((resolve,reject)=>{localServer.once('error',reject);localServer.listen(0,'127.0.0.1',resolve);});
  base=`http://127.0.0.1:${localServer.address().port}/`;
}

async function settle(page) {
  // The menu button appears after native dialog support is detected during hydration.
  await page.waitForSelector('.menu-toggle',{state:'attached'});
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));
  });
}
// Layout checks do not need the 3D module; without it the page keeps its still images.
const withoutStage = page => page.route('**/assets/stage-*.js',route=>route.fulfill({status:200,contentType:'text/javascript',body:'export function mount(){throw new Error("off")}'}));

function watchErrors(page, errors) {
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
}

// The 3D phone draws, follows the page, sleeps when nothing changes, and hands over to stills when WebGL is lost or missing.
async function checkStage(name, browser, errors) {
  // Headless browsers often draw in software, which the page declines on purpose; first check that, then pose as a GPU.
  const soft=await browser.newPage({viewport:{width:1280,height:800}});
  await soft.goto(base);
  await soft.waitForFunction(()=>document.documentElement.dataset.stage,null,{timeout:20000});
  const software=await soft.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2'),info=gl?.getExtension('WEBGL_debug_renderer_info');return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER));});
  if (software) {
    assert.equal(await soft.evaluate(()=>document.documentElement.dataset.stage),'poster','Software rendering keeps the still images');
    assert.equal(await soft.evaluate(()=>performance.getEntriesByType('resource').some(e=>/stage-/.test(e.name))),false,'Three.js is not downloaded for nothing');
    assert.equal(await soft.locator('.finish').isVisible(),false,'Controls of the 3D phone are hidden without it');
  }
  await soft.close();
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  watchErrors(page,errors);
  await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype,read=proto.getParameter,get=HTMLCanvasElement.prototype.getContext;
    proto.getParameter=function(key){return key===this.RENDERER||key===0x9246?'Test GPU':read.call(this,key);};
    HTMLCanvasElement.prototype.getContext=function(type,options){return get.call(this,type,options&&{...options,failIfMajorPerformanceCaveat:false});};
  });
  await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype,draw=proto.drawElements;
    window.draws=0;
    proto.drawElements=function(...args){window.draws++;return draw.apply(this,args);};
  });
  await page.goto(base);
  await page.waitForFunction(()=>document.documentElement.dataset.stage,null,{timeout:20000});
  const mode=await page.evaluate(()=>document.documentElement.dataset.stage);
  // Every machine that runs these checks can draw the phone, except WebKit on Linux without a display server.
  if (name==='chromium'||process.platform==='darwin') assert.equal(mode,'live','The 3D phone must run');
  if (mode==='live') {
    assert.equal(await page.locator('.finish').isVisible(),true);
    const quiet=()=>page.waitForFunction(()=>new Promise(resolve=>{const n=window.draws;setTimeout(()=>resolve(window.draws===n),400);}),null,{timeout:20000});
    await quiet();
    assert.equal(await page.locator('.poster').first().evaluate(e=>getComputedStyle(e).visibility),'hidden');
    for (const id of ['hizmetler','magazalar','geribildirim','iletisim']) {
      const before=await page.evaluate(()=>window.draws);
      await page.evaluate(id=>{document.documentElement.style.scrollBehavior='auto';document.getElementById(id).scrollIntoView();},id);
      await page.waitForFunction(n=>window.draws>n,before);
    }
    await page.evaluate(()=>scrollTo(0,0));
    await page.locator('.swatch-bogaz input').check();
    await page.locator('.flip').click();
    assert.equal(await page.locator('.flip').getAttribute('aria-pressed'),'true');
    await quiet();
    // Turning the phone by hand past a quarter turn brings the front back.
    const box=await page.locator('.slot-hero').boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    for (let i=1;i<=12;i++) { await page.mouse.move(box.x+box.width/2+i*30,box.y+box.height/2); await page.waitForTimeout(25); }
    await page.waitForTimeout(500);
    await page.mouse.up();
    await page.waitForSelector('.flip[aria-pressed="false"]');
    // Choosing less motion while the page is open stops the phone from following the mouse.
    await quiet();
    await page.emulateMedia({reducedMotion:'reduce'});
    await quiet();
    let still=await page.evaluate(()=>window.draws);
    await page.mouse.move(200,300); await page.mouse.move(900,500); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(()=>window.draws),still,'No motion after the visitor asks for less');
    await page.emulateMedia({reducedMotion:'no-preference'});
    // Losing the GPU in the accessories step brings the stills back without stray labels; getting it back restarts the phone.
    await page.locator('.layers h3 button').nth(1).click();
    await page.waitForFunction(()=>+document.querySelector('.tag-kilif').style.opacity===1);
    const lost=await page.locator('.stage').evaluate(c=>{window.loser=c.getContext('webgl2').getExtension('WEBGL_lose_context');window.loser?.loseContext();return !!window.loser;});
    if (lost) {
      await page.waitForSelector('html[data-stage="poster"]');
      assert.equal(await page.locator('.poster').first().evaluate(e=>getComputedStyle(e).visibility),'visible');
      assert.deepEqual(await page.locator('.tag').evaluateAll(es=>es.map(e=>getComputedStyle(e).opacity)),['0','0','0','0'],'Labels leave with the 3D phone');
      await page.waitForTimeout(200);
      await page.evaluate(()=>window.loser.restoreContext());
      await page.waitForSelector('html[data-stage="live"]',{timeout:15000});
    }
  }
  await page.close();
  const plain=await browser.newPage({viewport:{width:390,height:844}});
  plain.on('pageerror',e=>errors.push(e.message));
  await plain.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:get.call(this,type,...args);};});
  await plain.goto(base);
  await plain.waitForSelector('html[data-stage="poster"]');
  assert.ok(await plain.locator('.slot-hero .poster').evaluate(async img=>{await img.decode();return img.naturalWidth>0&&getComputedStyle(img).visibility==='visible';}));
  await plain.close();
  return mode;
}

// Status text for every station at a fixed Istanbul time (UTC+3).
async function statusesAt(browser, utc, errors) {
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage();
  watchErrors(page,errors);
  await withoutStage(page);
  await page.clock.setFixedTime(new Date(utc));
  await page.goto(base);
  await page.waitForFunction(()=>document.querySelector('.status').textContent.trim().length>0);
  const result={
    caption:(await page.locator('.stores-caption').textContent()).trim(),
    stations:Object.fromEntries(await page.locator('.station').evaluateAll(es=>es.map(e=>[e.id.replace('magaza-',''),e.querySelector('.status').textContent.trim()]))),
    closed:await page.locator('.status.is-closed').count(),
  };
  await context.close();
  return result;
}

// The feedback mail function: accepts what the page sends, refuses anything else, mails a readable summary.
async function checkFeedbackFunction() {
  const bundle=async(entry,outfile)=>{await esbuild.build({absWorkingDir:__dirname,entryPoints:[entry],outfile,platform:'node',format:'cjs',bundle:true,logLevel:'silent'});return require(`./${outfile}`);};
  const {onRequestPost}=await bundle('functions/api/geribildirim.js','.build/feedback-function.cjs');
  const mailer=(await bundle('workers/mailer/index.js','.build/feedback-mailer.cjs')).default;
  const sent=[],realError=console.error;
  const env={MAILER:{fetch:async(url,init)=>{sent.push(JSON.parse(init.body));return Response.json({ok:true,id:'m1'});}}};
  const post=(body,{type='application/json',origin='https://zanesiletisim.com',withEnv=env}={})=>onRequestPost({env:withEnv,request:new Request('https://zanesiletisim.com/api/geribildirim',{method:'POST',headers:{'Content-Type':type,Origin:origin},body})});
  console.error=()=>{};
  try {
    let response=await post(JSON.stringify({puan:2,magaza:'akasya',konular:['İşlem hızı'],yorum:' <b>Uzun</b> kuyruk '}));
    assert.equal(response.status,200);
    assert.equal(sent[0].to,'burakaksoy@zanes.com.tr');
    assert.equal(sent[0].from,'geribildirim@zanesiletisim.info');
    assert.equal(sent[0].subject,'Düşük puan: 2/5 Kötü · Akasya AVM');
    assert.match(sent[0].text,/Konular: İşlem hızı\n[^]*Yorum:\n<b>Uzun<\/b> kuyruk\n/);
    assert.ok(sent[0].html.includes('&lt;b&gt;Uzun&lt;/b&gt; kuyruk')&&!sent[0].html.includes('<b>Uzun'),'Comments are escaped in the HTML mail');
    // A visitor without JavaScript posts the plain form and gets a thank-you page.
    response=await post(new URLSearchParams([['puan','5'],['magaza','cevahir'],['konu','Fiyatlar'],['yorum','']]).toString(),{type:'application/x-www-form-urlencoded'});
    assert.equal(response.status,200);
    assert.match(await response.text(),/Teşekkürler/);
    assert.equal(sent[1].subject,'Geribildirim: 5/5 Harika · Cevahir AVM');
    // Refused without mailing: bad rating, unknown store or topic, long comment, broken body, another site; the trap is thanked silently.
    for (const body of [{},{puan:0},{puan:6},{puan:2.5},{puan:3,magaza:'kadikoy'},{puan:3,konular:['Tarife']},{puan:3,yorum:'x'.repeat(601)}]) assert.equal((await post(JSON.stringify(body))).status,400,JSON.stringify(body).slice(0,40));
    assert.equal((await post('{broken')).status,400);
    assert.equal((await post(JSON.stringify({puan:4}),{origin:'https://example.com'})).status,403);
    assert.equal((await post(JSON.stringify({puan:4,website:'http://spam.example'}))).status,200);
    assert.equal(sent.length,2);
    // No mailer bound, or the mailer fails: the visitor gets a retryable error, never a false thank-you.
    assert.equal((await post(JSON.stringify({puan:4}),{withEnv:{}})).status,503);
    assert.equal((await post(JSON.stringify({puan:4}),{withEnv:{MAILER:{fetch:async()=>Response.json({ok:false,code:'E_RATE_LIMIT_EXCEEDED'},{status:500})}}})).status,503);
    // The mailer passes the message to its email binding and reports the service's refusal.
    const handed=[];
    const mailRequest=()=>new Request('https://mailer/',{method:'POST',body:JSON.stringify({...sent[0],extra:'ignored'})});
    response=await mailer.fetch(mailRequest(),{EMAIL:{send:async message=>{handed.push(message);return {messageId:'m2'};}}});
    assert.deepEqual(await response.json(),{ok:true,id:'m2'});
    assert.deepEqual(Object.keys(handed[0]).sort(),['from','html','subject','text','to']);
    response=await mailer.fetch(mailRequest(),{EMAIL:{send:async()=>{throw Object.assign(new Error('not verified'),{code:'E_SENDER_NOT_VERIFIED'});}}});
    assert.equal(response.status,500);
    assert.equal((await response.json()).code,'E_SENDER_NOT_VERIFIED');
    assert.equal((await mailer.fetch(new Request('https://mailer/'),{})).status,405);
    // The mailer's email binding only allows one sender and one recipient; they must be the ones the function uses.
    const [binding]=JSON.parse(fs.readFileSync(path.join(__dirname,'workers/mailer/wrangler.jsonc'),'utf8').replace(/^\s*\/\/.*$/gm,'')).send_email;
    assert.equal(binding.destination_address,sent[0].to,'Mailer recipient and function recipient differ');
    assert.deepEqual(binding.allowed_sender_addresses,[sent[0].from],'Mailer sender and function sender differ');
  } finally {
    console.error=realError;
  }
  report.feedbackFunction={mailed:true,plainForm:true,rejectsInvalid:true,originChecked:true,botTrap:true,failureIs503:true,mailer:true};
}

// Slow or broken connections, short landscape screens and half-finished answers.
async function checkResilience(name, browser, errors) {
  const services=page=>page.locator('.layer-text p').evaluateAll(es=>es.map(e=>{e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return getComputedStyle(e.parentElement).visibility==='visible'&&r.height>20&&r.top>=0&&r.bottom<=innerHeight;}));
  const landscape=async()=>{
    for (const viewport of [{width:844,height:390},{width:667,height:331},{width:932,height:430}]) {
      const page=await browser.newPage({viewport}); watchErrors(page,errors); await withoutStage(page);
      await page.goto(base); await settle(page);
      assert.deepEqual(await services(page),[true,true,true],`${name} ${viewport.width}×${viewport.height}: every service text can be read`);
      await page.locator('.layers h3 button').nth(2).click();
      await page.waitForSelector('.layers li:nth-child(3).is-active');
      await page.close();
    }
  };
  const slow=async()=>{
    // Answers given before the script arrives survive it.
    const page=await browser.newPage({viewport:{width:1280,height:900}}); watchErrors(page,errors); await withoutStage(page);
    let release; const held=new Promise(resolve=>{release=resolve;});
    await page.route('**/assets/app-*.js',async route=>{await held;await route.continue();});
    await page.goto(base,{waitUntil:'commit'}); await page.waitForSelector('.footer');
    await page.locator('.bar').nth(3).click();
    await page.locator('.chip',{hasText:'Akasya'}).click(); await page.locator('.chip',{hasText:'İşlem hızı'}).click(); await page.locator('.chip',{hasText:'Fiyatlar'}).click();
    await page.locator('.fb-form textarea').fill('Yavaş bağlantı');
    release(); await settle(page);
    await page.waitForFunction(()=>document.querySelectorAll('.bar.is-full').length===4);
    assert.deepEqual(await page.locator('.fb-form input:checked').evaluateAll(es=>es.map(e=>e.value)),['4','akasya','İşlem hızı','Fiyatlar']);
    assert.equal(await page.locator('.fb-form textarea').inputValue(),'Yavaş bağlantı');
    await page.close();
  };
  const blocked=async()=>{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/assets/app-*.js',route=>route.abort());
    await page.goto(base); await page.waitForFunction(()=>!document.documentElement.classList.contains('js'));
    assert.deepEqual(await services(page),[true,true,true],`${name}: services stay readable when the script fails`);
    await page.close();
  };
  const late=async()=>{
    // The page gives up on a very late script after six seconds; whoever is writing or reading below must not be moved.
    const page=await browser.newPage({viewport:{width:390,height:844}}); watchErrors(page,errors); await withoutStage(page);
    let release; const held=new Promise(resolve=>{release=resolve;});
    await page.route('**/assets/app-*.js',async route=>{await held;await route.continue();});
    await page.goto(base,{waitUntil:'commit'}); await page.waitForSelector('.footer');
    const field=page.locator('.fb-form textarea'); await field.fill('Geç gelen betik');
    await field.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    const top=()=>field.evaluate(e=>e.getBoundingClientRect().top), before=await top();
    await page.waitForFunction(()=>!document.documentElement.classList.contains('js')); await page.waitForTimeout(200);
    assert.ok(Math.abs(await top()-before)<2,`${name}: the field being written in moved from ${before} to ${await top()}`);
    release(); await settle(page);
    assert.equal(await field.inputValue(),'Geç gelen betik');
    await page.close();
  };
  const turning=async()=>{
    // Turning the phone keeps the service that was being read, in both directions.
    for (const i of [0,1,2]) {
      const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}); watchErrors(page,errors); await withoutStage(page);
      await page.goto(base); await settle(page);
      await page.locator('.layers h3 button').nth(i).evaluate(e=>e.click());
      await page.waitForSelector(`.layers li:nth-child(${i+1}).is-active`);
      await page.waitForFunction(()=>Math.abs(document.querySelector('.layers-view').getBoundingClientRect().top)<2);
      // The page hears about the scroll one frame later.
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      for (const [width,height] of [[844,390],[390,844],[768,1024],[1024,768]]) {
        await page.setViewportSize({width,height});
        const look=()=>page.locator('.layers li').nth(i).evaluate(li=>{const r=li.getBoundingClientRect();return {active:li.className,inside:r.top>=0&&r.bottom<=innerHeight,text:getComputedStyle(li.querySelector('.layer-text')).visibility};});
        const right={active:'is-active',inside:true,text:'visible'}, until=Date.now()+5000;
        // Text and layout settle within half a second; a busy machine may need longer. It then has to stay there.
        let seen=await look();
        while (JSON.stringify(seen)!==JSON.stringify(right)&&Date.now()<until) { await page.waitForTimeout(100); seen=await look(); }
        await page.waitForTimeout(300); seen=await look();
        assert.deepEqual(seen,right,`${name}: service ${i+1} is lost after turning to ${width}×${height}`);
      }
      await page.close();
    }
  };
  const sending=async()=>{
    // Answers are frozen while they are being sent, a double click sends once, and only the mail function's own answer counts.
    const page=await browser.newPage({viewport:{width:1280,height:900}}); page.on('pageerror',e=>errors.push(e.message)); await withoutStage(page);
    let release; const posts=[]; let reply={status:200,contentType:'text/html',body:'<p>ok</p>'};
    await page.route('**/api/geribildirim',async route=>{posts.push(route.request().postDataJSON());await new Promise(resolve=>{release=resolve;});await route.fulfill(reply);});
    await page.goto(base); await settle(page);
    await page.locator('.bar').nth(4).click(); await page.locator('.chip',{hasText:'Akasya'}).click();
    await page.locator('.fb-send').click(); await page.waitForSelector('.fb-send[aria-busy="true"]');
    await page.locator('.bar').nth(0).click(); await page.waitForTimeout(100); assert.equal(await page.locator('.bar.is-full').count(),5,'Hovering does not repaint a rating that is being sent');
    await page.locator('.chip',{hasText:'Cevahir'}).click(); await page.locator('.fb-send').click();
    assert.deepEqual(await page.locator('.fb-form input:checked').evaluateAll(es=>es.map(e=>e.value)),['5','akasya']);
    release(); await page.waitForSelector('.fb-form > .fb-alert');
    assert.equal(posts.length,1,'One click, one message');
    for (const body of ['{"ok":false}','{"ok":"true"}']) {
      reply={status:200,contentType:'application/json',body}; const before=posts.length;
      await page.locator('.fb-send').click(); await page.waitForSelector('.fb-send[aria-busy="true"]'); await page.waitForTimeout(100); release();
      await page.waitForSelector('.fb-form > .fb-alert'); assert.equal(posts.length,before+1);
      assert.equal(await page.locator('.fb-done').count(),0,`${body} is not a success`);
    }
    reply={status:200,contentType:'application/json',body:'{"ok":true}'};
    await page.locator('.fb-send').dblclick(); await page.waitForSelector('.fb-send[aria-busy="true"]'); await page.waitForTimeout(100); release();
    await page.waitForSelector('.fb-done');
    assert.equal(posts.length,4); assert.equal(await page.locator('.delivery-store').textContent(),'Akasya');
    await page.close();
  };
  const plainForm=async()=>{
    // Without JavaScript the browser itself posts the form. Only against the local server: a live address would send a real mail.
    if(!localServer) return;
    const page=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
    await page.goto(base); await page.locator('.bar').nth(1).click(); await page.locator('.chip',{hasText:'Cevahir'}).click(); await page.locator('.fb-form textarea').fill(name); await page.locator('.fb-send').click();
    await page.waitForSelector('text=Teşekkürler');
    const sent=plainPosts.map(post=>[post.url,...['puan','magaza','yorum'].map(key=>new URLSearchParams(post.body).get(key))]).filter(post=>post[3]===name);
    assert.deepEqual(sent,[['/api/geribildirim','2','cevahir',name]]);
    await page.close();
  };
  const location=async()=>{
    // The location answer never slides the copy under the giant words.
    for (const [width,height] of [[1280,640],[1280,720],[1024,640],[1024,768],[1366,680],[1920,1080]]) {
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}); watchErrors(page,errors); await withoutStage(page);
      await page.addInitScript(()=>{navigator.geolocation.getCurrentPosition=(_,reject)=>reject({code:1});});
      await page.goto(base); await settle(page);
      await page.locator('.hero .btn-white').click(); await page.waitForSelector('.hero .geo-message a');
      const gap=await page.evaluate(()=>{const size=parseFloat(getComputedStyle(document.querySelector('h1')).fontSize),bottom=Math.max(...[...document.querySelectorAll('h1 .line > span')].map(e=>{const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();return b.top+b.height/2+size*.52;}));return document.querySelector('.partner').getBoundingClientRect().top-bottom;});
      assert.ok(gap>=6,`${name} ${width}×${height}: location message pushes the copy into the title (${gap})`);
      await page.close();
    }
  };
  const menu=async()=>{
    // The page holds still behind the open menu, and the menu's own focus ring can be seen.
    const page=await browser.newPage({viewport:{width:390,height:844}}); watchErrors(page,errors); await withoutStage(page);
    await page.goto(base); await settle(page);
    await page.evaluate(()=>scrollTo({top:900,behavior:'instant'})); await page.waitForSelector('.header[data-at="away"]');
    await page.evaluate(()=>scrollTo({top:700,behavior:'instant'})); await page.waitForSelector('.header[data-at="back"]');
    await page.waitForTimeout(350);
    await page.locator('.menu-toggle').click(); await page.keyboard.press('Shift'); await page.locator('.menu-close').focus();
    assert.equal(await page.locator('.menu-close').evaluate(e=>getComputedStyle(e).outlineColor),'rgb(255, 255, 255)');
    const before=await page.evaluate(()=>scrollY);
    await page.mouse.move(200,400); await page.mouse.wheel(0,440); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(()=>scrollY),before,'The page does not scroll behind the menu');
    await page.keyboard.press('Escape'); await page.waitForSelector('.menu-toggle[aria-expanded="false"]');
    assert.equal(await page.evaluate(()=>document.activeElement.className),'menu-toggle');
    assert.equal(await page.locator('.menu a[href="#iletisim"]').isVisible(),false,'A closed menu is out of reach');
    await page.close();
  };
  const noFont=async()=>{
    for (const width of [390,1280]) {
      const page=await browser.newPage({viewport:{width,height:844}}); await withoutStage(page);
      await page.route('**/*.woff2',route=>route.abort());
      await page.goto(base); await page.waitForSelector('.menu-toggle',{state:'attached'});
      const r=await page.locator('.big-phone').evaluate(e=>{const g=document.createRange();g.selectNodeContents(e);const b=g.getBoundingClientRect();return [b.left,innerWidth-b.right];});
      assert.ok(r.every(v=>v>=0),`${name} ${width}: the phone number fits without the web font (${r})`);
      await page.close();
    }
  };
  await Promise.all([landscape(),slow(),late(),turning(),blocked(),sending(),plainForm(),location(),menu(),noFont()]);
}

async function checkEngine(name, engine) {
  const browser=await engine.launch({headless:true});
  const errors=[];
  const result={engine:name,widths:[]};

  // Crawlers and visitors without JavaScript get every store, hours and contact link.
  const staticPage=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
  await staticPage.goto(base);
  assert.equal(await staticPage.locator('.station').count(),6);
  assert.deepEqual(await staticPage.locator('.station .hours').allTextContents(),['10:00 – 22:00','10:00 – 22:00','09:00 – 21:00','10:00 – 22:00','10:00 – 22:00','09:00 – 21:00']);
  assert.ok(await staticPage.locator('a[href="tel:+905453636464"]').count()>=3);
  assert.equal(await staticPage.locator('a[href="mailto:info@zanes.com.tr"]').count(),1);
  assert.equal((await staticPage.locator('.big-phone').innerText()).trim(),'0545 363 64 64');
  for (const text of await staticPage.locator('.layer-text').all()) assert.equal(await text.isVisible(),true,'Service texts are readable without JavaScript');
  assert.equal(await staticPage.locator('link[rel="canonical"]').getAttribute('href'),'https://zanesiletisim.com/');
  assert.equal(await staticPage.locator('meta[name="robots"]').getAttribute('content'),'index, follow');
  assert.equal(await staticPage.locator('script[type="application/ld+json"]').evaluate(e=>JSON.parse(e.textContent).telephone),'+905453636464');
  assert.equal(await staticPage.locator('.fb-form input[name="puan"]').count(),5,'The feedback form must work as a plain form');
  assert.equal(await staticPage.locator('.fb-form input[name="magaza"]').count(),6);
  assert.equal(await staticPage.locator('.fb-form').getAttribute('action'),'/api/geribildirim');
  await staticPage.close();
  result.withoutJavaScript=true;

  // The CI machine draws the 3D phone on its processor, so there it gets the machine to itself first.
  const stageMode=checkStage(name,browser,errors); stageMode.catch(()=>{});
  if (process.env.CI) await stageMode;
  // These run beside the checks below; a failure in either must reach the end of this function.
  const beside=Promise.all([stageMode,checkResilience(name,browser,errors)]); beside.catch(()=>{});

  // Geometry matrix: no overflow, clipped text or overlapping controls, on tall and short screens.
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  watchErrors(page,errors);
  await withoutStage(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(base);
  await settle(page);
  for (const [width,height] of [[320,640],[360,740],[375,667],[390,844],[430,932],[540,900],[600,960],[760,1000],[761,1000],[768,1024],[900,800],[960,700],[961,700],[1024,768],[901,640],[1024,640],[1180,820],[1181,820],[1259,640],[1260,640],[1280,720],[1366,680],[1440,900],[1920,1080],[2560,1300],[844,390],[932,430]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const g=await page.evaluate(()=>{
      const box=e=>e.getBoundingClientRect(),text=e=>`${e.className||e.tagName}: ${e.textContent.trim().slice(0,30)}`;
      const hit=(a,b)=>a.width&&b.width&&a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
      const shown=[...document.querySelectorAll('h1 .line > span,h2,h3,h4,p,address,a,button,legend,.chip-face,.rate-label')].filter(e=>box(e).width>0&&!e.closest('.sr-only,.skip,.tag,dialog,[aria-hidden]'));
      const clipped=shown.filter(e=>box(e).left<-.5||box(e).right>innerWidth+.5||(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')).map(text);
      const pairs=list=>{const found=[];const all=list.map(s=>document.querySelector(s)).filter(Boolean);all.forEach((a,i)=>all.slice(i+1).forEach(b=>{if(hit(box(a),box(b)))found.push(`${text(a)} × ${text(b)}`);}));return found;};
      const range=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect();};
      // Ink, not line boxes: the giant words are allowed to be tight, never to touch the copy below.
      const words=[...document.querySelectorAll('h1 .line > span')].map(range),size=parseFloat(getComputedStyle(document.querySelector('h1')).fontSize);
      const inkBottom=Math.max(...words.map(r=>r.top+r.height/2+size*.52));
      const row=[...document.querySelectorAll('.station')].filter(li=>{const d=box(li.querySelector('.directions'));return ['h4','.store-meta','address'].some(s=>hit(d,box(li.querySelector(s))));}).map(li=>li.id);
      const view=box(document.querySelector('.layers-view')),copy=box(document.querySelector('.layers-copy'));
      return {width:innerWidth,scroll:document.documentElement.scrollWidth,clipped,row,
        header:pairs(['.brand','.nav','.nav-phone','.menu-toggle']),hero:pairs(['.hero-copy','.finish']),
        heroCopy:box(document.querySelector('.partner')).top-inkBottom,finish:box(document.querySelector('.finish')).top-inkBottom,
        services:Math.min(copy.top-view.top,view.bottom-copy.bottom),
        anchors:[...document.querySelectorAll('a[href^="#"]')].filter(a=>a.hash&&!document.getElementById(a.hash.slice(1))).map(a=>a.hash)};
    });
    const at=`${name} ${width}×${height}`;
    assert.equal(g.scroll,g.width,`${at} document overflow`);
    assert.deepEqual(g.clipped,[],`${at} clipping`);
    assert.deepEqual([...g.header,...g.hero,...g.row,...g.anchors],[],`${at} collisions`);
    assert.ok(g.heroCopy>=6&&g.finish>=6,`${at} hero words touch the copy: ${JSON.stringify([g.heroCopy,g.finish])}`);
    assert.ok(g.services>=-1,`${at} services copy leaves its screen by ${g.services}`);
    result.widths.push(width);
  }

  // Content invariants and navigation.
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base);
  await settle(page);
  assert.equal(await page.locator('#root').evaluate(e=>Object.keys(e).some(k=>k.startsWith('__reactContainer'))),true);
  assert.equal(await page.locator('h1').count(),1);
  assert.equal((await page.locator('h1').innerText()).replace(/\s+/g,' ').trim(),'Hep bağlı. Hep yakın.');
  assert.equal(await page.locator('.hero').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(230, 0, 0)');
  assert.equal(await page.locator('svg:not([aria-hidden="true"])').count(),0);
  assert.deepEqual(await page.locator('.poster').evaluateAll(es=>Promise.all(es.map(async e=>{const i=new Image();i.src=e.src;await i.decode();return i.naturalWidth>600;}))),[true,true,true,true,true]);
  assert.equal(await page.locator('.big-phone').getAttribute('href'),'tel:+905453636464');
  assert.deepEqual((await page.locator('.directions').evaluateAll(links=>links.map(a=>a.getAttribute('href')))).sort(),[...originalMaps].sort());
  assert.equal(await page.locator('.hero h1 span span').first().evaluate(e=>getComputedStyle(e).animationName),'none','Reduced motion stops the opening');
  await page.screenshot({path:`${output}/zanes-desktop-${name}.png`});
  const hashes=['#hizmetler','#magazalar','#geribildirim','#iletisim'];
  const top=async p=>{await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForSelector('.header[data-at="top"]');};
  const arrived=(p,hash)=>p.waitForFunction(target=>location.hash===target&&(Math.abs(document.querySelector(target).getBoundingClientRect().top)<3||scrollY+innerHeight>=document.documentElement.scrollHeight-2),hash);
  for (const hash of hashes) { await top(page); await page.locator(`.header > .nav a[href="${hash}"]`).click(); await arrived(page,hash); }
  // Services: scrolling or choosing a title opens exactly one text.
  await page.evaluate(()=>document.querySelector('#hizmetler').scrollIntoView({behavior:'instant'}));
  for (const i of [1,2,0]) {
    await page.locator('.layers h3 button').nth(i).click();
    await page.waitForFunction(i=>[...document.querySelectorAll('.layers li')].every((li,n)=>li.classList.contains('is-active')===(n===i)),i);
    assert.equal(await page.locator('.layer-text:visible').count(),1);
  }
  // Choosing a store turns the phone's button into its directions link.
  await page.locator('#magaza-cevahir').hover();
  await page.waitForSelector('#magaza-cevahir.is-on');
  assert.equal(await page.locator('.screen-link').getAttribute('href'),await page.locator('#magaza-cevahir .directions').getAttribute('href'));
  await page.close();
  result.content=true;

  const denied=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  watchErrors(denied,errors); await withoutStage(denied);
  await denied.addInitScript(()=>{navigator.geolocation.getCurrentPosition=(_,reject)=>reject({code:1});});
  await denied.goto(base); await settle(denied);
  await denied.locator('.hero .btn-white').click();
  await denied.locator('.hero .geo-message a').click();
  await arrived(denied,'#magazalar');
  assert.equal(await denied.locator('.station.is-nearest').count(),0);
  await denied.close();

  // Live status follows Istanbul time, independent of the visitor's clock zone.
  const [midday,evening,night]=await Promise.all(['2026-09-24T11:00:00Z','2026-09-24T18:30:00Z','2026-09-24T21:30:00Z'].map(utc=>statusesAt(browser,utc,errors)));
  assert.match(midday.caption,/saat 14:00\. Altı mağazamızın hepsi şu\san açık\./);
  assert.equal(midday.stations.akasya,'Açık, kapanış 22:00');
  assert.equal(midday.stations.mecidiyekoy,'Açık, kapanış 21:00');
  assert.equal(midday.closed,0);
  assert.match(evening.caption,/saat 21:30\. Altı mağazamızın dördü şu\san açık\./);
  assert.equal(evening.stations.cevahir,'Açık, kapanışa 30 dk');
  assert.equal(evening.stations.bagdat,'Kapalı, açılış 09:00');
  assert.equal(evening.closed,2);
  assert.match(night.caption,/saat 00:30\. Mağazalarımız şu\san kapalı, ilk açılış 09:00\./);
  assert.equal(night.stations.istinyepark,'Kapalı, açılış 10:00');
  assert.equal(night.closed,6);
  result.liveStatus=true;

  for (const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
    // A visitor near Acıbadem gets Akasya highlighted.
    const geoContext=await browser.newContext({viewport,geolocation:{latitude:41.004,longitude:29.06},permissions:['geolocation']});
    const geoPage=await geoContext.newPage();
    watchErrors(geoPage,errors); await withoutStage(geoPage);
    await geoPage.goto(base); await settle(geoPage);
    await geoPage.locator('.hero .btn-white').click();
    await geoPage.waitForSelector('.station.is-nearest.is-on');
    assert.equal(await geoPage.locator('.station.is-nearest').getAttribute('id'),'magaza-akasya');
    assert.match(await geoPage.locator('.hero .geo-message').textContent(),/^Size en yakın mağaza Akasya, yaklaşık [\d,]+ (m|km)\.$/);
    assert.equal(new URL(geoPage.url()).hash,'','The finder must not jump to the list anchor when geolocation works');
    await geoPage.waitForFunction(()=>{const r=document.querySelector('#magaza-akasya').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;});
    await geoContext.close();

    // Feedback: bars follow the rating, a missing rating is explained, and the answers are posted once.
    const fbContext=await browser.newContext({viewport});
    const fbPage=await fbContext.newPage();
    watchErrors(fbPage,errors); await withoutStage(fbPage);
    const posted=[];
    await fbPage.route('**/api/geribildirim',route=>{posted.push(route.request().postDataJSON());route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
    await fbPage.goto(base); await settle(fbPage);
    await fbPage.locator('.fb-send').click();
    await fbPage.waitForSelector('#fb-missing');
    assert.equal(posted.length,0,'Nothing is sent without a rating');
    const full=n=>fbPage.waitForFunction(n=>document.querySelectorAll('.bar.is-full').length===n,n);
    await fbPage.locator('.bar').nth(0).click(); await full(1);
    assert.equal(await fbPage.locator('#fb-missing').count(),0);
    assert.equal(await fbPage.locator('.fb-sorry a').getAttribute('href'),'tel:+905453636464');
    assert.equal((await fbPage.locator('.fb-form legend').nth(2).textContent()).trim(),'Neyi düzeltelim?');
    await fbPage.locator('.bar').nth(4).click(); await full(5);
    assert.equal(await fbPage.locator('.fb-sorry').count(),0);
    await fbPage.locator('.chip',{hasText:'Akasya'}).click();
    await fbPage.locator('.chip',{hasText:'İşlem hızı'}).click();
    await fbPage.locator('.fb-form textarea').fill('  Hattım 10 dakikada taşındı.  ');
    await fbPage.locator('.fb-send').click();
    await fbPage.waitForSelector('.fb-done');
    assert.deepEqual(posted,[{puan:5,magaza:'akasya',konular:['İşlem hızı'],yorum:'Hattım 10 dakikada taşındı.'}]);
    assert.equal(await fbPage.evaluate(()=>document.activeElement.className),'fb-done');
    assert.equal(await fbPage.locator('.delivery-store').textContent(),'Akasya');
    await fbPage.locator('.fb-done button').click();
    await fbPage.waitForSelector('.fb-form');
    assert.equal(await fbPage.locator('.fb-form input:checked').count(),0);
    assert.equal(await fbPage.locator('.fb-form textarea').inputValue(),'');
    assert.equal(posted.length,1);
    await fbContext.close();
  }
  // A failed post keeps the answers; network errors are expected here, so only script errors count.
  const failPage=await browser.newPage({viewport:{width:1440,height:1000}});
  failPage.on('pageerror',e=>errors.push(e.message)); await withoutStage(failPage);
  await failPage.route('**/api/geribildirim',route=>route.fulfill({status:503,body:''}));
  await failPage.goto(base); await settle(failPage);
  await failPage.locator('.bar').nth(2).click();
  await failPage.locator('.fb-send').click();
  await failPage.waitForSelector('.fb-form > .fb-alert');
  assert.equal(await failPage.locator('.fb-done').count(),0);
  assert.equal(await failPage.locator('input[name="puan"][value="3"]').isChecked(),true);
  await failPage.close();
  result.nearestStore=result.feedback=true;

  // Phone: tap targets and the menu.
  const touchContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const touchPage=await touchContext.newPage();
  watchErrors(touchPage,errors); await withoutStage(touchPage);
  await touchPage.goto(base); await settle(touchPage);
  for (const selector of ['.menu-toggle','.btn:visible','.nav-phone','.swatch','.flip','.layers h3 button','.directions','.bar','.chip-face']) {
    const heights=await touchPage.locator(selector).evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height));
    assert.ok(heights.length>0&&heights.every(h=>h>=44),`${name} ${selector} tap target under 44px: ${heights}`);
  }
  await touchPage.screenshot({path:`${output}/zanes-mobile-${name}.png`});
  const toggle=touchPage.locator('.menu-toggle'),menu=touchPage.locator('.menu');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.equal(await menu.evaluate(e=>e.matches(':modal')),true);
  assert.ok(await menu.evaluate(e=>Math.abs(e.getBoundingClientRect().width-innerWidth)<1));
  await touchPage.keyboard.press('Escape');
  await touchPage.waitForSelector('.menu-toggle[aria-expanded="false"]');
  assert.equal(await toggle.evaluate(e=>document.activeElement===e),true,'Focus returns to the menu button');
  for (const hash of hashes) { await top(touchPage); await toggle.tap(); await menu.locator(`a[href="${hash}"]`).tap(); await arrived(touchPage,hash); }
  await touchContext.close();
  result.touch=true;

  result.resilience=true; [result.stage]=await beside;
  assert.deepEqual(errors,[],`${name} browser errors`);
  await browser.close();
  return result;
}

(async()=>{
  await checkFeedbackFunction();
  if(!base) await startLocalServer();
  const builtHtml=fs.readFileSync(path.join(__dirname,'dist/index.html'),'utf8');
  assert.ok(builtHtml.includes('id="hero-title"')&&(builtHtml.match(/<li class="station[ "]/g)||[]).length===6,'The built document must include real content before hydration');
  assert.ok(!builtHtml.includes('noindex'));
  assert.ok(builtHtml.includes('href="https://zanesiletisim.com/"'));
  assert.ok(builtHtml.includes('<!--email_off--><div id="root">')&&builtHtml.includes('<!--/email_off-->'),'Preserve React HTML under Cloudflare email obfuscation');
  assert.ok(!fs.readdirSync(path.join(__dirname,'dist/assets')).some(file=>file.endsWith('.map')));
  const engines=Object.entries({chromium,webkit}).filter(([name])=>!process.env.ENGINE||process.env.ENGINE===name);
  if (process.env.CI) for (const [name,engine] of engines) report.engines.push(await checkEngine(name,engine));
  else report.engines=await Promise.all(engines.map(([name,engine])=>checkEngine(name,engine)));
  fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  localServer?.close();
})().catch(error=>{console.error(error);process.exit(1);});

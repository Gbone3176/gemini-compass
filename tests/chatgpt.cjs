const {chromium}=require('playwright');
const {branchMessage}=require('../background');
const assert=require('node:assert/strict');
const os=require('node:os');
const path=require('node:path');
const fs=require('node:fs');
const root=path.join(__dirname,'..');
const real=process.env.TEST_MV3!=='0';
const source=['adapter.js','chatgpt.js','templates.js','brand.js','content.js'].map(file=>fs.readFileSync(path.join(root,file),'utf8')).join('\n;\n');
const css=fs.readFileSync(path.join(root,'page.css'),'utf8');
const htmlWithMock=body=>real?body:body+'<style>'+css+'</style><script>'+
  source.replace(/<\/script/gi,'<\\/script')+'</script>';

function html(layout='classic', mode='normal') {
  const recent=layout==='current';
  const id=key=>'00000000-0000-4000-8000-00000000000'+key;
  const turn=(role,key,body,more='')=>recent?
    `<section data-turn-key="${id(key)}"><div data-chatgpt-search-unit-key="${id(key)}:0:${role}" data-chatgpt-search-message-ids="${id(key)}">${body}</div>${more}</section>`:
    `<article data-turn="${role}" data-testid="conversation-turn-${key}"><div data-message-author-role="${role}" data-message-id="${id(key)}">${body}</div>${more}</article>`;
  const q=(key,text)=>turn('user',key,`<div ${recent?'data-user-message-bubble="true"':'class="whitespace-pre-wrap"'}>${text}</div>`);
  const a=(key,text)=>turn('assistant',key,`<div class="markdown">${text}</div>`,`<button aria-label="More actions" aria-expanded="false" data-reply="${key}" data-testid="more-turn-actions-button" aria-controls="menu-${key}">⋯</button>`);
  return `<!doctype html><html lang="en"><meta charset="utf-8">
  <style>body{font-family:system-ui}main{margin-left:30px;margin-right:350px}article,section{margin-bottom:240px}form{position:fixed;bottom:16px;background:white}.compose{min-width:400px;min-height:35px;border:1px solid #888}</style>
  <nav><span data-message-author-role="user">Not in transcript</span></nav>
  <main><div id="transcript">${q(1,'First question')}${a(2,'First reply')}${q(3,'Second question')}${a(4,'Second reply')}
  ${mode==='ambiguous'?a(5,'Another variant'):''}</div>
  <form ${recent?'data-chatgpt-composer':''}>
    <div ${recent?'':'id="prompt-textarea"'} class="compose ProseMirror" role="textbox" contenteditable="true"><p><br></p></div>
    <button type="submit">Send</button>
  </form></main><script>
  window.sends=0;window.picked=[];
  document.querySelector('form').onsubmit=e=>{e.preventDefault();window.sends++};
  document.querySelector('.compose').addEventListener('keydown',e=>{if(e.key==='Enter')window.sends++});
  for(const button of document.querySelectorAll('[data-reply]')){
    const open=()=>{
      if(button.getAttribute('aria-expanded')==='true')return;
      button.setAttribute('aria-expanded','true');
      const menu=document.createElement('div');
      menu.id=button.getAttribute('aria-controls');menu.setAttribute('role','menu');
      const branch=document.createElement('button');branch.setAttribute('role','menuitem');
      branch.textContent=${JSON.stringify(mode==='unavailable'?'Copy link':recent?'在新聊天中创建分支':'Branch in new chat')};
      branch.onclick=()=>{window.picked.push(button.dataset.reply);history.pushState({},'', '/c/branch-'+button.dataset.reply);menu.remove()};
      menu.append(branch);document.body.append(menu);
    };
    button.addEventListener(${JSON.stringify(recent?'pointerdown':'click')},open);
  }
  </script></html>`;
}

(async()=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'compass-chatgpt-'));
  const context=await chromium.launchPersistentContext(profile,{
    executablePath:process.env.TEST_CHROMIUM||undefined,
    viewport:{width:1366,height:900},reducedMotion:'reduce',
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--no-sandbox','--disable-dev-shm-usage',...(real?['--disable-extensions-except='+root,'--load-extension='+root]:[]),
      ...(process.env.TEST_SINGLE_PROCESS==='1'?['--no-zygote','--single-process']:[])]
  });
  try {
    // Real MV3 if available; otherwise use the actual scripts with isolated
    // Chrome API mocks. In both modes Chromium drives synthetic test pages.
    if (!real) {
      let seq=0;
      const ids=new Map(), pages=new Map(), globalStore={}, jobs={};
      const idFor=page=>{
        if (!ids.has(page)) { ids.set(page,++seq); pages.set(seq,page); }
        return ids.get(page);
      };
      const index=area=>area==='session'?jobs:globalStore;
      await context.exposeBinding('fixtureStore',(_,{area,method,key})=>{
        const obj=index(area);
        if (method==='get') return key===null?{...obj}:{[key]:obj[key]};
        if (method==='set') Object.assign(obj,key);
        else if (method==='remove') delete obj[key];
      });
      const mocks={
        storage:{session:{
          get:async key=>({[key]:jobs[key]}),
          set:async entries=>Object.assign(jobs,entries),
          remove:async key=>{delete jobs[key];}
        }},
        tabs:{
          create:async({url})=>{assert.equal(url,'about:blank');return {id:idFor(await context.newPage())};},
          update:async(id,{url})=>{void pages.get(id).goto(url).catch(e=>errors.push(e.message));},
          remove:async id=>pages.get(id).close()
        }
      };
      await context.exposeBinding('fixtureMessage',({page,frame},msg)=>
        branchMessage(msg,{url:frame.url(),frameId:0,tab:{id:idFor(page)}},mocks));
      await context.addInitScript(()=>{
        const listeners=[];
        window.chrome ??= {};
        window.chrome.runtime={sendMessage:msg=>window.fixtureMessage(msg)};
        window.chrome.storage={
          local:{
            get:key=>window.fixtureStore({area:'local',method:'get',key}),
            set:async key=>{await window.fixtureStore({area:'local',method:'set',key});listeners.forEach(fn=>fn(key,'local'));},
            remove:async key=>{await window.fixtureStore({area:'local',method:'remove',key});listeners.forEach(fn=>fn({[key]:{}},'local'));}
          },
          onChanged:{addListener:fn=>listeners.push(fn)}
        };
      });
    }
    await context.route('https://chatgpt.com/**',route=>{
      const path=new URL(route.request().url()).pathname;
      const layout=path.includes('current')?'current':'classic';
      return route.fulfill({contentType:'text/html; charset=utf-8',body:htmlWithMock(html(layout,path.includes('ambiguous')?'ambiguous':path.includes('unavailable')?'unavailable':'normal'))});
    });
    await context.route('https://gemini.google.com/**',route=>route.fulfill({
      contentType:'text/html; charset=utf-8',body:htmlWithMock('<!doctype html><main><rich-textarea><div contenteditable="true" class="ql-editor"></div></rich-textarea></main>')
    }));
    const errors=[];
    context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    const page=await context.newPage();
    page.setDefaultTimeout(7000);
    const ext=page.locator('gemini-compass-extension');
    const id=k=>ext.locator('#'+k);
    await page.goto('https://chatgpt.com/c/classic');
    await id('toggle').click();
    assert.equal(await ext.locator('.jump').count(),2);
    await id('search').fill('second');
    assert.equal(await ext.locator('.jump').count(),1);
    await ext.locator('.jump').click();
    assert.equal(await page.locator('[data-gemini-compass-highlight]').innerText(),'Second question');
    await id('search').fill('');
    let spawned=context.waitForEvent('page');
    await ext.getByRole('button',{name:'从第 1 条 ChatGPT 回答新建分支'}).click();
    const child=await spawned;
    await child.waitForURL('**/c/branch-2');
    assert.equal(new URL(page.url()).pathname,'/c/classic');
    assert.deepEqual(await child.evaluate(()=>window.picked),['2']);
    assert.deepEqual(await page.evaluate(()=>window.picked),[]);
    await child.close();
    await ext.getByRole('button',{name:'提示词',exact:true}).click();
    await id('new').click();
    await id('label').fill('翻译模板');
    await id('keyword').fill('translate');
    await id('body').fill('Translate [text] to [language].');
    await id('templated').check();
    await id('save').click();
    await ext.getByText('翻译模板',{exact:true}).waitFor();
    await id('customize').click();
    await id('trigger').fill('#');
    await id('settings-save').click();
    await id('settings').waitFor({state:'hidden'});
    await id('close').click();
    const editor=page.locator('.compose');
    await editor.click();
    await page.keyboard.press('#');
    await id('quick-input').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await editor.innerText(),'#');
    await editor.press('Backspace');
    await page.keyboard.press('#');
    await id('quick-input').fill('translate');
    await id('quick-input').press('Enter');
    const fields=id('fill-fields').locator('input,textarea');
    await fields.nth(0).fill('sample');
    await fields.nth(0).press('Tab');
    assert.equal(await fields.nth(1).evaluate(el=>el.getRootNode().activeElement===el),true);
    await fields.nth(1).fill('Chinese');
    await id('commit').click();
    assert.match(await editor.innerText(),/Translate sample to Chinese\./);
    assert.equal(await page.evaluate(()=>window.sends),0);

    // Library and custom trigger are shared between the two sites.
    const gemini=await context.newPage();
    await gemini.goto('https://gemini.google.com/app');
    await gemini.locator('gemini-compass-extension #toggle').click();
    await gemini.getByRole('button',{name:'提示词',exact:true}).click();
    await gemini.getByText('翻译模板',{exact:true}).waitFor();
    await gemini.close();

    await page.goto('https://chatgpt.com/c/current');
    await id('toggle').click();
    assert.equal(await ext.locator('.jump').count(),2);
    spawned=context.waitForEvent('page');
    await ext.getByRole('button',{name:'从第 2 条 ChatGPT 回答新建分支'}).click();
    const modern=await spawned;
    await modern.waitForURL('**/c/branch-4');
    assert.deepEqual(await modern.evaluate(()=>window.picked),['4']);
    assert.equal(new URL(page.url()).pathname,'/c/current');
    await modern.close();
    await id('close').click();
    await editor.click();
    await page.keyboard.press('#');
    await id('quick-input').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await editor.innerText(),'#');

    await page.goto('https://chatgpt.com/c/ambiguous');
    await id('toggle').click();
    assert.equal(await ext.locator('.jump').count(),2);
    assert.equal(await ext.getByRole('button',{name:'从第 2 条 ChatGPT 回答新建分支'}).count(),0);
    await page.goto('https://chatgpt.com/c/unavailable');
    await id('toggle').click();
    spawned=context.waitForEvent('page');
    await ext.getByRole('button',{name:'从第 1 条 ChatGPT 回答新建分支'}).click();
    const unavailable=await spawned;
    await unavailable.getByText(/B04/).waitFor({timeout:7000});
    assert.deepEqual(await unavailable.evaluate(()=>window.picked),[]);
    assert.equal(new URL(page.url()).pathname,'/c/unavailable');
    // A sidebar navigation swaps the visible pane without a document reload.
    // Keep the old <main> mounted and initially hide the next transcript.
    await page.goto('https://chatgpt.com/c/current');
    await id('toggle').click();
    await page.evaluate(()=>{
      document.head.insertAdjacentHTML('beforeend','<style>.fixture-off {display:none}</style>');
      const original=document.querySelector('main');
      const next=document.createElement('main');
      next.className='fixture-off';
      next.innerHTML='<section><div data-message-author-role="user">Only in session B</div></section>';
      original.after(next);
      history.pushState({},'', '/c/session-b');
      original.className='fixture-off';
    });
    await ext.locator('.jump').first().waitFor({state:'hidden'});
    await page.evaluate(()=>document.querySelectorAll('main')[1].className='');
    await ext.locator('.jump').filter({hasText:'Only in session B'}).waitFor();
    assert.equal(await ext.locator('.jump').count(),1);
    // Delayed hydration of an existing node: no childList event.
    await page.evaluate(()=>{
      const pane=document.querySelectorAll('main')[1];
      const later=document.createElement('div');
      later.id='lazy-turn';later.textContent='Hydrated later';pane.append(later);
    });
    await page.waitForTimeout(200);
    assert.equal(await ext.locator('.jump').count(),1);
    await page.evaluate(()=>document.querySelector('#lazy-turn').setAttribute('data-chatgpt-search-unit-key','lazy:0:user'));
    await ext.locator('.jump').filter({hasText:'Hydrated later'}).waitFor();
    await page.evaluate(()=>{
      window.addEventListener('popstate',()=>{
        const [first,second]=document.querySelectorAll('main');
        second.setAttribute('aria-hidden','true');
        first.className='';
      },{once:true});
      history.back();
    });
    await ext.locator('.jump').filter({hasText:'First question'}).waitFor();
    assert.equal(await ext.locator('.jump').count(),2);
    // A simulated virtual window without the end of the transcript:
    // keep the known second question, then remount on a controlled scroll.
    await page.evaluate(()=>{
      const transcript=document.querySelector('#transcript');
      const rows=[...transcript.children], later=rows.slice(2);
      transcript.style.cssText='height:320px;overflow-y:auto;overscroll-behavior:contain';
      const spacer=document.createElement('div');spacer.style.height='1200px';
      transcript.append(spacer);
      later.forEach(el=>el.remove());
      transcript.addEventListener('scroll',()=>{
        if(transcript.scrollTop>0) spacer.before(...later);
      },{once:true});
    });
    await page.waitForTimeout(250);
    assert.equal(await ext.locator('.jump').count(),2);
    const cachedFork=ext.getByRole('button',{name:'从第 2 条 ChatGPT 回答新建分支'});
    await cachedFork.waitFor();
    spawned=context.waitForEvent('page');
    await cachedFork.click();
    const virtualChild=await spawned;
    await virtualChild.waitForURL('**/c/branch-4');
    assert.deepEqual(await virtualChild.evaluate(()=>window.picked),['4']);
    assert.equal(new URL(page.url()).pathname,'/c/current');
    assert.equal(await page.locator('#transcript [data-reply="4"]').count(),0);
    await virtualChild.close();
    await ext.locator('.jump').filter({hasText:'Second question'}).click();
    await page.locator('[data-gemini-compass-highlight]').filter({hasText:'Second question'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log((real?'ChatGPT MV3':'ChatGPT Chromium fixture')+': old/new layouts, transcript-only jump, same-tab SPA switching, native-menu fork routing, failure guards, shared prompts, Esc, template Tab and draft-only insertion passed.');
  } finally {
    await context.close();
    fs.rmSync(profile,{recursive:true,force:true});
  }
})().catch(err=>{console.error(err);process.exitCode=1});

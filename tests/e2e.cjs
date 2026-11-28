const {branchMessage} = require('../background');
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const root = path.join(__dirname,'..');
const launch = { executablePath:process.env.TEST_CHROMIUM || undefined, args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.TEST_SINGLE_PROCESS === '1' ? ['--no-zygote','--single-process'] : [])],timeout:12000 };
const real = process.env.TEST_MV3 === '1';
(async()=>{
 const profile = real ? fs.mkdtempSync(path.join(os.tmpdir(),'compass-mv3-')) : null;
 const viewport = {width:1280,height:900};
 const browser = real
   ? await chromium.launchPersistentContext(profile,{...launch,viewport,reducedMotion:'reduce',ignoreDefaultArgs:['--disable-extensions'],args:[...launch.args,'--disable-extensions-except='+root,'--load-extension='+root]})
   : await chromium.launch(launch);
 try {
  const page = real ? await browser.newPage() : await (await browser.newContext({viewport,reducedMotion:'reduce'})).newPage();
  page.setDefaultTimeout(6000);
  const original=page;
  const errors = [];
  page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message)});
  const context=page.context();
  await context.route('https://gemini.google.com/**', route => {
    assert.equal(route.request().resourceType(),'document');
    return route.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(__dirname,'fixture.html'))});
  });
  if(!real){
    const tabs=new Map([[1,page]]), ids=new Map([[page,1]]), jobs={};let next=1;
    const mock={
      storage:{session:{get:async key=>({[key]:jobs[key]}),set:async obj=>Object.assign(jobs,obj),remove:async key=>{delete jobs[key];}}},
      tabs:{
        create:async parameters=>{
          assert.equal(parameters.url,'about:blank');
          const child=await context.newPage(), id=++next;
          await child.addInitScript(()=>{window.fixtureBranchTab=true;});
          tabs.set(id,child);ids.set(child,id);
          return {id};
        },
        update:async (id,opts)=>{
          const child=tabs.get(id);
          assert.notEqual(child,page);
          void (async()=>{await child.goto(opts.url);await start(child);})().catch(e=>errors.push(e.message));
        },
        remove:async id=>tabs.get(id).close()
      }
    };
    await context.exposeBinding('fixtureExtensionMessage', async ({page:from,frame},msg)=>
      branchMessage(msg,{url:frame.url(),frameId:0,tab:{id:ids.get(from)}},mock).catch(e=>{console.error('BIND',e);throw e;}));
  }
  // Extension storage is mocked here; real Chromium executes editing and scroll.
  if (!real) await context.addInitScript(()=>{
    const listeners = [];
    window.chrome ??= {};
    window.chrome.runtime={sendMessage:msg=>window.fixtureExtensionMessage(msg)};
    window.chrome.storage = {
      local: {
        get:async()=>JSON.parse(sessionStorage.getItem('fixture-store') || '{}'),
        set:async entries => {const old=JSON.parse(sessionStorage.getItem('fixture-store')||'{}');sessionStorage.setItem('fixture-store',JSON.stringify({...old,...entries}));listeners.forEach(f=>f(entries,'local'));},
        remove:async id => {const old=JSON.parse(sessionStorage.getItem('fixture-store')||'{}');delete old[id];sessionStorage.setItem('fixture-store',JSON.stringify(old));listeners.forEach(f=>f({[id]:{}},'local'));}
      },
      onChanged:{addListener:f=>listeners.push(f)}
    };
  });
  async function start(page=original) {
    await page.addScriptTag({path:process.env.TEST_QUILL || require.resolve('quill/dist/quill.js')});
    await page.evaluate(()=>{
      window.quill = new Quill('#editor');
      window.sendClicks=0;
      document.querySelector('#send').onclick=()=>window.sendClicks++;
      quill.root.addEventListener('keydown', e => {if (e.key==='Enter'&&!e.shiftKey) window.sendClicks++;});
      document.querySelector('#second').onclick=()=>{
        history.pushState({},'', '/app/second');
        const turn=document.createElement('user-query');
        const text=document.createElement('div');
        text.className='query-text';text.textContent='第二个会话的新问题';
        turn.append(text);document.querySelector('#history').replaceChildren(turn);
      };
    });
    if (!real) {
      await page.addScriptTag({path:path.join(root,'adapter.js')});
      await page.addScriptTag({path:path.join(root,'templates.js')});
      await page.addScriptTag({path:path.join(root,'brand.js')});
      await page.addScriptTag({path:path.join(root,'content.js')});
      await page.addStyleTag({path:path.join(root,'page.css')});
    }
    await page.locator('gemini-compass-extension').waitFor({state:'attached'});
  }
  const panel = page.locator('gemini-compass-extension');
  const id = s => panel.locator('#'+s);
  const view = v => panel.locator('[data-view="'+v+'"]').click();
  const count = async(n,selector) => {await page.waitForFunction(([n,selector]) => document.querySelector('gemini-compass-extension')?.shadowRoot.querySelectorAll(selector).length===n,[n,selector]);};
  await page.goto('https://gemini.google.com/app/demo');
  await start();
  assert.equal(await id('toggle').textContent(),'');
  assert.ok(await id('toggle').locator('canvas').evaluate(e=>e.getContext('2d').getImageData(20,20,1,1).data[3]===255));
  const first=await id('toggle').boundingBox();
  await page.mouse.move(first.x+23,first.y+23);await page.mouse.down();
  await page.mouse.move(first.x-154,first.y+104,{steps:8});await page.mouse.up();
  const moved=await id('toggle').boundingBox();
  assert.ok(first.x-moved.x>100 && moved.y-first.y>70);
  assert.ok(await id('panel').isHidden(),'drag must not open the panel');
  await page.reload();await start();
  await page.waitForFunction(x=>Math.abs(document.querySelector('gemini-compass-extension').shadowRoot.getElementById('toggle').getBoundingClientRect().left-x)<1,moved.x);
  await page.setViewportSize({width:1080,height:700});
  const resized=await id('toggle').boundingBox();
  assert.ok(resized.x>=0 && resized.x+resized.width<=1080 && resized.y>=0 && resized.y+resized.height<=700);
  await page.setViewportSize({width:1280,height:900});
  await id('toggle').click();
  assert.equal(await panel.locator('[data-view=chats]').count(),0);
  await count(3,'.jump');
  await id('search').fill('python');
  await count(1,'.jump');
  await panel.locator('.jump').click();
  assert.ok(await page.evaluate(()=>document.querySelector('#history').scrollTop)>50);
  assert.equal(await page.locator('[data-gemini-compass-highlight]').count(),1);
  assert.equal(await panel.getByRole('button',{name:/将第.*条提问保存/}).count(),0);
  // The branch must navigate only the new tab. The source has an open
  // decoy menu, a live draft, and nonzero scroll, all of which must stay put.
  const originalState=await page.evaluate(()=>{
    const q=document.createElement('user-query');q.innerText='尚未有回复';
    const g=document.createElement('div');g.className='conversation-container';g.append(q);document.querySelector('#history').append(g);
    const stale=document.createElement('div');stale.setAttribute('role','menu');stale.id='stale-menu';
    const dangerous=document.createElement('button');dangerous.textContent='Branch in a new chat';dangerous.onclick=()=>window.forked.push('stale');stale.append(dangerous);document.body.append(stale);
    quill.setText('不丢失的原页草稿');
    window.pageInstance=123;
    return [location.href,document.querySelector('#history').scrollTop,quill.getText()];
  });
  await count(1,'.branch');
  const newTab=context.waitForEvent('page');
  await panel.getByRole('button',{name:'从第 2 条 Gemini 回答新建分支'}).click();
  const branch=await newTab;await branch.waitForURL('**/app/fork-1');
  assert.deepEqual(await branch.evaluate(()=>[forked,openedMenus]),[[1],[1]]);
  await branch.getByText('已进入分支会话。',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>[location.href,document.querySelector('#history').scrollTop,quill.getText()]),originalState);
  assert.deepEqual(await page.evaluate(()=>[forked,openedMenus,pageInstance]),[[],[],123]);
  await branch.close();
  await id('search').fill('');
  await count(4,'.jump');await count(3,'.branch');
  const newFailure=context.waitForEvent('page');
  await panel.getByRole('button',{name:'从第 3 条 Gemini 回答新建分支'}).click();
  const failure=await newFailure;
  await failure.getByText(/B04：找到了回答菜单/).waitFor();
  assert.deepEqual(await failure.evaluate(()=>[forked,openedMenus]),[[],[2]]);
  assert.equal(failure.url(),originalState[0]);await failure.close();
  await page.evaluate(()=>{document.querySelector('#stale-menu').remove();quill.setText('');});
  await view('prompts');
  assert.ok(await id('draft').isHidden());
  await id('new').click();
  assert.ok(await id('draft').isHidden(),'empty composer has no draft action');
  await id('body').fill("整理下面的 Python 代码：\n    print('<safe>')");
  await id('label').fill('代码模板');
  await id('save').click();
  await count(1,'.card');
  await page.evaluate(()=>quill.setText('原草稿'));
  // Input simulation must reach the editor's data model, not just the DOM.
  await panel.getByRole('button',{name:'填入',exact:true}).click();
  await page.waitForFunction(()=>quill.getText().includes('<safe>'));
  assert.equal(await page.evaluate(()=>quill.getText()),"原草稿\n\n整理下面的 Python 代码：\n    print('<safe>')\n");
  assert.equal(await page.evaluate(()=>sendClicks),0);
  await page.locator('#second').click();
  await page.waitForURL('**/app/second');
  await view('turns'); await id('search').fill('');
  await count(1,'.jump');
  assert.match(await panel.locator('.jump').textContent(),/新的?问题/);
  await page.evaluate(()=>{
    const turn=document.createElement('user-query');const q=document.createElement('div');q.className='query-text';q.textContent='动态加载';turn.append(q);document.querySelector('#history').append(turn);
  });
  await count(2,'.jump');
  await page.keyboard.press('Alt+Shift+P');
  await count(1,'.card');
  await panel.getByRole('button',{name:'编辑',exact:true}).click();
  await id('label').fill('已编辑的模板');await id('save').click();
  await panel.getByText('已编辑的模板',{exact:true}).waitFor();
  await page.reload();await start();
  await page.keyboard.press('Alt+Shift+P');
  await panel.getByText('已编辑的模板',{exact:true}).waitFor();
  await id('search').fill('不存在');await count(0,'.card');
  await id('search').fill('');
  await panel.getByRole('button',{name:'删除',exact:true}).click();await id('keep').click();
  await count(1,'.card');
  await panel.getByRole('button',{name:'删除',exact:true}).click();await id('delete').click();await count(0,'.card');
  await page.evaluate(()=>quill.setText('另外一段草稿\n第二行'));
  assert.ok(await id('draft').isHidden(),'no draft action at the library level');
  await id('new').click();
  assert.ok(await id('draft').isVisible(),'draft action is offered only inside the new form');
  await id('draft').click();await count(0,'.card');
  assert.equal(await id('body').inputValue(),'另外一段草稿\n第二行');
  assert.equal(await page.evaluate(()=>quill.getText()),'另外一段草稿\n第二行\n');
  await id('save').click();await count(1,'.card');
  const newTemplate=async()=>{
    await id('new').click();
    await id('label').fill('翻译模板');await id('keyword').fill('translate');
    await id('body').fill('翻成[语言]：\n[原文]\n语气：[风格]；再次：[语言]');
    await panel.getByRole('textbox',{name:'语言 默认值',exact:true}).fill('中文');
    const field=panel.locator('.var-settings').filter({hasText:'原文'});
    await field.getByRole('checkbox',{name:'必填'}).check();
    await field.getByRole('checkbox',{name:'多行输入'}).check();
    await id('save').click();
    await panel.getByText('翻译模板',{exact:true}).waitFor();
  };
  await newTemplate();
  await id('customize').click();await id('trigger').fill('#');await id('settings-save').click();
  await page.reload();await start();
  await page.keyboard.press('Alt+Shift+P');await count(2,'.card');
  await id('close').click();
  await page.locator('.ql-editor').click();await page.keyboard.press('#');
  await id('quick-input').waitFor();
  await id('quick-input').pressSequentially('ignored');
  await page.keyboard.press('Escape');
  assert.ok(await id('quick').isHidden());
  assert.equal(await page.evaluate(()=>quill.getText()),'#\n');
  await page.evaluate(()=>{quill.setText('');quill.setSelection(0,0);});
  await page.keyboard.press('#');
  await id('quick-input').pressSequentially('tra');
  assert.ok(await id('panel').isHidden());
  const geometry=await page.evaluate(()=>{
    const popup=document.querySelector('gemini-compass-extension').shadowRoot.getElementById('quick');
    const box=popup.getBoundingClientRect(), input=document.querySelector('rich-textarea').getBoundingClientRect(), css=getComputedStyle(popup);
    return {bottom:box.bottom,top:input.top,fill:css.backgroundColor,border:css.borderTopColor,text:css.color};
  });
  assert.ok(geometry.bottom<=geometry.top);
  assert.equal(geometry.fill,'rgb(255, 255, 255)');
  assert.equal(geometry.border,'rgb(23, 103, 210)');
  assert.equal(geometry.text,'rgb(16, 24, 40)');
  assert.equal(await panel.locator('#quick-options [role=option]').count(),1);
  await page.keyboard.press('Enter');
  assert.ok(await id('quick').isVisible() && await id('fill').isVisible() && await id('panel').isHidden());
  await page.keyboard.press('Escape');
  assert.ok(await id('quick').isHidden());
  assert.equal(await page.evaluate(()=>quill.getText()),'\n');
  await page.keyboard.press('#');
  await id('quick-input').pressSequentially('tra');
  await page.keyboard.press('Enter');
  const focused=()=>page.evaluate(()=>{
    const root=document.querySelector('gemini-compass-extension').shadowRoot, el=root.activeElement;
    return el?.placeholder || el?.id;
  });
  assert.equal(await panel.locator('#fill-fields input').first().inputValue(),'中文');
  assert.equal(await panel.locator('#fill-fields input,#fill-fields textarea').count(),3);
  assert.equal(await focused(),'[语言]');
  await page.keyboard.press('Tab');assert.equal(await focused(),'[原文]');
  await page.keyboard.insertText('hello');
  await page.keyboard.press('Enter');await page.keyboard.insertText('world');
  await page.keyboard.press('Tab');assert.equal(await focused(),'[风格]');
  await page.keyboard.insertText('正式');
  await page.keyboard.press('Shift+Tab');assert.equal(await focused(),'[原文]');
  await page.keyboard.press('Shift+Tab');assert.equal(await focused(),'[语言]');
  await page.keyboard.press('Shift+Tab');assert.equal(await focused(),'[语言]');
  await page.keyboard.press('Tab');await page.keyboard.press('Tab');await page.keyboard.press('Tab');
  assert.equal(await focused(),'commit');assert.equal(await page.evaluate(()=>sendClicks),0);
  await page.keyboard.press('Shift+Tab');assert.equal(await focused(),'[风格]');
  assert.equal(await id('sample').textContent(),'翻成中文：\nhello\nworld\n语气：正式；再次：中文');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>quill.getText().includes('hello\nworld'));
  assert.equal(await page.evaluate(()=>sendClicks),0);
  await page.keyboard.press('Alt+Shift+P');
  const templateCard=panel.locator('.card').filter({hasText:'翻译模板'});
  await templateCard.getByRole('button',{name:'填入',exact:true}).click();
  assert.equal(await focused(),'[语言]');
  await page.keyboard.press('Tab');assert.equal(await focused(),'[原文]');
  await page.keyboard.press('Shift+Tab');assert.equal(await focused(),'[语言]');
  await id('fill-cancel').click();
  const downloading=page.waitForEvent('download');
  await id('export').click();
  const d=await downloading;
  const exported=JSON.parse(fs.readFileSync(await d.path(),'utf8'));
  assert.equal(exported.prompts.length,2);
  assert.ok(exported.prompts.some(p=>p.keyword==='translate' && p.fields['语言'].defaultValue==='中文'));
  const setJson=async (json)=>await id('import-file').setInputFiles({name:'prompts.json', mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))});
  await setJson(exported);await panel.getByText(/导入 0 条/).waitFor();await count(2,'.card');
  await setJson({outline:'整理[主题]的提纲'});await count(3,'.card');
  await id('customize').click();await id('trigger').fill('');await id('settings-save').click();await id('close').click();
  await page.evaluate(()=>quill.setText(''));await page.locator('.ql-editor').click();await page.keyboard.press('#');
  assert.equal(await page.evaluate(()=>quill.getText()),'#\n');
  await page.keyboard.press('Alt+Shift+P');
  // Full-width symbol entered without a corresponding keyboard event (IME / text panel).
  const setTrigger = async value => {
    await id('customize').click(); await id('trigger').fill(value); await id('settings-save').click();
    await id('settings').waitFor({state:'hidden'}); await id('close').click();
  };
  const draftAtEnd=async text=>page.evaluate(text=>{
    quill.setText(text); quill.focus(); quill.setSelection(quill.getLength()-1,0);
  },text);
  const choosePlain=async()=>{
    await id('quick-input').fill('另外一段草稿');
    await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  };
  await setTrigger('！');
  await draftAtEnd('保留草稿\n\n');
  await page.keyboard.insertText('！');await id('quick-input').waitFor();
  await page.keyboard.press('Escape');
  await id('quick').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>quill.getText()),'保留草稿\n！\n');
  await draftAtEnd('保留原始草稿\n\n');
  await page.keyboard.insertText('！');
  await id('quick-input').waitFor();
  assert.equal(await page.evaluate(()=>quill.getText()),'保留原始草稿\n\n');
  await choosePlain();
  assert.ok(await id('quick').isHidden());
  assert.equal(await page.evaluate(()=>quill.getText()),'保留原始草稿\n\n另外一段草稿\n第二行\n');
  await draftAtEnd('正常句末');
  await page.keyboard.insertText('！');
  assert.equal(await page.evaluate(()=>quill.getText()),'正常句末！\n');
  assert.ok(await id('quick').isHidden());
  await draftAtEnd('');
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition',{text:'！',selectionStart:1,selectionEnd:1});
  assert.ok(await id('quick').isHidden());
  await cdp.send('Input.insertText',{text:'！'});
  await id('quick-input').waitFor();
  await id('quick-input').fill('没有匹配');await page.keyboard.press('Enter');
  assert.ok(await id('quick').isVisible());assert.equal(await page.evaluate(()=>sendClicks),0);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>quill.getText()),'！\n');
  assert.ok(await id('quick').isHidden());
  await draftAtEnd('');
  await page.keyboard.insertText('！');await id('quick-input').waitFor();
  await page.locator('nav').click({position:{x:540,y:8}});
  assert.ok(await id('quick').isHidden());
  // Gemini can have more than one visible composer. Use the one focused.
  await page.evaluate(()=>{
    const holder=document.createElement('input-area');
    const editor=document.createElement('textarea');editor.id='alt-editor';
    holder.append(editor);document.body.append(holder);editor.focus();
    editor.value='备用草稿\n';editor.setSelectionRange(editor.value.length,editor.value.length);
  });
  await page.keyboard.insertText('！');
  await id('quick-input').waitFor();await choosePlain();
  assert.equal(await page.locator('#alt-editor').inputValue(),'备用草稿\n\n另外一段草稿\n第二行');
  assert.equal(await page.evaluate(()=>sendClicks),0);
  await page.keyboard.press('Alt+Shift+P');
  if (real) {
    const other = await browser.newPage();
    await other.route('https://gemini.google.com/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(__dirname,'fixture.html'))}));
    await other.goto('https://gemini.google.com/app/another');
    await other.locator('gemini-compass-extension #toggle').click();
    await other.locator('[data-view=prompts]').click();
    await other.getByText('另外一段草稿 第二行',{exact:true}).waitFor({timeout:6000});
    await other.close();
  }
  if(process.env.TEST_SCREENSHOT) await page.screenshot({path:process.env.TEST_SCREENSHOT});
  assert.deepEqual(errors,[]);
  console.log((real ? 'Unpacked MV3 / real Chrome storage' : 'Chromium / simulated extension storage') + ' + Quill fixture passed: navigation, scroll, dynamic DOM, search, prompt CRUD, reload, shortcut, draft append, no send, custom direct/commit/IME input, ordinary punctuation, textarea, draggable logo persistence, conditional draft button, branch after matched answer in a new tab, preserve original DOM/URL/draft/scroll, and ignore stale or missing menu, anchored picker, realtime matches, Enter inserts without sending, forward/backward field focus in both views; Escape restores a literal trigger, including IME, and cancels variables without writing it.');
 } finally{await browser.close(); if(profile) fs.rmSync(profile,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

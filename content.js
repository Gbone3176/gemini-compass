(() => {
  'use strict';
  const A = globalThis.GeminiCompassAdapter;
  const T = globalThis.GeminiCompassTemplates;
  if (!A || !T || document.querySelector('gemini-compass-extension') || !(A.isPage ? A.isPage(location.pathname) : /^\/(?:u\/\d+\/)?app(?:\/|$)/.test(location.pathname))) return;
  const site=A.site||'Gemini', conversationPath=A.conversationPath||/^\/(?:u\/\d+\/)?app\/[^/]+/u;
  const records = T.recordPrefix, triggerKey = 'gemini-compass.trigger', positionKey = 'gemini-compass.logo-position';
  const host = document.createElement('gemini-compass-extension');
  host.style.cssText = 'all:initial;position:fixed;right:0;top:0;width:0;height:0;z-index:2147483000;color-scheme:light dark;font:14px/1.5 system-ui,sans-serif';
  const shadow = host.attachShadow({mode:'open'});
  // Constructed CSS and DOM nodes avoid HTML injection sinks and work with
  // restrictive site CSP and Trusted Types.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
:host{font:14px/1.5 "Segoe UI",system-ui,sans-serif;--paper:#f7faff;--base:#fff;--text:#172943;--soft:#445d7b;--edge:#d8e4f3;--accent:#1759b7;--tint:#e4efff;--shadow:#12396d26}
@media(prefers-color-scheme:dark){:host{--paper:#131e31;--base:#1c2a41;--text:#e9f2ff;--soft:#b3c6e0;--edge:#354a66;--accent:#a9cbff;--tint:#263e61;--shadow:#0008}}
*{box-sizing:border-box} [hidden]{display:none!important}
button,input,textarea{font:inherit}button{cursor:pointer;color:var(--text);border:1px solid var(--edge);border-radius:8px;background:var(--base);padding:6px 9px}
button:hover{border-color:var(--accent);background:var(--tint)}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button:disabled{opacity:.55;cursor:default}
#toggle{position:fixed;right:12px;top:37%;width:46px;height:46px;padding:2px;overflow:hidden;border-radius:14px;background:var(--base);box-shadow:0 3px 16px var(--shadow);touch-action:none;user-select:none;cursor:grab}
#toggle.dragging{cursor:grabbing}
#toggle canvas{display:block;width:100%;height:100%;border-radius:11px;object-fit:cover}
#panel{position:fixed;top:68px;right:12px;width:min(390px,calc(100vw - 24px));bottom:26px;max-height:720px;min-height:140px;display:flex;flex-direction:column;overflow:hidden;color:var(--text);background:var(--paper);border:1px solid var(--edge);border-radius:16px;box-shadow:0 8px 30px var(--shadow)}
header{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid var(--edge)}
strong{font-size:15px;letter-spacing:.02em}small{color:var(--soft);display:block}#close{padding:1px 9px;font-size:20px;line-height:1.3}
#tabs,#tools,.actions{display:flex;gap:6px;flex-wrap:wrap}#tabs,#tools,#search-wrap{padding:9px 12px 0}#tabs button{flex:1;white-space:nowrap}
[aria-pressed=true],.primary{background:var(--tint);color:var(--accent);border-color:var(--accent);font-weight:650}
input,textarea{color:var(--text);border:1px solid var(--edge);border-radius:8px;background:var(--base);padding:7px 9px;width:100%;min-width:0}textarea{resize:vertical;min-height:84px;max-height:35vh}
.branch{font-size:12px;white-space:nowrap}
#quick{position:fixed;display:flex;flex-direction:column;overflow:auto;overscroll-behavior:contain;
  color:#101828;background:#fff;border:2px solid #1767d2;border-radius:12px;box-shadow:0 6px 22px #15478233;
  color-scheme:light;padding:8px;--text:#101828;--base:#fff;--paper:#fff;--soft:#364152;--accent:#1759b7;--edge:#c6dbfa;--tint:#e8f1ff}
#quick-query{display:flex;gap:8px;align-items:center;padding:0 5px}
#quick-symbol{color:#1759b7;font-weight:700}
#quick-input{color:#121212;border:none;background:#fff;outline:none;padding:5px 1px;min-width:0}
#quick-options{display:flex;flex-direction:column;list-style:none;margin:4px 0 0;padding:0;gap:2px}
#quick-options button{display:block;text-align:left;width:100%;border-color:transparent;padding:5px 8px;color:#121212;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#quick-options button[aria-selected=true]{background:#e7f0ff;border-color:#c2d8fa}
#quick-status{font-size:12px;color:#364152;padding:2px 5px}
#quick #fill{padding:0;max-height:none;overflow:visible;border:none}
#quick #fill-fields textarea{max-height:100px}
#list{overflow:auto;overscroll-behavior:contain;min-height:0;flex:1;padding:9px 12px;list-style:none;margin:0}
.item{display:flex;align-items:stretch;gap:6px;margin-bottom:5px}.jump{display:flex;gap:8px;text-align:left;align-items:baseline;width:100%;overflow-wrap:anywhere}.jump span:first-child{color:var(--soft);min-width:20px;font-variant-numeric:tabular-nums}.jump span:nth-child(2){display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.item>button:last-child:not(.jump){align-self:center;flex:none}.active{color:var(--accent);border-color:var(--accent)}
.empty{color:var(--soft);padding:12px 1px}
.card{display:block;background:var(--base);border:1px solid var(--edge);border-radius:9px;padding:8px 9px;margin:0 0 7px;overflow-wrap:anywhere}.card strong{font-size:14px}.preview{margin:3px 0 7px;white-space:pre-wrap;color:var(--soft);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.actions button{font-size:12px;padding:3px 7px}
#form,#confirm,#fill,#settings{padding:8px 12px;border-bottom:1px solid var(--edge);overflow:auto;max-height:60%}#form label{display:block;margin:0 0 6px}#draft{margin-bottom:8px}
input[type=checkbox]{width:auto;accent-color:var(--accent)}#settings label,#fill label{display:block;margin:4px 0 8px}#fill input,#fill textarea{margin-top:3px}#fill textarea{min-height:62px}
#sample{white-space:pre-wrap;overflow:auto;max-height:145px;overflow-wrap:anywhere;margin:8px 0;padding:7px;border:1px solid var(--edge);border-radius:8px;background:var(--base)}
#vars-config:empty{display:none}.var-settings{border:1px solid var(--edge);border-radius:8px;margin:7px 0;padding:6px}.checks{display:flex;gap:12px;flex-wrap:wrap}#tools button{font-size:12px}
.command{color:var(--accent);font-size:12px;margin-left:6px;overflow-wrap:anywhere}.picked{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}
#status{padding:5px 12px;border-top:1px solid var(--edge);min-height:29px;color:var(--soft);overflow-wrap:anywhere;font-size:12px}
`);
  shadow.adoptedStyleSheets = [sheet];
  function make(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    el.append(...children);
    return el;
  }
  const btn = (id, text, extra = {}) => make('button',{id,type:'button',...extra},text);
  shadow.append(
    make('button',{id:'toggle',type:'button','aria-expanded':'false','aria-controls':'panel','aria-label':'打开 Gemini Compass',title:'点击打开，拖动移位（方向键也可移动）'},
      globalThis.GeminiCompassLogo()),
    make('aside',{id:'panel','aria-label':'Gemini Compass',hidden:''},
      make('header',{},make('div',{},make('strong',{},'Gemini Compass'),make('small',{},'对话目录与本地提示词')),btn('close','×',{'aria-label':'收起侧栏'})),
      make('div',{id:'tabs',role:'group','aria-label':'侧栏视图'},
        ...[['turns','当前对话'],['prompts','提示词']].map(([view,text]) =>
          make('button',{type:'button','data-view':view,'aria-pressed':String(view === 'turns')},text))),
      make('div',{id:'search-wrap'},make('input',{type:'search',id:'search',placeholder:'搜索提问'})),
      make('div',{id:'tools',hidden:''},btn('new','新建提示词'),btn('export','导出'),btn('import','导入'),btn('defaults','载入默认提示词'),btn('customize','触发设置'),
        make('input',{id:'import-file',type:'file',accept:'.json,application/json',hidden:''})),
      make('form',{id:'settings',hidden:''},
        make('label',{},'触发符号（留空关闭）',make('input',{id:'trigger',placeholder:'/',maxlength:'2','aria-describedby':'trigger-note'})),
        make('small',{id:'trigger-note'},'在空聊天框或草稿末尾的空白行键入符号，例如 /、# 或 ;。'),
        make('div',{class:'actions'},btn('settings-save','保存设置',{type:'submit',class:'primary'}),btn('settings-cancel','取消'))),
      make('form',{id:'form',hidden:''},
        btn('draft','保存当前草稿',{hidden:''}),
        make('label',{},'标题 ',make('input',{id:'label',maxlength:'100',placeholder:'留空则使用正文开头'})),
        make('label',{},'调用关键词 ',make('input',{id:'keyword',maxlength:'100',placeholder:'留空则用标题'})),
        make('label',{},'正文 ',make('textarea',{id:'body',maxlength:'50000',rows:'4',required:''})),
        make('label',{},make('input',{id:'templated',type:'checkbox'}),' 启用 [变量名]'),
        make('small',{},'例：[语言]、[原文]。同名变量共用一个值；可设置默认值、必填与多行。'),
        make('div',{id:'vars-config'}),
        make('div',{class:'actions'},btn('save','保存',{class:'primary',type:'submit'}),btn('cancel','取消'))),
      make('form',{id:'fill',hidden:''},make('strong',{id:'fill-title'}),
        make('small',{},`Tab / Shift+Tab 在字段间切换；最后一项后 Tab 到「填入 ${site}」。`),
        make('div',{id:'fill-fields'}),
        make('pre',{id:'sample','aria-label':'预览'}),
        make('div',{class:'actions'},btn('commit',`填入 ${site}`,{type:'submit',class:'primary'}),btn('fill-copy','复制结果'),btn('fill-cancel','取消'))),
      make('div',{id:'confirm',hidden:''},make('p',{id:'question'}),
        make('div',{class:'actions'},btn('delete','确认删除'),btn('keep','取消'))),
      make('ul',{id:'list','aria-label':'结果'}),
      make('div',{id:'status',role:'status','aria-live':'polite'})),
    make('section',{id:'quick','aria-label':'插入提示词',hidden:''},
      make('div',{id:'quick-query'},make('span',{id:'quick-symbol','aria-hidden':'true'}),
        make('input',{id:'quick-input',type:'text',autocomplete:'off',role:'combobox','aria-label':'搜索提示词关键词',
          'aria-controls':'quick-options','aria-expanded':'true','aria-autocomplete':'list',placeholder:'输入关键词'})),
      make('ul',{id:'quick-options',role:'listbox','aria-label':'匹配提示词'}),
      make('div',{id:'quick-status',role:'status','aria-live':'polite'}))
  );
  document.body.append(host);
  const $ = id => shadow.getElementById(id);
  const panel = $('panel'), search = $('search'), list = $('list'), status = $('status'), form = $('form'), confirm = $('confirm');
  const queries = {turns:'', prompts:''};
  const labels = {turns:'搜索当前对话的提问', prompts:'搜索关键词、标题或正文'};
  let branching=false, jumpRequest=0;
  let view = 'turns', editId = null, deleteId = null, currentJump = null, lastPath = location.pathname;
  let items = [], dataError = false, storageEpoch = 0, saving = false, timer = null, highlightTimer;
  const fill = $('fill'), settings = $('settings');
  let signature = '', lastNodes = [], lastReplies = [], fieldDraft = new Map(), configControls = new Map();
  const quick=$('quick'), quickInput=$('quick-input'), quickList=$('quick-options'), quickQuery=$('quick-query');
  let activeTemplate = null, trigger = '/', pick=null, pickIndex=0, displayed=[], heldEnter=false;
  let quickAnimation=0;
  const tell = text => {(quick.hidden?status:$('quick-status')).textContent = text;};
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  function button(text, fn, className) {
    const el = node('button',text,className); el.type = 'button'; el.addEventListener('click', fn); return el;
  }
  function empty(text) {list.append(node('li', text, 'empty'));}
  function changeView(next) {
    if (next !== view && !form.hidden && !window.confirm('有未保存的提示词，切换后将放弃本次编辑。继续？')) return false;
    if (next !== view) {jumpRequest++;cancel();clearFill();settings.hidden=true;}
    view = next;
    search.value = queries[next];
    search.placeholder = labels[next]; search.setAttribute('aria-label', labels[next]);
    $('tools').hidden = next !== 'prompts';
    for (const tab of shadow.querySelectorAll('[data-view]')) tab.setAttribute('aria-pressed', String(tab.dataset.view === next));
    tell('');
    render(true);
    return true;
  }
  function show(next, focus = false) {
    if(pick) endPick(false);
    placeLogo();
    $('toggle').hidden = true; panel.hidden = false; $('toggle').setAttribute('aria-expanded','true');
    const ok = changeView(next);
    if (ok && !form.hidden) syncDraftAction();
    if (ok && focus) (form.hidden && fill.hidden && settings.hidden ? search : !fill.hidden ? $('fill-fields').querySelector('input,textarea') : !form.hidden ? $('body') : $('trigger'))?.focus();
    return ok;
  }
  function close(focus = true) {
    jumpRequest++;
    clearFill(); settings.hidden=true;
    panel.hidden = true; $('toggle').hidden = false;placeLogo(); $('toggle').setAttribute('aria-expanded','false'); if(focus) $('toggle').focus();
  }
  function cancel() {form.hidden = true; confirm.hidden = true; editId = deleteId = null;}
  function edit(value) {
    if (saving) return;
    if (!form.hidden && !window.confirm('替换当前未保存的编辑？')) return;
    if (!changeView('prompts')) return;
    clearFill();settings.hidden=true;confirm.hidden = true; form.hidden = false;
    editId = value?.id ?? null; $('label').value = value?.title ?? ''; $('body').value = value?.text ?? '';
    $('keyword').value = value?.keyword ?? '';
    // Existing prompts are literal until explicitly opted in.
    $('templated').checked = value?.id ? value.template === true : !value?.text;
    configControls = new Map(); fieldDraft = new Map(Object.entries(value?.fields || {})); drawConfig(); syncDraftAction();
    (value?.text ? $('label') : $('body')).focus();
  }
  async function refreshPrompts() {
    const epoch = ++storageEpoch;
    try {
      const all = await chrome.storage.local.get(null);
      if (epoch !== storageEpoch) return;
      items = T.recordsFromStorage(all).sort((a,b) => b.updated-a.updated || a.title.localeCompare(b.title));
      trigger = Object.hasOwn(all,triggerKey) && T.validTrigger(all[triggerKey]) ? all[triggerKey] : '/';
      dataError = false;
    } catch { if (epoch !== storageEpoch) return; dataError = true; }
    if (view === 'prompts' && !panel.hidden) render(false);
    if (pick && !quickQuery.hidden) updateQuick();
  }
  function clearFill() {
    fill.hidden=true;activeTemplate=null;$('fill-fields').replaceChildren();
    if(fill.parentElement===quick)panel.insertBefore(fill,confirm);
  }
  function endPick(focus) {
    if(!pick)return;
    const previous=pick;pick=null;
    if(quickAnimation){cancelAnimationFrame(quickAnimation);quickAnimation=0;}
    quick.hidden=true;
    if(fill.parentElement===quick)clearFill();
    quickQuery.hidden=false;quickList.hidden=false;
    if(focus && previous.el.isConnected && location.pathname===previous.path)previous.el.focus({preventScroll:true});
  }
  function placeQuick(){
    if(!pick)return;
    if(!pick.el.isConnected || location.pathname!==pick.path){endPick(false);return;}
    const el=pick.el, frame=el.closest('rich-textarea,input-area-v2,input-area,.text-input-field')||el;
    const rect=frame.getBoundingClientRect(), width=Math.min(Math.max(260,rect.width),420,innerWidth-16);
    const left=Math.max(8,Math.min(rect.left,innerWidth-width-8));
    const above=rect.top-14, below=innerHeight-rect.bottom-14, under=above<125 && below>above;
    quick.style.width=width+'px';quick.style.left=left+'px';
    quick.style.maxHeight=Math.max(52,Math.min(340,under?below:above))+'px';
    quick.style.top=Math.max(8, Math.min(innerHeight-quick.offsetHeight-8,under?rect.bottom+6:rect.top-quick.offsetHeight-6))+'px';
  }
  function queueQuick(){
    if(!pick || quickAnimation)return;
    quickAnimation=requestAnimationFrame(()=>{quickAnimation=0;placeQuick();});
  }
  function updateQuick(){
    if(!pick)return;
    const q=quickInput.value.trim().toLowerCase();
    const words=x=>(x.keyword||x.title).toLowerCase();
    displayed=q ? items.filter(x=>words(x).includes(q) || x.title.toLowerCase().includes(q))
      .sort((a,b)=>Number(words(b).startsWith(q))-Number(words(a).startsWith(q))).slice(0,5) : [];
    pickIndex=Math.min(pickIndex,Math.max(0,displayed.length-1));
    quickList.replaceChildren();
    for(let i=0;i<displayed.length;i++){
      const row=displayed[i], opt=button(row.keyword||row.title,()=>usePrompt(row,pick),'quick-option');
      opt.id='quick-option-'+i;opt.tabIndex=-1;opt.setAttribute('role','option');
      opt.setAttribute('aria-selected',String(i===pickIndex));opt.title=row.title;
      quickList.append(make('li',{role:'presentation'},opt));
    }
    if(displayed.length)quickInput.setAttribute('aria-activedescendant','quick-option-'+pickIndex);
    else quickInput.removeAttribute('aria-activedescendant');
    tell(dataError?'无法读取本地提示词。':!q ? (items.length?'输入关键词 · Enter 插入 · Esc 输入「'+pick.symbol+'」':'提示词库为空。') : displayed.length?'↑ ↓ 选择 · Enter 插入 · Esc 输入「'+pick.symbol+'」':'没有匹配的提示词。Esc 输入「'+pick.symbol+'」。');
    placeQuick();
  }
  function drawConfig() {
    for (const [name,row] of configControls) fieldDraft.set(name,{defaultValue:row.value.value,required:row.required.checked,multiline:row.multiline.checked});
    configControls = new Map();
    $('vars-config').replaceChildren();
    const names = $('templated').checked ? T.fields($('body').value) : [];
    for (const name of names.slice(0,64)) {
      const cfg = fieldDraft.get(name);
      const box=make('fieldset',{class:'var-settings'},make('legend',{},name));
      const value=make('textarea',{rows:'2','aria-label':name+' 默认值',placeholder:'无默认值',maxlength:'50000'});
      value.value=cfg?.defaultValue||'';
      const required=make('input',{type:'checkbox'}), multiline=make('input',{type:'checkbox'});
      required.checked=cfg?.required===true;multiline.checked=cfg?.multiline===true;
      box.append(make('label',{},'默认值',value),make('div',{class:'checks'},make('label',{},required,' 必填'),make('label',{},multiline,' 多行输入')));
      configControls.set(name,{value,required,multiline}); $('vars-config').append(box);
    }
  }
  function insertText(text, expected) {
    const el = expected?.el || A.findEditor();
    if (!el || !el.isConnected || !A.editorFor(el) || (expected && location.pathname!==expected.path)) {
      tell('输入框或会话已切换。请重新选择模板，或复制结果。');return false;
    }
    const draft = A.readEditor(el);
    if (!A.insert((draft.trim() ? (expected?.fromCommand && /\n[ \t]*$/.test(draft) ? '\n' : '\n\n') : '') + text, el)) {
      tell('填入失败，可以复制后手动粘贴。'); return false;
    }
    tell(draft.trim() ? '已追加到原草稿末尾，未发送。' : `已填入 ${site} 输入框，未发送。`);
    if (expected?.fromCommand) endPick(false);
    else if (innerWidth < 900) close(false);
    return true;
  }
  function usePrompt(p, command = null) {
    if (!command && (!form.hidden || !settings.hidden || !fill.hidden)) {tell('请先完成或取消当前编辑。');return;}
    const expected=command || {el:A.findEditor(),path:location.pathname,fromCommand:false};
    const names=p.template ? T.fields(p.text) : [];
    if (!names.length) {insertText(p.template?T.expand(p.text,new Map()):p.text,expected);return;}
    if (names.length>64) {tell('这条模板有超过 64 个变量，请分拆或关闭变量解析。');return;}
    if(command){
      quickQuery.hidden=true;quickList.hidden=true;
      quick.insertBefore(fill,$('quick-status'));tell('填好变量后按 Enter 插入；多行字段用 Ctrl+Enter。');
    }
    confirm.hidden=true;fill.hidden=false; $('fill-title').textContent=p.title;
    const inputs=new Map(); const dest=$('fill-fields');dest.replaceChildren();
    for (const name of names) {
      const cfg=p.fields?.[name];
      const attrs={placeholder:'['+name+']',maxlength:'50000',...(cfg?.required?{required:''}:{})};
      const field=cfg?.multiline?make('textarea',{...attrs,rows:'2'}):make('input',{...attrs,type:'text'});
      field.value=cfg?.defaultValue || '';
      inputs.set(name,field);dest.append(make('label',{},name+(cfg?.required?' *':''),field));
    }
    const value=()=>T.expand(p.text,new Map([...inputs].map(([k,v])=>[k,v.value])));
    dest.oninput=()=>{$('sample').textContent=value();queueQuick();};
    activeTemplate={value,expected,inputs};dest.oninput();placeQuick();inputs.values().next().value?.focus({preventScroll:true});
  }
  $('body').addEventListener('input',drawConfig);
  $('templated').onchange=drawConfig;
  $('fill-cancel').onclick=()=>{const previous=activeTemplate?.expected;if(previous?.fromCommand)endPick(true);else{clearFill();search.focus();}};
  fill.onsubmit=e=>{
    e.preventDefault();
    if (!activeTemplate) return;
    if ([...activeTemplate.inputs.values()].some(f=>f.required && !f.value.trim())) {tell('请填写必填变量。');return;}
    if (insertText(activeTemplate.value(),activeTemplate.expected)) clearFill();
  };
  $('fill-copy').onclick=async()=>{try {if(activeTemplate){await navigator.clipboard.writeText(activeTemplate.value());tell('已复制填好的内容。');}}catch{tell('无法访问剪贴板。可从预览手动复制。');}};
  $('customize').onclick=()=>{if(!form.hidden || !fill.hidden)return;$('trigger').value=trigger;settings.hidden=false;$('trigger').focus();};
  $('settings-cancel').onclick=()=>{settings.hidden=true;$('customize').focus();};
  settings.onsubmit=async e=>{
    e.preventDefault();
    const key=$('trigger').value.trim();
    if(!T.validTrigger(key)){tell('请输入一个标点或符号；留空关闭。');return;}
    try{await chrome.storage.local.set({[triggerKey]:key});trigger=key;settings.hidden=true;render(true);tell(key?'触发符号已设为 '+key+'。':'输入框触发已关闭，快捷键仍可用。');}
    catch{tell('无法保存触发设置。');}
  };
  $('export').onclick=async()=>{
    try {
      const rows=T.recordsFromStorage(await chrome.storage.local.get(null));
      const json=JSON.stringify(T.backup(rows),null,2);
      const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      const a=make('a',{href:url,download:'gemini-compass-prompts-'+new Date().toISOString().slice(0,10)+'.json'});
      shadow.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      tell('已生成 '+rows.length+' 条提示词的 JSON 备份。');
    } catch {tell('无法导出，请刷新后重试。');}
  };
  $('defaults').onclick=async()=>{
    if(saving)return;
    saving=true;$('defaults').disabled=true;
    try {
      const result=await chrome.runtime.sendMessage({type:'compass-defaults-merge'});
      if(!result?.ok)throw new Error();
      await refreshPrompts();
      tell(result.added?'已添加 '+result.added+' 条默认提示词，原有内容未覆盖。':'默认提示词已在本地库中，未重复添加。');
    }catch{tell('未能载入默认提示词。请重新加载扩展后重试。');}
    finally{saving=false;$('defaults').disabled=false;}
  };
  $('import').onclick=()=>{if(!saving) $('import-file').click();};
  $('import-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file || saving) return;
    if(file.size>10*1024*1024){tell('备份超出 10 MB，未导入。');return;}
    saving=true;
    try {
      let parsed;try{parsed=JSON.parse((await file.text()).replace(/^\uFEFF/,''));}catch{throw new Error('无法读取 JSON，未导入。');}
      const rows=T.loadBackup(parsed), current=T.recordsFromStorage(await chrome.storage.local.get(null));
      const seen=new Set(current.map(T.identity)), updates={};let added=0;
      for(const row of rows){const sig=T.identity(row);if(seen.has(sig))continue;seen.add(sig);updates[records+crypto.randomUUID()]=row;added++;}
      if(added) await chrome.storage.local.set(updates);
      await refreshPrompts();tell('导入 '+added+' 条，跳过 '+(rows.length-added)+' 条重复提示词；没有覆盖原内容。');
    }catch(err){tell(err?.message || '导入失败。');}finally{saving=false;}
  };
  function render(force = false) {
    if (panel.hidden) return;
    if (location.pathname !== lastPath) {lastPath = location.pathname; currentJump = null;}
    const renderedPath=lastPath;
    let rows;
    if (view === 'turns') rows = (A.directoryTurns||A.listTurns)().map((x,i) => ({...x,i,reply:x.reply===undefined?A.replyFor(x.el):x.reply})).filter(x => A.matches(search.value, x.text, x.title));
    else rows = items.filter(x => A.matches(search.value, x.keyword, x.title, x.text));
    const sig = JSON.stringify([view, search.value, dataError, lastPath, trigger, rows.map(x => [x.id, x.title, x.updated, x.i, x.text, x.keyword, x.template, x.dirKey, (x.dirKey||x.el) === currentJump, !!x.reply, x.savedReplyIds])]);
    if (!force && signature === sig && rows.every((x,i) => x.el === lastNodes[i] && x.reply === lastReplies[i])) return;
    signature = sig; lastNodes = rows.map(x => x.el); lastReplies = rows.map(x => x.reply);
    const scroll = list.scrollTop;
    list.replaceChildren();
    if (!rows.length) {
      empty(view === 'prompts' && dataError ? '读不到本地提示词。刷新后重试。' : search.value.trim() ? '没有匹配结果。' :
        {turns:A.transcriptMutation?'当前会话暂无可见提问。有提问显示后，目录会自动更新。':`当前页面尚未加载提问。滚动让 ${site} 加载更早的内容后，目录会更新。`,prompts:'提示词库为空。点「新建提示词」开始。'}[view]);
      return;
    }
    const batch = document.createDocumentFragment();
    for (const row of rows) {
      const li = node('li', undefined, view === 'prompts' ? 'card' : 'item');
      if (view === 'prompts') {
        const bar = node('div',undefined,'actions');
        bar.append(button('填入', () => usePrompt(row), 'primary'),
          button('复制', async () => {try{await navigator.clipboard.writeText(row.text); tell('已复制。');} catch {tell('无法访问剪贴板，可点「编辑」手动复制。');}}),
          button('编辑', () => edit(row)),
          button('删除', () => {
            if (!form.hidden || saving) return;
            deleteId = row.id; $('question').textContent = '删除「' + row.title + '」？'; confirm.hidden = false; $('keep').focus();
          }));
        li.append(node('strong',row.title));
        if(trigger) li.append(node('span',trigger+(row.keyword||row.title),'command'));
        li.append(node('p',row.text,'preview'),bar);
      } else {
        const click = async () => {
          if (A.transcriptMutation && location.pathname!==renderedPath) {render(true);return;}
          const request=++jumpRequest;
          const isActive=()=>request===jumpRequest && !panel.hidden && view==='turns' && location.pathname===renderedPath;
          let el=row.el;
          if(row.dirKey){
            const current=A.directoryTurns().find(each=>each.dirKey===row.dirKey);
            el=current?.el;
            if(!el){
              tell('正在滚动并加载这条提问…');
              el=await A.locateDirectoryTurn(row.dirKey,renderedPath,isActive);
              if(!isActive()) return;
            }
          }
          if (!el?.isConnected) {render(true); tell(row.dirKey?'暂未加载到这条提问。条目仍保留，可在附近滚动后重试。':'页面已更新，请重新点击该条目。'); return;}
          currentJump = row.dirKey||el;
          el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center',inline:'nearest'});
          clearTimeout(highlightTimer);
          const old = document.querySelector('[data-gemini-compass-highlight]');
          old?.removeAttribute('data-gemini-compass-highlight');
          el.setAttribute('data-gemini-compass-highlight','');
          highlightTimer = setTimeout(() => el.removeAttribute('data-gemini-compass-highlight'), 1800);
          render(true);
          tell('已跳转至所选提问。');
        };
        const jump = button('',click,'jump');
        jump.title = row.title;
        if ((row.dirKey||row.el) === currentJump) {jump.classList.add('active');jump.setAttribute('aria-current','location');}
        jump.append(node('span',String(row.i+1).padStart(2,'0')),node('span',row.title));
        li.append(jump);
        if(row.reply || row.savedReplyIds?.length){
          const fork=button('分支',async()=>{
            if(branching)return;
            if (A.transcriptMutation && location.pathname!==renderedPath){render(true);tell('会话已切换，请重新选择。');return;}
            let ids;
            if(row.dirKey && A.directoryTurns){
              // Recheck the active directory by stable question ID. Don't
              // scroll the source tab; the tab-scoped job resolves the exact
              // assistant ID before opening its native menu.
              const latest=A.directoryTurns().find(each=>each.dirKey===row.dirKey);
              if(latest?.reply) ids=A.branchIdentities(latest.el);
              else ids=latest?.savedReplyIds;
            }else if(row.el?.isConnected && A.replyFor(row.el)===row.reply){
              ids=A.branchIdentities(row.el);
            }else{render(true);tell('这条回答已更新，请重新选择。');return;}
            ids=ids||[];
            if(!ids.length){tell('没有找到可在新标签页安全定位的回答标识。请复制当前对话地址到新标签页，再从对应回答的「⋮」手动分支。');return;}
            branching=true;fork.disabled=true;tell(`正在打开新的 ${site} 标签页…`);
            try{
              const result=await chrome.runtime.sendMessage({type:'compass-branch-open',ids});
              tell(result?.ok?'已在新标签页打开，正在定位对应回答。当前页面保持不动。':'无法打开新标签页，未修改当前对话。');
            }catch{tell('无法打开新标签页，请重新加载扩展后再试。');}
            finally{branching=false;fork.disabled=false;}
          },'branch');
          fork.title=`从这条 ${site} 回答之后在新标签页创建分支`;
          fork.setAttribute('aria-label','从第 '+(row.i+1)+` 条 ${site} 回答新建分支`);
          li.append(fork);
        }
      }
      batch.append(li);
    }
    list.append(batch); list.scrollTop = scroll;
  }
  // Work in ratios of the available viewport so resizing cannot hide the logo.
  const logo=$('toggle'), logoEdge=8, logoSize=46;
  const logoMax=(axis)=>Math.max(0,(axis==='x'?innerWidth:innerHeight)-2*logoEdge-logoSize);
  const bound=(n,max)=>Math.min(max,Math.max(0,n));
  let logoPos=null, drag=null, suppressClick=false, positionRevision=0;
  function placeLogo() {
    if(logoPos){
      logo.style.right='auto';
      const inset=(ratio,unit)=>'calc('+logoEdge+'px + max(0px, '+ratio*100+unit+' - '+ratio*(2*logoEdge+logoSize)+'px))';
      logo.style.left=inset(logoPos.x,'vw');
      logo.style.top=inset(logoPos.y,'vh');
    }
    const onLeft=logoPos && logoPos.x<0.5;
    panel.style.left=onLeft?'12px':'';
    panel.style.right=onLeft?'auto':'';
  }
  function moveLogo(left,top) {
    logoPos={x:logoMax('x')?bound(left-logoEdge,logoMax('x'))/logoMax('x'):0,
             y:logoMax('y')?bound(top-logoEdge,logoMax('y'))/logoMax('y'):0};
    placeLogo();
  }
  function rememberLogo() {
    positionRevision++;
    chrome.storage.local.set({[positionKey]:logoPos}).catch(()=>{});
  }
  const revisionAtStart=positionRevision;
  chrome.storage.local.get(positionKey).then(all=>{
    const pos=all[positionKey];
    if(positionRevision===revisionAtStart && !drag && Number.isFinite(pos?.x) && Number.isFinite(pos?.y)){
      logoPos={x:bound(pos.x,1),y:bound(pos.y,1)};placeLogo();
    }
  }).catch(()=>{});
  window.addEventListener('resize',placeLogo);
  logo.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || drag) return;
    suppressClick=false;
    const rect=logo.getBoundingClientRect();
    drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,left:rect.left,top:rect.top,start:logoPos,moved:false};
    logo.setPointerCapture(e.pointerId);
  });
  logo.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
    if(!drag.moved && Math.hypot(dx,dy)<5)return;
    drag.moved=true;logo.classList.add('dragging');
    moveLogo(drag.left+dx,drag.top+dy);
  });
  function endDrag(e) {
    if(drag?.id!==e.pointerId)return;
    const state=drag;drag=null;logo.classList.remove('dragging');
    if(!state.moved)return;
    suppressClick=true;
    if(e.type==='pointerup')rememberLogo();
    else {
      logoPos=state.start;
      if(!logoPos){logo.style.left='';logo.style.top='';logo.style.right='';}
      placeLogo();
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture']) logo.addEventListener(event,endDrag);
  logo.addEventListener('keydown',e=>{
    const step=e.shiftKey?32:12;
    const directions={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
    if(!Object.hasOwn(directions,e.key))return;
    const offset=directions[e.key];
    e.preventDefault();e.stopPropagation();
    const rect=logo.getBoundingClientRect();
    moveLogo(rect.left+offset[0],rect.top+offset[1]);rememberLogo();
  });
  logo.onclick=e=>{if(suppressClick && e.detail!==0){suppressClick=false;return;}show(view,true);};
  $('close').onclick = close;
  shadow.querySelectorAll('[data-view]').forEach(tab => tab.onclick = () => changeView(tab.dataset.view));
  search.oninput = () => {queries[view] = search.value;list.scrollTop = 0; render(true);};
  $('new').onclick = () => edit();
  function currentDraft() {const editor=A.findEditor();return editor ? A.readEditor(editor) : '';}
  function syncDraftAction() { $('draft').hidden = form.hidden || editId!==null || !currentDraft().trim(); }
  window.addEventListener('input',e=>{
    if(!panel.hidden && !form.hidden && A.editorFor(e.composedPath()[0]))syncDraftAction();
  },true);
  $('draft').onclick = () => {
    if(form.hidden || editId!==null)return;
    const draft=currentDraft();
    if(!draft.trim()){syncDraftAction();tell(`${site} 输入框里没有可保存的文字。`);return;}
    const body=$('body');
    if(body.value && body.value!==draft && !window.confirm('用聊天框草稿替换正在编辑的提示词正文？'))return;
    body.value=draft;drawConfig();body.focus();
    tell('草稿已带入；点「保存」后才会加入提示词库。');
  };
  $('cancel').onclick = () => {cancel(); $('new').focus(); tell('未保存本次编辑。');};
  $('keep').onclick = () => {confirm.hidden = true; deleteId = null; search.focus();};
  $('delete').onclick = async () => {
    if (!deleteId || saving) return;
    const id = deleteId; saving = true; $('delete').disabled = true;
    try {await chrome.storage.local.remove(records + id); confirm.hidden = true; deleteId = null; await refreshPrompts(); search.focus(); tell('已删除。');}
    catch {tell('删除失败，提示词仍保留。');}
    finally {saving = false; $('delete').disabled = false;}
  };
  form.onsubmit = async e => {
    e.preventDefault();
    if (saving) return;
    const value = A.prompt($('label').value,$('body').value);
    if (!value) {tell('请填写有效正文（最多 50,000 字符），标题最多 100 字符。');return;}
    if ($('templated').checked && T.fields(value.text).length>64) {tell('一条模板最多 64 个变量。');return;}
    const fields = Object.fromEntries([...configControls].flatMap(([k,c])=>c.value.value || c.required.checked || c.multiline.checked
      ? [[k,{defaultValue:c.value.value, required:c.required.checked,multiline:c.multiline.checked}]] : []));
    const id = editId || crypto.randomUUID(); saving = true; $('save').disabled = true;
    try {
      await chrome.storage.local.set({[records + id]:{...value,keyword:$('keyword').value.trim(),template:$('templated').checked,fields,updated:Date.now()}});
      cancel(); queries.prompts = ''; search.value = ''; await refreshPrompts(); search.focus(); tell('已保存在当前浏览器。');
    } catch {tell('保存失败，请检查扩展权限或本地存储空间。');}
    finally {saving = false; $('save').disabled = false;}
  };
  function writeLiteral(){
    const active=pick;
    if(!active || quickQuery.hidden)return false;
    if(!active.el.isConnected || location.pathname!==active.path || !A.editorFor(active.el)){
      endPick(false);return false;
    }
    // Keep the picker active while the native edit fires an InputEvent;
    // the symbol is literal and must not reopen the picker.
    if(!A.insert(active.symbol,active.el,active.caret)){
      tell('草稿位置已变化，未插入符号。请关闭弹窗后重试。');
      quickInput.focus({preventScroll:true});return false;
    }
    endPick(false);return true;
  }
  quickInput.oninput=()=>{pickIndex=0;updateQuick();};
  function handleVariableTab(e) {
    if(e.key!=='Tab' || e.isComposing || e.keyCode===229 || e.altKey || e.ctrlKey || e.metaKey ||
       !activeTemplate || fill.hidden || !e.composedPath().includes(fill))return false;
    const fields=[...activeTemplate.inputs.values()];
    const target=e.composedPath()[0], index=fields.indexOf(target);
    const next=index>=0
      ? (e.shiftKey ? fields[Math.max(0,index-1)] : (fields[index+1] || $('commit')))
      : target===$('commit') && e.shiftKey ? fields.at(-1) : null;
    if(!next)return false;
    // Explicit focus order in both the anchored popup and the sidebar, rather
    // than leaving Tab to page shortcuts or the surrounding shadow DOM.
    e.preventDefault();e.stopImmediatePropagation();
    next.focus({preventScroll:true});
    next.scrollIntoView({block:'nearest',inline:'nearest'});
    return true;
  }
  function handleQuickKey(e){
    if(!pick || !e.composedPath().includes(quick) || e.isComposing || e.keyCode===229)return false;
    const swallow=()=>{e.preventDefault();e.stopImmediatePropagation();};
    if(e.key==='Escape'){swallow();if(quickQuery.hidden)endPick(true);else writeLiteral();return true;}
    if(quickQuery.hidden){
      if(e.key==='Enter' && (e.ctrlKey || e.metaKey || !e.composedPath()[0].matches('textarea,button'))){
        swallow();heldEnter=true;fill.requestSubmit();return true;
      }
      return false;
    }
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      swallow();
      if(displayed.length){pickIndex=(pickIndex+displayed.length+(e.key==='ArrowDown'?1:-1))%displayed.length;updateQuick();}
      return true;
    }
    if(e.key==='Enter'||(e.key==='Tab'&&!e.shiftKey&&displayed[pickIndex])){
      swallow();if(e.key==='Enter')heldEnter=true;
      if(displayed[pickIndex])usePrompt(displayed[pickIndex],pick);
      return true;
    }
    return false;
  }
  shadow.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode===229 || panel.hidden || e.composedPath().includes(quick)) return;
    if (!fill.hidden && e.key==='Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();e.stopPropagation();fill.requestSubmit();return;
    }
    if (e.key !== 'Escape') return;
    e.preventDefault();e.stopPropagation();
    if (!fill.hidden) {$('fill-cancel').click();return;}
    if (!settings.hidden) {$('settings-cancel').click();return;}
    if (!confirm.hidden) {confirm.hidden = true; deleteId = null; search.focus();return;}
    close();
  });
  const canPick=()=>Boolean(trigger && !pick && (panel.hidden ||
    (form.hidden && fill.hidden && settings.hidden && confirm.hidden)) && document.activeElement!==host);
  function openCommand(editor) {
    if (!canPick()) return false;
    if(!panel.hidden)close(false);
    pick={el:editor,path:location.pathname,fromCommand:true,symbol:trigger,caret:A.captureCaret(editor)};pickIndex=0;
    quick.hidden=false;quickQuery.hidden=false;quickList.hidden=false;
    quickInput.value='';$('quick-symbol').textContent=trigger;
    updateQuick();quickInput.focus({preventScroll:true});placeQuick();return true;
  }
  window.addEventListener('resize',queueQuick);
  window.addEventListener('scroll',e=>{if(!e.composedPath().includes(quick))queueQuick();},true);
  window.addEventListener('pointerdown',e=>{if(pick && !e.composedPath().includes(quick))endPick(false);},true);
  window.addEventListener('keyup',e=>{if(e.key==='Enter')heldEnter=false;},true);
  window.addEventListener('blur',()=>{heldEnter=false;});
  function eventEditor(e) {return A.editorFor(e.composedPath()[0]) || A.editorFor(document.activeElement);}
  window.addEventListener('keydown', e => {
    if(e.key==='Enter' && e.repeat && heldEnter){e.preventDefault();e.stopImmediatePropagation();return;}
    if(handleVariableTab(e) || handleQuickKey(e))return;
    if (e.isComposing || e.keyCode===229 || e.repeat) return;
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyP') {
      e.preventDefault(); show('prompts',true);return;
    }
    if (!canPick() || e.key!==trigger || e.ctrlKey || e.metaKey || e.altKey) return;
    const editor=eventEditor(e);
    if (!editor || !A.atCommandPosition(editor) || !openCommand(editor)) return;
    e.preventDefault();e.stopPropagation();
  }, true);
  let pendingInput;
  function watchCommitted(e) {
    if(!canPick() || e.isComposing || e.data!==trigger) return;
    if(e.type==='input' && !['insertText','insertCompositionText','insertFromComposition','insertReplacementText'].includes(e.inputType)) return;
    const editor=eventEditor(e), symbol=trigger, path=location.pathname;
    if(!editor) return;
    clearTimeout(pendingInput);
    // Wait for the site's own input handlers and composition commit to finish.
    pendingInput=setTimeout(()=>{
      if(canPick() && trigger===symbol && location.pathname===path && editor.isConnected &&
         A.editorFor(document.activeElement)===editor && A.removeCommand(editor,symbol)) openCommand(editor);
    },0);
  }
  window.addEventListener('input',watchCommitted,true);
  window.addEventListener('compositionend',watchCommitted,true);
  const schedule = () => {
    if (panel.hidden || view === 'prompts' || timer !== null) return;
    timer = setTimeout(() => {timer = null; render();}, 160);
  };
  const observer = new MutationObserver(changes => {
    if(pick && (!pick.el.isConnected || location.pathname!==pick.path)) endPick(false);
    if (panel.hidden || view === 'prompts') return;
    if (lastPath !== location.pathname) {schedule(); return;}
    if (A.transcriptMutation) {
      if (changes.some(A.transcriptMutation)) schedule();
      return;
    }
    const selector = A.turn+','+(A.response||'model-response,[data-test-id="model-response"]');
    if (changes.some(m => {
      const target = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      return target?.closest(selector) || [...m.addedNodes,...m.removedNodes].some(n => n.nodeType === 1 && (n.matches(selector) || n.querySelector(selector)));
    })) schedule();
  });
  observer.observe(A.transcriptMutation?document.documentElement:document.body,{
    childList:true,subtree:true,characterData:true,attributes:true,attributeOldValue:!!A.transcriptMutation,
    attributeFilter:['hidden','inert','aria-hidden',...(A.transcriptAttributes||[])]
  });
  window.addEventListener('popstate',schedule);
  if (A.transcriptMutation) {
    const onRoute=()=>{
      if (pick && location.pathname!==pick.path) endPick(false);
      if (location.pathname!==lastPath) schedule();
    };
    // pushState/replaceState do not fire popstate. Navigation API observes
    // framework navigation without patching site code across isolated worlds.
    window.navigation?.addEventListener('currententrychange',onRoute);
    window.addEventListener('pageshow',onRoute);
    // A virtualized transcript may update visibility in response to scroll.
    // Capturing also covers the inner scroll container used in saved chats.
    window.addEventListener('scroll',e=>{if(e.target!==host) schedule();}, {capture:true,passive:true});
    // Cheap URL-only fallback for browsers without that navigation event.
    if (!window.navigation) setInterval(onRoute,500);
  }
  chrome.storage.onChanged.addListener((changes,area) => {if (area === 'local' && Object.keys(changes).some(k => k.startsWith(records) || k===triggerKey)) refreshPrompts();});
  async function runNewTabBranch(){
    if(!chrome.runtime?.sendMessage)return;
    let job;
    try{job=(await chrome.runtime.sendMessage({type:'compass-branch-claim'}))?.job;}catch{return;}
    if(!job?.ids?.length)return;
    const path=location.pathname;
    const notice=make('div',{id:'branch-banner',role:'status'},'正在定位原回答并创建分支…');
    notice.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 24px);padding:9px 12px;background:#eef5ff;color:#163657;border:1px solid #94b9fa;border-radius:10px;font:14px system-ui;box-shadow:0 4px 15px #0002';
    shadow.append(notice);
    const messages={
      B02:'B02：没在新标签页定位到唯一的原回答。',
      B031:`B031：已定位回答，但没找到唯一可操作的回答「⋮」按钮。若 ${site} 正在比较两条回答，请先关闭比较卡再试。`,
      B032:`B032：找到了回答「⋮」按钮，但点击后 ${site} 没有展开菜单。`,
      B04:'B04：找到了回答菜单，但里面没有识别到可用的原生「分支」选项。',
      B05:'B05：操作中会话或回答变了，已停止。',
      B06:`B06：已点击原生分支，但没有观察到新会话地址；请检查 ${site} 是否弹出了确认或错误。`
    };
    const report=code=>{notice.textContent=messages[code]||'B00：调用异常，原标签页未改动。';};
    try{
      const {query,code}=await A.findBranchTarget(job.ids,path);
      if(!query){report(code);return;}
      notice.textContent=`已定位同一条回答，正在打开 ${site} 原生菜单…`;
      const result=await A.branchFromReply(query,job.ids,{onStep:()=>{notice.textContent='正在查找该回答菜单中的原生分支选项…';}});
      if(result!=='invoked'){report(result);return;}
      notice.textContent=`已点击原生分支，等待 ${site} 进入新会话…`;
      const start=Date.now();
      while(location.pathname===path && Date.now()-start<12000)await new Promise(r=>setTimeout(r,150));
      if(location.pathname!==path && conversationPath.test(location.pathname)){
        notice.textContent='已进入分支会话。';setTimeout(()=>notice.remove(),2500);
      }else report('B06');
    }catch{report('B00');}
  }
  runNewTabBranch();
  void (async()=>{
    // On extension reload the worker may not receive onInstalled. This
    // idempotent check also lets unpacked installs initialize on first use.
    try{await chrome.runtime.sendMessage({type:'compass-defaults-init'});}catch{}
    await refreshPrompts();
  })();
})();

(() => {
  'use strict';
  const turn = 'user-query,[data-test-id="user-query"],[data-testid="user-message"]';
  const body = '.query-text,.rich-text-user-turn,[data-test-id="query-text"],[data-message-content],.user-query-content';
  const editorTiers = [
    'rich-textarea .ql-editor[contenteditable="true"],rich-textarea [contenteditable="true"]',
    'input-area-v2 [contenteditable="true"],[data-test-id="text-input"] [contenteditable="true"],[data-test-id="text-input"][contenteditable="true"],.text-input-field [contenteditable="true"]',
    'main [contenteditable="true"][role="textbox"][aria-multiline="true"],main textarea'
  ];
  const normalize = x => String(x ?? '').replace(/\s+/gu, ' ').trim();
  const key = x => normalize(x).toLowerCase();
  const visible = el => Boolean(el?.getClientRects().length) && !el.closest('[hidden],[inert],[aria-hidden="true"]') && getComputedStyle(el).visibility !== 'hidden';
  function availableTurn(el) {
    if (el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    // Offscreen content-visibility:auto may have no layout boxes, but its text
    // is already present and scrollIntoView can reveal it.
    for (let parent = el; parent && parent !== document.body; parent = parent.parentElement) {
      const css = getComputedStyle(parent);
      if (css.display === 'none' || css.visibility === 'hidden' || css.contentVisibility === 'hidden') return false;
    }
    return true;
  }
  function listTurns(root = document) {
    return [...root.querySelectorAll(turn)].filter(el => !el.parentElement?.closest(turn) && availableTurn(el)).map(el => {
      const content = el.querySelector(body);
      const lines = content?.querySelectorAll('p.query-text-line');
      let text = lines?.length ? Array.from(lines, line => line.textContent.replace(/\u00a0/gu, ' ')).join('\n') : (content?.textContent ?? '');
      text = text.trimEnd().trimStart() ? text.trimEnd() : '';
      return {el, text, title: normalize(text) || '（无文字的提问）'};
    });
  }
  const responses='model-response,[data-test-id="model-response"],[data-message-author-role="assistant"]';
  const turnGroup='.conversation-container,[data-test-id="conversation-turn"]';
  const menuSurface='.cdk-overlay-pane,gem-menu,[role="menu"],.mat-mdc-menu-panel';
  const menuOption='gem-menu-item,button,[role="menuitem"]';
  const branchLabel=/^(?:branch in (?:a )?new chat|从此处新建分支|在新对话中开启分支|在新对话中创建分支对话|创建分支对话|(?:在|到)?新(?:的)?(?:对话|聊天)中(?:创建)?分支|(?:将此回答)?分支到新(?:对话|聊天)|创建(?:新的?)?分支(?:对话|聊天)?|新建分支(?:对话|聊天)?|在新(?:的)?(?:對話|聊天)中(?:建立)?分支|建立(?:新的?)?分支(?:對話|聊天)?|新しいチャットに分岐)$/iu;
  function replyFor(query) {
    if (!query?.isConnected) return null;
    const group=query.closest(turnGroup);
    if(group) {
      const qs=[...group.querySelectorAll(turn)].filter(x=>!x.parentElement?.closest(turn)&&availableTurn(x));
      const replies=[...group.querySelectorAll(responses)].filter(x=>!x.parentElement?.closest(responses) &&
        Boolean(query.compareDocumentPosition(x)&Node.DOCUMENT_POSITION_FOLLOWING) && availableTurn(x));
      if(qs.length===1 && qs[0]===query && replies.length===1)return replies[0];
      return null;
    }
    let sibling=query.nextElementSibling;
    while(sibling) {
      if(sibling.matches(turn) || sibling.querySelector(turn))return null;
      if(sibling.matches(responses))return availableTurn(sibling)?sibling:null;
      // Only the direct sibling fallback is safe; do not scan arbitrary wrappers.
      if (sibling.matches('section,article,div')) return null;
      sibling=sibling.nextElementSibling;
    }
    return null;
  }
  const idPattern=/^[A-Za-z0-9_-]{1,140}$/;
  const knownDomId=/^(?:(?:turn|response|message)[_-])?(?:[a-f0-9]{16,64}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i;
  function identities(query){
    const reply=replyFor(query), group=query.closest(turnGroup);
    if(!reply)return [];
    const maybe=[
      ['reply',reply.getAttribute('data-response-id')||reply.getAttribute('data-message-id')],
      ['turn',group?.getAttribute('data-turn-id')||group?.getAttribute('data-conversation-turn-id')],
      ['groupId',knownDomId.test(group?.id||'')?group.id:null],
      ['replyId',knownDomId.test(reply.id)?reply.id:null]
    ];
    return maybe.filter(([,v])=>v && idPattern.test(v)).map(([kind,value])=>({kind,value}));
  }
  const hasIdentity=(query,id)=>identities(query).some(x=>x.kind===id.kind && x.value===id.value);
  function branchIdentities(query){
    const rows=listTurns();
    return identities(query).filter(id=>rows.filter(row=>hasIdentity(row.el,id)).length===1);
  }
  const matchingBranch=(rows,ids)=>rows.filter(row=>ids.some(id=>hasIdentity(row.el,id)));
  const snooze=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function findBranchTarget(ids,path){
    const stop=Date.now()+20000;
    let tries=0;
    do{
      if(location.pathname!==path)return {code:'B02'};
      const rows=listTurns();
      const matches=matchingBranch(rows,ids);
      if(matches.length===1)return {query:matches[0].el};
      if(matches.length>1)return {code:'B02'};
      if(++tries%5===0){
        const history=document.querySelector('#chat-history,.chat-history-scroll-container,[data-test-id="chat-history"],#history');
        if(history){
          // Moving back to the real top also wakes up infinite-scroll views
          // that were already at 0 before their scroll listener mounted.
          if(history.scrollTop<2 && history.scrollHeight>history.clientHeight+16){
            history.scrollTop=16;await snooze(35);
          }
          history.scrollTop=0;
        } else rows[0]?.el.scrollIntoView({block:'start'});
      }
      await snooze(150);
    }while(Date.now()<stop);
    return {code:'B02'};
  }
  const nativeMore='gem-icon-button[data-test-id="more-menu-button"],[data-test-id="more-menu-button"],[data-test-id="more-actions-button"]';
  const moreWords=/^(?:show more options|more options|more actions|更多选项|显示更多选项|显示更多操作|更多操作|更多選項|顯示更多選項|其他选项)$/iu;
  const usable = el => visible(el) && !el.disabled && !el.closest('[disabled],[aria-disabled="true"]');
  function controlFor(query,reply){
    if(!reply)return null;
    const group=query.closest(turnGroup), scope=group||reply;
    const owned=el=>(reply.contains(el)||Boolean(reply.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)) &&
      !el.closest('pre,code,code-block,message-content,artifact-container,user-query');
    function activate(el){
      const inner=el.matches('button')?el:
        el.querySelector('button,[role="button"]')||el.shadowRoot?.querySelector('button,[role="button"]');
      return inner||el;
    }
    // Prefer the actual native wrapper and normalize it to its inner button;
    // otherwise the wrapper and button can be counted as two matches.
    const pinned=[...new Set([...scope.querySelectorAll(nativeMore)].filter(owned).map(activate))].filter(usable);
    const primary=pinned.filter(el=>reply.contains(el)||reply.contains(el.getRootNode().host));
    if(primary.length===1)return primary[0];
    if(primary.length>1)return null;
    if(pinned.length===1)return pinned[0];
    if(pinned.length>1)return null;
    const candidates=[...scope.querySelectorAll('button,[role="button"]')].filter(el=>owned(el)&&usable(el));
    const exact=candidates.filter(el=>
      el.matches('.more-menu-button-container button,.menu-button-wrapper button.more-menu-button,button.more-menu-button') ||
      ['aria-label','title','mattooltip','data-tooltip'].some(key=>moreWords.test(normalize(el.getAttribute(key)))));
    if(exact.length===1)return exact[0];
    if(exact.length>1)return null;
    const icon=candidates.filter(el=>[...el.querySelectorAll('mat-icon,[data-icon]')].some(icon=>
      /^(?:more_vert|more_horiz)$/u.test(normalize(icon.getAttribute('fonticon')||icon.getAttribute('data-icon')||icon.textContent))));
    return icon.length===1?icon[0]:null;
  }
  function startControl(trigger){
    const carrier=trigger.getRootNode().host || trigger;
    const rect=trigger.getBoundingClientRect(), coords={clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,composed:true,bubbles:true};
    // Wake toolbar implementations that reveal on hover before activating the
    // same button. Never click a second candidate or an unrelated control.
    for(const kind of ['pointerover','pointerenter'])carrier.dispatchEvent(new PointerEvent(kind,{...coords,pointerType:'mouse',isPrimary:true}));
    for(const kind of ['mouseover','mouseenter'])carrier.dispatchEvent(new MouseEvent(kind,coords));
    trigger.focus?.({preventScroll:true});
    trigger.click();
  }
  const branchId=/^(?:branch|branch-chat|branch-button|branch-chat-button|branch-conversation|branch-in-(?:a-)?new-chat(?:-button)?|branch-to-new-chat(?:-button)?)$/i;
  function branchChoice(menu){
    const options=[...menu.querySelectorAll(menuOption)].filter(usable);
    const matched=new Set();
    for(const el of options){
      const textNode=el.querySelector('.label,.menu-item-label,.mat-mdc-menu-item-text,[data-test-id="menu-item-label"]');
      const clone=textNode?null:el.cloneNode(true);
      clone?.querySelectorAll('mat-icon,svg,[aria-hidden="true"]').forEach(x=>x.remove());
      const labels=[el.getAttribute('aria-label'),textNode?.textContent,clone?.textContent].map(x=>normalize(x).replace(/(?:[。!！.]|…|\.\.\.)$/u,''));
      if(!['data-test-id','data-testid','value'].some(attr=>branchId.test(el.getAttribute(attr)||'')) &&
        !labels.some(x=>branchLabel.test(x)||/^(?:在新对话中创建分支|在(?:新的?)?(?:对话|聊天)中(?:新建|开启|创建)分支(?:对话)?|分支到(?:新|新的)(?:聊天|对话)|開啟分支對話|分支至新對話)$/u.test(x)))continue;
      const nested=[...el.querySelectorAll('button,[role="menuitem"]')].filter(usable);
      if(nested.length>1)return null;
      matched.add(nested[0]||el);
    }
    return matched.size===1?[...matched][0]:null;
  }
  function openSurfaces(){
    return [...document.querySelectorAll(menuSurface)].filter(visible);
  }
  async function branchFromReply(initial,ids,{onStep=()=>{}}={}){
    const path=location.pathname;
    const reacquire=()=>{
      const rows=matchingBranch(listTurns(),ids);
      return rows.length===1?rows[0].el:null;
    };
    let query=initial, trigger=null;
    const waitButtons=Date.now()+3400;
    do{
      if(location.pathname!==path)return 'B05';
      query=reacquire();
      const reply=query && replyFor(query);
      if(reply){
        const anchor=reply.querySelector('.more-menu-button-container,.menu-button-wrapper,[data-test-id="more-menu-button"]')||reply;
        anchor.scrollIntoView({block:'end',inline:'nearest',behavior:'instant'});
        await snooze(70);
        if(query===reacquire() && reply===replyFor(query)){
          trigger=controlFor(query,reply);
          if(trigger)break;
        }
      }
      await snooze(120);
    }while(Date.now()<waitButtons);
    if(!trigger)return 'B031';
    if(location.pathname!==path || query!==reacquire())return 'B05';
    const wrapper=trigger.closest('gem-icon-button')||trigger.getRootNode().host||trigger;
    const before=new Set(openSurfaces());
    const isOpen=()=>[trigger,wrapper].some(el=>el.getAttribute('aria-expanded')==='true');
    const alreadyOpen=isOpen();
    if(!alreadyOpen)startControl(trigger);
    onStep('menu');
    const end=Date.now()+3800;
    let foundSurface=false;
    do{
      if(location.pathname!==path)return 'B05';
      const sameQuery=reacquire();
      if(!sameQuery)return 'B05';
      const current=trigger.isConnected?trigger:controlFor(sameQuery,replyFor(sameQuery));
      const nodes=current?[current,current.closest('gem-icon-button')||current.getRootNode().host||current]:[];
      const controls=[...new Set(nodes.flatMap(el=>['aria-controls','aria-owns'].flatMap(attr=>(el.getAttribute(attr)||'').split(/\s+/).filter(Boolean))))];
      const linked=controls.map(id=>document.getElementById(id)).filter(el=>el && visible(el) && (!before.has(el)||alreadyOpen));
      let target=linked.length===1?branchChoice(linked[0]):null;
      if(linked.length===1)foundSurface=true;
      // Portal menus can have an aria-controls ID that points to a stale node.
      // Limit any fallback to the sole freshly opened visible menu.
      if(!target && linked.length===0){
        const fresh=openSurfaces().filter(el=>!before.has(el));
        const roots=fresh.filter(el=>!fresh.some(other=>other!==el&&other.contains(el)));
        if(roots.length===1){foundSurface=true;target=branchChoice(roots[0]);}
      }
      if(target){target.click();return 'invoked';}
      await snooze(60);
    }while(Date.now()<end);
    return foundSurface?'B04':'B032';
  }
  const blockedEditor = turn + ',model-response,gemini-compass-extension,[contenteditable="false"]';
  const eligible = el => visible(el) && !el.closest(blockedEditor) &&
    !el.disabled && !el.readOnly && !el.matches('[aria-disabled="true"]');
  function editorFor(target) {
    if (target?.nodeType!==1) target=target?.parentElement;
    if (!target || target.closest(blockedEditor)) return null;
    for (const selector of editorTiers) {
      const el=target.closest(selector);
      if(el && eligible(el)) return el;
    }
    // Gemini variants sometimes omit role or aria-multiline on the inner editor.
    // Still require known composer markup, never a generic page input.
    const el=target.closest('[contenteditable="true"],textarea');
    return el?.closest('rich-textarea,input-area-v2,input-area,.text-input-field,[data-test-id="text-input"]') && eligible(el) ? el : null;
  }
  function findEditor(root = document) {
    const focused=editorFor(root.activeElement);
    if(focused) return focused;
    for (const selector of [...editorTiers,'rich-textarea textarea,input-area textarea,input-area [contenteditable="true"]']) {
      const els = [...root.querySelectorAll(selector)].filter(eligible);
      if (els.length) return els.at(-1);
    }
    return null;
  }
  const block = 'p,div,pre,li,blockquote,h1,h2,h3,h4,h5,h6';
  function atCommandPosition(el, suffix='') {
    if (el.tagName==='TEXTAREA') {
      const {selectionStart:a,selectionEnd:b,value}=el;
      if(a!==b || value.slice(b).trim()) return false;
      const line=value.slice(0,a).split(/\r?\n/).at(-1);
      return line.trim()===suffix && (!suffix || line.endsWith(suffix));
    }
    const sel=getSelection();
    if (!sel?.rangeCount || !sel.isCollapsed || !el.contains(sel.anchorNode)) return false;
    const caret=sel.getRangeAt(0);
    const tail=caret.cloneRange();tail.setEnd(el,el.childNodes.length);
    if(tail.toString().trim()) return false;
    const start=caret.startContainer;
    const ancestor=(start.nodeType===1?start:start.parentElement)?.closest(block);
    const lineRoot=ancestor && el.contains(ancestor) ? ancestor : el;
    const before=caret.cloneRange();before.setStart(lineRoot,0);
    const fragment=before.cloneContents();
    for(const br of fragment.querySelectorAll('br')) br.replaceWith('\n');
    const line=fragment.textContent.split('\n').at(-1);
    return line.trim()===suffix && (!suffix || line.endsWith(suffix));
  }
  function removeCommand(el, symbol) {
    if (!atCommandPosition(el,symbol)) return false;
    if(el.tagName==='TEXTAREA'){
      const i=el.selectionStart;
      el.setRangeText('',i-symbol.length,i,'end');
      el.dispatchEvent(new InputEvent('input',{bubbles:true,composed:true,inputType:'deleteContentBackward'}));
      return true;
    }
    const sel=getSelection(), anchor=sel.anchorNode, end=sel.anchorOffset;
    // Committed text ordinarily ends in a text node. If a page rewrote control
    // markup or moved the caret, leave the draft alone instead of guessing.
    if(anchor?.nodeType!==3 || anchor.data.slice(end-symbol.length,end)!==symbol) return false;
    const range=document.createRange();range.setStart(anchor,end-symbol.length);range.setEnd(anchor,end);
    sel.removeAllRanges();sel.addRange(range);
    const prior=el.textContent;
    try{document.execCommand('delete',false);}catch{}
    if(el.textContent!==prior) return true;
    range.collapse(false);sel.removeAllRanges();sel.addRange(range);return false;
  }
  function readEditor(el) {
    if (el.tagName === 'TEXTAREA') return el.value;
    const children = [...el.children];
    const text = el.matches('.ql-editor') && children.length && children.every(x => x.matches(block)) &&
      [...el.childNodes].every(x => x.nodeType !== Node.TEXT_NODE || !x.data.trim())
      ? children.map(x => !x.textContent && x.childNodes.length <= 1 ? '' : (x.innerText ?? x.textContent ?? '')).join('\n')
      : (el.innerText ?? el.textContent ?? '').replace(/\n$/, '');
    return text.trim() ? text : '';
  }
  // Real editing command updates the browser's undo stack and fires input for Quill.
  // Do not mutate the page with innerHTML, invoke its private APIs, or click Send.
  function captureCaret(el){
    if(el.tagName==='TEXTAREA')return {offset:el.selectionStart, text:el.value};
    const sel=getSelection();
    return sel?.rangeCount && sel.isCollapsed && el.contains(sel.anchorNode)
      ? {range:sel.getRangeAt(0).cloneRange(),text:readEditor(el)} : null;
  }
  function insert(text, el = findEditor(), caret = null) {
    if (!el) return false;
    const {x, y} = {x: window.scrollX, y: window.scrollY};
    el.focus({preventScroll: true});
    if (el.tagName === 'TEXTAREA') {
      if(caret && caret.text!==el.value)return false;
      const offset=caret?.offset ?? el.value.length;
      const next = el.value.slice(0,offset) + text + el.value.slice(offset);
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, next);
      el.setSelectionRange(offset+text.length, offset+text.length);
      el.dispatchEvent(new InputEvent('input', {bubbles: true, composed: true, inputType: 'insertText', data: text}));
      return el.value === next;
    }
    const sel = getSelection();
    if (!sel || !document.execCommand) return false;
    if(caret && (!caret.range || !el.contains(caret.range.startContainer) || caret.text!==readEditor(el)))return false;
    const range = caret?.range || document.createRange();
    if(caret) { /* Use the restored trigger position. */ }
    else if (readEditor(el)) {
      let last = el;
      while (last.lastChild) last = last.lastChild;
      if (last.nodeType === Node.TEXT_NODE) range.setStart(last, last.length);
      else if (last.nodeName === 'BR') range.setStartBefore(last);
      else {range.selectNodeContents(last); range.collapse(false);}
      range.collapse(true);
    } else {
      range.selectNodeContents(el);
    }
    sel.removeAllRanges();
    sel.addRange(range);
    const before = readEditor(el);
    let ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch {}
    if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y);
    // Avoid duplicate insertion if a framework handled the edit despite returning false.
    return ok || readEditor(el) !== before;
  }
  const matches = (query, ...fields) => {
    const haystack = key(fields.join(' '));
    return key(query).split(' ').filter(Boolean).every(token => haystack.includes(token));
  };
  const prompt = (title, text) => {
    const value = String(text ?? '').replace(/\r\n?/g, '\n').trimEnd();
    const label = normalize(title) || [...normalize(value)].slice(0, 36).join('');
    if (!value.trim() || value.length > 50000 || label.length > 100) return null;
    return { title: label, text: value };
  };
  const api = {turn, listTurns, findEditor, replyFor, branchIdentities, findBranchTarget, branchFromReply, editorFor, atCommandPosition, removeCommand, readEditor, captureCaret, insert, matches, normalize, prompt};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.GeminiCompassAdapter = api;
})();

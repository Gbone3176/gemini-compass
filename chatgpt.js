(() => {
  'use strict';
  const base = globalThis.GeminiCompassAdapter;
  if (!base || location.origin !== 'https://chatgpt.com') return;

  // ChatGPT has both article/role and Chat/Work layouts. Limit every
  // selector to the main transcript or the actual message composer.
  const units = role => [
    '[data-message-author-role="'+role+'"]',
    '[data-content-search-unit-key$=":'+role+'"]',
    '[data-chatgpt-search-unit-key$=":'+role+'"]'
  ].join(',');
  const turn = units('user');
  const response = units('assistant');
  const wrapper = '[data-turn-key],article[data-turn],article[data-testid^="conversation-turn-"],[data-testid^="conversation-turn-"]';
  const wrappers = wrapper + ',' + turn + ',' + response;
  const editor = '#prompt-textarea[contenteditable="true"],textarea#prompt-textarea,form[data-chatgpt-composer] [contenteditable="true"][role="textbox"]';
  const nativeMore = '[data-testid="more-turn-actions-button"],[data-testid="more-actions-button"]';
  const moreWords = /^(?:more actions|more options|更多操作|更多选项|更多選項|其他操作|その他の操作)$/iu;
  const branchWords = /^(?:branch in (?:a )?new chat|在新(?:的)?(?:聊天|对话|對話)中(?:创建|建立|开启|開啟)?分支(?:对话|對話)?|(?:从|從)此(?:处|處)(?:新建|建立)分支|分支(?:到|至)新(?:的)?(?:聊天|对话|對話)|新しいチャットに分岐)$/iu;
  const branchIds = /^(?:branch-in-(?:a-)?new-chat(?:-button)?|branch-conversation(?:-button)?|branch-chat(?:-button)?)$/u;
  const idPattern = /^[A-Za-z0-9_-]{1,140}$/;
  const conversationPath = /^\/(?:g\/[A-Za-z0-9_-]+\/)?c\/[A-Za-z0-9_-]+\/?$/u;
  const snooze = ms => new Promise(resolve => setTimeout(resolve,ms));
  const mainSelector = 'main,[role="main"]';
  const transcriptAttributes = ['class','style','role','data-message-author-role',
    'data-content-search-unit-key','data-chatgpt-search-unit-key','data-message-id',
    'data-chatgpt-search-message-ids','data-turn-key','data-turn-id'];
  function available(node) {
    if (!node?.isConnected || node.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    for (let el=node;el && el!==document.body;el=el.parentElement) {
      const css=getComputedStyle(el);
      if (css.display==='none' || css.visibility==='hidden' || css.contentVisibility==='hidden') return false;
    }
    return true;
  }
  const rendered = el => available(el) && el.getClientRects().length > 0;
  const usable = el => rendered(el) && !el.closest('[disabled],[aria-disabled="true"]');
  function roleNodes(scope, selector) {
    return [...scope.querySelectorAll(selector)].filter(el => !el.parentElement?.closest(selector) && available(el));
  }
  const scopeOf=el=>el.closest(wrapper)||el;
  const visibleMains = (root=document) => [...root.querySelectorAll(mainSelector)]
    .filter(el=>!el.parentElement?.closest(mainSelector) && available(el));
  function transcriptMutation(change) {
    const target=change.target.nodeType===1?change.target:change.target.parentElement;
    if (!target) return false;
    const roles=turn+','+response;
    // A SPA can show an existing transcript by changing an ancestor's
    // visibility, or hydrate existing elements by adding role markers.
    if (change.type==='attributes') {
      if (target.closest(roles)) return true;
      if (change.attributeName?.startsWith('data-')) return !!target.closest(mainSelector);
      if (change.attributeName==='role' && change.oldValue==='main') return !!target.querySelector(roles);
      return !!(target.matches(mainSelector) || target.querySelector(roles));
    }
    const interesting=mainSelector+','+roles;
    return !!target.closest(roles) || [...change.addedNodes,...change.removedNodes]
      .some(n=>n.nodeType===1 && (n.matches(interesting) || n.querySelector(interesting)));
  }
  function scan(root=document) {
    const rows=[];
    const populated=visibleMains(root)
      .map(scope=>roleNodes(scope,turn+','+response))
      .filter(nodes=>nodes.some(el=>el.matches(turn)));
    // During navigation more than one old/new pane can remain mounted.
    // Do not merge them or use the first (possibly stale) transcript.
    if (populated.length!==1) return rows;
    let current=null, count=0;
    for (const el of populated[0]) {
      if (el.matches(turn)) {
        const body=el.matches('[data-user-message-bubble="true"]')?el:
          el.querySelector('[data-user-message-bubble="true"],.whitespace-pre-wrap')||el;
        const text=String(body.textContent ?? '').trimEnd();
        current={el,text,title:base.normalize(text)||'（无文字的提问）',reply:null};
        rows.push(current);
        count=0;
      } else if (current) {
        current.reply=++count===1?el:null;
        current.ambiguousReply=count>1;
      }
    }
    return rows;
  }
  const listTurns=scan;
  // Only cache turns with a message identity, never a text hash or ordinal
  // (identical questions and recycled virtual-list rows are both common).
  function questionKey({el}) {
    const scope=scopeOf(el), attr=(node,name)=>node?.getAttribute(name);
    const values=[
      attr(el,'data-message-id'),
      attr(el,'data-chatgpt-search-message-ids'),
      attr(el,'data-content-search-unit-key')?.split(':')[0],
      attr(el,'data-chatgpt-search-unit-key')?.split(':')[0],
      attr(scope,'data-turn-id'),attr(scope,'data-turn-key')
    ];
    return values.find(x=>x && idPattern.test(x))||null;
  }
  function scrollerFor(el) {
    for (let node=el?.parentElement;node;node=node.parentElement) {
      if (node.scrollHeight>node.clientHeight+1 &&
        /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)) return node;
    }
    return document.scrollingElement;
  }
  let pathForCache=location.pathname, known=new Map(), ordered=[], previousTop=null, scrollRoot=null;
  let lastLive=[], previousPane=[], lastWindow=[], recentDirection=0;
  function directoryTurns(){
    const path=location.pathname;
    if (path!==pathForCache) {
      if(lastLive.length) previousPane=lastLive;
      lastLive=[];known=new Map();ordered=[];previousTop=null;scrollRoot=null;lastWindow=[];recentDirection=0;
      pathForCache=path;
    }
    if (!conversationPath.test(path)) {
      const rows=scan();
      if(rows.length) lastLive=rows.map(({el})=>[new WeakRef(el),null]);
      return rows;
    }
    const live=scan().map(row=>({...row,dirKey:questionKey(row)}));
    // Route changes can precede DOM replacement. Do not seed a new directory
    // exclusively with the previous route's still-mounted transcript.
    if (previousPane.length && live.length) {
      const prior=new Map(previousPane.map(([ref,key])=>[ref.deref(),key]));
      if (live.every(row=>prior.has(row.el) && prior.get(row.el)===row.dirKey)) return [];
      previousPane=[];
    }
    const occurrences=new Map();
    for(const row of live) if(row.dirKey) occurrences.set(row.dirKey,(occurrences.get(row.dirKey)||0)+1);
    for(const row of live) if(occurrences.get(row.dirKey)>1) row.dirKey=null;
    const keyed=live.filter(row=>row.dirKey);
    const fresh=keyed.map(row=>row.dirKey), mounted=new Map(keyed.map(row=>[row.dirKey,row]));
    if(live.length) scrollRoot=scrollerFor(live[0].el);
    const currentTop=scrollRoot?.scrollTop;
    if (typeof currentTop==='number') {
      if (scrollRoot===document.scrollingElement || scrollRoot?.isConnected) {
        if(previousTop!=null && Math.abs(currentTop-previousTop)>=1) recentDirection=Math.sign(currentTop-previousTop);
        previousTop=currentTop;
      }
    }
    const retained=new Set(ordered), before=new Map();
    let remaining=[], previousAnchor=null;
    for (const key of fresh) {
      if (!retained.has(key)) {remaining.push(key);continue;}
      if(remaining.length){before.set(key,remaining);remaining=[];}
      previousAnchor=key;
    }
    if (previousAnchor) {
      const tail=remaining;
      ordered=ordered.flatMap(key=>[...(before.get(key)||[]),key,...(key===previousAnchor?tail:[])]);
    } else if(fresh.length) {
      ordered=recentDirection<0?[...fresh,...ordered]:[...ordered,...fresh];
    }
    const candidateIds=new Map(live.map(row=>[row,identity(row.el,row.reply)]));
    const idLabel=ids=>ids[0] && ids[0].kind+':'+ids[0].value;
    const counts=new Map();
    for (const ids of candidateIds.values()) {
      const label=idLabel(ids);
      if(label) counts.set(label,(counts.get(label)||0)+1);
    }
    for (const row of keyed) {
      const {dirKey,text,title,reply,ambiguousReply}=row;
      const ids=candidateIds.get(row);
      // Forget an ambiguous or changed answer when it is actually displayed.
      // A missing DOM node during scrolling does not revoke an observed ID.
      const savedReplyIds=ambiguousReply?[]:reply?
        (counts.get(idLabel(ids))===1?ids:[]):known.get(dirKey)?.savedReplyIds||[];
      row.savedReplyIds=savedReplyIds;
      known.set(dirKey,{dirKey,text,title,savedReplyIds});
    }
    if(live.length) lastLive=live.map(({el,dirKey})=>[new WeakRef(el),dirKey]);
    if(fresh.length) lastWindow=fresh;
    // Unkeyed nodes remain usable when loaded, but can't be safely re-identified.
    const looseBefore=new Map(), looseTail=[];
    let loose=[];
    for (const row of live) {
      if(!row.dirKey) {loose.push(row);continue;}
      if(loose.length){looseBefore.set(row.dirKey,loose);loose=[];}
    }
    looseTail.push(...loose);
    return ordered.flatMap(dirKey=>[...(looseBefore.get(dirKey)||[]),
      mounted.get(dirKey)||{...known.get(dirKey),el:null,reply:null}]).concat(looseTail);
  }
  async function locateDirectoryTurn(key,path,isActive=()=>true){
    // Scroll only the existing transcript. Never seek by text, open a new
    // page, or click native controls during a lookup.
    const end=Date.now()+10000;
    let previousRoot=null, lastTop=null, stalled=0, direction=0;
    do {
      if (!isActive() || location.pathname!==path) return null;
      const rows=directoryTurns(), target=rows.find(row=>row.dirKey===key);
      if(target?.el) return target.el;
      if(!target) return null;
      const goal=rows.indexOf(target);
      let nearest=-1;
      rows.forEach((row,i)=>{
        if(row.el && (nearest<0 || Math.abs(i-goal)<Math.abs(nearest-goal))) nearest=i;
      });
      if(nearest>=0) direction=Math.sign(goal-nearest);
      else if(!direction && lastWindow.length) {
        const anchor=rows.findIndex(row=>row.dirKey===lastWindow[0]);
        if(anchor>=0) direction=Math.sign(goal-anchor);
      }
      const root=nearest>=0?scrollerFor(rows[nearest].el):scrollRoot;
      if(root?.isConnected && direction){
        const top=root.scrollTop;
        stalled=root===previousRoot && Math.abs(top-lastTop)<1?stalled+1:0;
        previousRoot=root;lastTop=top;
        if(stalled>=8) return null;
        root.scrollTo({top:top+direction*Math.max(100,root.clientHeight*0.75),behavior:'instant'});
      }
      await snooze(150);
    }while(Date.now()<end);
    return null;
  }
  function replyInfo(query,reply=undefined) {
    if (!query?.isConnected) return null;
    if (reply===undefined) reply=scan().find(row=>row.el===query)?.reply;
    return reply?{reply,scope:scopeOf(reply),origin:scopeOf(query)}:null;
  }
  const replyFor=query=>replyInfo(query)?.reply||null;

  function identity(query, candidate) {
    const info=replyInfo(query,candidate);
    if (!info) return [];
    const {reply,scope,origin}=info;
    const self=reply.matches('[data-message-id]')?reply:reply.querySelector('[data-message-author-role="assistant"][data-message-id]');
    const ids=[
      ['reply',self?.getAttribute('data-message-id')],
      ['reply',reply.getAttribute('data-chatgpt-search-message-ids')],
      ['replyId',reply.getAttribute('data-content-search-unit-key')?.split(':')[0]],
      ['turn',scope!==origin?scope.getAttribute('data-turn-key'):null]
    ];
    // No ordinal IDs: the index can change as history is loaded, or when
    // switching a regenerated response. Prefer the actual assistant ID.
    const item=ids.find(([kind,value])=>value && idPattern.test(value) &&
      (kind==='reply'||/^(?:[a-f0-9]{16,64}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/iu.test(value)));
    return item?[{kind:item[0],value:item[1]}]:[];
  }
  const locate=ids=>listTurns().filter(({el,reply})=>identity(el,reply).some(a=>ids.some(b=>a.kind===b.kind&&a.value===b.value)));
  const branchIdentities=query=>{
    if (!conversationPath.test(location.pathname)) return [];
    const ids=identity(query);
    return ids.length && locate(ids).length===1?ids:[];
  };
  async function findBranchTarget(ids,path){
    const deadline=Date.now()+20000;
    let tries=0, started=false, lastRoot=null;
    do {
      if (location.pathname!==path) return {code:'B02'};
      const rows=locate(ids);
      if (rows.length===1) return {query:rows[0].el};
      if (rows.length>1) return {code:'B02'};
      if (++tries%3===0) {
        const live=listTurns();
        const child=live[0]?.el || visibleMains().flatMap(main=>roleNodes(main,response))[0];
        const root=child?scrollerFor(child):lastRoot;
        if(root?.isConnected && typeof root.scrollTo==='function'){
          // Only the new tab may scroll. Start at the most recent end once,
          // then step back with overlapping windows so the target can mount.
          const top=!started?root.scrollHeight:Math.max(0,root.scrollTop-Math.max(100,root.clientHeight*0.55));
          root.scrollTo({top,behavior:'instant'});
          started=true;lastRoot=root;
        }
      }
      await snooze(150);
    }while(Date.now()<deadline);
    return {code:'B02'};
  }
  function moreFor(query) {
    const info=replyInfo(query);
    if (!info) return null;
    const {reply,scope,origin}=info;
    const owned=el=>!el.closest('pre,code,[data-message-author-role="user"],[data-user-message-bubble="true"]') &&
      (reply.contains(el) || Boolean(reply.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING));
    const list=[...scope.querySelectorAll('button,[role="button"]')].filter(el=>owned(el)&&usable(el));
    const pinned=list.filter(el=>el.matches(nativeMore));
    if (pinned.length) return pinned.length===1?pinned[0]:null;
    const exact=list.filter(el=>['aria-label','title','data-state-label'].some(attr=>moreWords.test(base.normalize(el.getAttribute(attr)))));
    if (exact.length) return exact.length===1?exact[0]:null;
    // Some variants put the toolbar after the content unit but inside the
    // shared user+assistant wrapper. No global lookup or arbitrary clicking.
    if (scope===reply && origin.contains(reply)) {
      const next=reply.nextElementSibling;
      const exactNext=next?.matches(nativeMore)?[next]:[];
      return exactNext.length===1 && usable(exactNext[0])?exactNext[0]:null;
    }
    return null;
  }
  const menuOptions='[role="menuitem"],button';
  function branchChoice(menu) {
    const candidates=[...menu.querySelectorAll(menuOptions)].filter(usable).filter(el=>{
      if (branchIds.test(el.getAttribute('data-testid')||'')) return true;
      return [el.getAttribute('aria-label'),el.textContent].some(t=>branchWords.test(base.normalize(t).replace(/[.。…]+$/u,'')));
    });
    const leaves=candidates.filter(el=>!candidates.some(other=>other!==el&&el.contains(other)));
    return leaves.length===1?leaves[0]:null;
  }
  const menus=()=>[...document.querySelectorAll('[role="menu"]')].filter(rendered);
  async function branchFromReply(initial,ids,{onStep=()=>{}}={}) {
    const path=location.pathname;
    const reacquire=()=>{const rows=locate(ids);return rows.length===1?rows[0].el:null;};
    let trigger=null;
    const deadline=Date.now()+3500;
    do {
      if (location.pathname!==path) return 'B05';
      const query=reacquire();
      if (query) {
        const reply=replyFor(query);
        reply?.scrollIntoView({block:'end',behavior:'instant'});
        trigger=moreFor(query);
        if (trigger && query===reacquire()) break;
      }
      await snooze(80);
    }while(Date.now()<deadline);
    if (!trigger) return 'B031';
    if (location.pathname!==path || trigger!==moreFor(reacquire())) return 'B05';
    const before=new Set(menus()), wasOpen=trigger.getAttribute('aria-expanded')==='true';
    // Radix-style menus open on pointerdown, unlike some older variants
    // whose native control listens for click. Never click a second control.
    if (!wasOpen) {
      const rect=trigger.getBoundingClientRect();
      trigger.dispatchEvent(new PointerEvent('pointerdown',{
        bubbles:true,cancelable:true,composed:true,button:0,buttons:1,
        pointerType:'mouse',isPrimary:true,clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2
      }));
      await snooze(80);
      if (trigger.isConnected && trigger.getAttribute('aria-expanded')!=='true' && !menus().some(el=>!before.has(el))) trigger.click();
    }
    onStep('menu');
    const end=Date.now()+3800;
    let sawMenu=false;
    do {
      if (location.pathname!==path || !reacquire()) return 'B05';
      const current=trigger.isConnected?trigger:moreFor(reacquire());
      const linked=document.getElementById(current?.getAttribute('aria-controls')||'');
      const fresh=menus().filter(el=>!before.has(el));
      const menu=rendered(linked) && (wasOpen||!before.has(linked))?linked:(fresh.length===1?fresh[0]:null);
      if (menu) {
        sawMenu=true;
        const choice=branchChoice(menu);
        if (choice) {choice.click();return 'invoked';}
      }
      await snooze(60);
    }while(Date.now()<end);
    return sawMenu?'B04':'B032';
  }
  function editorFor(target) {
    if (target?.nodeType!==1) target=target?.parentElement;
    const el=target?.closest(editor);
    return el && el.closest(mainSelector) && !el.closest(wrappers) &&
      usable(el) && !el.readOnly && el.getAttribute('contenteditable')!=='false' ? el : null;
  }
  function findEditor(root=document) {
    const focused=editorFor(root.activeElement);
    if (focused) return focused;
    const candidates=visibleMains(root).flatMap(scope=>[...scope.querySelectorAll(editor)]).filter(el=>editorFor(el)===el);
    return candidates.length===1?candidates[0]:null;
  }
  globalThis.GeminiCompassAdapter={...base,site:'ChatGPT',turn,response,listTurns,replyFor,branchIdentities,findBranchTarget,branchFromReply,directoryTurns,locateDirectoryTurn,
    editorFor,findEditor,conversationPath,transcriptMutation,transcriptAttributes,isPage:path=>/^(?:\/$|\/(?:c|g|share)(?:\/|$))/u.test(path)};
})();

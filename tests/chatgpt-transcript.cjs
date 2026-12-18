const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const base=require('../adapter');
const source=readFileSync(path.join(__dirname,'../chatgpt.js'),'utf8');
const selectorsFor={main:['main','[role="main"]'],user:['[data-message-author-role="user"]','[data-chatgpt-search-unit-key$=":user"]'],assistant:['[data-message-author-role="assistant"]']};
class Element {
  constructor(text='',markers=[]){
    this.textContent=text;this.markers=new Set(markers);this.children=[];
    this.isConnected=true;this.nodeType=1;this.css={};this.parentElement=null;this.attrs={};
  }
  getAttribute(key){return this.attrs[key]??null;}
  replace(...nodes){for(const old of this.children){old.isConnected=false;old.parentElement=null;}this.children=[];for(const el of nodes)el.isConnected=true;this.append(...nodes);}
  append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
  matches(selector){return selector.split(',').some(s=>this.markers.has(s)||(s==='[data-message-id]' && Object.hasOwn(this.attrs,'data-message-id')));}
  closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector)||null;}
  querySelectorAll(selector){return this.children.flatMap(el=>[...(el.matches(selector)?[el]:[]),...el.querySelectorAll(selector)]);}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
}
function fixture(){
  const document=new Element(), root=new Element(), body=new Element();
  document.body=body;document.append(root);root.append(body);
  const context={document,setTimeout,location:{origin:'https://chatgpt.com',pathname:'/c/a'},
    getComputedStyle:node=>node.css,GeminiCompassAdapter:base};
  vm.runInNewContext(source,context);
  const A=context.GeminiCompassAdapter;
  const row=(marker,text)=>new Element(text,[selectorsFor[marker][0]]);
  const titles=()=>Array.from(A.listTurns(),x=>x.title);
  return {A,body,row,titles,context,document};
}
const attr=(target,attributeName,oldValue=null)=>({type:'attributes',target,attributeName,oldValue});
test('same-tab switch ignores a retained hidden main and follows the pane shown via ancestor CSS',()=>{
  const {A,body,row,titles}=fixture();
  const aCont=new Element(),bCont=new Element();
  const a=row('main',''),b=row('main','');
  const hello=row('user','Session A'), reply=row('assistant','Reply A');
  a.append(hello,reply);b.append(row('user','Session B'));
  aCont.append(a);bCont.append(b);body.append(aCont,bCont);
  bCont.css.display='none';
  assert.deepEqual(titles(),['Session A']);
  assert.equal(A.replyFor(hello),reply);
  aCont.css.display='none';
  assert.deepEqual(titles(),[]);
  bCont.css.display='block';
  assert.equal(A.transcriptMutation(attr(bCont,'class')),true);
  assert.deepEqual(titles(),['Session B']);
  assert.equal(A.replyFor(hello),null);
  bCont.css.display='none';aCont.css.display='block';
  assert.deepEqual(titles(),['Session A']);
});
test('hydrated role markers, ancestor visibility and DOM replacement trigger rescans without unrelated class churn',()=>{
  const {A,body,row,titles}=fixture();
  const main=row('main',''), delayed=new Element('Hydrated'), unrelated=new Element();
  body.append(main,unrelated);main.append(delayed);
  assert.deepEqual(titles(),[]);
  delayed.markers.add(selectorsFor.user[1]);
  assert.equal(A.transcriptMutation(attr(delayed,'data-chatgpt-search-unit-key')),true);
  assert.deepEqual(titles(),['Hydrated']);
  delayed.markers.delete(selectorsFor.user[1]);
  assert.equal(A.transcriptMutation(attr(delayed,'data-chatgpt-search-unit-key')),true);
  assert.deepEqual(titles(),[]);
  assert.equal(A.transcriptMutation(attr(unrelated,'class')),false);
  assert.equal(A.transcriptMutation({target:body,type:'childList',addedNodes:[main],removedNodes:[]}),true);
});
test('two visible transcript panes are not merged, one current pane is selected on hide',()=>{
  const {A,body,row,titles}=fixture();
  const a=row('main',''),b=row('main','');body.append(a,b);
  a.append(row('user','Stale'));b.append(row('user','Current'));
  assert.deepEqual(titles(),[]);
  a.markers.add('[aria-hidden="true"]');
  assert.equal(A.transcriptMutation(attr(a,'aria-hidden')),true);
  assert.deepEqual(titles(),['Current']);
});
function longChat(){
  const f=fixture(), main=f.row('main','');
  f.body.append(main);
  const scroll=new Element();
  scroll.scrollTop=800;scroll.scrollHeight=4000;scroll.clientHeight=500;
  scroll.css.overflowY='auto';main.append(scroll);
  const q=(key,text=key)=>{
    const el=f.row('user',text);el.attrs['data-message-id']=key;return el;
  };
  const put=(...entries)=>scroll.replace(...entries);
  const directory=()=>Array.from(f.A.directoryTurns(),r=>[r.dirKey,r.text,!!r.el]);
  return {...f,main,scroll,q,put,directory};
}
test('cache prepends earlier pages, retains unloaded rows and reuses keys on remount',()=>{
  const {scroll,q,put,directory}=longChat();
  put(q('b'),q('c','Same text'),q('d','Same text'));
  assert.deepEqual(directory(),[['b','b',true],['c','Same text',true],['d','Same text',true]]);
  scroll.scrollTop=400;put(q('a'),q('b'));
  assert.deepEqual(directory(),[['a','a',true],['b','b',true],['c','Same text',false],['d','Same text',false]]);
  scroll.scrollTop=800;put(q('c','Edited C'),q('d','Same text'),q('e'));
  assert.deepEqual(directory(),[['a','a',false],['b','b',false],['c','Edited C',true],['d','Same text',true],['e','e',true]]);
});
test('cache is scoped to the active route and rejects its previous mounted pane',()=>{
  const {context,q,put,directory}=longChat();
  put(q('A1'));
  assert.deepEqual(directory(),[['A1','A1',true]]);
  context.location.pathname='/c/b';
  assert.deepEqual(directory(),[]);
  put();
  assert.deepEqual(directory(),[]);
  put(q('B1'));
  assert.deepEqual(directory(),[['B1','B1',true]]);
  context.location.pathname='/c/a';
  assert.deepEqual(directory(),[]);
  put(q('A1'));
  assert.deepEqual(directory(),[['A1','A1',true]]);
});
test('unloaded item resolves by scrolling the existing container to the matching ID',async()=>{
  const {A,scroll,q,put,directory}=longChat();
  put(q('b'),q('c'));
  directory();
  scroll.scrollTop=350;put(q('a'),q('b'));
  directory();
  const c=q('c','loaded again');const steps=[];
  scroll.scrollTo=({top})=>{
    steps.push(top);scroll.scrollTop=top;
    if(top>500) put(q('b'),c);
  };
  assert.equal(await A.locateDirectoryTurn('c','/c/a'),c);
  assert.ok(steps[0]>350);
  assert.equal(await A.locateDirectoryTurn('c','/c/b'),null);
  assert.equal(await A.locateDirectoryTurn('c','/c/a',()=>false),null);
});

const saved=(A,key)=>Array.from(A.directoryTurns().find(r=>r.dirKey===key)?.savedReplyIds??[],x=>x.kind+':'+x.value);
test('branch target survives unload but not a visible ambiguous or replaced answer',()=>{
  const {A,row,q,put,context}=longChat();
  const reply=id=>{const el=row('assistant',id);el.attrs['data-message-id']=id;return el;};
  put(q('a'),reply('a1'),q('b'),reply('b1'));
  assert.deepEqual(saved(A,'b'),['reply:b1']);
  put(q('a'),reply('a1'));
  assert.deepEqual(saved(A,'b'),['reply:b1']);
  put(q('a'),reply('a1'),q('b'));
  assert.deepEqual(saved(A,'b'),['reply:b1']);
  put(q('b'),reply('b1'),reply('b2'));
  assert.deepEqual(saved(A,'b'),[]);
  put(q('b'),reply('b2'));
  assert.deepEqual(saved(A,'b'),['reply:b2']);
  context.location.pathname='/c/different';
  assert.deepEqual(saved(A,'b'),[]);
});
test('new-tab lookup scrolls through the mounted slice and matches the cached answer by ID',async()=>{
  const {A,row,q,put,scroll}=longChat();
  const answer=id=>{const el=row('assistant',id);el.attrs['data-message-id']=id;return el;};
  const target=q('t'),seen=[];
  put(q('end'),answer('end-r'));
  scroll.scrollTo=({top})=>{
    seen.push(top);scroll.scrollTop=Math.min(top,3500);
    if(seen.length===2) put(q('other'),answer('unrelated'),target,answer('target-r'));
  };
  const located=await A.findBranchTarget([{kind:'reply',value:'target-r'}],'/c/a');
  assert.equal(located.query,target);
  assert.equal(seen[0],scroll.scrollHeight);
  assert.ok(seen[1]<seen[0]);
  assert.equal((await A.findBranchTarget([{kind:'reply',value:'target-r'}],'/c/other')).code,'B02');
});

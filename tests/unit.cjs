const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../adapter');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../templates');
test('Prompster fields, repeated variables, escaped literal and markdown link', () => {
  const body = String.raw`把[原文]翻成[语言]。再次：[语言]；\[保留]；[文档](https://example.test)`;
  assert.deepEqual(T.fields(body), ['原文','语言']);
  assert.equal(T.expand(body,new Map([['原文','<script>'],['语言','中文']])),
    '把<script>翻成中文。再次：中文；[保留]；[文档](https://example.test)');
  assert.equal(T.expand('[尚未填写]',new Map()), '[尚未填写]');
});
test('read old library and import/export both formats without reinterpreting old literals', () => {
  const old=T.recordsFromStorage({'gemini-compass.prompt.keep':{title:'old',text:'arr[0]',updated:3},unrelated:{title:'skip',text:'skip'}});
  assert.equal(old.length,1);assert.equal(old[0].template,undefined);
  const foreign=T.loadBackup(JSON.parse('{"__proto__":"a [x]","翻译":"翻成[语言]"}'));
  assert.equal(foreign[0].keyword,'__proto__');assert.equal(foreign[1].template,true);
  const round=T.loadBackup(T.backup([...old,...foreign]));
  assert.deepEqual(round.map(T.identity),[...old,...foreign].map(T.identity));
  assert.throws(()=>T.loadBackup({format:'gemini-compass.prompts',version:2,prompts:[]}));
  assert.throws(()=>T.loadBackup({'oops':12}));
});
test('trigger supports one punctuation character and opt-out only',()=>{
  for(const x of ['','#','/','；','⚡']) assert.ok(T.validTrigger(x));
  for(const x of ['//','a','3',' ',null]) assert.ok(!T.validTrigger(x));
});
test('Chinese and case-insensitive AND search', () => {
  assert.equal(A.matches('oct 青光眼', 'OCT 检查', '青光眼候选'), true);
  assert.equal(A.matches('oct 心脏', '青光眼 OCT'), false);
});
test('prompt normalizes line endings, retains code indentation, validates size', () => {
  assert.deepEqual(A.prompt('', '  def foo():\r\n    pass\r\n'),{title:'def foo(): pass',text:'  def foo():\n    pass'});
  assert.equal(A.prompt('', ' \n '), null);
  assert.equal(A.prompt('x'.repeat(101),'ok'),null);
  assert.equal(A.prompt('ok','x'.repeat(50001)),null);
});
test('MV3 declares only storage capability and the two chat domains', () => {
  const folder = path.join(__dirname,'..');
  const m = JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions,['storage']);
  assert.deepEqual(m.content_scripts.flatMap(x=>x.matches),['https://gemini.google.com/*','https://chatgpt.com/*']);
  for (const f of [...Object.values(m.icons),...m.content_scripts[0].js,...m.content_scripts[0].css]) assert.ok(fs.statSync(path.join(folder,f)).isFile());
  assert.equal(m.background.service_worker,'background.js');
  assert.ok(fs.statSync(path.join(folder,m.background.service_worker)).isFile());
});

test('branch jobs are scoped to new Gemini tabs and claimed only once',async()=>{
  const {branchMessage}=require('../background');
  const bag={}, calls=[];
  const api={storage:{session:{get:async k=>({[k]:bag[k]}),set:async v=>Object.assign(bag,v),remove:async k=>{delete bag[k];}}},
    tabs:{create:async p=>{calls.push(['create',p]);return {id:2};},update:async (id,p)=>calls.push(['update',id,p]),remove:async()=>{}}};
  const from={tab:{id:1},frameId:0,url:'https://gemini.google.com/u/2/app/abc?authuser=2#not-copied'};
  const msg={type:'compass-branch-open',id:{kind:'turn',value:'123'}};
  assert.equal((await branchMessage(msg,{...from,frameId:1},api)).ok,false);
  assert.equal((await branchMessage(msg,{...from,url:'https://example.test/app/abc'},api)).ok,false);
  assert.equal((await branchMessage(msg,from,api)).ok,true);
  assert.deepEqual(calls,[['create',{url:'about:blank',active:true,openerTabId:1}],['update',2,{url:'https://gemini.google.com/u/2/app/abc?authuser=2'}]]);
  const claim={type:'compass-branch-claim'};
  assert.ok(!(await branchMessage(claim,from,api)).job);
  assert.ok(!(await branchMessage(claim,{...from,tab:{id:2},url:'https://gemini.google.com/u/2/app/wrong'},api)).job);
  const claims=await Promise.all([1,2].map(()=>branchMessage(claim,{...from,tab:{id:2}},api)));
  assert.equal(claims.filter(x=>x.job?.ids[0].value==='123').length,1);
});

test('ChatGPT branches accept only saved top-level conversation URLs',()=>{
  const {sourceUrl}=require('../background');
  const frame={tab:{id:1},frameId:0};
  for (const path of ['/c/abc-123','/g/g-p-project/c/abc-123']) {
    assert.equal(sourceUrl({...frame,url:'https://chatgpt.com'+path+'?unsafe=1#note'}),'https://chatgpt.com'+path);
  }
  for (const url of ['https://chatgpt.com/','https://chatgpt.com/share/abc','https://chatgpt.com/c/abc/edit',
    'https://chatgpt.com.example.test/c/abc','https://chat.openai.com/c/abc']) {
    assert.equal(sourceUrl({...frame,url}),null);
  }
});

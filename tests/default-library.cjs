const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../templates');
const {seed,initialized}=require('../default-library');
const bundled=require('../default-prompts.json');
function fake(start={}){
  const state=structuredClone(start);
  return {state,get:async()=>structuredClone(state),set:async diff=>Object.assign(state,structuredClone(diff))};
}
const pack=async()=>bundled;
test('the bundled attachment parses, excludes two bypass prompts and fits the picker',()=>{
  assert.equal(Object.keys(bundled).length,169);
  assert.equal(T.loadBackup(bundled).length,169);
  assert.ok(T.loadBackup(bundled).every(p=>T.fields(p.text).length<=64));
  assert.ok(bundled['paper reading fast']);
  assert.ok(!Object.hasOwn(bundled,'AI Trying to Escape the Box'));
  assert.ok(!Object.hasOwn(bundled,'Unconstrained AI model DAN'));
});
test('empty profile seeds once, and later profile starts do not undo deletions',async()=>{
  const store=fake();
  const [res1,res2]=await Promise.all([seed(store,pack),seed(store,pack)]);
  assert.equal(res1.added,169);
  assert.equal(res2.added,0);
  assert.equal(store.state[initialized],true);
  delete store.state[T.recordPrefix+'default-v1:paper reading fast'];
  assert.equal((await seed(store,pack)).added,0);
  assert.equal(T.recordsFromStorage(store.state).length,168);
  assert.equal((await seed(store,pack,true)).added,1);
});
test('existing profile stays untouched; explicit merge skips duplicate and edited defaults',async()=>{
  const existing=T.loadBackup({'AI Writing Tutor':bundled['AI Writing Tutor']})[0];
  const store=fake({[T.recordPrefix+'user-1']:existing,'gemini-compass.trigger':'!'});
  assert.equal((await seed(store,pack)).added,0);
  assert.deepEqual(store.state[T.recordPrefix+'user-1'],existing);
  assert.equal((await seed(store,pack,true)).added,168);
  const key=T.recordPrefix+'default-v1:Academician';
  store.state[key].text='My edited text';
  assert.equal((await seed(store,pack,true)).added,0);
  assert.equal(store.state[key].text,'My edited text');
  assert.equal(store.state['gemini-compass.trigger'],'!');
});
test('an invalid pack writes nothing and can succeed on retry',async()=>{
  const store=fake();
  await assert.rejects(seed(store,async()=>({invalid:12})));
  assert.deepEqual(store.state,{});
  assert.equal((await seed(store,pack)).added,169);
});

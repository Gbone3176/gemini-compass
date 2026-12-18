'use strict';
const prefix='fork-tab:';
function sourceUrl(sender){
  if(sender?.frameId!==0 || !Number.isInteger(sender?.tab?.id))return null;
  try {
    const url=new URL(sender.url);
    const gemini=url.origin==='https://gemini.google.com' && /^\/(?:u\/\d+\/)?app\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
    const chatgpt=url.origin==='https://chatgpt.com' && /^\/(?:g\/[A-Za-z0-9_-]+\/)?c\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
    if(!gemini && !chatgpt)return null;
    const user=url.searchParams.get('authuser');
    url.hash='';url.search='';
    if(gemini && /^\d{1,3}$/.test(user||''))url.searchParams.set('authuser',user);
    return url.href;
  }catch{return null;}
}
const kinds=new Set(['turn','reply','groupId','replyId']);
function validIdentity(id){
  return Boolean(id && kinds.has(id.kind) && typeof id.value==='string' && /^[A-Za-z0-9_-]{1,140}$/.test(id.value));
}
const validIds=ids=>Array.isArray(ids) && ids.length>0 && ids.length<=4 && ids.every(validIdentity);
const claims=new Set();
async function branchMessage(message,sender,browser=chrome){
  const url=sourceUrl(sender);
  if(!url)return {ok:false};
  const store=browser.storage.session;
  if(message.type==='compass-branch-claim'){
    const key=prefix+sender.tab.id;
    if(claims.has(key))return {ok:true};
    claims.add(key);
    try{
      const job=(await store.get(key))[key];
      if(!job || job.url!==url)return {ok:true};
      await store.remove(key);
      return {ok:true,job:job.until>Date.now() && validIds(job.ids)?job:null};
    }finally{claims.delete(key);}
  }
  const ids=message.ids ?? (message.id?[message.id]:[]);
  if(message.type!=='compass-branch-open'||!validIds(ids))return {ok:false};
  // Open a new, separate tab first; save a tab-scoped job before navigating.
  const tab=await browser.tabs.create({url:'about:blank',active:true,openerTabId:sender.tab.id});
  const key=prefix+tab.id;
  try{
    await store.set({[key]:{url,ids,until:Date.now()+90000}});
    await browser.tabs.update(tab.id,{url});
    return {ok:true};
  }catch(err){
    await Promise.allSettled([store.remove(key),browser.tabs.remove(tab.id)]);
    throw err;
  }
}
if(typeof module!=='undefined')module.exports={branchMessage,sourceUrl,validIdentity};
else {
  importScripts('templates.js','default-library.js');
  const loadDefaults=merge=>globalThis.GeminiCompassDefaultLibrary.seed(chrome.storage.local,async()=>{
    const response=await fetch(chrome.runtime.getURL('default-prompts.json'));
    if(!response.ok)throw new Error('Local default prompt file unavailable.');
    return response.json();
  },merge);
  chrome.runtime.onInstalled.addListener(({reason})=>{
    if(reason==='install'||reason==='update') void loadDefaults(false).catch(()=>{});
  });
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
    if(['compass-defaults-init','compass-defaults-merge'].includes(message?.type)){
      let url;
      try{url=new URL(sender.url);}catch{return false;}
      if(sender.id!==chrome.runtime.id || sender.frameId!==0 ||
        !['https://gemini.google.com','https://chatgpt.com'].includes(url.origin))return false;
      loadDefaults(message.type==='compass-defaults-merge').then(result=>reply({ok:true,...result}),()=>reply({ok:false}));
      return true;
    }
    if(!['compass-branch-open','compass-branch-claim'].includes(message?.type))return false;
    branchMessage(message,sender).then(reply,()=>reply({ok:false}));return true;
  });
  chrome.tabs.onRemoved.addListener(id=>{chrome.storage.session.remove(prefix+id).catch(()=>{});});
}

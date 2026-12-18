(() => {
  'use strict';
  const T=typeof module!=='undefined' && module.exports?require('./templates'):globalThis.GeminiCompassTemplates;
  const initialized='gemini-compass.default-library.initialized';
  // Serialize across all tabs so an install and a manual merge can't race.
  let pending=Promise.resolve();
  function seed(storage,readPack,merge=false){
    const job=pending.then(async()=>{
      let state=await storage.get(null);
      const hasRecords=bag=>Object.keys(bag).some(key=>key.startsWith(T.recordPrefix));
      if(!merge && state[initialized]) return {added:0,skipped:0};
      if(!merge && hasRecords(state)){
        await storage.set({[initialized]:true});
        return {added:0,skipped:0};
      }
      const rows=T.loadBackup(await readPack());
      state=await storage.get(null);
      if(!merge && (state[initialized] || hasRecords(state))){
        if(!state[initialized]) await storage.set({[initialized]:true});
        return {added:0,skipped:0};
      }
      const existing=new Set(T.recordsFromStorage(state).map(T.identity));
      const update={[initialized]:true};
      let added=0;
      for(const row of rows){
        const id=T.identity(row);
        // Store a stable key based on the template title. Keep it if the
        // user edited their built-in copy, even if the body has changed.
        const key=T.recordPrefix+'default-v1:'+row.title;
        if(existing.has(id)||Object.hasOwn(state,key)||Object.hasOwn(update,key))continue;
        update[key]={...row,updated:0};
        existing.add(id);added++;
      }
      await storage.set(update);
      return {added,skipped:rows.length-added};
    });
    pending=job.catch(()=>{});
    return job;
  }
  const api={seed,initialized};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else globalThis.GeminiCompassDefaultLibrary=api;
})();

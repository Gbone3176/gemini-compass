(() => {
  'use strict';
  const tokens = /\\([\[\]\\])|\[([^\[\]\r\n]{1,80})\](?!\()/gu;
  function fields(text) {
    return [...new Set([...String(text).matchAll(tokens)].filter(x => x[2]?.trim()).map(x => x[2].trim()))];
  }
  function expand(text, values) {
    return String(text).replace(tokens, (full, literal, name) =>
      literal ?? (values.get(name.trim()) || full));
  }
  const recordPrefix = 'gemini-compass.prompt.';
  function cleanRecord(raw) {
    if (!raw || typeof raw.text !== 'string' || !raw.text.trim() || raw.text.length > 50000 ||
      typeof raw.title !== 'string' || !raw.title.trim() || raw.title.length > 100) return null;
    const record = {title:raw.title, text:raw.text, updated:Number.isFinite(raw.updated) ? raw.updated : Date.now()};
    if (raw.template === true) record.template = true;
    if (typeof raw.keyword === 'string' && raw.keyword.trim()) record.keyword = raw.keyword.trim().slice(0,100);
    if (record.template && raw.fields && typeof raw.fields === 'object') {
      const config = Object.create(null);
      for (const name of fields(record.text)) {
        if (!Object.hasOwn(raw.fields,name)) continue;
        const row = raw.fields[name];
        if (!row || typeof row !== 'object') continue;
        config[name] = {defaultValue:typeof row.defaultValue === 'string' ? row.defaultValue.slice(0,50000) : '',
          required:row.required === true,multiline:row.multiline === true};
      }
      record.fields = config;
    }
    return record;
  }
  function recordsFromStorage(storage) {
    return Object.entries(storage).flatMap(([key, value]) => {
      if (!key.startsWith(recordPrefix)) return [];
      const record = cleanRecord(value);
      return record ? [{...record,id:key.slice(recordPrefix.length)}] : [];
    });
  }
  const backup = rows => ({format:'gemini-compass.prompts',version:1,prompts:rows.map(cleanRecord).filter(Boolean)});
  function loadBackup(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('不支持的 JSON 格式。');
    let entries;
    if (input.format === 'gemini-compass.prompts') {
      if (input.version !== 1 || !Array.isArray(input.prompts)) throw new Error('不支持此备份版本。');
      entries = input.prompts;
    } else if (Object.keys(input).some(k => k.startsWith(recordPrefix))) {
      entries = Object.entries(input).filter(([k])=>k.startsWith(recordPrefix)).map(([,p])=>p);
    } else if (Object.values(input).every(v => typeof v === 'string')) {
      // Prompster stores/exports a plain keyword -> template dictionary.
      entries = Object.entries(input).map(([keyword,text]) => ({title:keyword,keyword,text,template:true}));
    } else throw new Error('请选择 Gemini Compass 或 Prompster 导出的 JSON。');
    if (entries.length > 2000) throw new Error('单次导入最多 2,000 条提示词。');
    const rows = entries.map(cleanRecord);
    if (rows.some(x => !x)) throw new Error('备份含无效提示词，未导入任何内容。');
    return rows;
  }
  function identity(row) {
    const x = cleanRecord(row);
    return JSON.stringify([x.title,x.text,x.keyword || '',x.template || false,
      fields(x.text).filter(k=>x.fields && Object.hasOwn(x.fields,k)).map(k=>[k,x.fields[k]])]);
  }
  const validTrigger = key => key === '' || (typeof key === 'string' && /^[\p{P}\p{S}]$/u.test(key));
  const api={fields,expand,cleanRecord,recordsFromStorage,backup,loadBackup,identity,recordPrefix,validTrigger};
  if (typeof module !== 'undefined' && module.exports) module.exports=api;
  else globalThis.GeminiCompassTemplates=api;
})();

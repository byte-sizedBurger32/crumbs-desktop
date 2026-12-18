import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import path from 'node:path';
import {emptyData,validateData} from '../model.js';
import {mergeWorkspace} from '../sync.js';
import {moveAnchor} from '../anchors.js';
export function createStore(file,onChange) {
  let data = emptyData(), error = '';
  try {if (existsSync(file)) data = validateData(JSON.parse(readFileSync(file,'utf8')));} catch {error = 'Saved data could not be read. Existing data has not been overwritten. Restore a JSON backup to continue.';}
  function read() {return error ? {error} : {data:structuredClone(data)};}
  function write(next,sender) {
    const validated = validateData(next);
    try {mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(validated,null,2),'utf8');renameSync(file+'.tmp',file);}
    catch {throw Error('Changes could not be saved. Export your workspace before closing Crumbs.');}
    data = structuredClone(validated); error = ''; onChange?.(structuredClone(data),sender); return {ok:true,data:structuredClone(data)};
  }
  function save(desired,base,sender) {
    // Explicit restore is the only way the UI replaces an unreadable file.
    if (error && base?.tasks?.length) throw Error(error);
    const next = base && !error ? mergeWorkspace(validateData(base),validateData(desired),data) : validateData(desired);
    return write(next,sender);
  }
  function mutate(action,sender) {
    if (error) throw Error(error);
    const next = structuredClone(data); const result = action(next); const saved = write(next,sender); return {...saved,result};
  }
  function editNote(id,field,value,expected,sender) {
    return mutate(next=>{
      const note = next.notes.find(note=>note.id === id); if (!note || !['title','body'].includes(field) || typeof value !== 'string') throw Error('Note not found.');
      if (note[field] !== expected) throw Error('This note changed in another window. Your draft is kept here; reopen the note to reload.');
      if (field === 'body') next.tasks.forEach(task=>{if (task.source?.noteId === id) task.source = moveAnchor(task.source,note.body,value);});
      note[field] = value;
    },sender);
  }
  return {read,save,mutate,editNote};
}

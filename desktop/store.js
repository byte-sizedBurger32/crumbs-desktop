import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,copyFileSync,openSync,fsyncSync,closeSync,readdirSync,statSync,unlinkSync,constants} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import path from 'node:path';
import {emptyData,validateData} from '../src/model.js';
import {mergeWorkspace} from '../src/sync.js';
import {usesNewFields} from '../src/pan-privacy.js';
import {moveItemPassages} from '../src/anchors.js';
import {MAX_WORKSPACE_BYTES,IMAGE_EXTENSIONS,imageReference,imageFileName,validateImageBytes} from '../src/attachments.js';
import {createLock,openLock,seal,unseal,isSealed,sealText,unsealText,readEnvelope} from './vault.js';
import {silentLog,reason} from './log.js';
// Flush before the rename so a power loss cannot leave an empty file in place of the workspace.
function replaceFile(file,contents) {
  const handle = openSync(file+'.tmp','w');
  try {writeFileSync(handle,contents);fsyncSync(handle);} finally {closeSync(handle);}
  renameSync(file+'.tmp',file);
}
const base = file=>file.replace(/\.json$/,'');
export const backupPath = file=>base(file)+'.backup.json';
export const legacyPath = file=>base(file)+'.before-1.4.json';
export const privacyBackupFolder = file=>path.join(path.dirname(file),'before-v2.0');
const READ_ERROR = 'Saved data could not be read. Existing data has not been overwritten. Restore a JSON backup to continue.';
const IMAGE_FILE = /^[0-9a-f]{32}\.(png|jpg|webp)$/;
const attachmentsOf = data=>[...data.tasks,...data.notes,...(data.schedules || [])].flatMap(item=>item.attachments || []);
export function createStore(file,onChange,{activity,log=silentLog}={}) {
  const folder = path.join(path.dirname(file),'images'),written = new Map(),sizes = new Map();
  let data = emptyData(), error = '', key = null, lock = null, envelope = null, busy = false, expectedStamp;
  const imagePath = name=>path.join(folder,name);
  const encode = text=>key ? sealText(key,lock,text) : text;
  const activityStamp=()=>{try{const stat=statSync(file,{bigint:true});return `${stat.mtimeNs}:${stat.size}`;}catch{return null;}};
  const workspaceStamp=()=>{
    try {
      const stat=statSync(file,{bigint:true});
      return stat.isFile() ? `${stat.dev}:${stat.ino}:${stat.mtimeNs}:${stat.ctimeNs}:${stat.size}` : undefined;
    } catch (failure) {return failure.code === 'ENOENT' ? null : undefined;}
  };
  function siblings() {
    const prefix = path.basename(base(file))+'.';
    const copies = readdirSync(path.dirname(file)).filter(name=>name.startsWith(prefix) && /\.(backup|before-1\.4|damaged-\d+)\.json$/.test(name)).map(name=>path.join(path.dirname(file),name));
    return [...copies,...backupFolders().map(name=>path.join(name,path.basename(file))).filter(existsSync)];
  }
  // Copies made before a privacy setting or an archived task first changed the workspace. The passphrase lock covers them too.
  function backupFolders() {const folder = privacyBackupFolder(file);try {return readdirSync(folder).filter(name=>/^\d{4}-\d{2}-\d{2}-\d{6}$/.test(name)).map(name=>path.join(folder,name));} catch {return [];}}
  const imageFiles = ()=>[folder,...backupFolders().map(name=>path.join(name,'images'))].flatMap(name=>existsSync(name) ? readdirSync(name).filter(entry=>IMAGE_FILE.test(entry)).map(entry=>path.join(name,entry)) : []);
  function backUpBeforeNewFields() {
    if (!existsSync(file) || backupFolders().length) return;
    const now = new Date(),stamp = [now.getFullYear(),now.getMonth()+1,now.getDate()].map(value=>String(value).padStart(2,'0')).join('-')+'-'+[now.getHours(),now.getMinutes(),now.getSeconds()].map(value=>String(value).padStart(2,'0')).join('');
    const target = path.join(privacyBackupFolder(file),stamp),partial = target+'.partial';
    try {
      mkdirSync(path.join(partial,'images'),{recursive:true});
      for (const [from,to] of [[file,path.join(partial,path.basename(file))],...images().map(name=>[imagePath(name),path.join(partial,'images',name)])]) {
        copyFileSync(from,to);
        if (!readFileSync(from).equals(readFileSync(to))) throw Error();
      }
      renameSync(partial,target);
    } catch (failure) {log.error('Workspace backup before new private fields failed',reason(failure));throw Error('Your data could not be backed up first, so this change was not saved. Check free disk space and try again.');}
  }
  const images = ()=>existsSync(folder) ? readdirSync(folder).filter(name=>IMAGE_FILE.test(name)) : [];

  // Screenshots live in separate files; the workspace holds only their crumbs://app/image/ addresses.
  function storeImage(dataUrl) {
    const digest = createHash('sha256').update(dataUrl).digest('hex');
    if (written.has(digest) && existsSync(imagePath(written.get(digest)))) return imageReference(written.get(digest));
    const [,mime,body] = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl),bytes = Buffer.from(body,'base64'),name = `${randomBytes(16).toString('hex')}.${IMAGE_EXTENSIONS[mime]}`;
    mkdirSync(folder,{recursive:true});replaceFile(imagePath(name),key ? seal(key,bytes) : bytes);
    written.set(digest,name);sizes.set(name,bytes.length);return imageReference(name);
  }
  function separateImages(value) {
    for (const image of attachmentsOf(value)) for (const field of ['dataUrl','annotatedDataUrl']) if (image[field]?.startsWith('data:')) image[field] = storeImage(image[field]);
    return value;
  }
  function imageSize(name) {
    if (!sizes.has(name)) try {sizes.set(name,statSync(imagePath(name)).size);} catch {return 0;}
    return sizes.get(name);
  }
  // Keep the total small enough that a JSON export, with its images included, can be restored.
  function checkSize(text,value) {
    const total = attachmentsOf(value).flatMap(image=>[image.dataUrl,image.annotatedDataUrl]).reduce((sum,url)=>{const name = url && imageFileName(url);return sum+(name ? Math.ceil(imageSize(name)/3)*4 : 0);},Buffer.byteLength(text));
    if (total>MAX_WORKSPACE_BYTES) throw Error('This workspace exceeds 64 MB. Export a copy, then remove some screenshots to continue saving.');
  }
  function image(name) {
    if (!IMAGE_FILE.test(name)) return null;
    try {
      const contents = readFileSync(imagePath(name));
      const bytes = isSealed(contents) ? unseal(key,contents) : contents;
      const mime = name.endsWith('.jpg') ? 'image/jpeg' : `image/${name.split('.').at(-1)}`;
      validateImageBytes(bytes,mime);
      return bytes;
    } catch {return null;}
  }

  function parse(text) {data = validateData(JSON.parse(text));}
  // Finishes an interrupted lock change and covers copies made before the lock was turned on.
  function protectFiles() {
    for (const name of imageFiles()) {const bytes = readFileSync(name);if (!isSealed(bytes)) replaceFile(name,seal(key,bytes));}
    for (const copy of siblings()) {
      const text = readFileSync(copy,'utf8');let sealed = null;try {sealed = readEnvelope(text);} catch {continue;}
      if (!sealed) replaceFile(copy,encode(text));
      else if (sealed.lock.key !== lock.key) {let plain;try {plain = unsealText(key,sealed);} catch {continue;}replaceFile(copy,encode(plain));}
    }
  }
  function opened() {
    if (error || !existsSync(file)) return;
    try {
      const legacy = data.version===1;
      if (legacy && !existsSync(legacyPath(file))) copyFileSync(file,legacyPath(file),constants.COPYFILE_EXCL);
      if (legacy) {const next = {...separateImages(structuredClone(data)),version:2};replaceFile(file,encode(JSON.stringify(next,null,2)));data = next;}
    } catch (failure) {log.warn('Workspace upgrade to version 2 failed; it will be retried',reason(failure));} // The original file stays usable; the next save tries again.
    // A failed copy or cleanup must not block startup.
    try {
      copyFileSync(file,backupPath(file)+'.tmp');renameSync(backupPath(file)+'.tmp',backupPath(file));
      if (!siblings().some(name=>name.includes('.damaged-'))) {
        const used = new Set(attachmentsOf(data).flatMap(item=>[item.dataUrl,item.annotatedDataUrl]).map(url=>url && imageFileName(url)));
        for (const name of images()) if (!used.has(name)) unlinkSync(imagePath(name));
      }
    } catch (failure) {log.warn('Workspace backup copy or screenshot cleanup failed',reason(failure));}
    if (key) try {protectFiles();} catch (failure) {log.warn('Encrypting older copies failed; it will be retried',reason(failure));}
  }
  const openingStamp = workspaceStamp();
  if (openingStamp !== null) {
    try {
      if (openingStamp === undefined) throw Error('Workspace is not a readable file.');
      const text = readFileSync(file,'utf8');envelope = readEnvelope(text);if (!envelope) parse(text);
      if (workspaceStamp() !== openingStamp) throw Error('Workspace changed while opening.');
    }
    catch (failure) {
      error = READ_ERROR;log.error('Workspace could not be read',reason(failure));
      // The backup still holds the lock if an encrypted workspace was damaged.
      try {envelope = readEnvelope(readFileSync(backupPath(file),'utf8'));} catch {}
    }
  }
  if (!envelope) opened();
  expectedStamp = workspaceStamp();
  activity?.observeWorkspace(activityStamp());

  async function unlock(passphrase) {
    if (!envelope) return;
    const opening = envelope,found = await openLock(opening.lock,passphrase);if (!envelope) return;
    key = found;lock = opening.lock;
    if (!error) try {parse(unsealText(key,opening));} catch (failure) {error = READ_ERROR;log.error('Unlocked workspace could not be read',reason(failure));}
    if (workspaceStamp() !== expectedStamp) error = READ_ERROR;
    envelope = null;opened();expectedStamp = workspaceStamp();
  }
  function read() {return envelope ? {error:'Crumbs is locked.'} : error ? {error} : {data:structuredClone(data)};}
  function persist(value,{restoring=false}={}) {
    assertWritable(restoring);
    const text = JSON.stringify(value,null,2);checkSize(text,value);
    try {
      mkdirSync(path.dirname(file),{recursive:true});
      // A restore replaces an unreadable workspace; keep the original for recovery.
      if (error && existsSync(file)) copyFileSync(file,base(file)+`.damaged-${Date.now()}.json`,constants.COPYFILE_EXCL);
      replaceFile(file,encode(text));
      expectedStamp = workspaceStamp();
    }
    catch (failure) {log.error('Workspace save failed',reason(failure));throw Error('Changes could not be saved. Export your workspace before closing Crumbs.');}
    activity?.recordChanges(data,value,{restoring,workspaceStamp:activityStamp()});
  }
  function assertWritable(restoring=false) {
    const stamp = workspaceStamp();
    if (stamp === undefined || stamp !== expectedStamp) error = READ_ERROR;
    if (error && !restoring) throw Error(error);
  }
  function write(next,sender,{restoring=false}={}) {
    if (envelope) throw Error('Crumbs is locked.');
    assertWritable(restoring);
    let validated = structuredClone(validateData(next));
    if (!error && usesNewFields(validated) && !usesNewFields(data)) backUpBeforeNewFields();
    try {validated = {...separateImages(validated),version:2};} catch (failure) {log.error('Saving a screenshot file failed',reason(failure));throw Error('Changes could not be saved. Export your workspace before closing Crumbs.');}
    if (!restoring) {
      const now=Date.now();
      for(const collection of ['tasks','notes','schedules','reminders']){
        const previous=new Map((data[collection] || []).map(item=>[item.id,item]));
        for(const item of validated[collection] || []){
          const {updatedAt:previousTime,...before}=previous.get(item.id) || {};
          const {updatedAt,...after}=item;
          if(JSON.stringify(before)!==JSON.stringify(after)) item.updatedAt=now;
          else if(Number.isFinite(previousTime)) item.updatedAt=previousTime;
          else delete item.updatedAt;
        }
      }
    }
    persist(validated,{restoring});data = validated;error = '';
    onChange?.(structuredClone(data),sender); return {ok:true,data:structuredClone(data)};
  }
  function save(desired,before,sender,options) {
    // Explicit restore is the only way the UI replaces an unreadable file.
    assertWritable(options?.restoring === true);
    const next = before && !options?.restoring ? mergeWorkspace(validateData(before),validateData(desired),data) : validateData(desired);
    return write(next,sender,options);
  }
  function mutate(action,sender) {
    if (envelope) throw Error('Crumbs is locked.');
    assertWritable();
    const next = structuredClone(data); const result = action(next); const saved = write(next,sender); return {...saved,result};
  }
  function editNote(id,field,value,expected,sender) {
    return mutate(next=>{
      const note = next.notes.find(note=>note.id === id); if (!note || !['title','body'].includes(field) || typeof value !== 'string') throw Error('Note not found.');
      if (note[field] !== expected) throw Error('This note changed in another window. Your draft is kept here; reopen the note to reload.');
      if (field === 'body') [...next.tasks,...(next.schedules || [])].forEach(task=>{moveItemPassages(task,id,note.body,value);});
      note[field] = value;
    },sender);
  }

  async function changeLock(action) {
    if (envelope) throw Error('Crumbs is locked.');
    assertWritable();
    if (busy) throw Error('A passphrase change is already in progress.');
    busy = true;try {return await action();} finally {busy = false;}
  }
  const INCOMPLETE = 'The passphrase is on, but some files could not be encrypted yet. Crumbs will finish the next time it starts.';
  const enableLock = passphrase=>changeLock(async()=>{
    if (key) throw Error('A passphrase is already on.');
    const created = await createLock(passphrase);key = created.key;lock = created.lock;
    try {persist(data);} catch (failure) {key = lock = null;throw failure;}
    try {protectFiles();} catch (failure) {log.warn('Encrypting files after turning on the passphrase failed',reason(failure));return {warning:INCOMPLETE};}
    return {};
  });
  const changePassphrase = (current,passphrase)=>changeLock(async()=>{
    if (!key) throw Error('No passphrase is set.');
    await openLock(lock,current);const previous = lock;lock = (await createLock(passphrase,key)).lock;
    try {persist(data);} catch (failure) {lock = previous;throw failure;}
    try {protectFiles();} catch (failure) {log.warn('Re-encrypting older copies after a passphrase change failed',reason(failure));return {warning:'The passphrase changed, but some older copies could not be updated yet. Crumbs will finish the next time it starts.'};}
    return {};
  });
  const disableLock = current=>changeLock(async()=>{
    if (!key) throw Error('No passphrase is set.');
    await openLock(lock,current);const previous = {key,lock};
    // Images first: if this stops halfway, the workspace is still locked and startup encrypts them again.
    try {for (const name of imageFiles()) {const bytes = readFileSync(name);if (isSealed(bytes)) replaceFile(name,unseal(key,bytes));}} catch (failure) {log.error('Decrypting screenshots failed',reason(failure));throw Error('Some screenshots could not be unlocked. The passphrase is still on.');}
    key = lock = null;try {persist(data);} catch (failure) {({key,lock} = previous);throw failure;}
    for (const copy of siblings()) try {const sealed = readEnvelope(readFileSync(copy,'utf8'));if (sealed) replaceFile(copy,unsealText(previous.key,sealed));} catch (failure) {log.warn('Decrypting an older copy failed',reason(failure));}
    return {};
  });

  // Exports are portable, so they carry the images themselves.
  function exportText(format,contents) {
    let missing = 0;
    const embed = url=>{const name = imageFileName(url),bytes = name && image(name);if (!bytes) {missing++;return null;}const mime = Object.keys(IMAGE_EXTENSIONS).find(mime=>name.endsWith('.'+IMAGE_EXTENSIONS[mime]));return `data:${mime};base64,${bytes.toString('base64')}`;};
    if (format === 'md') return {contents:contents.replace(/\]\((crumbs:\/\/app\/image\/[0-9a-f]{32}\.(?:png|jpg|webp))\)/g,(all,url)=>`](${embed(url) || 'missing-screenshot'})`),missing};
    const value = JSON.parse(contents);
    for (const item of [...value.tasks,...value.notes,...(value.schedules || [])]) if (item.attachments) item.attachments = item.attachments.filter(entry=>{
      if (imageFileName(entry.dataUrl)) {const url = embed(entry.dataUrl);if (!url) return false;entry.dataUrl = url;}
      if (entry.annotatedDataUrl && imageFileName(entry.annotatedDataUrl)) {const url = embed(entry.annotatedDataUrl);if (url) entry.annotatedDataUrl = url;else {delete entry.annotatedDataUrl;delete entry.annotations;}}
      return true;
    });
    return {contents:JSON.stringify(value,null,2),missing};
  }
  function importText(text) {
    const sealed = readEnvelope(text);
    if (sealed) {if (!key) throw Error('This file is encrypted with a passphrase that is not in use here.');try {text = unsealText(key,sealed);} catch {throw Error('This file is encrypted with a different key.');}}
    const value = validateData(JSON.parse(text));
    if (attachmentsOf(value).flatMap(entry=>[entry.dataUrl,entry.annotatedDataUrl]).some(url=>{const name = url && imageFileName(url);return name && !image(name);})) throw Error('This file refers to screenshots that are not on this computer. Use a file made with Export workspace.');
    return value;
  }
  return {read,save,mutate,editNote,image,exportText,importText,unlock,enableLock,changePassphrase,disableLock,locked:()=>!!envelope,encrypted:()=>!!key};
}

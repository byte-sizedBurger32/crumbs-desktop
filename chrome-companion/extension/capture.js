const $ = id => document.getElementById(id);
const form = $('capture'), save = $('save'), status = $('status');
const fields = [$('title'),$('url'),$('when'),$('due')];
let draftKey, selectionKey, tabId, pageUrl, selection, request;
let searchTimer, searchVersion=0;
let selectedNoteId='', activeOption=-1;
const noteQuery=$('note-query'), noteResults=$('note-results');

const errors = {
  locked:'Crumbs is locked. Unlock your workspace, then reopen this popup to retry.',
  unavailable:'Could not confirm the save. Check that the companion is registered and Crumbs is running with capture enabled, then retry.',
  rejected:'Crumbs rejected this capture. Check the title and try again.',
  'unsafe-url':'Use an HTTP or HTTPS URL without embedded credentials.',
  oversized:'Select less text. Crumbs accepts up to 16 KB per capture.',
  date:'Choose a valid future date and time on this PC.',
  'missing-note':'That note is no longer available. Choose another note.',
  'save-failed':'Crumbs could not confirm the workspace save. Check Crumbs, then retry.'
};

function updateMode() {
  const mode = form.elements.mode.value;
  const existing = mode==='note' && $('destination').value==='existing';
  $('date-row').hidden = $('when').disabled = mode !== 'reminder';
  $('due-row').hidden = $('due').disabled = mode !== 'task';
  $('destination-row').hidden = mode !== 'note';
  $('note-picker').hidden = !existing;
  if (!existing || request) showNoteResults(false);
  save.disabled = existing && !request && !selectedNoteId;
  save.textContent = request ? 'Retry save' : 'Save '+mode;
}

function showNoteResults(visible) {
  noteResults.hidden = !visible;
  noteQuery.setAttribute('aria-expanded',String(visible));
  if (!visible) noteQuery.removeAttribute('aria-activedescendant');
}

function chooseNote(option) {
  selectedNoteId=option.dataset.noteId;
  noteQuery.value=option.dataset.label;
  showNoteResults(false);
  updateMode();
  remember().catch(()=>{});
}

async function findNotes(query=noteQuery.value) {
  const version=++searchVersion;
  noteResults.replaceChildren();
  activeOption=-1;
  showNoteResults(false);
  $('note-status').textContent='Looking up notes…';
  updateMode();
  let result;
  try {result=await chrome.runtime.sendNativeMessage('com.crumbs.capture',{type:'find-notes',query:query.slice(0,100)});}
  catch {}
  if(version!==searchVersion || request) return;
  if(result?.status==='notes'){
    for(const [index,note] of result.notes.entries()){
      const option=document.createElement('div');
      option.id='note-option-'+index;
      option.setAttribute('role','option');
      option.setAttribute('aria-selected','false');
      option.dataset.noteId=note.id;
      option.dataset.label=note.title || 'Untitled note';
      option.textContent=option.dataset.label+(note.quick ? ' · Sticky note' : ' · Note');
      noteResults.append(option);
    }
    showNoteResults(result.notes.length>0 && document.activeElement===noteQuery && !$('note-picker').hidden);
    $('note-status').textContent=result.notes.length ? (result.notes.length===25 ? 'Showing 25 matches. Search to narrow the list.' : '') : 'No matching notes.';
  }else $('note-status').textContent=errors[result?.status] || errors.unavailable;
  updateMode();
}

function remember(result) {
  const [title,url,when,due] = fields.map(field=>field.value);
  return chrome.storage.session.set({[draftKey]:{pageUrl,title,url,when,due,mode:form.elements.mode.value,
    destination:$('destination').value,noteId:selectedNoteId,noteLabel:selectedNoteId ? noteQuery.value : undefined,query:noteQuery.value,request,result}});
}

function freeze(value) {
  fields.forEach(field=>{field.readOnly = value;});
  [...form.elements.mode].forEach(input=>{input.disabled = value;});
  for(const id of ['destination','note-query']) $(id).disabled=value;
}

async function preview() {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  if (!Number.isInteger(tab?.id) || !/^https?:\/\//i.test(tab.url || '')) {
    status.textContent = 'Open an HTTP or HTTPS page, then try again.';
    return;
  }
  pageUrl = tab.url;
  tabId = tab.id;
  draftKey = 'capture:'+tab.id;
  selectionKey = 'selection:'+tab.id;
  const state = await chrome.storage.session.get([draftKey,selectionKey]);
  const draft = state[draftKey]?.pageUrl === pageUrl ? state[draftKey] : undefined;
  const capture = state[selectionKey]?.pageUrl === pageUrl ? state[selectionKey] : undefined;
  if (state[draftKey] && !draft) await chrome.storage.session.remove(draftKey);
  if (state[selectionKey] && !capture) await chrome.storage.session.remove(selectionKey);
  if (capture?.oversized) {
    status.textContent = errors.oversized;
    await chrome.storage.session.remove(selectionKey);
    return;
  }
  const url = draft?.url ?? capture?.url ?? pageUrl;
  if (url.length > 4096) {
    status.textContent = 'The source URL exceeds 4,096 characters.';
    return;
  }
  selection = capture?.text || '';
  const pageTitle = (tab.title || 'Web page').replace(/\s+/g,' ').trim().slice(0,500);
  const selectionTitle = selection.replace(/\s+/g,' ').trim().slice(0,100);
  $('heading').textContent = selection ? 'Capture selection' : 'Capture page';
  $('text-row').hidden = !selection;
  $('clip').value = selection;
  $('title').value = draft?.title ?? (selectionTitle || pageTitle || 'Web page');
  $('url').value = url;
  const next = new Date(Date.now()+300000);
  $('when').value = draft?.when ?? new Date(+next-next.getTimezoneOffset()*60000).toISOString().slice(0,16);
  $('due').value = draft?.due ?? '';
  form.elements.mode.value = draft?.mode ?? (selection ? 'note' : 'task');
  $('destination').value = draft?.destination==='quick' ? 'sticky' : draft?.destination ?? 'new';
  selectedNoteId=draft?.noteId || '';
  noteQuery.value=selectedNoteId ? draft?.noteLabel || 'Selected note' : draft?.query ?? '';
  request = draft?.request;
  updateMode();
  freeze(!!request);
  if (request || draft?.result) status.textContent = errors[draft.result] || errors.unavailable;
  form.hidden = false;
}

noteQuery.addEventListener('focus',()=>{if(!request)findNotes(selectedNoteId ? '' : noteQuery.value);});
noteQuery.addEventListener('blur',()=>showNoteResults(false));
noteResults.addEventListener('pointerdown',event=>event.preventDefault());
noteResults.addEventListener('click',event=>{
  const option=event.target.closest('[role=option]');
  if(option && !request)chooseNote(option);
});
noteQuery.addEventListener('keydown',event=>{
  const options=[...noteResults.children];
  if(event.key==='Escape' && !noteResults.hidden){
    event.preventDefault();event.stopPropagation();showNoteResults(false);
  }else if(['ArrowDown','ArrowUp'].includes(event.key) && options.length){
    event.preventDefault();
    showNoteResults(true);
    activeOption=activeOption<0 ? (event.key==='ArrowDown' ? 0 : options.length-1) :
      (activeOption+(event.key==='ArrowDown' ? 1 : -1)+options.length)%options.length;
    options.forEach((option,index)=>option.setAttribute('aria-selected',String(index===activeOption)));
    const active=options[activeOption];
    noteQuery.setAttribute('aria-activedescendant',active.id);
    active.scrollIntoView({block:'nearest'});
  }else if(event.key==='Enter' && !noteResults.hidden && options[activeOption]){
    event.preventDefault();chooseNote(options[activeOption]);
  }
});

form.addEventListener('input',event=>{
  if (request) return;
  if (event.target===noteQuery){
    selectedNoteId='';
    searchVersion++;
    noteResults.replaceChildren();
    showNoteResults(false);
    clearTimeout(searchTimer);
    searchTimer=setTimeout(()=>findNotes(),180);
  }
  updateMode();
  remember().catch(()=>{});
});
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if (!request) {
    const common = {id:crypto.randomUUID(),url:$('url').value,title:$('title').value.trim()};
    const mode = form.elements.mode.value;
    if (mode === 'note') {
      const destination=$('destination').value,noteId=selectedNoteId;
      if(destination==='existing' && !noteId) return;
      request = {type:'clipped-note',...common,text:selection || common.url,destination,...(destination==='existing' ? {noteId} : {})};
    }
    else {
      const text = selection ? {text:selection} : {};
      request = mode === 'task' ?
        {type:'page-task',...common,due:$('due').value,...text} :
        {type:'standalone-reminder',...common,when:$('when').value,...text};
    }
  }
  freeze(true);
  save.disabled = true;
  status.textContent = 'Saving to Crumbs…';
  let result;
  try {
    await remember();
    result = (await chrome.runtime.sendMessage({type:'save-capture',tabId,id:request.id}))?.status;
  } catch {result = 'unavailable';}
  if (result === 'saved') {
    form.hidden = true;
    const label = {'clipped-note':'Note','page-task':'Task'}[request.type] || 'Reminder';
    status.textContent = label+' saved in Crumbs.';
    return;
  }
  if (['rejected','unsafe-url','oversized','date','missing-note'].includes(result)) request = null;
  await remember(result).catch(()=>{});
  status.textContent = errors[result] || errors.unavailable;
  freeze(!!request);
  updateMode();
  if(result==='missing-note'){
    selectedNoteId='';
    updateMode();
    noteQuery.focus();
  }
});
preview().catch(()=>{status.textContent = 'Could not load the capture preview. Open the popup again.';});

const $ = id => document.getElementById(id);
const form = $('capture'), save = $('save'), status = $('status');
const fields = [$('title'),$('url'),$('when'),$('due')];
let draftKey, selectionKey, tabId, pageUrl, selection, request;
let searchTimer, searchVersion=0;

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
  $('note-id').required = existing && !request;
  save.disabled = existing && !request && !$('note-id').value;
  save.textContent = request ? 'Retry save' : 'Save '+mode;
}

async function findNotes(selected='') {
  const version=++searchVersion;
  $('note-id').replaceChildren(new Option('Choose a note',''));
  $('note-status').textContent='Looking up notes…';
  updateMode();
  let result;
  try {result=await chrome.runtime.sendNativeMessage('com.crumbs.capture',{type:'find-notes',query:$('note-query').value});}
  catch {}
  if(version!==searchVersion || request) return;
  if(result?.status==='notes'){
    for(const note of result.notes) $('note-id').add(new Option((note.title || 'Untitled note')+(note.quick ? ' · Sticky note' : ''),note.id));
    if(selected && result.notes.some(note=>note.id===selected)) $('note-id').value=selected;
    $('note-status').textContent=result.notes.length ? (result.notes.length===25 ? 'Showing 25 matches. Search to narrow the list.' : '') : 'No matching notes.';
  }else $('note-status').textContent=errors[result?.status] || errors.unavailable;
  updateMode();
}

function remember(result) {
  const [title,url,when,due] = fields.map(field=>field.value);
  return chrome.storage.session.set({[draftKey]:{pageUrl,title,url,when,due,mode:form.elements.mode.value,
    destination:$('destination').value,noteId:$('note-id').value,noteLabel:$('note-id').selectedOptions[0]?.text,query:$('note-query').value,request,result}});
}

function freeze(value) {
  fields.forEach(field=>{field.readOnly = value;});
  [...form.elements.mode].forEach(input=>{input.disabled = value;});
  for(const id of ['destination','note-query','note-id']) $(id).disabled=value;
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
  $('note-query').value = draft?.query ?? '';
  request = draft?.request;
  if (draft?.noteId) $('note-id').add(new Option(draft.noteLabel || 'Selected note',draft.noteId,true,true));
  updateMode();
  freeze(!!request);
  if (request || draft?.result) status.textContent = errors[draft.result] || errors.unavailable;
  form.hidden = false;
  if (!$('note-picker').hidden && !request) await findNotes(draft?.noteId);
}

form.addEventListener('input',event=>{
  if (request) return;
  updateMode();
  remember().catch(()=>{});
  if (!$('note-picker').hidden && (event.target.id==='destination' || event.target.name==='mode' || event.target.id==='note-query')) {
    clearTimeout(searchTimer);
    if(event.target.id==='note-query'){
      searchVersion++;
      $('note-id').replaceChildren(new Option('Choose a note',''));
      updateMode();
    }
    searchTimer=setTimeout(()=>findNotes(),event.target.id==='note-query' ? 180 : 0);
  }
});
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if (!request) {
    const common = {id:crypto.randomUUID(),url:$('url').value,title:$('title').value.trim()};
    const mode = form.elements.mode.value;
    if (mode === 'note') {
      const destination=$('destination').value,noteId=$('note-id').value;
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
  if(result==='missing-note') await findNotes();
});
preview().catch(()=>{status.textContent = 'Could not load the capture preview. Open the popup again.';});

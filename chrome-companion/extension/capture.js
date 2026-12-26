const $ = id => document.getElementById(id);
const form = $('capture'), save = $('save'), status = $('status');
const fields = [$('title'),$('url'),$('when')];
let isClip, selection, request;

const errors = {
  locked:'Crumbs is locked. Unlock your workspace in Crumbs, then retry.',
  unavailable:'Could not confirm the save. Check that the Chrome companion is registered and Crumbs is running with capture enabled, then retry here.',
  rejected:'Crumbs rejected this capture. Check the page title or selected text and try again.',
  'unsafe-url':'Use an HTTP or HTTPS URL without embedded credentials.',
  oversized:'Select less text. Crumbs accepts up to 16 KB per clip.',
  date:'Choose a valid future date and time on this PC.',
  'save-failed':'Crumbs could not confirm the workspace save. Check Crumbs, then retry here.'
};

async function preview() {
  const capture = await chrome.runtime.sendMessage({type:'capture-preview',token:location.hash.slice(1)});
  if (!capture) {
    status.textContent = 'The preview expired. Open the capture action again.';
    return;
  }
  if (capture.url.length > 4096) {
    status.textContent = 'The source URL exceeds 4,096 characters. Open a shorter URL and try again.';
    return;
  }
  isClip = capture.type === 'clipped-note';
  if (isClip) {
    $('heading').textContent = 'Save to Crumbs';
    $('text-row').hidden = false;
    $('title-row').hidden = $('date-row').hidden = true;
    $('title').disabled = $('when').disabled = true;
    save.textContent = 'Save note';
    if (!capture.text) {
      status.textContent = capture?.oversized ? errors.oversized : 'The selection is unavailable. Select text on a web page and choose Save to Crumbs again.';
      return;
    }
    $('clip').value = capture.text;
    $('url').value = capture.url;
    // Textareas normalize line endings for display. Keep the original selection for storage.
    selection = capture.text;
  } else {
    if (!/^https?:\/\//i.test(capture.url)) {
      status.textContent = 'Open an HTTP or HTTPS page, then try again.';
      return;
    }
    $('title').value = capture.title;
    $('url').value = capture.url;
    const next = new Date(Date.now()+300000);
    $('when').value = new Date(next.getTime()-next.getTimezoneOffset()*60000).toISOString().slice(0,16);
  }
  form.hidden = false;
}

form.addEventListener('submit',async event=>{
  event.preventDefault();
  if (!request) {
    const url = $('url').value;
    request = isClip ? {type:'clipped-note',id:crypto.randomUUID(),url,text:selection} :
      {type:'page-reminder',id:crypto.randomUUID(),url,title:$('title').value,when:$('when').value};
  }
  fields.forEach(field=>{field.readOnly = true;});
  save.disabled = true;
  status.textContent = 'Saving to CrumbsÃ¢â‚¬Â¦';
  let result;
  try {
    const reply = await chrome.runtime.sendNativeMessage('com.crumbs.capture',request);
    result = reply?.status;
  } catch {result = 'unavailable';}
  if (result === 'saved') {
    request = null;
    form.reset();
    selection = undefined;
    form.hidden = true;
    status.textContent = isClip ? 'Note saved in Crumbs.' : 'Reminder saved in Crumbs.';
    return;
  }
  status.textContent = Object.hasOwn(errors,result) ? errors[result] : errors.unavailable;
  if (['rejected','unsafe-url','oversized','date'].includes(result)) {
    request = null;
    fields.forEach(field=>{field.readOnly = false;});
  }
  save.textContent = 'Retry save';
  save.disabled = false;
});
preview().catch(()=>{status.textContent = 'Could not load the capture preview. Open the action again.';});

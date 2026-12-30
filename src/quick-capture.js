const modes = ['task','note','reminder'];

function picker(label) {
  return `<div class="quick-picker">
    <button type="button" data-picker aria-expanded="false">${label}</button>
    <div data-picker-fields hidden>
      <div class="quick-picker-filters">
        <label>Find an item<input type="search" data-picker-search placeholder="Title, text, or tag"></label>
        <label>Browse<select data-picker-type aria-label="Browse"><option value="">All items</option><option value="quick">Sticky Notes</option><option value="note">Notes</option><option value="task">Tasks</option></select></label>
      </div>
      <label>Matching items<select data-picker-results size="6" aria-label="Matching items"></select></label>
      <p class="quick-picker-preview" data-picker-preview></p>
      <div class="quick-picker-pages">
        <button type="button" data-picker-prev>Previous</button>
        <span data-picker-count aria-live="polite"></span>
        <button type="button" data-picker-next>Next</button>
        <button type="button" data-picker-choose>Choose</button>
      </div>
    </div>
    <p data-picker-selection hidden><span></span> <button type="button" data-picker-clear>Clear</button></p>
  </div>`;
}

export const captureModesHTML = `<div class="quick-modes" role="group" aria-label="Capture type">
  <button type="button" data-capture-mode="note" aria-pressed="false" tabindex="-1">Note</button>
  <button type="button" data-capture-mode="reminder" aria-pressed="false" tabindex="-1">Reminder</button>
  <button type="button" data-capture-mode="task" aria-pressed="true">Task</button>
</div>`;

export const taskNoteHTML = picker('Link an existing note');

export const extraCaptureHTML = `
<form id="quick-note-form" class="quick-draft" hidden>
  <label>Note text<textarea name="body" rows="3" maxlength="20000" required></textarea></label>
  <label>Destination<select name="destination"><option value="quick">Sticky note</option><option value="new">New note</option><option value="append">Add to existing note</option></select></label>
  <div data-note-destination hidden>${picker('Choose an existing note')}</div>
  <details><summary>Add a reminder</summary><label>Remind me at<input type="datetime-local" name="when"></label></details>
  <button type="submit">Save note</button>
</form>
<form id="quick-reminder-form" class="quick-draft" hidden>
  <label>Remind me at<input type="datetime-local" name="when" required></label>
  <label>Message<textarea name="body" rows="2" maxlength="2000" placeholder="Optional"></textarea></label>
  ${picker('Link an existing item')}
  <button type="submit">Save reminder</button>
</form>`;

const pageSize = 25;
function installPicker(root, items, pickerDetail, includeTasks = false) {
  const button = root.querySelector('[data-picker]');
  const panel = root.querySelector('[data-picker-fields]');
  const search = root.querySelector('[data-picker-search]');
  const type = root.querySelector('[data-picker-type]');
  const results = root.querySelector('[data-picker-results]');
  const preview = root.querySelector('[data-picker-preview]');
  const count = root.querySelector('[data-picker-count]');
  const previous = root.querySelector('[data-picker-prev]');
  const next = root.querySelector('[data-picker-next]');
  const choose = root.querySelector('[data-picker-choose]');
  const selection = root.querySelector('[data-picker-selection]');
  if (!includeTasks) {
    type.querySelector('[value="task"]').remove();
    type.options[0].textContent = 'All notes';
  }
  let selected = '', page = 0, visible = [];
  const kind = item=>Object.hasOwn(item,'completed') ? 'task' : item.quick ? 'quick' : 'note';
  const category = {quick:'Sticky note',note:'Note',task:'Task'};
  const label = item=>item.title || 'Untitled note';
  const detail = item=>kind(item)==='task' ? item.details : item.body;
  const canPreview = item=>!item.private && !(item.sensitive || []).includes(kind(item)==='task' ? 'details' : 'body');
  function updateHighlight() {
    const item = visible.find(row=>row.id===results.value);
    choose.disabled = !item;
    const excerpt = item && canPreview(item) ?
      (pickerDetail ? pickerDetail({id:item.id}) || '' : (detail(item) || '').trim().replace(/\s+/g,' ').slice(0,140)) : '';
    preview.textContent = item ? [category[kind(item)],item.due,excerpt].filter(Boolean).join(' · ') : '';
    preview.hidden = !item;
  }
  function refresh() {
    if (panel.hidden) return;
    const filter = search.value.trim().toLocaleLowerCase();
    const detailMatches = pickerDetail && filter ? new Set(pickerDetail({query:filter}) || []) : null;
    const matching = items().filter(item=>
      (!type.value || kind(item)===type.value) &&
      (!filter || [label(item),...(item.tags || []),canPreview(item) ? detail(item) : '']
        .some(value=>value?.toLocaleLowerCase().includes(filter)) || detailMatches?.has(item.id))
    ).sort((a,b)=>label(a).localeCompare(label(b),undefined,{numeric:true,sensitivity:'base'}));
    page = Math.min(page,Math.max(0,Math.ceil(matching.length/pageSize)-1));
    const start = page*pageSize, current = results.value;
    visible = matching.slice(start,start+pageSize);
    results.replaceChildren(...visible.map(item=>new Option(label(item)+' · '+category[kind(item)],item.id)));
    results.selectedIndex = Math.max(0,visible.findIndex(item=>item.id===current));
    previous.disabled = page===0;
    next.disabled = start+pageSize>=matching.length;
    count.textContent = matching.length ? `${start+1}–${start+visible.length} of ${matching.length}` : 'No matches';
    updateHighlight();
  }
  function resetPage() {page=0;refresh();}
  previous.onclick = ()=>{page--;refresh();results.focus();};
  next.onclick = ()=>{page++;refresh();results.focus();};
  type.onchange = resetPage;
  results.onchange = updateHighlight;
  function close(restoreFocus = false) {
    if (panel.hidden) return false;
    panel.hidden = true;
    button.setAttribute('aria-expanded','false');
    if (restoreFocus) button.focus();
    return true;
  }
  function clear() {selected = '';selection.hidden = true;}
  function select() {
    const item = items().find(item=>item.id===results.value);
    if (!item) return;
    selected = item.id;
    selection.querySelector('span').textContent = label(item);
    selection.hidden = false;
    close(true);
  }
  button.onclick = ()=>{
    if (close()) return;
    panel.hidden = false;
    button.setAttribute('aria-expanded','true');
    search.value = '';
    type.value = '';
    resetPage();
    search.focus();
  };
  choose.onclick = select;
  root.querySelector('[data-picker-clear]').onclick = ()=>{clear();button.focus();};
  search.oninput = resetPage;
  results.ondblclick = select;
  panel.addEventListener('keydown',event=>{
    if (event.key === 'Enter' && (event.target===search || event.target===results)) {
      event.preventDefault();
      select();
    }
    if (event.target===search && ['ArrowDown','ArrowUp'].includes(event.key) && results.options.length) {
      event.preventDefault();
      const index = results.selectedIndex + (event.key==='ArrowDown' ? 1 : -1);
      results.selectedIndex = Math.max(0,Math.min(results.options.length-1,index));
      updateHighlight();
    }
  });
  return {close,clear,refresh,value:()=>selected};
}

export function installQuickCapture({host,workspace,message,action,pickerDetail,taskForm=host.querySelector('#quick-form'),taskTitle=taskForm.querySelector('#quick-title')}) {
  const buttonFor = mode=>host.querySelector(`[data-capture-mode="${mode}"]`);
  const forms = {
    task:taskForm,
    note:host.querySelector('#quick-note-form'),
    reminder:host.querySelector('#quick-reminder-form')
  };
  const first = {
    task:taskTitle,
    note:forms.note.elements.body,
    reminder:forms.reminder.elements.when
  };
  const notes = ()=>workspace().notes;
  const pickers = {
    task:installPicker(forms.task.querySelector('.quick-picker'),notes,pickerDetail),
    note:installPicker(forms.note.querySelector('.quick-picker'),notes,pickerDetail),
    reminder:installPicker(forms.reminder.querySelector('.quick-picker'),()=>[...notes(),...(workspace().pickerTasks || workspace().tasks)],pickerDetail,true)
  };
  let active = 'task';
  function show(mode) {
    pickers[active].close();
    active = mode;
    for (const type of modes) {
      forms[type].hidden = type!==mode;
      buttonFor(type).setAttribute('aria-pressed',String(type===mode));
      buttonFor(type).tabIndex = type===mode ? 0 : -1;
    }
    message('');
  }
  const modeButtons = [...host.querySelectorAll('[data-capture-mode]')];
  for (const button of modeButtons) {
    button.onclick = ()=>{show(button.dataset.captureMode);first[active].focus();};
    button.onkeydown = event=>{
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const index = modeButtons.indexOf(button)+(event.key==='ArrowRight' ? 1 : -1);
      const next = modeButtons[(index+modeButtons.length)%modeButtons.length];
      show(next.dataset.captureMode);
      next.focus();
    };
  }
  const destination = forms.note.elements.destination;
  destination.onchange = ()=>{
    const append = destination.value === 'append';
    forms.note.querySelector('[data-note-destination]').hidden = !append;
    if (!append) {pickers.note.close();pickers.note.clear();}
  };
  async function save(mode,operation,payload,confirmation) {
    const form=forms[mode],button=form.querySelector('[type=submit]');
    if (button.disabled) return;
    button.disabled=true;
    try {
      const result=await action(operation,payload);
      if (!result.ok) return;
      form.reset();
      pickers[mode].clear();
      if (mode==='note') destination.onchange();
      if (active===mode) {message(confirmation);first[mode].focus();}
    } catch {message('Crumbs could not confirm the save.');}
    finally {button.disabled=false;}
  }
  forms.note.onsubmit = event=>{
    event.preventDefault();
    if (!first.note.value.trim()) {message('Enter some note text.');first.note.focus();return;}
    if (destination.value==='append' && !pickers.note.value()) {
      message('Choose the note to add this text to.');
      forms.note.querySelector('[data-picker]').focus();
      return;
    }
    save('note','capture-note',{body:first.note.value,destination:destination.value,
      itemId:pickers.note.value(),when:forms.note.elements.when.value},
      destination.value==='quick' ? 'Saved to Sticky Notes.' : 'Note saved.');
  };
  forms.reminder.onsubmit = event=>{
    event.preventDefault();
    if (+new Date(first.reminder.value)<=Date.now()) {
      message('Choose a future date and time.');
      first.reminder.focus();
      return;
    }
    save('reminder','capture-reminder',{body:forms.reminder.elements.body.value,when:first.reminder.value,
      itemId:pickers.reminder.value()},'Reminder scheduled.');
  };
  host.addEventListener('keydown',event=>{
    if (event.key==='Escape' && pickers[active].close(true)) event.stopPropagation();
    if (event.key==='Enter' && event.ctrlKey && event.target.matches('textarea,input:not([type=search])')) {
      event.preventDefault();
      if (!forms[active].querySelector('[type=submit]').disabled) forms[active].requestSubmit();
    }
  });
  return {
    focusTask(){show('task');first.task.focus();},
    selectedTaskNote:pickers.task.value,
    clearTask:pickers.task.clear,
    refresh(){pickers[active].refresh();}
  };
}

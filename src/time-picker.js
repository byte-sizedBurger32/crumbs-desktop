import {currentTime,refreshClockDefaults} from './schedule.js';
export function installTimePicker() {
  const picker = document.createElement('div');picker.className = 'time-picker';picker.hidden = true;
  picker.setAttribute('role','dialog');picker.setAttribute('aria-label','Choose time');
  picker.innerHTML = '<div class="time-columns"></div><footer><button type="button" data-clear>Clear</button><button type="button" data-done>Done</button></footer>';
  document.body.append(picker);
  let field, hour = 9, minute = 0, afternoon = false;
  const pad = value=>String(value).padStart(2,'0');
  function close() {picker.hidden = true;field?.setAttribute('aria-expanded','false');}
  function place() {
    if (!field?.isConnected || !field.getClientRects().length) {close();return;}
    const rect = field.getBoundingClientRect();
    const height = picker.offsetHeight;
    picker.style.left = `${Math.max(8,Math.min(rect.left,innerWidth-240))}px`;
    picker.style.top = `${Math.max(8,rect.bottom+height+5 < innerHeight ? rect.bottom+5 : rect.top-height-5)}px`;
  }
  function select() {
    for (const button of picker.querySelectorAll('[data-part]')) {
      const chosen = Number(button.dataset.value) === ({hour,minute,period:Number(afternoon)})[button.dataset.part];
      button.setAttribute('aria-pressed',String(chosen));
    }
  }
  function open(input) {
    if (input.disabled || input.readOnly) return;
    close();field = input;
    const owner=input.closest('dialog[open]') || document.body;
    if(picker.parentElement!==owner)owner.append(picker);
    if (!input.value || input.dataset.clockDefault==='true') commit(input.dataset.defaultTime || currentTime(),!input.dataset.defaultTime);
    const match = /^(\d{2}):(\d{2})$/.exec(input.value);
    const now=new Date(),hours = match ? Number(match[1]) : now.getHours();hour = hours%12 || 12;minute = match ? Number(match[2]) : now.getMinutes();afternoon = hours>=12;
    picker.querySelector('.time-columns').innerHTML = [['Hour','hour',Array.from({length:12},(_,i)=>i+1)],['Minute','minute',Array.from({length:60},(_,i)=>i)],['Period','period',[0,1]]].map(([label,part,values])=>`<section aria-label="${label}"><span>${label}</span><div>${values.map(value=>`<button type="button" data-part="${part}" data-value="${value}" aria-label="${label} ${part === 'period' ? (value ? 'PM' : 'AM') : pad(value)}">${part === 'period' ? (value ? 'PM' : 'AM') : pad(value)}</button>`).join('')}</div></section>`).join('');
    picker.hidden = false;input.setAttribute('aria-expanded','true');select();place();
    for (const button of picker.querySelectorAll('[aria-pressed=true]')) button.scrollIntoView({block:'center'});
  }
  function commit(value,automatic=false) {
    const target = field;target.dataset.clockDefault=String(automatic);target.value = value;
    target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}));
    // Editing a saved task may replace its inspector. Keep the picker on the new field.
    if (!target.isConnected && target.dataset.taskField) field = document.querySelector(`[data-task-field="${target.dataset.taskField}"]`);
    if (!field) close();
  }
  picker.addEventListener('click',event=>{
    const button = event.target.closest('button');if (!button) return;
    if (button.hasAttribute('data-done')) {close();field?.focus();return;}
    if (button.hasAttribute('data-clear')) {commit('');close();field?.focus();return;}
    const value = Number(button.dataset.value);
    if (button.dataset.part === 'hour') hour = value;
    if (button.dataset.part === 'minute') minute = value;
    if (button.dataset.part === 'period') afternoon = !!value;
    commit(`${pad(hour%12+(afternoon ? 12 : 0))}:${pad(minute)}`);select();
  });
  document.addEventListener('pointerdown',event=>{if (!picker.hidden && event.target !== field && !picker.contains(event.target)) close();});
  document.addEventListener('close',event=>{if(field?.closest('dialog')===event.target)close();},true);
  document.addEventListener('keydown',event=>{if (event.key === 'Escape' && !picker.hidden) {event.preventDefault();event.stopImmediatePropagation();close();field?.focus();}},true);
  addEventListener('resize',place);document.addEventListener('scroll',event=>{if (!picker.hidden && !picker.contains(event.target)) place();},true);
  function mount() {
    for (const input of document.querySelectorAll('input[type=time]')) {
      input.type = 'text';input.classList.add('time-input');input.inputMode = 'numeric';input.placeholder = 'HH:MM';input.maxLength = 5;input.pattern = '([01][0-9]|2[0-3]):[0-5][0-9]';input.autocomplete = 'off';
      input.setAttribute('aria-haspopup','dialog');input.setAttribute('aria-expanded','false');
      input.addEventListener('click',()=>open(input));input.addEventListener('keydown',event=>{if (event.key === 'ArrowDown') {event.preventDefault();open(input);picker.querySelector('[aria-pressed=true]')?.focus();}});
      input.addEventListener('input',event=>{if(event.isTrusted)input.dataset.clockDefault='false';});
      if(input.id.endsWith('-end'))input.addEventListener('input',()=>{input.dataset.autoEnd='false';});
    }
  }
  new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});mount();
  document.addEventListener('reset',event=>event.target.querySelectorAll('input').forEach(input=>{delete input.dataset.clockDefault;delete input.dataset.autoEnd;}));
  setInterval(()=>{if(!document.hidden)document.querySelectorAll('#capture:not([hidden]),#widget-form,#quick-form').forEach(refreshClockDefaults);},1000);
}

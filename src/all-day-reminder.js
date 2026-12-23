import {dateKey} from './calendar.js';
export function installAllDayReminder({form,start,date,reminder,id,label='All-day reminder time'}) {
  const field=document.createElement('label');field.className='all-day-reminder-field';field.textContent='Remind at';
  const input=document.createElement('input');input.type='time';input.id=id;input.setAttribute('aria-label',label);field.append(input);
  input.defaultValue='09:00';input.value='09:00';input.dataset.defaultTime='09:00';
  reminder.closest('label').before(field);
  function refresh(){field.hidden=!!start.value;reminder.closest('label').hidden=false;}
  start.addEventListener('input',refresh);
  input.addEventListener('input',()=>{if(input.value)date.value ||= dateKey(new Date());});
  form.addEventListener('reset',()=>queueMicrotask(refresh));refresh();return {input,refresh};
}

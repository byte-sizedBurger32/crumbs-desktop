import {availableTags} from './tag-input.js';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function readCalendarFilters(){try{return {...{tag:'',scheduleId:''},...JSON.parse(localStorage.getItem('crumbs.calendarFilters'))};}catch{return {tag:'',scheduleId:''};}}
export function filteredItems(items,filters){return items.filter(item=>(!filters.tag || item.tags.includes(filters.tag))&&(!item.scheduleId || !filters.scheduleId || item.scheduleId===filters.scheduleId));}
export function installCalendarFilters({host,getData,onChange}){
  let filters=readCalendarFilters(),stamp='';
  function render(){const data=getData(),next=JSON.stringify([availableTags(data),(data.schedules || []).map(item=>[item.id,item.title]),filters]);if(next===stamp)return;stamp=next;
    host.innerHTML=`<label>Tag<select data-calendar-tag aria-label="Calendar tag filter"><option value="">All tags</option>${availableTags(data).map(tag=>`<option value="${escape(tag)}">${escape(tag)}</option>`).join('')}</select></label><label>Schedule<select data-calendar-routine aria-label="Calendar schedule filter"><option value="">All schedules</option>${(data.schedules || []).map(item=>`<option value="${escape(item.id)}">${escape(item.title)}</option>`).join('')}</select></label>`;
    for(const [selector,key] of [['[data-calendar-tag]','tag'],['[data-calendar-routine]','scheduleId']]){const select=host.querySelector(selector);if(filters[key]&&![...select.options].some(option=>option.value===filters[key])){const option=new Option('Selected filter unavailable — show all',filters[key]);select.add(option);}select.value=filters[key];}
  }
  host.addEventListener('change',event=>{if(event.target.matches('[data-calendar-tag]'))filters.tag=event.target.value;if(event.target.matches('[data-calendar-routine]'))filters.scheduleId=event.target.value;try{localStorage.setItem('crumbs.calendarFilters',JSON.stringify(filters));}catch{}onChange(filters);});
  window.addEventListener('storage',event=>{if(event.key==='crumbs.calendarFilters'){filters=readCalendarFilters();render();onChange(filters);}});render();
  return {render,get:()=>filters,clear(){filters={tag:'',scheduleId:''};stamp='';try{localStorage.setItem('crumbs.calendarFilters',JSON.stringify(filters));}catch{}render();}};
}

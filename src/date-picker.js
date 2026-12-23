import {monthDays,parseDay,shiftMonth,dateKey} from './calendar.js';
export function installDatePicker() {
  const panel=document.createElement('div');panel.className='date-picker';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Choose date');document.body.append(panel);
  let field,month,wheel=0,lastWheel=0;
  const close=()=>{panel.hidden=true;field?.setAttribute('aria-expanded','false');};
  function render(){
    panel.innerHTML=`<header><button type="button" data-month="-1" aria-label="Previous month">‹</button><strong>${parseDay(month).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</strong><button type="button" data-month="1" aria-label="Next month">›</button></header><div class="date-picker-grid">${['M','T','W','T','F','S','S'].map(d=>`<span>${d}</span>`).join('')}${monthDays(month).map(day=>`<button type="button" data-date="${day}" aria-label="${day}" aria-pressed="${field.value===day}" class="${day.slice(0,7)!==month.slice(0,7)?'outside':''}">${Number(day.slice(8))}</button>`).join('')}</div><footer><button type="button" data-clear-date>Clear</button><button type="button" data-close-date>Done</button></footer>`;
  }
  function place(){if(panel.hidden)return;if(!field?.isConnected){close();return;}const r=field.getBoundingClientRect();panel.style.left=`${Math.max(6,Math.min(r.left,innerWidth-panel.offsetWidth-6))}px`;panel.style.top=`${Math.max(6,r.bottom+panel.offsetHeight+5<innerHeight?r.bottom+5:r.top-panel.offsetHeight-5)}px`;}
  function open(input){if(input.disabled||input.readOnly)return;field=input;month=input.value||dateKey(new Date());const owner=input.closest('dialog[open]')||document.body;owner.append(panel);render();panel.hidden=false;input.setAttribute('aria-expanded','true');place();}
  document.addEventListener('click',e=>{if(e.target.matches('input[type=date]')){e.preventDefault();open(e.target);}});
  document.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&e.target.matches('input[type=date]')){e.preventDefault();open(e.target);panel.querySelector('[aria-pressed=true], [data-date]').focus();}else if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopImmediatePropagation();close();field?.focus();}},true);
  document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&e.target!==field)close();});
  panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.month){month=shiftMonth(month,Number(b.dataset.month));render();return;}if(b.hasAttribute('data-close-date')){close();return;}if(b.dataset.date||b.hasAttribute('data-clear-date')){const value=b.dataset.date||'';if(value&&((field.min&&value<field.min)||(field.max&&value>field.max)))return;field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));close();}});
  panel.addEventListener('wheel',e=>{e.preventDefault();if(Date.now()-lastWheel>180)wheel=0;lastWheel=Date.now();wheel+=e.deltaY*(e.deltaMode===1?20:1);if(Math.abs(wheel)<40)return;month=shiftMonth(month,Math.sign(wheel));wheel=0;render();},{passive:false});
  document.addEventListener('scroll',place,true);addEventListener('resize',place);
}

export const parseTags=value=>[...new Set(String(value || '').split(',').map(tag=>tag.trim()).filter(Boolean))];
export const availableTags=data=>[...new Set([...data.tasks,...data.notes,...(data.schedules || [])].flatMap(item=>item.tags))].sort((a,b)=>a.localeCompare(b));
export function installTagInputs({getTags}) {
  const selector='[data-task-field="tags"],[data-note-field="tags"],[data-tag-input],[name="tags"]';
  const list=document.createElement('div');list.className='tag-suggestions';list.id='tag-suggestions';list.setAttribute('role','listbox');list.setAttribute('aria-label','Available tags');list.hidden=true;document.body.append(list);
  let input,options=[],active=-1;
  function close(){list.hidden=true;input?.setAttribute('aria-expanded','false');input?.removeAttribute('aria-activedescendant');}
  function choose(tag){if(!input?.isConnected)return;const parts=input.value.split(',');parts[parts.length-1]=tag;input.value=parseTags(parts.join(',')).join(', ');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();close();}
  function show(target){
    input=target;(target.closest('dialog') || document.body).append(list);const query=input.value.split(',').at(-1).trim(),selected=parseTags(input.value).slice(0,-1);
    options=getTags().filter(tag=>!selected.includes(tag)&&tag.toLocaleLowerCase().includes(query.toLocaleLowerCase())).slice(0,12);
    const create=query&&!getTags().some(tag=>tag.toLocaleLowerCase()===query.toLocaleLowerCase());if(create)options.push(query);
    list.replaceChildren();options.forEach((tag,index)=>{const button=document.createElement('button');button.type='button';button.id=`tag-option-${index}`;button.setAttribute('role','option');button.setAttribute('aria-selected','false');button.textContent=create&&index===options.length-1?`Create “${tag}”`:tag;button.onpointerdown=event=>event.preventDefault();button.onclick=()=>choose(tag);list.append(button);});
    input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls',list.id);input.setAttribute('aria-expanded',String(!!options.length));input.autocomplete='off';
    const box=input.getBoundingClientRect();list.style.left=`${Math.max(8,Math.min(innerWidth-220,box.left))}px`;list.style.width=`${Math.max(210,Math.min(box.width,innerWidth-16))}px`;list.style.maxHeight='200px';list.style.top=`${box.bottom+205>innerHeight?Math.max(8,box.top-Math.min(200,options.length*34)):box.bottom+4}px`;list.hidden=!options.length;active=-1;
  }
  document.addEventListener('focusin',event=>{if(event.target.matches(selector))show(event.target);});
  document.addEventListener('input',event=>{if(event.target.matches(selector))show(event.target);});
  document.addEventListener('pointerdown',event=>{if(event.target!==input&&!list.contains(event.target))close();});
  document.addEventListener('focusout',()=>queueMicrotask(()=>{if(document.activeElement!==input&&!list.contains(document.activeElement))close();}));
  document.addEventListener('keydown',event=>{
    if(event.target!==input||list.hidden)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}
    if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();active=(active+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;[...list.children].forEach((button,index)=>button.setAttribute('aria-selected',String(index===active)));input.setAttribute('aria-activedescendant',`tag-option-${active}`);list.children[active]?.scrollIntoView({block:'nearest'});}
    if(event.key==='Enter'){event.preventDefault();event.stopImmediatePropagation();const query=input.value.split(',').at(-1).trim();choose(active>=0?options[active]:getTags().find(tag=>tag.toLocaleLowerCase()===query.toLocaleLowerCase()) || query || options[0]);}
  },true);
  window.addEventListener('resize',close);window.addEventListener('blur',close);
}

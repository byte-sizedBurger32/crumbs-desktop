import {isSensitive} from './pan-privacy.js';
export const DOTS='••••••••••••';
export const REVEAL_MS=15000;
/** Covers marked fields with dots. A click reveals one for 15 seconds, counted from the last edit. Masking is not encryption. */
export function createSensitiveFields({duration=REVEAL_MS}={}) {
  const revealed=new Map(),covers=new Map(),editing=new WeakMap();
  function hide(key){clearTimeout(revealed.get(key));revealed.delete(key);covers.get(key)?.();}
  function keep(key){clearTimeout(revealed.get(key));revealed.set(key,setTimeout(()=>hide(key),duration));}
  /** `targets` stay in the page, so saving and drafts are unaffected, but cannot be seen or selected. */
  function cover(item,field,{anchor,targets=[anchor],label='details',focus}) {
    const key=`${item.id}:${field}`;
    anchor.parentElement?.querySelector(`:scope > [data-sensitive-cover="${field}"]`)?.remove();
    if(!isSensitive(item,field)){clearTimeout(revealed.get(key));revealed.delete(key);covers.delete(key);for(const target of targets)target.classList.remove('sensitive-concealed');return;}
    const button=document.createElement('button');button.type='button';button.className='sensitive-cover';button.dataset.sensitiveCover=field;button.setAttribute('aria-label',`Show hidden ${label}`);
    button.innerHTML=`<span aria-hidden="true">${DOTS}</span><small>Show</small>`;anchor.before(button);
    const apply=()=>{const open=revealed.has(key);button.hidden=open;for(const target of targets)target.classList.toggle('sensitive-concealed',!open);};
    button.onclick=event=>{event.preventDefault();event.stopPropagation();keep(key);apply();focus?.();};
    for(const target of targets){if(!editing.has(target))target.addEventListener('input',()=>{const current=editing.get(target);if(revealed.has(current))keep(current);});editing.set(target,key);}
    covers.set(key,apply);apply();
  }
  return {cover,isOpen:(item,field)=>!isSensitive(item,field)||revealed.has(`${item.id}:${field}`)};
}

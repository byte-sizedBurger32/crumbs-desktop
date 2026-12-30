import {isSensitive} from './pan-privacy.js';
export const DOTS='••••••••••••';
export const REVEAL_MS=15000;
/** Covers marked fields with dots until shown. Hide closes a reveal early, and edits restart its timer. */
export function createSensitiveFields({duration=REVEAL_MS}={}) {
  const revealed=new Map(),covers=new Map(),editing=new WeakMap();
  function hide(key){clearTimeout(revealed.get(key));revealed.delete(key);covers.get(key)?.();}
  function keep(key){clearTimeout(revealed.get(key));revealed.set(key,setTimeout(()=>hide(key),duration));}
  /** `targets` stay in the page, so saving and drafts are unaffected, but cannot be seen or selected. */
  function cover(item,field,{anchor,targets=[anchor],label='details',focus}) {
    const key=`${item.id}:${field}`;
    anchor.parentElement?.querySelector(`:scope > [data-sensitive-cover="${field}"]`)?.remove();
    if(!isSensitive(item,field)){clearTimeout(revealed.get(key));revealed.delete(key);covers.delete(key);for(const target of targets)target.classList.remove('sensitive-concealed');return;}
    const button=document.createElement('button');button.type='button';button.className='sensitive-cover';button.dataset.sensitiveCover=field;
    button.innerHTML=`<span aria-hidden="true">${DOTS}</span><small>Show</small>`;anchor.before(button);
    const [dots,action]=button.children;
    const apply=()=>{
      const open=revealed.has(key);
      const restoreFocus=!open && button.getAttribute('aria-expanded')==='true' &&
        targets.some(target=>target.contains(document.activeElement));
      button.setAttribute('aria-expanded',String(open));
      button.setAttribute('aria-label',open ? `Hide ${label}` : `Show hidden ${label}`);
      dots.hidden=open;
      action.textContent=open ? 'Hide' : 'Show';
      for(const target of targets)target.classList.toggle('sensitive-concealed',!open);
      if(restoreFocus)button.focus();
    };
    button.onclick=event=>{
      event.preventDefault();
      event.stopPropagation();
      if(revealed.has(key)){hide(key);return;}
      keep(key);apply();focus?.();
    };
    for(const target of targets){if(!editing.has(target))target.addEventListener('input',()=>{const current=editing.get(target);if(revealed.has(current))keep(current);});editing.set(target,key);}
    covers.set(key,apply);apply();
  }
  return {cover,isOpen:(item,field)=>!isSensitive(item,field)||revealed.has(`${item.id}:${field}`)};
}

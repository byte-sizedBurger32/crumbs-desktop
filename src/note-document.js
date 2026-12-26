import {noteParts,imagePlacement,NOTE_IMAGE_DRAG_TYPE as dragType} from './note-images.js';
import {installDocumentSelection} from './note-selection.js';
const escape = value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function caretAtPoint(input,x,y) {
  const box=input.getBoundingClientRect(),style=getComputedStyle(input),mirror=document.createElement('div'),zoom=Number(getComputedStyle(input.closest('#note-canvas')||input).zoom)||1;
  for (const key of ['font','lineHeight','letterSpacing','padding','border','boxSizing','wordBreak','overflowWrap','tabSize']) mirror.style[key]=style[key];
  Object.assign(mirror.style,{position:'fixed',left:`${box.left/zoom}px`,top:`${box.top/zoom-input.scrollTop}px`,width:`${box.width/zoom}px`,zoom:String(zoom),whiteSpace:'pre-wrap',pointerEvents:'none',visibility:'hidden'});
  const node=document.createTextNode(input.value+' ');mirror.append(node);document.body.append(mirror);
  let low=0,high=input.value.length;const range=document.createRange();
  while(low<high) {const mid=Math.floor((low+high)/2);range.setStart(node,mid);range.setEnd(node,mid+1);const rect=range.getBoundingClientRect();if(rect.bottom<y || (rect.top<=y && rect.left+rect.width/2<x)) low=mid+1;else high=mid;}
  mirror.remove();return low;
}
function atVisualEdge(input,previous,offset=input.selectionStart){
  const style=getComputedStyle(input),mirror=document.createElement('div');
  for(const key of ['font','lineHeight','letterSpacing','padding','border','boxSizing','wordBreak','overflowWrap','tabSize'])mirror.style[key]=style[key];
  Object.assign(mirror.style,{position:'fixed',left:'0',top:'0',width:`${input.getBoundingClientRect().width/(Number(getComputedStyle(input.closest('#note-canvas')).zoom)||1)}px`,whiteSpace:'pre-wrap',visibility:'hidden',pointerEvents:'none'});
  const first=document.createElement('span'),caret=document.createElement('span'),last=document.createElement('span');for(const node of [first,caret,last])node.textContent='\u200b';
  mirror.append(first,document.createTextNode(input.value.slice(0,offset)),caret,document.createTextNode(input.value.slice(offset)),last);document.body.append(mirror);
  const edge=Math.abs(caret.getBoundingClientRect().top-(previous?first:last).getBoundingClientRect().top)<1;mirror.remove();return edge;
}
export function installNoteDocument({getNote,updateBody,adoptImage,annotate,onSelection,onRange,onUndo,onPasteFragment,getRichSelection,focusRich,replaceRich,onClearSelection,onError}) {
  const modes=new Map();let activeNote='',lastStamp='',lastHost,resize;
  const selection=installDocumentSelection({getNote,updateBody:body=>apply(body),caretAtPoint,atVisualEdge,onRange,onUndo,onPasteFragment,getRichSelection,focusRich,replaceRich,onClear:onClearSelection,onError});
  function grow(input) {input.style.height='auto';input.style.height=`${Math.max(48,input.scrollHeight)}px`;}
  function refresh(force=false) {
    selection.sync();
    const note=getNote(),doc=document.querySelector('#note-document');if (!doc || !note || doc.dataset.noteId!==note.id) return;
    const toolbar=doc.querySelector('.document-toolbar');if (!toolbar) return;
    let toggle=doc.querySelector('#toggle-document');
    if (!toggle) {toggle=document.createElement('button');toggle.type='button';toggle.id='toggle-document';toggle.className='text-button';toggle.textContent='Document';toolbar.insertBefore(toggle,toolbar.querySelector('span'));}
    let host=doc.querySelector('#note-canvas');if (!host) {host=document.createElement('div');host.id='note-canvas';host.setAttribute('aria-label','Note document');doc.querySelector('#note-preview').after(host);}
    const preview=doc.querySelector('#toggle-preview')?.getAttribute('aria-pressed')==='true';
    const rich=doc.dataset.richEditor==='true'&&!preview;
    toggle.hidden=!!note.plainText || doc.dataset.richEditor==='true';
    const enabled=!note.plainText && !rich && !preview && (modes.get(note.id) ?? noteParts(note.body).some(part=>part.kind==='image'));
    if(enabled && !modes.has(note.id))modes.set(note.id,true);
    toggle.setAttribute('aria-pressed',String(enabled));host.hidden=!enabled;
    doc.querySelector('#note-body').hidden=rich || enabled || preview;
    doc.querySelector('#note-preview').hidden=rich || enabled || !preview;
    for (const image of doc.querySelectorAll('#note-images .saved-image')) {
      const id=image.querySelector('[data-view-image]')?.dataset.viewImage;
      image.draggable=true;image.dataset.dragImage=id;
      image.querySelector('img').draggable=false;
      if (!image.querySelector('[data-annotate-image]')) image.insertAdjacentHTML('beforeend',`<button type="button" class="annotate-attachment" data-annotate-image="${escape(id)}">Annotate</button>`);
    }
    const gallery=doc.querySelector('#note-images .attachment-gallery');
    if(gallery && !gallery.querySelector('.note-image-hint'))gallery.querySelector('h3').insertAdjacentHTML('afterend','<p class="note-image-hint">Drag a screenshot into the note.</p>');
    if(rich){if(host.childNodes.length)host.replaceChildren();return;}
    const stamp=JSON.stringify([note.id,note.body,note.attachments]);
    if (!enabled || (!force && stamp===lastStamp && activeNote===note.id && host===lastHost)) return;
    activeNote=note.id;lastStamp=stamp;lastHost=host;
    host.innerHTML=noteParts(note.body).map(part=>{
      if (part.kind==='text') return `<textarea class="document-text" aria-label="Note paragraph" data-start="${part.start}" data-end="${part.end}" placeholder="Write here…" spellcheck="true">${escape(part.text)}</textarea>`;
      const image=note.attachments?.find(image=>image.id===part.id);
      return `<figure class="document-image" data-drag-image="${escape(part.id)}" data-start="${part.start}" data-end="${part.end}" data-width="${part.width}" draggable="true"><div class="inline-image-frame">${image ? `<img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="${escape(image.name)}" data-view-image="${escape(part.id)}" role="button" tabindex="0" aria-label="Open screenshot actions" draggable="false">` : '<p>Screenshot removed</p>'}<button type="button" class="image-resize-handle" aria-label="Resize screenshot" title="Drag to resize"></button></div><figcaption><span>${escape(image?.name || part.name)}</span><button type="button" data-create-image-task="${escape(part.id)}">Create task</button><button type="button" data-annotate-image="${escape(part.id)}" ${image ? '' : 'disabled'}>Annotate</button><button type="button" data-remove-placement>Remove from page</button></figcaption></figure>`;
    }).join('');
    host.querySelectorAll('.document-text').forEach(grow);
    host.querySelectorAll('.document-image').forEach(figure=>figure.querySelector('.inline-image-frame').style.width=figure.dataset.width+'px');
  }
  function apply(body,options) {updateBody(body,options);lastStamp='';refresh(true);}
  document.addEventListener('click',event=>{
    const button=event.target.closest('button');if (!button) return;const note=getNote();
    if (button.id==='toggle-document') {
      const enabled=button.getAttribute('aria-pressed')!=='true';
      if(enabled && document.querySelector('#toggle-preview')?.getAttribute('aria-pressed')==='true')document.querySelector('#toggle-preview').click();
      modes.set(note.id,enabled);refresh(true);
    }
    if (button.id==='toggle-preview' && note) queueMicrotask(()=>refresh(true));
    if (button.dataset.annotateImage) annotate(button.dataset.annotateImage).catch(error=>onError(error.message));
    if (button.hasAttribute('data-remove-placement')) {const figure=button.closest('figure');apply(note.body.slice(0,Number(figure.dataset.start))+note.body.slice(Number(figure.dataset.end)));}
  });
  document.addEventListener('input',event=>{
    const input=event.target;if (!input.matches('.document-text')) return;
    const note=getNote(),start=Number(input.dataset.start),end=Number(input.dataset.end),body=note.body.slice(0,start)+input.value+note.body.slice(end),delta=input.value.length-(end-start);
    for(const element of document.querySelectorAll('#note-canvas [data-start]')) {if(element===input)element.dataset.end=start+input.value.length;else if(Number(element.dataset.start)>=end){element.dataset.start=Number(element.dataset.start)+delta;element.dataset.end=Number(element.dataset.end)+delta;}}
    lastStamp=JSON.stringify([note.id,body,note.attachments]);updateBody(body,{typing:true});grow(input);
  });
  for(const event of ['mouseup','keyup','select']) document.addEventListener(event,e=>{const input=e.target;if(e.type==='keyup'&&!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;if(!selection.current()&&input.matches?.('.document-text'))onSelection?.(input,Number(input.dataset.start),e);});
  document.addEventListener('dragstart',event=>{
    const source=event.target.closest('[data-drag-image]'),note=getNote();if(!source || !note)return;
    event.dataTransfer.setData(dragType,JSON.stringify({noteId:note.id,imageId:source.dataset.dragImage,start:source.matches('figure') ? Number(source.dataset.start) : null}));event.dataTransfer.effectAllowed='move';
  });
  document.addEventListener('dragover',event=>{if(event.dataTransfer.types.includes(dragType)&&event.target.closest('#note-canvas,#note-body,#note-preview')){event.preventDefault();event.dataTransfer.dropEffect='move';}});
  document.addEventListener('drop',event=>{
    if(!event.target.closest('#note-canvas,#note-body,#note-preview') || !event.dataTransfer.types.includes(dragType))return;event.preventDefault();
    try {
      const dragged=JSON.parse(event.dataTransfer.getData(dragType)),note=getNote();if(dragged.noteId!==note.id)return;
      // A screenshot from a linked task is copied into the note; that copy already recorded an undo step.
      const own=note.attachments?.find(image=>image.id===dragged.imageId),image=own || adoptImage?.(dragged.imageId);if(!image)return;
      const text=event.target.closest('textarea'),figure=event.target.closest('figure');let at=text ? (Number(text.dataset.start)||0)+caretAtPoint(text,event.clientX,event.clientY) : figure ? Number(figure.dataset.start) : note.body.length;
      const previous=noteParts(note.body).find(part=>part.kind==='image'&&part.id===image.id&&(dragged.start===null||part.start===dragged.start));let body=note.body;
      if(previous){if(at>=previous.start&&at<=previous.end)return;body=body.slice(0,previous.start)+body.slice(previous.end);if(at>previous.end)at-=previous.end-previous.start;}
      const token=imagePlacement(image,previous?.width || 480);body=body.slice(0,at)+(at&&body[at-1]!=='\n' ? '\n' : '')+token+(body[at]!=='\n' ? '\n' : '')+body.slice(at);
      modes.set(note.id,true);apply(body,{typing:!own});
    }catch(error){onError(error.message);}
  });
  document.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('.image-resize-handle');if(!handle)return;event.preventDefault();const figure=handle.closest('figure'),frame=figure.querySelector('.inline-image-frame');resize={figure,frame,x:event.clientX,width:frame.getBoundingClientRect().width};handle.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove',event=>{if(!resize)return;const width=Math.round(Math.max(120,Math.min(1200,resize.width+event.clientX-resize.x)));resize.frame.style.width=`${width}px`;resize.figure.dataset.width=width;});
  function finishResize(){if(!resize)return;const {figure}=resize;resize=null;const note=getNote(),image=note.attachments?.find(image=>image.id===figure.dataset.dragImage);if(image)apply(note.body.slice(0,Number(figure.dataset.start))+imagePlacement(image,Number(figure.dataset.width))+note.body.slice(Number(figure.dataset.end)));}
  document.addEventListener('pointerup',finishResize);document.addEventListener('pointercancel',finishResize);
  document.addEventListener('keydown',event=>{
    if(event.target.matches('.document-text')&&event.target.selectionStart===event.target.selectionEnd){
      const input=event.target,start=['ArrowLeft','ArrowUp'].includes(event.key),end=['ArrowRight','ArrowDown'].includes(event.key);
      const atStart=input.selectionStart===0||(event.key==='ArrowUp'&&atVisualEdge(input,true)),atEnd=input.selectionEnd===input.value.length||(event.key==='ArrowDown'&&atVisualEdge(input,false));
      if(!event.shiftKey&&!event.ctrlKey&&!event.altKey&&((start&&atStart)||(end&&atEnd))){const sibling=start?input.previousElementSibling:input.nextElementSibling,target=sibling?.querySelector('[data-view-image]');if(target){event.preventDefault();target.focus();target.scrollIntoView({block:'nearest'});return;}}
    }
    if(event.target.matches('.document-image [data-view-image]')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)&&!event.shiftKey){const figure=event.target.closest('figure'),previous=['ArrowLeft','ArrowUp'].includes(event.key),input=previous?figure.previousElementSibling:figure.nextElementSibling;if(input?.matches('.document-text')){event.preventDefault();input.focus();const at=previous?input.value.length:0;input.setSelectionRange(at,at);input.scrollIntoView({block:'nearest'});return;}}
    if(event.target.matches('[data-view-image]')&&['Enter',' '].includes(event.key)){event.preventDefault();event.target.click();return;}
    if(!event.target.matches('.image-resize-handle')||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();const figure=event.target.closest('figure');figure.dataset.width=Math.max(120,Math.min(1200,Number(figure.dataset.width)+(event.key==='ArrowRight' ? 20 : -20)));
    resize={figure};finishResize();
  });
  new MutationObserver(()=>refresh()).observe(document.querySelector('#note-workspace'),{childList:true,subtree:true});refresh();
  refresh.selection=selection;refresh.updateBody=updateBody;return refresh;
}

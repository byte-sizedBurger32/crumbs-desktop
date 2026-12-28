import {noteParts} from './note-images.js';
import {renderNote} from './notes.js';

export function previewSelection(root,{collapsed=false}={}){
  const selection=window.getSelection();if(!root||(!collapsed&&selection.isCollapsed)||!selection.rangeCount)return null;
  const range=selection.getRangeAt(0);if(!root.contains(range.startContainer)||!root.contains(range.endContainer))return null;
  function edge(element,end){
    const image=element.nodeType===Node.ELEMENT_NODE&&element.closest('[data-source-start]');if(image)return Number(image.dataset[end?'sourceEnd':'sourceStart']);
    const mapped=element.nodeType===Node.ELEMENT_NODE&&element.matches('[data-text-start]')?[element]:[...(element.querySelectorAll?.('[data-text-start],[data-source-start]')||[])];
    const node=end?mapped.at(-1):mapped[0];if(!node)return null;if(node.hasAttribute('data-source-start'))return Number(node.dataset[end?'sourceEnd':'sourceStart']);return Number(node.dataset.textStart)+(end?node.textContent.length:0);
  }
  function offset(node,position,end){
    const element=node.nodeType===Node.TEXT_NODE?node.parentElement:node,mapped=element.closest('[data-text-start]');
    if(mapped){const prefix=document.createRange();prefix.selectNodeContents(mapped);prefix.setEnd(node,position);return Number(mapped.dataset.textStart)+prefix.toString().length;}
    const image=element.closest('[data-source-start]');if(image)return Number(image.dataset[end?'sourceEnd':'sourceStart']);
    if(node.childNodes[position]){const start=edge(node.childNodes[position],false);if(start!==null)return start;}
    if(position>0&&node.childNodes[position-1])return edge(node.childNodes[position-1],true);
    return edge(element,end);
  }
  const start=offset(range.startContainer,range.startOffset,false),end=offset(range.endContainer,range.endOffset,true),fragment=range.cloneContents();
  fragment.querySelectorAll('figcaption').forEach(caption=>caption.remove());
  fragment.querySelectorAll('img').forEach(image=>image.replaceWith(document.createTextNode(`[${image.alt||'Screenshot'}]`)));
  return start!==null&&end!==null&&(end>start||collapsed&&end===start)?{start,end,visibleText:fragment.textContent,rect:range.getBoundingClientRect()}:null;
}

export function textRectangles(input,start,end){
  if(end<=start)return [];
  const style=getComputedStyle(input),box=input.getBoundingClientRect(),zoom=Number(getComputedStyle(input.closest("#note-canvas") || input).zoom)||1,mirror=document.createElement('div');
  for(const name of ['font','letterSpacing','padding','border','boxSizing','wordBreak','overflowWrap','tabSize'])mirror.style[name]=style[name];
  for(const name of ['fontSize','lineHeight','letterSpacing','paddingTop','paddingRight','paddingBottom','paddingLeft','borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth']){const value=parseFloat(style[name]);if(Number.isFinite(value))mirror.style[name]=`${value*zoom}px`;}
  Object.assign(mirror.style,{position:'fixed',left:box.left+'px',top:(box.top-input.scrollTop*zoom)+'px',width:(input.clientWidth*zoom+box.width-input.offsetWidth*zoom)+'px',whiteSpace:'pre-wrap',visibility:'hidden',pointerEvents:'none'});
  const text=document.createTextNode(input.value||' ');mirror.append(text);document.body.append(mirror);
  const selected=document.createRange();selected.setStart(text,Math.min(start,text.length));selected.setEnd(text,Math.min(end,text.length));
  const bounds=(input.closest('#note-document') || input).getBoundingClientRect(),rects=[...selected.getClientRects()].map(rect=>({left:Math.max(box.left,bounds.left,rect.left),top:Math.max(0,box.top,bounds.top,rect.top),right:Math.min(innerWidth,box.right,bounds.right,rect.right),bottom:Math.min(innerHeight,box.bottom,bounds.bottom,rect.bottom)})).filter(rect=>rect.right>rect.left&&rect.bottom>rect.top);mirror.remove();return rects;
}

// Textareas keep native editing/IME behavior. A document range bridges their
// boundaries, treating each screenshot placement as one selectable object.
export function installDocumentSelection({getNote,updateBody,caretAtPoint,atVisualEdge,onRange,onUndo,onPasteFragment,getRichSelection=()=>null,focusRich=()=>{},replaceRich=()=>{},onError=()=>{},onClear=()=>{}}){
  let range,drag,frame=0,scrollFrame=0,suppressClick=false,externalEdit=false;
  const layer=document.createElement('div');layer.className='note-selection-layer';layer.setAttribute('aria-hidden','true');document.body.append(layer);
  const host=()=>{const canvas=document.querySelector('#note-canvas');return canvas&&!canvas.closest('[hidden]')?canvas:null;};
  const ordered=()=>range?{start:Math.min(range.anchor,range.focus),end:Math.max(range.anchor,range.focus)}:null;
  function current(){const note=getNote();return range&&note?.id===range.noteId&&note.body===range.body?{...ordered(),noteId:note.id,body:note.body}:null;}
  function clear(notify=true){const had=!!range;range=null;layer.replaceChildren();document.querySelector('#note-canvas')?.classList.remove('document-range-active');document.querySelectorAll('.document-image.is-range-selected').forEach(el=>el.classList.remove('is-range-selected'));if(had&&notify)onClear();}
  function paint(){
    frame=0;const selected=current(),canvas=host();if(!selected||!canvas){if(range)clear();return;}
    canvas.classList.add('document-range-active');const fragments=document.createDocumentFragment();
    for(const input of canvas.querySelectorAll('.document-text')){
      const offset=Number(input.dataset.start),from=Math.max(0,selected.start-offset),to=Math.min(input.value.length,selected.end-offset);
      for(const rect of textRectangles(input,from,to)){const mark=document.createElement('span');Object.assign(mark.style,{left:rect.left+'px',top:rect.top+'px',width:rect.right-rect.left+'px',height:rect.bottom-rect.top+'px'});fragments.append(mark);}
    }
    layer.replaceChildren(fragments);
    for(const figure of canvas.querySelectorAll('.document-image'))figure.classList.toggle('is-range-selected',selected.start<Number(figure.dataset.end)&&selected.end>Number(figure.dataset.start));
  }
  function schedulePaint(){if(!frame)frame=requestAnimationFrame(paint);}
  function publish(event){const selected=current();if(!selected||selected.start===selected.end)return;paint();const visibleText=noteParts(selected.body.slice(selected.start,selected.end)).map(part=>part.kind==='text'?part.text:`[${part.name||'Screenshot'}]`).join('');onRange?.({...selected,visibleText},event);}
  function set(anchor,focus,event){const note=getNote();if(!note)return;range={noteId:note.id,body:note.body,anchor:Math.max(0,Math.min(note.body.length,anchor)),focus:Math.max(0,Math.min(note.body.length,focus))};if(range.anchor===range.focus){clear();return;}schedulePaint();if(!drag)publish(event);}
  function point(x,y,anchor){
    const canvas=host();if(!canvas)return null;
    const parts=[...canvas.children].filter(el=>el.hasAttribute('data-start'));if(!parts.length)return null;
    let part=document.elementFromPoint(x,Math.max(0,Math.min(innerHeight-1,y)))?.closest('.document-text,.document-image');
    if(!canvas.contains(part))part=parts.find(el=>el.getBoundingClientRect().bottom>=y)||parts.at(-1);
    if(!part)return null;
    if(part.matches('textarea'))return Number(part.dataset.start)+caretAtPoint(part,x,y);
    return anchor<=Number(part.dataset.start)?Number(part.dataset.end):Number(part.dataset.start);
  }
  function focusRange(){const canvas=host();if(canvas){canvas.tabIndex=0;canvas.focus({preventScroll:true});}}
  function autoScroll(){
    scrollFrame=0;if(!drag?.cross)return;const scroller=document.querySelector('#note-document'),box=scroller.getBoundingClientRect(),step=drag.y>box.bottom-24?20:drag.y<box.top+24?-20:0;if(!step)return;
    const before=scroller.scrollTop;scroller.scrollTop+=step;if(scroller.scrollTop===before)return;const offset=point(drag.x,drag.y,drag.anchor);if(offset!==null)set(drag.anchor,offset);scrollFrame=requestAnimationFrame(autoScroll);
  }
  function replace(text){const selected=current();if(!selected)return false;const body=selected.body.slice(0,selected.start)+text+selected.body.slice(selected.end);clear();updateBody(body);externalEdit=true;requestAnimationFrame(()=>focusAt(selected.start+text.length));return true;}
  function focusAt(offset){const canvas=host();if(!canvas){focusRich(offset);return;}const input=[...canvas.querySelectorAll('.document-text')].find(el=>offset>=Number(el.dataset.start)&&offset<=Number(el.dataset.end));if(input){input.dataset.restoringSelection='true';input.focus({preventScroll:true});delete input.dataset.restoringSelection;const at=Math.max(0,Math.min(input.value.length,offset-Number(input.dataset.start)));input.setSelectionRange(at,at);}else canvas.querySelector('.document-image [data-view-image]')?.focus({preventScroll:true});}
  document.addEventListener('pointerdown',event=>{
    const canvas=host();if(!canvas)return;
    if(event.target.closest('#selection-menu,.note-formatting'))return;
    if(!canvas.contains(event.target)){clear();return;}
    if(event.button!==0||event.target.closest('button'))return;
    const input=event.target.closest('.document-text'),figure=event.target.closest('.document-image'),active=document.activeElement?.closest('.document-text');
    if(event.shiftKey&&(figure||input&&active&&active!==input)){
      const anchor=current()?range.anchor:active?Number(active.dataset.start)+(active.selectionDirection==='backward'?active.selectionEnd:active.selectionStart):Number(figure.dataset.start);
      event.preventDefault();drag={input:active,anchor,id:event.pointerId,x:event.clientX,y:event.clientY,cross:true};set(anchor,point(event.clientX,event.clientY,anchor),event);focusRange();return;
    }
    if(!input){clear();return;}
    if(event.shiftKey&&current()){event.preventDefault();set(range.anchor,point(event.clientX,event.clientY,range.anchor),event);focusRange();return;}
    const anchor=event.shiftKey&&active===input?Number(input.dataset.start)+(input.selectionDirection==='backward'?input.selectionEnd:input.selectionStart):Number(input.dataset.start)+caretAtPoint(input,event.clientX,event.clientY);
    clear(false);drag={input,anchor,id:event.pointerId,x:event.clientX,y:event.clientY,cross:false};
  },true);
  document.addEventListener('pointermove',event=>{
    if(!drag||!(event.buttons&1))return;drag.x=event.clientX;drag.y=event.clientY;
    const over=document.elementFromPoint(event.clientX,event.clientY)?.closest('.document-text');if(!drag.cross&&over===drag.input)return;
    const target=point(event.clientX,event.clientY,drag.anchor);if(target===null)return;
    drag.cross=true;event.preventDefault();set(drag.anchor,target,event);
    if(!scrollFrame)scrollFrame=requestAnimationFrame(autoScroll);
  },true);
  document.addEventListener('pointerup',event=>{if(!drag)return;const crossed=drag.cross;drag=null;if(crossed){event.preventDefault();focusRange();suppressClick=true;setTimeout(()=>suppressClick=false,0);publish(event);}},true);
  document.addEventListener('pointercancel',()=>{drag=null;});
  document.addEventListener('focusin',event=>{if(range&&!host()?.contains(event.target)&&!event.target.closest('#selection-menu,.note-formatting'))clear();});
  document.addEventListener('click',event=>{if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}},true);
  document.addEventListener('mouseup',event=>{if(current()&&host()?.contains(event.target)){event.stopImmediatePropagation();}},true);
  document.addEventListener('select',event=>{if(drag&&host()?.contains(event.target))event.stopImmediatePropagation();},true);
  document.addEventListener('keyup',event=>{if(current()&&host()?.contains(event.target))event.stopImmediatePropagation();},true);
  const fragmentType='application/x-crumbs-note-fragment';
  // Other apps (and plain-text fields) get readable text: links without Markdown brackets, no style tags or screenshot codes.
  const plainText=raw=>noteParts(raw).filter(part=>part.kind==='text').map(part=>part.text).join('')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,(_,label,url)=>label===url?url:`${label}: ${url}`)
    .replace(/<span data-(?:font|color|size)="[^"]*">|<\/span>|<\/?u>/g,'').replace(/<br\s*\/?>/g,'\n')
    .replace(/\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|(?<![\w*])\*([^*\n]+)\*(?![\w*])/g,(_,a,b,c)=>a??b??c);
  function copy(event){
    const note=getNote(),selected=current()||getRichSelection()||previewSelection(document.querySelector('#note-preview'));if(!selected||!note||selected.end<=selected.start)return false;
    const raw=selected.fragmentBody??note.body.slice(selected.start,selected.end),ids=new Set(noteParts(raw).filter(part=>part.kind==='image').map(part=>part.id));
    const fragment=JSON.stringify({version:1,body:raw,images:(note.attachments||[]).filter(image=>ids.has(image.id))}),encoded=fragment.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    event.preventDefault();event.clipboardData.setData('text/plain',plainText(raw));event.clipboardData.setData(fragmentType,fragment);event.clipboardData.setData('text/html',`<div data-crumbs-fragment="${encoded}">${renderNote(raw,note.attachments)}</div>`);return true;
  }
  document.addEventListener('copy',copy);
  document.addEventListener('cut',event=>{const editable=!!current(),rich=getRichSelection();if(copy(event)){if(editable)replace('');else if(rich)replaceRich('');}});
  document.querySelector('#note-document').addEventListener('paste',event=>{
    if(!event.target.closest('#note-canvas,#note-body,#note-preview,#note-rich-editor')||!onPasteFragment)return;
    let raw=event.clipboardData.getData(fragmentType);if(!raw){const html=event.clipboardData.getData('text/html');if(html.length<64*1024*1024){const match=html.match(/\bdata-crumbs-fragment\s*=\s*(["'])(.*?)\1/s);if(match)raw=match[2].replace(/&(amp|lt|gt|quot|#39);/g,(_,name)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[name]));}}
    if(!raw)return;event.preventDefault();event.stopImmediatePropagation();
    const selected=current()||getRichSelection(),input=event.target.closest('textarea'),offset=Number(input?.dataset.start||0),start=selected?.start??(input?offset+input.selectionStart:getNote().body.length),end=selected?.end??(input?offset+input.selectionEnd:start);
    try{if(raw.length>64*1024*1024)throw Error('The copied selection is too large.');const fragment=JSON.parse(raw),caret=onPasteFragment(fragment,start,end);clear();externalEdit=true;requestAnimationFrame(()=>focusAt(caret??start+fragment.body.length));}catch(error){onError(error.message);}
  },true);
  document.addEventListener('paste',event=>{if(!current()||event.clipboardData.files.length||!event.clipboardData.types.includes('text/plain'))return;event.preventDefault();replace(event.clipboardData.getData('text/plain'));});
  document.addEventListener('keydown',event=>{
    const canvas=host();if(!canvas?.contains(event.target))return;
    if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&event.key.toLowerCase()==='z'&&externalEdit){event.preventDefault();event.stopImmediatePropagation();externalEdit=false;onUndo?.();return;}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='a'){event.preventDefault();event.stopImmediatePropagation();set(0,getNote().body.length,event);focusRange();return;}
    const input=event.target.closest('.document-text'),previous=['ArrowLeft','ArrowUp'].includes(event.key),next=['ArrowRight','ArrowDown'].includes(event.key);
    const figure=event.target.closest('.document-image');
    if(!range&&event.shiftKey&&figure&&(previous||next)){event.preventDefault();event.stopImmediatePropagation();set(Number(figure.dataset[previous?'end':'start']),Number(figure.dataset[previous?'start':'end']),event);focusRange();return;}
    if(!range&&event.shiftKey&&input&&(previous||next)){
      const backwards=input.selectionDirection==='backward',anchor=Number(input.dataset.start)+(backwards?input.selectionEnd:input.selectionStart),focus=Number(input.dataset.start)+(backwards?input.selectionStart:input.selectionEnd);
      const edge=previous?(focus===Number(input.dataset.start)||(event.key==='ArrowUp'&&atVisualEdge(input,true,focus-Number(input.dataset.start)))):(focus===Number(input.dataset.end)||(event.key==='ArrowDown'&&atVisualEdge(input,false,focus-Number(input.dataset.start))));
      if(!edge)return;
      const neighbor=previous?input.previousElementSibling:input.nextElementSibling;if(!neighbor?.matches('.document-image'))return;
      event.preventDefault();event.stopImmediatePropagation();set(anchor,Number(neighbor.dataset[previous?'start':'end']),event);focusRange();return;
    }
    if(!current())return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();const at=range.focus;clear();focusAt(at);return;}
    if(previous||next||['Home','End'].includes(event.key)){
      event.preventDefault();event.stopImmediatePropagation();if(!event.shiftKey){const selected=ordered(),at=previous||event.key==='Home'?selected.start:selected.end;clear();focusAt(at);return;}
      const body=range.body;let at=range.focus;
      if(event.key==='Home')at=event.ctrlKey||event.metaKey?0:body.lastIndexOf('\n',Math.max(0,at-1))+1;
      else if(event.key==='End'){const end=body.indexOf('\n',at);at=event.ctrlKey||event.metaKey||end<0?body.length:end;}
      else {
        const image=noteParts(body).find(part=>part.kind==='image'&&(previous?at>part.start&&at<=part.end:at>=part.start&&at<part.end));
        if(image)at=previous?image.start:image.end;
        else if(event.key==='ArrowUp')at=Math.max(0,body.lastIndexOf('\n',Math.max(0,at-2)));
        else if(event.key==='ArrowDown'){const end=body.indexOf('\n',at);at=end<0?body.length:end+1;}
        else if(previous)at-=at>1&&/[\uDC00-\uDFFF]/.test(body[at-1])&&/[\uD800-\uDBFF]/.test(body[at-2])?2:1;
        else at+=(body.codePointAt(at)>0xffff?2:1);
      }
      set(range.anchor,at,event);return;
    }
    if(event.isComposing)return;
    if(event.key==='Backspace'||event.key==='Delete'){event.preventDefault();event.stopImmediatePropagation();replace('');}
    else if(!(event.ctrlKey||event.metaKey||event.altKey)&&(event.key.length===1||event.key==='Enter')){event.preventDefault();event.stopImmediatePropagation();replace(event.key==='Enter'?'\n':event.key);}
  },true);
  document.addEventListener('input',event=>{if(event.target.matches('.document-text'))externalEdit=false;},true);
  addEventListener('blur',()=>{drag=null;cancelAnimationFrame(scrollFrame);scrollFrame=0;});
  document.addEventListener('scroll',()=>{if(range)schedulePaint();},true);addEventListener('resize',()=>{if(range)schedulePaint();});
  new MutationObserver(()=>{if(range)schedulePaint();}).observe(document.querySelector('#note-document'),{attributes:true,subtree:true,attributeFilter:['style','data-note-font']});
  return {current,clear,sync(){if(range&&(!current()||!host()))clear();},replace};
}

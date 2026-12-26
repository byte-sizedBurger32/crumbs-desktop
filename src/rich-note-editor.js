import {renderNote,NOTE_COLORS,hasInlineFormatting} from './notes.js';
import {noteParts,imagePlacement,NOTE_IMAGE_DRAG_TYPE} from './note-images.js';
import {previewSelection} from './note-selection.js';
const selectionElement=()=>{const node=window.getSelection()?.anchorNode;return node?.nodeType===Node.ELEMENT_NODE?node:node?.parentElement;};
const fontNames={system:'Segoe UI',serif:'Georgia',mono:'Consolas'};
const fontKey=value=>Object.entries(fontNames).find(([,name])=>name.toLowerCase()===String(value||'').split(',')[0].replace(/["']/g,'').trim().toLowerCase())?.[0];
// Font sizes are stored as <span data-size> and edited as <font size>, a presentational attribute that CSS overrides.
export const fontSizes={small:'2',large:'5',huge:'6'};
const sizeKey=value=>Object.entries(fontSizes).find(([,size])=>size===String(value||''))?.[0];
const rgb=value=>{const hex=/^#([0-9a-f]{6})$/i.exec(value||'');return hex?[0,2,4].map(at=>parseInt(hex[1].slice(at,at+2),16)).join():(String(value||'').match(/\d+/g)||[]).slice(0,3).join();};
const colorValue=name=>name==='default'?'var(--ink)':`var(--note-${name})`;
const colorKey=value=>Object.entries(NOTE_COLORS).find(([name,hex])=>value===colorValue(name)||rgb(hex)===rgb(value))?.[0];
const colorOf=element=>element?.closest('[data-color],font[color],[style*="color:"]');
const elementColor=element=>element?element.dataset.color||colorKey(element.getAttribute('color'))||colorKey(element.style.color)||'default':'default';
// When only part of a styled run changes, the browser may move the rest into a style attribute,
// which the content security policy keeps from applying. Set it again through the style object.
function adoptInlineStyles(editor){for(const element of editor.querySelectorAll('[style*="color:"],[style*="font-family:"]')){if(element.closest('figure'))continue;const text=element.getAttribute('style'),read=name=>new RegExp(`(?:^|;)\\s*${name}:\\s*([^;]+)`).exec(text)?.[1].trim(),color=colorKey(read('color')),font=fontKey(read('font-family'));if(color&&element.style.color!==colorValue(color))element.style.color=colorValue(color);if(font&&!element.style.fontFamily)element.style.fontFamily=`"${fontNames[font]}"`;}}
const wrappers={bold:'b,strong',italic:'i,em',underline:'u',font:'font[face],[data-font],[style*="font-family:"]',color:'font[color],[data-color],[style*="color:"]',size:'font[size],[data-size]'};
const hasContent=node=>!!node.textContent||!!node.querySelector('img,input,br');
// Split a wrapper so that it holds only the branch around this node.
function isolate(node,wrapper){
  for(const before of [true,false]){const range=document.createRange();if(before){range.setStartBefore(wrapper);range.setEndBefore(node);}else{range.setStartAfter(node);range.setEndAfter(wrapper);}const part=range.extractContents();if(hasContent(part))before?wrapper.before(part):wrapper.after(part);}
}
function clearStyle(node,kind){
  for(let wrapper;wrapper=node.parentElement.closest(wrappers[kind]);){
    if(!wrapper.closest('#note-rich-editor')||wrapper.id==='note-rich-editor')return;isolate(node,wrapper);
    if(kind==='font'){wrapper.removeAttribute('face');delete wrapper.dataset.font;wrapper.style.removeProperty('font-family');}else if(kind==='color'){wrapper.removeAttribute('color');delete wrapper.dataset.color;wrapper.style.removeProperty('color');}else if(kind==='size'){wrapper.removeAttribute('size');delete wrapper.dataset.size;}
    if(!wrapper.getAttribute('style'))wrapper.removeAttribute('style');
    if(!['font','color','size'].includes(kind)||(wrapper.tagName==='FONT'&&!wrapper.attributes.length))wrapper.replaceWith(...wrapper.childNodes);
  }
}
// Style the selected text directly. The browser's own commands rely on inline styles that the
// content security policy blocks, which drops or revives styles around a partial change.
function styleSelection(editor,kind,value){
  const selection=window.getSelection(),range=selection.getRangeAt(0),walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT),nodes=[];let node;
  while(node=walker.nextNode())if(node.data&&range.intersectsNode(node)&&!node.parentElement.closest('figure'))nodes.push(node);
  const {startContainer,startOffset,endContainer,endOffset}=range,picked=[];
  for(let text of nodes){let end=text===endContainer?endOffset:text.length;const start=text===startContainer?startOffset:0;if(end<=start)continue;if(end<text.length)text.splitText(end);if(start)text=text.splitText(start);const whole=text.parentElement.closest('a,code')||text;if(!picked.includes(whole))picked.push(whole);}
  if(!picked.length)return;
  const toggle=!['font','color','size'].includes(kind),off=toggle&&picked.every(item=>item.parentElement.closest(wrappers[kind]));
  for(const item of picked){
    if(toggle&&!off&&item.parentElement.closest(wrappers[kind]))continue;
    clearStyle(item,kind);if(off||(kind==='color'&&value==='default')||(kind==='size'&&!fontSizes[value]))continue;
    const wrapper=document.createElement(toggle?{bold:'b',italic:'i',underline:'u'}[kind]:'font');if(kind==='font')wrapper.face=fontNames[value];if(kind==='color')wrapper.color=NOTE_COLORS[value];if(kind==='size')wrapper.size=fontSizes[value];item.replaceWith(wrapper);wrapper.append(item);
    const previous=wrapper.previousSibling;if(previous?.nodeType===Node.ELEMENT_NODE&&previous.cloneNode(false).isEqualNode(wrapper.cloneNode(false))){previous.append(...wrapper.childNodes);wrapper.remove();}
  }
  const next=document.createRange();next.setStart(picked[0],0);const last=picked.at(-1);next.setEnd(last,last.nodeType===Node.TEXT_NODE?last.length:last.childNodes.length);selection.removeAllRanges();selection.addRange(next);
}
function selectedMarkdown(editor){const selection=window.getSelection();if(!selection.rangeCount||selection.isCollapsed)return null;const range=selection.getRangeAt(0),container=document.createElement('div');let content=range.cloneContents(),ancestor=range.commonAncestorContainer.nodeType===Node.ELEMENT_NODE?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;while(ancestor&&ancestor!==editor){if(/^(B|STRONG|I|EM|U|CODE|A|FONT)$/.test(ancestor.tagName)||ancestor.matches('span[data-font],span[data-color],span[data-size]')||fontKey(ancestor.style.fontFamily)||colorKey(ancestor.style.color)){const wrapper=ancestor.cloneNode(false);wrapper.append(content);content=wrapper;}ancestor=ancestor.parentElement;}container.append(content);return readRichNote(container,null).body;}

// Markdown remains the saved format; the editable DOM is never saved as HTML.
export function readRichNote(root,selection=window.getSelection()){
  let body='';const boundaries=new Map(),texts=new Map(),images=[],formats=[];
  // A nested font or color replaces the outer one, so only the innermost is written.
  const wanted=(format,index)=>!format.kind||(!formats.slice(index+1).some(later=>later.kind===format.kind)&&formats.slice(0,index).findLast(outer=>outer.kind===format.kind&&outer.opened)?.value!==format.value&&(format.value!=='default'||formats.slice(0,index).some(outer=>outer.kind==='color'&&outer.opened)));
  const openFormats=()=>{const first=formats.findIndex((format,index)=>!format.opened&&wanted(format,index));if(first<0)return;for(const format of formats.slice(first+1).reverse())if(format.opened){body+=format.close;format.opened=false;}formats.forEach((format,index)=>{if(index>=first&&!format.opened&&wanted(format,index)){body+=format.open;format.opened=true;}});};
  const closeFormats=()=>{for(const format of [...formats].reverse())if(format.opened){body+=format.close;format.opened=false;}};
  const emit=text=>{const lines=text.split('\n');lines.forEach((line,index)=>{if(line){openFormats();body+=line;}if(index<lines.length-1){closeFormats();body+='\n';}});};
  function children(node,cell=false){const positions=[body.length];for(const child of node.childNodes){inline(child,cell);positions.push(body.length);}boundaries.set(node,positions);}
  function inline(node,cell=false){
    if(node.nodeType===Node.TEXT_NODE){const raw=node.data.replace(/\u00a0/g,' '),encode=text=>cell?text.replace(/\|/g,'\\|').replace(/\n/g,'<br>'):text;if(!cell&&raw.includes('\n')){const positions=[];for(const char of raw.split('')){if(char!=='\n')openFormats();positions.push(body.length);emit(char);}positions.push(body.length);texts.set(node,{positions});}else{if(raw)openFormats();texts.set(node,{start:body.length,encode});emit(encode(raw));}return;}
    if(node.nodeType!==Node.ELEMENT_NODE)return;
    const tag=node.tagName.toLowerCase();if(node.matches('figure[data-note-image]')){const start=body.length;emit(imagePlacement({id:node.dataset.noteImage,name:node.dataset.imageName||'Screenshot'},Number(node.dataset.width)||480));boundaries.set(node,[start,body.length]);images.push({node,start,end:body.length});return;}
    if(tag==='input'||tag==='button'||tag==='figcaption')return;
    if(cell&&/^(p|div)$/.test(tag)){if(node.previousSibling)emit('<br>');children(node,true);return;}
    if(tag==='table'||tag==='ul'||tag==='ol'){block(node);return;}
    if(tag==='br'){emit(cell?'<br>':'\n');return;}
    const markers={b:['**','**'],strong:['**','**'],i:['*','*'],em:['*','*'],u:['<u>','</u>'],code:['`','`']};
    const font=tag==='font'?fontKey(node.getAttribute('face')):tag==='span'?(node.dataset.font||fontKey(node.style.fontFamily)):fontKey(node.style.fontFamily);
    const color=tag==='font'?colorKey(node.getAttribute('color')):node.dataset.color||colorKey(node.style.color),added=[];
    const size=tag==='font'?sizeKey(node.getAttribute('size')):tag==='span'?node.dataset.size:undefined;
    if(Object.hasOwn(fontNames,font||''))added.push({kind:'font',value:font,open:`<span data-font="${font}">`,close:'</span>',opened:false});
    if(Object.hasOwn(NOTE_COLORS,color||''))added.push({kind:'color',value:color,open:`<span data-color="${color}">`,close:'</span>',opened:false});
    if(Object.hasOwn(fontSizes,size||''))added.push({kind:'size',value:size,open:`<span data-size="${size}">`,close:'</span>',opened:false});
    if(markers[tag])added.push({open:markers[tag][0],close:markers[tag][1],opened:false});
    if(added.length){formats.push(...added);children(node,cell);for(const format of added.reverse()){if(format.opened)body+=format.close;formats.pop();}return;}
    if(tag==='a'&&/^https?:\/\//.test(node.getAttribute('href')||'')&&node.textContent===node.getAttribute('href')&&!/[.,!?;:]$/.test(node.textContent)&&!node.querySelector('*')){emit(node.getAttribute('href'));return;}
    if(tag==='a'&&/^https?:\/\//.test(node.getAttribute('href')||'')){emit('[');children(node,cell);emit(']('+node.getAttribute('href')+')');return;}
    children(node,cell);
  }
  function block(node){
    if(node.nodeType!==Node.ELEMENT_NODE){inline(node);return;}
    const tag=node.tagName.toLowerCase();
    if(tag==='table'){
      const start=body.length;[...node.rows].forEach((row,index)=>{if(index)emit('\n');emit('|');for(const cell of row.cells){emit(' ');children(cell,true);emit(' |');}if(index===0)emit('\n|'+[...row.cells].map(()=>' --- |').join(''));});boundaries.set(node,[start,body.length]);return;
    }
    if(tag==='ul'||tag==='ol'){
      const start=body.length;[...node.children].forEach((item,index)=>{if(index)emit('\n');emit(tag==='ol'?`${index+1}. `:'- ');children(item);});boundaries.set(node,[start,body.length]);return;
    }
    const check=node.querySelector(':scope > input[type=checkbox]');
    if(check){emit(check.checked?'- [x] ':'- [ ] ');const positions=[body.length];for(const child of node.childNodes){if(child!==check)inline(child);positions.push(body.length);}boundaries.set(node,positions);return;}
    if(/^h[1-4]$/.test(tag))emit('#'.repeat(Math.max(1,Number(tag[1])-1))+' ');
    if(!node.textContent&&!node.querySelector('img,input,table')&&node.querySelectorAll('br').length<=1){boundaries.set(node,[body.length,body.length]);return;}
    if(tag==='figure'){inline(node);return;}
    if(/^(P|DIV|H[1-6]|BLOCKQUOTE|LI|TD|TH|THEAD|TBODY|TR)$/.test(node.tagName))children(node);else inline(node);
  }
  const positions=[0];let previousBlock=false;
  for(const node of root.childNodes){const isBlock=node.nodeType===Node.ELEMENT_NODE&&/^(P|DIV|H[1-6]|UL|OL|TABLE|FIGURE|BLOCKQUOTE)$/.test(node.tagName);if(!isBlock&&node.nodeType===Node.ELEMENT_NODE&&!node.textContent&&!node.querySelector('img,input,table')&&node.querySelectorAll('br').length<=1){positions.push(body.length);continue;}if(body.length||previousBlock){if(isBlock||previousBlock)emit('\n');}block(node);positions.push(body.length);previousBlock=isBlock;}
  boundaries.set(root,positions);
  function offset(node,index,end){if(texts.has(node)){const text=texts.get(node);return text.positions?text.positions[Math.min(index,text.positions.length-1)]:text.start+text.encode(node.data.slice(0,index).replace(/\u00a0/g,' ')).length;}if(boundaries.has(node)){const values=boundaries.get(node);return values[Math.min(index,values.length-1)];}const image=(node.nodeType===Node.ELEMENT_NODE?node:node.parentElement)?.closest('figure[data-note-image]');if(image&&boundaries.has(image))return boundaries.get(image)[end?1:0];return null;}
  let range=null;
  if(selection?.rangeCount){const dom=selection.getRangeAt(0);if(root.contains(dom.startContainer)&&root.contains(dom.endContainer)){const start=offset(dom.startContainer,dom.startOffset,false),end=offset(dom.endContainer,dom.endOffset,true);if(start!==null&&end!==null)range={start,end};}}
  return {body,range,images};
}

export function installRichNoteEditor({getNote,updateBody,beforeChange,onUndo,onRedo,onRange,getDocumentSelection=()=>null,clearSelection=()=>{},refreshDocument=()=>{},adoptImage,onError=()=>{}}){
  const root=document.querySelector('#note-document'),modes=new Map();let lastNote='',lastBody='',lastImages='',bookmark,lastInput=0,command=false,commandCheckpoint=false,activeTable,dirtyDOM=false;
  let pendingStyles=[],pendingRedo=[];
  try{for(const [id,value] of Object.entries(JSON.parse(localStorage.getItem('crumbs.richNotes')||'{}')))modes.set(id,value);}catch{}
  const field=()=>root.querySelector('#note-rich-editor');
  function saveMode(){try{localStorage.setItem('crumbs.richNotes',JSON.stringify(Object.fromEntries(modes)));}catch{}}
  const hasFormatting=body=>{const text=noteParts(body).filter(part=>part.kind==='text').map(part=>part.text).join('\n');return hasInlineFormatting(text)||/^- (?:\[[ x]\] )?|^\|.+\|\s*$/m.test(text)||/\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)/.test(text);};
  function decorate(){
    const editor=field(),note=getNote(),parts=noteParts(note.body).filter(part=>part.kind==='image');
    // Browser commands can replace font elements, but would leave a saved span in place under a new style.
    editor.querySelectorAll('span[data-font],span[data-color],span[data-size]').forEach(span=>{const native=document.createElement('font');if(span.dataset.size&&fontSizes[span.dataset.size])native.size=fontSizes[span.dataset.size];if(span.dataset.font)native.face=fontNames[span.dataset.font];if(span.dataset.color)native.color=NOTE_COLORS[span.dataset.color];native.append(...span.childNodes);span.replaceWith(native);});
    editor.querySelectorAll('[data-preview-check]').forEach(check=>{check.removeAttribute('data-preview-check');check.contentEditable='false';});
    editor.querySelectorAll('figure[data-source-start]').forEach(figure=>{
      const part=parts.find(part=>part.start===Number(figure.dataset.sourceStart));if(!part)return;
      const image=note.attachments?.find(image=>image.id===part.id);figure.className='document-image rich-image';figure.contentEditable='false';figure.draggable=true;
      Object.assign(figure.dataset,{noteImage:part.id,dragImage:part.id,imageName:image?.name||part.name,start:part.start,end:part.end,width:part.width});
      const img=figure.querySelector('img');img.draggable=false;img.dataset.viewImage=part.id;img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Open screenshot actions');
      const frame=document.createElement('div');frame.className='inline-image-frame';frame.style.width=part.width+'px';img.before(frame);frame.append(img);
      const handle=document.createElement('button');handle.type='button';handle.className='image-resize-handle';handle.setAttribute('aria-label','Resize screenshot');frame.append(handle);
      const caption=document.createElement('figcaption'),label=document.createElement('span');label.textContent=image?.name||part.name;caption.append(label);
      for(const [name,key] of [['Create task','createImageTask'],['Annotate','annotateImage'],['Remove from page','removePlacement']]){const button=document.createElement('button');button.type='button';button.textContent=name;button.dataset[key]=key==='removePlacement'?'':part.id;caption.append(button);}figure.append(caption);
    });
  }
  function refresh(){
    const note=getNote();if(!note||root.dataset.noteId!==note.id||!root.querySelector('#note-body'))return;
    if (note.plainText) {root.dataset.richEditor='false';return;}
    let toggle=root.querySelector('#toggle-rich-editor');if(!toggle){toggle=document.createElement('button');toggle.type='button';toggle.id='toggle-rich-editor';toggle.className='text-button';root.querySelector('.document-toolbar').insertBefore(toggle,root.querySelector('.document-toolbar>span'));}
    const enabled=modes.get(note.id)??hasFormatting(note.body),preview=root.querySelector('#toggle-preview')?.getAttribute('aria-pressed')==='true';
    const changedMode=(root.dataset.richEditor==='true')!==enabled;root.dataset.richEditor=String(enabled);const label=enabled?'Markdown':'Rich text';if(toggle.textContent!==label)toggle.textContent=label;toggle.setAttribute('aria-pressed',String(enabled));if(changedMode)refreshDocument();
    let editor=field();if(!editor){editor=document.createElement('div');editor.id='note-rich-editor';editor.contentEditable='true';editor.spellcheck=true;editor.setAttribute('role','textbox');editor.setAttribute('aria-label','Note editor');editor.setAttribute('aria-multiline','true');root.querySelector('#note-preview').after(editor);editor.addEventListener('beforeinput',beforeInput);editor.addEventListener('input',input);editor.addEventListener('change',changed);editor.addEventListener('keydown',keydown);editor.addEventListener('paste',paste);editor.addEventListener('dragover',event=>{if(event.dataTransfer.types.includes(NOTE_IMAGE_DRAG_TYPE))event.preventDefault();});editor.addEventListener('drop',drop);}
    editor.hidden=!enabled||preview;
    if(enabled&&!preview){root.querySelector('#note-body').hidden=true;root.querySelector('#note-preview').hidden=true;const canvas=root.querySelector('#note-canvas');if(canvas)canvas.hidden=true;}
    const stamp=JSON.stringify(note.attachments||[]);
    if(enabled&&(lastNote!==note.id||lastBody!==note.body||lastImages!==stamp||editor.dataset.noteId!==note.id)){if(lastNote!==note.id){pendingStyles=[];pendingRedo=[];}editor.dataset.noteId=note.id;editor.innerHTML=renderNote(note.body,note.attachments)||'<p><br></p>';decorate();lastNote=note.id;lastBody=note.body;lastImages=stamp;bookmark=null;dirtyDOM=false;}
    if(root.querySelector('#toggle-document'))root.querySelector('#toggle-document').hidden=enabled;
    updateTools();
  }
  function remember(){const editor=field(),selection=window.getSelection();if(editor&&!editor.hidden&&selection.rangeCount&&editor.contains(selection.anchorNode)&&editor.contains(selection.focusNode))bookmark=selection.getRangeAt(0).cloneRange();}
  function endRange(editor){const range=document.createRange(),last=editor.lastElementChild,target=last&&/^(P|DIV|LI)$/.test(last.tagName)&&!last.querySelector('table,img')?last:editor;range.selectNodeContents(target);range.collapse(!target.textContent&&target.querySelectorAll('br').length<=1);return range;}
  function restore(){remember();const editor=field(),selection=window.getSelection();editor.focus({preventScroll:true});if(bookmark&&editor.contains(bookmark.startContainer)&&editor.contains(bookmark.endContainer)){selection.removeAllRanges();selection.addRange(bookmark);}else{selection.removeAllRanges();selection.addRange(endRange(editor));}remember();}
  function sourceSelection(){const editor=field();if(!editor||editor.hidden||!editor.contains(document.activeElement))return null;const read=readRichNote(editor),note=getNote(),range=(!dirtyDOM&&previewSelection(editor,{collapsed:true}))||read.range,selection=window.getSelection();if(selection.rangeCount&&!selection.isCollapsed&&editor.contains(selection.anchorNode)&&editor.contains(selection.focusNode)){const dom=selection.getRangeAt(0),before=document.createRange(),after=document.createRange();before.selectNodeContents(editor);after.selectNodeContents(editor);before.setEnd(dom.startContainer,dom.startOffset);after.setStart(dom.endContainer,dom.endOffset);if(!before.toString()&&!after.toString()&&!before.cloneContents().querySelector('img')&&!after.cloneContents().querySelector('img'))return {start:0,end:note.body.length,noteId:note.id,body:note.body};}return range?{start:range.start,end:range.end,noteId:note.id,body:note.body,fragmentBody:selectedMarkdown(editor)}:null;}
  function selectSource(start,end=start){
    const editor=field();if(!editor||editor.hidden)return;
    const spans=[...editor.querySelectorAll('[data-text-start]')];
    const endpoint=at=>{const item=spans.find(span=>at>=Number(span.dataset.textStart)&&at<=Number(span.dataset.textStart)+span.textContent.length)||(at<=Number(spans[0]?.dataset.textStart)?spans[0]:spans.at(-1));return item?.firstChild?{node:item.firstChild,offset:Math.max(0,Math.min(item.firstChild.textContent.length,at-Number(item.dataset.textStart)))}:null;};
    const from=endpoint(start),to=endpoint(end),selection=window.getSelection();let range=document.createRange();if(from&&to){range.setStart(from.node,from.offset);range.setEnd(to.node,to.offset);}else range=endRange(editor);editor.focus({preventScroll:true});selection.removeAllRanges();selection.addRange(range);remember();
  }
  let rawSelection;
  for(const type of ['select','keyup','mouseup','focusin'])root.addEventListener(type,event=>{const input=event.target;if(input.matches('#note-body,.document-text'))rawSelection={noteId:getNote()?.id,body:getNote()?.body,start:Number(input.dataset.start||0)+input.selectionStart,end:Number(input.dataset.start||0)+input.selectionEnd};});
  function activate(){const note=getNote();if(note?.plainText)return null;const selection=getDocumentSelection()||previewSelection(root.querySelector('#note-preview'))||(rawSelection?.noteId===note.id&&rawSelection.body===note.body?rawSelection:null);if(root.querySelector('#toggle-preview')?.getAttribute('aria-pressed')==='true')root.querySelector('#toggle-preview').click();modes.set(note.id,true);saveMode();clearSelection();refresh();refreshDocument();if(selection)selectSource(selection.start,selection.end);else restore();return field();}
  function persist(){
    const editor=field();
    adoptInlineStyles(editor);
    const read=readRichNote(editor),note=getNote();for(const image of read.images)Object.assign(image.node.dataset,{start:image.start,end:image.end});
    for(const check of editor.querySelectorAll('input[type=checkbox]'))check.setAttribute('aria-label',check.parentElement.textContent.trim()||'Checklist item');
    if(read.body!==note.body){if(command&&!commandCheckpoint){beforeChange();commandCheckpoint=true;}dirtyDOM=true;lastNote=note.id;lastBody=read.body;lastImages=JSON.stringify(note.attachments||[]);updateBody(read.body,{typing:true});}remember();updateTools();
  }
  function clearPending(){pendingStyles=[];pendingRedo=[];}
  function styleState(){return {bold:document.queryCommandState('bold'),italic:document.queryCommandState('italic'),underline:document.queryCommandState('underline'),font:fontKey(document.queryCommandValue('fontName'))||getNote()?.fontFamily||'system',color:caretColor()};}
  // A color chosen for the next typed text is only known to the browser until typing starts.
  function caretColor(){const pending=colorKey(document.queryCommandValue('foreColor'));return pending||elementColor(colorOf(selectionElement()));}
  function setStyle(state){document.execCommand('styleWithCSS',false,false);for(const kind of ['bold','italic','underline'])if(document.queryCommandState(kind)!==state[kind])document.execCommand(kind,false);if(styleState().font!==state.font)document.execCommand('fontName',false,fontNames[state.font]);if(styleState().color!==state.color)document.execCommand('foreColor',false,NOTE_COLORS[state.color]);remember();updateTools();}
  function beforeInput(event){if(event.inputType==='historyUndo'||event.inputType==='historyRedo'){event.preventDefault();history(event.inputType==='historyRedo');return;}if(command)return;clearPending();const now=Date.now();if(now-lastInput>700||window.getSelection()?.toString()){beforeChange();}lastInput=now;}
  function input(event){if(event.target.matches('input[type=checkbox]'))return;persist();}
  function changed(event){if(!event.target.matches('input[type=checkbox]'))return;clearPending();beforeChange();persist();lastInput=0;}
  function history(redo=false){const editor=field();if(!editor||editor.hidden)return;const list=redo?pendingRedo:pendingStyles,entry=list.at(-1),note=getNote();if(entry&&entry.noteId===note.id&&entry.body===note.body&&entry.baseFont===note.fontFamily){list.pop();restore();command=true;commandCheckpoint=true;try{setStyle(redo?entry.after:entry.before);}finally{command=false;}(redo?pendingStyles:pendingRedo).push(entry);lastInput=0;return;}clearPending();redo?onRedo?.():onUndo();lastInput=0;refresh();restore();}
  function edit(action,{checkpoint=true}={}){restore();if(checkpoint){clearPending();beforeChange();}command=true;commandCheckpoint=checkpoint;try{action();persist();}finally{command=false;lastInput=0;}remember();}
  function inlineCommand(kind,value){const action=()=>{if(!window.getSelection().isCollapsed){styleSelection(field(),kind,value);return;}document.execCommand('styleWithCSS',false,false);document.execCommand(kind==='font'?'fontName':kind==='color'?'foreColor':kind==='size'?'fontSize':kind,false,kind==='font'?fontNames[value]:kind==='color'?NOTE_COLORS[value]:kind==='size'?(fontSizes[value]||'3'):null);};const note=getNote(),body=note.body,baseFont=note.fontFamily,collapsed=window.getSelection().isCollapsed,before=styleState();edit(action,{checkpoint:!collapsed});if(collapsed&&getNote().body===body){const after=styleState();if(JSON.stringify(before)!==JSON.stringify(after)){pendingStyles.push({noteId:note.id,body,baseFont,before,after});if(pendingStyles.length>40)pendingStyles.shift();pendingRedo=[];}}}
  function font(value){if(!Object.hasOwn(fontNames,value))return;const editor=field();if(!editor||editor.hidden)activate();else restore();inlineCommand('font',value);}
  function color(value){if(!Object.hasOwn(NOTE_COLORS,value))return;const editor=field();if(!editor||editor.hidden)activate();else restore();inlineCommand('color',value);}
  function size(value){if(value!=='normal'&&!Object.hasOwn(fontSizes,value))return;const editor=field();if(!editor||editor.hidden)activate();else restore();inlineCommand('size',value);}
  function currentSize(){const editor=field(),selection=window.getSelection();if(!editor||editor.hidden||!selection.rangeCount||!editor.contains(selection.anchorNode))return 'normal';const element=selectionElement()?.closest('font[size],[data-size]');return element&&editor.contains(element)?(element.dataset.size||sizeKey(element.getAttribute('size'))||'normal'):'normal';}
  function currentColor(){const editor=field(),selection=window.getSelection();if(!editor||editor.hidden)return 'default';return selection.rangeCount&&editor.contains(selection.anchorNode)?caretColor():'default';}
  function currentFont(){const editor=field();if(!editor||editor.hidden)return null;const selection=window.getSelection();if(selection.rangeCount&&editor.contains(selection.anchorNode))return styleState().font;const saved=bookmark?.startContainer.nodeType===Node.ELEMENT_NODE?bookmark.startContainer:bookmark?.startContainer.parentElement,element=saved&&editor.contains(saved)?saved:(editor.querySelector('[data-font],font,[data-text-start]')||editor.querySelector('p'));return element?fontKey(getComputedStyle(element).fontFamily):null;}
  function format(kind){
    const editor=field();if(!editor||editor.hidden)activate();else restore();
    if(['bold','italic','underline'].includes(kind)){inlineCommand(kind);return true;}
    if(kind==='bullet'){edit(()=>document.execCommand('insertUnorderedList',false));return true;}
    if(kind==='check'){edit(()=>{const selection=window.getSelection(),text=selection.toString()||'List item';const container=document.createElement('div');for(const line of text.split('\n')){const p=document.createElement('p'),box=document.createElement('input');box.type='checkbox';box.contentEditable='false';p.append(box,document.createTextNode(line));container.append(p);}document.execCommand('insertHTML',false,container.innerHTML);});return true;}
    if(kind==='table'){edit(()=>{const selection=window.getSelection(),p=selectionElement()?.closest('p');if(p?.querySelector(':scope > input[type=checkbox]')&&!p.textContent.trim()){const range=document.createRange();range.selectNode(p);selection.removeAllRanges();selection.addRange(range);}document.execCommand('insertHTML',false,'<table><thead><tr><th>Column 1</th><th>Column 2</th></tr></thead><tbody><tr><td>Text</td><td>Text</td></tr></tbody></table><p><br></p>');const cell=field().querySelector('table:last-of-type td');if(cell){const range=document.createRange();range.selectNodeContents(cell);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}});return true;}
    return false;
  }
  function keydown(event){
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();event.stopImmediatePropagation();history(event.shiftKey);return;}
    if((event.ctrlKey||event.metaKey)&&['b','i','u'].includes(event.key.toLowerCase())){event.preventDefault();event.stopImmediatePropagation();remember();format({b:'bold',i:'italic',u:'underline'}[event.key.toLowerCase()]);return;}
    const cell=selectionElement()?.closest('td,th');
    if(event.key==='Tab'&&cell){event.preventDefault();const cells=[...cell.closest('table').querySelectorAll('td,th')],index=cells.indexOf(cell)+(event.shiftKey?-1:1);let next=cells[index];if(!next&&!event.shiftKey){activeTable=cell.closest('table');tableAction('row');next=activeTable.rows[activeTable.rows.length-1].cells[0];}if(next){const range=document.createRange();range.selectNodeContents(next);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);remember();}return;}
    if(event.key==='Enter'&&cell){event.preventDefault();edit(()=>document.execCommand('insertLineBreak'));return;}
    const p=selectionElement()?.closest('p');
    const check=p?.querySelector(':scope > input[type=checkbox]'),selection=window.getSelection();
    if(check&&selection.isCollapsed&&['Backspace','Delete'].includes(event.key)){
      const range=selection.getRangeAt(0),prefix=range.cloneRange();prefix.selectNodeContents(p);prefix.setEnd(range.startContainer,range.startOffset);
      if(!prefix.toString()&&(event.key==='Backspace'||range.startContainer===p&&range.startOffset===0)){event.preventDefault();edit(()=>check.remove());return;}
    }
    if(event.key==='Enter'&&p?.querySelector(':scope > input[type=checkbox]')){event.preventDefault();edit(()=>{const next=document.createElement('p');if(p.textContent.trim()){const box=document.createElement('input');box.type='checkbox';box.contentEditable='false';next.append(box);}next.append(document.createElement('br'));if(p.textContent.trim())p.after(next);else p.replaceWith(next);const range=document.createRange();range.selectNodeContents(next);range.collapse(false);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);});}
  }
  function paste(event){if(event.defaultPrevented||event.clipboardData.files.length)return;event.preventDefault();const cell=selectionElement()?.closest('td,th');if(cell){const text=event.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n'),html=text.split('\n').map(line=>line.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]))).join('<br>');edit(()=>document.execCommand('insertHTML',false,html));return;}const rows=pastedRows(event.clipboardData);if(rows){edit(()=>document.execCommand('insertHTML',false,tableHTML(rows)));return;}edit(()=>document.execCommand('insertText',false,event.clipboardData.getData('text/plain')));}
  // Tables from spreadsheets or web pages arrive as HTML or tab-separated text; keep them as tables.
  function pastedRows(data){
    const html=data.getData('text/html');if(html&&html.length<2e6&&/<table/i.test(html)){const table=new DOMParser().parseFromString(html,'text/html').querySelector('table');const rows=table?[...table.rows].map(row=>[...row.cells].map(cell=>cell.textContent.replace(/\s+/g,' ').trim())):[];if(rows.length&&rows.some(row=>row.length>1))return rows;}
    const lines=data.getData('text/plain').replace(/\r/g,'').replace(/\n+$/,'').split('\n');if(lines.length<2||!lines.every(line=>line.includes('\t')))return null;
    const rows=lines.map(line=>line.split('\t').map(cell=>cell.trim()));return rows.every(row=>row.length===rows[0].length)?rows:null;
  }
  function tableHTML(rows){const width=Math.max(...rows.map(row=>row.length)),esc=text=>text.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]))||'<br>',cells=(row,tag)=>Array.from({length:width},(_,i)=>`<${tag}>${esc(row[i]||'')}</${tag}>`).join('');return `<table><thead><tr>${cells(rows[0],'th')}</tr></thead><tbody>${rows.slice(1).map(row=>`<tr>${cells(row,'td')}</tr>`).join('')||`<tr>${cells([],'td')}</tr>`}</tbody></table><p><br></p>`;}
  function drop(event){
    if(!event.dataTransfer.types.includes(NOTE_IMAGE_DRAG_TYPE))return;event.preventDefault();event.stopPropagation();
    try{const dragged=JSON.parse(event.dataTransfer.getData(NOTE_IMAGE_DRAG_TYPE)),note=getNote();if(dragged.noteId!==note.id)return;const own=note.attachments?.find(image=>image.id===dragged.imageId);if(own)beforeChange();const image=own||adoptImage?.(dragged.imageId);if(!image)return;
      const editor=field(),dom=document.caretRangeFromPoint(event.clientX,event.clientY),selection=window.getSelection();if(dom&&editor.contains(dom.startContainer)){selection.removeAllRanges();selection.addRange(dom);}else{const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);selection.removeAllRanges();selection.addRange(range);}
      const old=[...editor.querySelectorAll('figure[data-note-image]')].find(figure=>figure.dataset.noteImage===image.id&&(dragged.start===null||Number(figure.dataset.start)===dragged.start)),range=selection.getRangeAt(0),element=range.startContainer.nodeType===Node.ELEMENT_NODE?range.startContainer:range.startContainer.parentElement;
      if(old?.contains(element))return;if(old)old.remove();
      const token=imagePlacement(image,Number(old?.dataset.width)||480),temporary=document.createElement('div');temporary.innerHTML=renderNote(token,[image]);const placed=temporary.firstChild;Object.assign(placed.dataset,{noteImage:image.id,imageName:image.name,width:Number(old?.dataset.width)||480});
      const block=element.closest('p,h1,h2,h3,h4,li'),table=element.closest('table'),other=element.closest('figure');
      if(table&&element.closest('td,th')){range.deleteContents();range.insertNode(placed);}else if(table)table.after(placed);else if(other)other.after(placed);else if(block&&editor.contains(block)){const tail=range.cloneRange();tail.setEnd(block,block.childNodes.length);const after=document.createElement('p');after.append(tail.extractContents());block.after(placed);if(after.textContent||after.querySelector('img'))placed.after(after);if(!block.textContent&&!block.querySelector('input'))block.remove();}else range.insertNode(placed);
      const body=readRichNote(editor).body;lastBody='';updateBody(body,{typing:true});refresh();
    }catch(error){onError(error.message);}
  }
  function updateTools(){
    const editor=field();if(!editor)return;const selection=window.getSelection(),inside=selection.rangeCount&&editor.contains(selection.anchorNode);if(inside){const element=selection.anchorNode.nodeType===Node.ELEMENT_NODE?selection.anchorNode:selection.anchorNode.parentElement;activeTable=element.closest('table');}
    let tools=root.querySelector('#rich-table-tools');if(!tools){tools=document.createElement('div');tools.id='rich-table-tools';tools.className='rich-table-tools';tools.setAttribute('role','toolbar');tools.setAttribute('aria-label','Table controls');for(const [action,label] of [['row','Add row'],['column','Add column'],['delete-row','Delete row'],['delete-column','Delete column'],['delete-table','Delete table']]){const button=document.createElement('button');button.type='button';button.dataset.tableAction=action;button.textContent=label;tools.append(button);}editor.before(tools);}
    tools.hidden=editor.hidden||!activeTable?.isConnected;placeTools();const fontControl=root.querySelector('#note-font');if(inside&&fontControl&&document.activeElement!==fontControl)fontControl.value=currentFont()||getNote()?.fontFamily||'system';
    const colorControl=root.querySelector('#note-color');if(inside&&colorControl&&document.activeElement!==colorControl)colorControl.value=currentColor();
    for(const button of document.querySelectorAll(':is(#note-document,#selection-menu) :is([data-format=bold],[data-format=italic],[data-format=underline],[data-selection-format])')){const kind=button.dataset.format||button.dataset.selectionFormat;button.setAttribute('aria-pressed',String(!editor.hidden&&inside&&document.queryCommandState(kind)));}
    for(const figure of editor.querySelectorAll('.rich-image'))figure.classList.toggle('is-range-selected',!!inside&&!selection.isCollapsed&&selection.getRangeAt(0).intersectsNode(figure));
  }
  // Keep the table controls next to the table: just above it, or pinned to the top of the view while it scrolls.
  function placeTools(){
    const tools=root.querySelector('#rich-table-tools'),editor=field();if(!tools||!editor)return;tools.classList.add('is-floating');if(tools.hidden||!activeTable?.isConnected)return;
    let scroller=editor.parentElement;while(scroller&&scroller!==document.body&&!/(auto|scroll)/.test(getComputedStyle(scroller).overflowY))scroller=scroller.parentElement;
    const view=(scroller&&scroller!==document.body?scroller:document.documentElement).getBoundingClientRect(),box=(activeTable.closest('.note-table-scroll')||activeTable).getBoundingClientRect(),height=tools.offsetHeight||32;
    const top=Math.max(view.top+4,box.top-height-6),visible=box.bottom>view.top+height&&box.top<Math.min(innerHeight,view.bottom);
    tools.classList.toggle('is-offscreen',!visible);tools.style.top=`${Math.min(top,box.bottom-height)}px`;tools.style.left=`${Math.max(view.left+4,Math.min(innerWidth-tools.offsetWidth-8,box.left))}px`;
  }
  document.addEventListener('scroll',()=>{if(activeTable?.isConnected)placeTools();},true);addEventListener('resize',()=>{if(activeTable?.isConnected)placeTools();});
  function tableAction(action){
    if(!activeTable?.isConnected)return;const table=activeTable,cell=(bookmark?.startContainer.nodeType===Node.ELEMENT_NODE?bookmark.startContainer:bookmark?.startContainer.parentElement)?.closest('td,th'),row=cell?.parentElement||table.rows[table.rows.length-1],column=cell?.cellIndex??table.rows[0].cells.length-1;
    edit(()=>{if(action==='row'){const next=table.insertRow(row.rowIndex+1);for(let i=0;i<table.rows[0].cells.length;i++)next.insertCell().append(document.createElement('br'));}
      else if(action==='column'){for(const [i,current] of [...table.rows].entries()){const added=document.createElement(i===0?'th':'td');added.append(document.createElement('br'));current.insertBefore(added,current.cells[column+1]||null);}}
      else if(action==='delete-row'){row.remove();if(!table.rows.length)table.remove();}
      else if(action==='delete-column'){if(table.rows[0].cells.length===1)table.remove();else for(const current of [...table.rows])current.deleteCell(column);}
      else table.remove();});updateTools();
  }
  root.addEventListener('pointerdown',event=>{if(event.target.closest('#rich-table-tools button'))event.preventDefault();});
  function announceSelection(event){const selected=sourceSelection();if(selected&&selected.end>selected.start){const body=selected.body.slice(selected.start,selected.end),visibleText=previewSelection(field())?.visibleText||noteParts(body).map(part=>part.kind==='text'?part.text:`[${part.name||'Screenshot'}]`).join('');onRange?.({...selected,visibleText},event);}else clearSelection();}
  for(const type of ['mouseup','keyup'])root.addEventListener(type,event=>{if(event.target.closest('#note-rich-editor')&&(type==='mouseup'||['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)))announceSelection(event);});
  root.addEventListener('click',event=>{if(event.target.closest('#toggle-rich-editor')){const note=getNote(),enabled=root.dataset.richEditor!=='true';modes.set(note.id,enabled);saveMode();clearSelection();refresh();refreshDocument();if(enabled)restore();else root.querySelector('#note-body')?.focus();}const action=event.target.closest('[data-table-action]')?.dataset.tableAction;if(action)tableAction(action);if(event.target.closest('#note-rich-editor a'))event.preventDefault();});
  document.addEventListener('selectionchange',()=>{remember();updateTools();});
  new MutationObserver(refresh).observe(root,{childList:true,subtree:true});refresh();
  return {refresh,format,font,color,size,currentSize,currentFont,currentColor,announceSelection,sourceSelection,selectSource,replace(text){restore();edit(()=>document.execCommand('insertText',false,text));},clear(){bookmark=null;}};
}

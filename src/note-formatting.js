import {noteParts} from './note-images.js';
import {NOTE_COLORS} from './notes.js';
const colorLabel=name=>name==='default'?'Default color':name[0].toUpperCase()+name.slice(1);
const fontOptions=()=>Object.entries(fonts).map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
const fonts={system:'Segoe UI',serif:'Georgia',mono:'Consolas'};
const sizes={small:'Small',normal:'Normal size',large:'Large',huge:'Huge'};
const sizeOptions=()=>Object.entries(sizes).map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
export function installNoteFormatting({getNote,updateFont,beforeChange=()=>{},formatRich=()=>false,updateColor=()=>{},getSelectionColor=()=>'default',selectionMenu,afterSelectionFormat=()=>{},getSelectionFont=()=>null,getDocumentSelection=()=>null,replaceDocumentSelection=()=>{},updateSize=()=>{},getSelectionSize=()=>'normal'}){
  let selection,zoom=100;
  try{zoom=Math.max(50,Math.min(200,Number(localStorage.getItem('crumbs.noteZoom'))||100));}catch{}
  const root=document.querySelector('#note-document');
  function paint(){
    const note=getNote();if(!note||!root.querySelector('#note-body'))return;
    root.dataset.noteFont=note.fontFamily||'system';
    if(note.plainText)return;
    if(!root.querySelector('.note-formatting'))root.querySelector('.document-toolbar').insertAdjacentHTML('afterend',`<div class="note-formatting" role="toolbar" aria-label="Note formatting"><label class="sr-only" for="note-font">Text font</label><select id="note-font" aria-label="Text font">${fontOptions()}</select><label class="sr-only" for="note-color">Text color</label><select id="note-color" aria-label="Text color">${Object.keys(NOTE_COLORS).map(name=>`<option value="${name}">${colorLabel(name)}</option>`).join('')}</select><label class="sr-only" for="note-size">Text size</label><select id="note-size" aria-label="Text size">${sizeOptions()}</select><button type="button" data-format="bold" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" data-format="italic" title="Italic (Ctrl+I)"><i>I</i></button><button type="button" data-format="underline" title="Underline (Ctrl+U)"><u>U</u></button><button type="button" data-format="bullet">• List</button><button type="button" data-format="check">☐ Checklist</button><button type="button" data-format="table">Table</button><span class="formatting-hint">Format selected text</span><button type="button" data-zoom="-10" aria-label="Zoom note out">−</button><output id="note-zoom" aria-label="Note zoom"></output><button type="button" data-zoom="10" aria-label="Zoom note in">+</button><button type="button" data-zoom="reset" aria-label="Reset note zoom">Reset</button></div>`);
    root.querySelector('#note-font').value=getSelectionFont()||note.fontFamily||'system';root.querySelector('#note-color').value=getSelectionColor();if(document.activeElement?.id!=='note-size')root.querySelector('#note-size').value=getSelectionSize();const output=root.querySelector('#note-zoom');if(output.textContent!==zoom+'%')output.textContent=zoom+'%';
    for(const host of root.querySelectorAll('#note-body,#note-canvas,#note-preview,#note-rich-editor'))host.style.zoom=String(zoom/100);
  }
  function remember(e){if(e.target.matches('#note-body,.document-text'))selection={input:e.target,start:e.target.selectionStart,end:e.target.selectionEnd,noteId:getNote()?.id};}
  for(const name of ['select','keyup','mouseup','focusin','input'])root.addEventListener(name,remember);
  root.addEventListener('pointerdown',e=>{if(e.target.closest('.note-formatting button'))e.preventDefault();});
  function format(kind){
    if(getNote()?.plainText || formatRich(kind))return;
    const selected=getDocumentSelection();
    if(selected){
      const text=selected.body.slice(selected.start,selected.end);
      const value=kind==='table'?'| Column 1 | Column 2 |\n| --- | --- |\n| Text | Text |\n':noteParts(text).map(part=>{
        if(part.kind==='image')return text.slice(part.start,part.end);
        return part.text.split('\n').map(line=>{if(!line)return line;if(kind==='bullet'||kind==='check')return (kind==='bullet'?'- ':'- [ ] ')+line;const [a,b]=kind==='bold'?['**','**']:kind==='italic'?['*','*']:['<u>','</u>'];return a+line+b;}).join('\n');
      }).join('');replaceDocumentSelection(value);return;
    }
    if(root.querySelector('#toggle-preview')?.getAttribute('aria-pressed')==='true'){root.querySelector('#toggle-preview').click();selection=null;}
    let input=selection?.input;if(!input?.isConnected||selection.noteId!==getNote()?.id)input=root.querySelector('#note-canvas:not([hidden]) .document-text,#note-body:not([hidden])');if(!input)return;
    const start=input===selection?.input?selection.start:input.selectionStart,end=input===selection?.input?selection.end:input.selectionEnd,text=input.value.slice(start,end);let value;
    if(kind==='table')value=(start&&input.value[start-1]!=='\n'?'\n':'')+'| Column 1 | Column 2 |\n| --- | --- |\n| Text | Text |\n';
    else if(kind==='bullet'||kind==='check'){const prefix=kind==='bullet'?'- ':'- [ ] ';value=(text||'List item').split('\n').map(line=>prefix+line).join('\n');if(start&&input.value[start-1]!=='\n')value='\n'+value;}
    else {const [a,b]=kind==='bold'?['**','**']:kind==='italic'?['*','*']:['<u>','</u>'];value=(text||'Text').split('\n').map(line=>a+line+b).join('\n');}
    beforeChange();input.focus();input.setRangeText(value,start,end,'select');input.dispatchEvent(new Event('input',{bubbles:true}));remember({target:input});
  }
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(b?.dataset.format)format(b.dataset.format);if(b?.dataset.zoom){zoom=b.dataset.zoom==='reset'?100:Math.max(50,Math.min(200,zoom+Number(b.dataset.zoom)));try{localStorage.setItem('crumbs.noteZoom',String(zoom));}catch{}paint();}});
  root.addEventListener('change',e=>{if(e.target.id==='note-font'){updateFont(e.target.value);paint();}if(e.target.id==='note-color'){updateColor(e.target.value);paint();}if(e.target.id==='note-size'){updateSize(e.target.value);paint();}});
  if(selectionMenu){
    selectionMenu.querySelector('#selection-excerpt').insertAdjacentHTML('afterend',`<div class="selection-formatting" role="toolbar" aria-label="Format selection"><button type="button" data-selection-format="bold" aria-label="Bold selection" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" data-selection-format="italic" aria-label="Italicize selection" title="Italic (Ctrl+I)"><i>I</i></button><button type="button" data-selection-format="underline" aria-label="Underline selection" title="Underline (Ctrl+U)"><u>U</u></button><select id="selection-font" aria-label="Selection font">${fontOptions()}</select><select id="selection-size" aria-label="Selection size">${sizeOptions()}</select></div><div class="selection-colors" role="toolbar" aria-label="Selection color">${Object.keys(NOTE_COLORS).map(name=>`<button type="button" class="color-swatch" data-selection-color="${name}" aria-label="${colorLabel(name)}" title="${colorLabel(name)}"><span data-color="${name}">A</span></button>`).join('')}</div>`);
    const apply=action=>{action();paint();afterSelectionFormat();};
    selectionMenu.addEventListener('pointerdown',e=>{if(e.target.closest('[data-selection-format],[data-selection-color]'))e.preventDefault();});
    selectionMenu.addEventListener('click',e=>{const button=e.target.closest('button');if(button?.dataset.selectionFormat)apply(()=>format(button.dataset.selectionFormat));if(button?.dataset.selectionColor)apply(()=>updateColor(button.dataset.selectionColor));});
    selectionMenu.querySelector('#selection-font').addEventListener('change',e=>{const value=e.target.value;apply(()=>updateFont(value));});
    selectionMenu.querySelector('#selection-size').addEventListener('change',e=>{const value=e.target.value;apply(()=>updateSize(value));});
  }
  root.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;const kind={b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()];if(kind&&(e.target.matches('#note-body,.document-text')||getDocumentSelection())){e.preventDefault();remember(e);format(kind);}if(['+','=','-','0'].includes(e.key)){e.preventDefault();zoom=e.key==='0'?100:Math.max(50,Math.min(200,zoom+(e.key==='-'?-10:10)));try{localStorage.setItem('crumbs.noteZoom',String(zoom));}catch{}paint();}});
  root.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();zoom=Math.max(50,Math.min(200,zoom+(e.deltaY>0?-10:10)));try{localStorage.setItem('crumbs.noteZoom',String(zoom));}catch{}paint();},{passive:false});
  new MutationObserver(paint).observe(root,{childList:true,subtree:true});paint();
}

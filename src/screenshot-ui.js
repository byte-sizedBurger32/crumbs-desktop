import {checkImageSize,validateImageBytes,MAX_IMAGE_BYTES,IMAGE_TYPES,validateAttachments} from './attachments.js';
const escape = value=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const removeIcon = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="m3 3 6 6m0-6-6 6"/></svg>';
export function imageFiles(event) {
  const files = [...(event.clipboardData?.files || [])];
  if (!files.length) for (const item of event.clipboardData?.items || []) if (item.kind === 'file') {const file = item.getAsFile();if (file) files.push(file);}
  return files.filter(file=>file.type.startsWith('image/'));
}
export async function pastedImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) throw Error('Paste a PNG, JPEG, or WebP screenshot.');
  if (file.size > MAX_IMAGE_BYTES) throw Error('Each screenshot must be smaller than 8 MB.');
  validateImageBytes(new Uint8Array(await file.arrayBuffer()),file.type);
  const dataUrl = await new Promise((resolve,reject)=>{const reader = new FileReader();reader.onload = ()=>resolve(reader.result);reader.onerror = ()=>reject(Error('The screenshot could not be read.'));reader.readAsDataURL(file);});
  const image = new Image();image.src = dataUrl;try {await image.decode();} catch {throw Error('The pasted image could not be opened.');}
  checkImageSize(image.naturalWidth,image.naturalHeight);
  const result = {id:crypto.randomUUID(),name:file.name && file.name !== 'image.png' ? file.name : 'Screenshot.png',mime:file.type,dataUrl};
  validateAttachments([result]);return result;
}
export class ScreenshotDraft {
  constructor({zone,container,getNotes,onError,onChange}) {
    this.zone = zone;this.container = container;this.getNotes = getNotes;this.onError = onError;this.onChange = onChange;this.images = [];this.destination = 'task';this.pending = 0;this.version = 0;
    zone.addEventListener('paste',event=>{const files = imageFiles(event);if (!files.length) return;event.preventDefault();event.stopPropagation();this.add(files);});
    container.addEventListener('change',event=>{if (event.target.matches('[data-image-destination]')) this.destination = event.target.value;});
    container.addEventListener('click',event=>{const button = event.target.closest('[data-remove-image]');if (!button) return;this.images = this.images.filter(image=>image.id !== button.dataset.removeImage);this.render();});
    this.render();
  }
  async add(files) {
    const version = this.version;this.pending++;this.render();
    try {const images = await Promise.all(files.map(pastedImage));if (this.version === version) this.images.push(...images);} catch(error) {this.onError?.(error.message);}
    finally {this.pending--;this.render();}
  }
  value() {if (this.pending) throw Error('Wait for the screenshot preview to finish.');return {images:structuredClone(this.images),destination:this.destination};}
  clear() {this.version++;this.images = [];this.destination = 'task';this.render();}
  refreshNotes() {const stamp = (this.getNotes?.() || []).map(note=>`${note.id}:${note.title}`).join('|');if (stamp !== this.noteStamp) this.render();}
  render() {
    const notes = this.getNotes?.() || [];
    this.noteStamp = notes.map(note=>`${note.id}:${note.title}`).join('|');
    this.container.innerHTML = !this.images.length ? `<p class="paste-hint">${this.pending ? 'Reading screenshot…' : 'Paste a screenshot with Ctrl+V'}</p>` : `<div class="screenshot-thumbs">${this.images.map(image=>`<div class="screenshot-draft"><img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="${escape(image.name)}"><button type="button" data-remove-image="${escape(image.id)}" aria-label="Remove screenshot">${removeIcon}</button></div>`).join('')}</div><label class="screenshot-destination">Save screenshots to<select data-image-destination aria-label="Screenshot destination"><option value="task">Task details</option><option value="new-note">A new note</option>${notes.map(note=>`<option value="note:${escape(note.id)}">${escape(note.title || 'Untitled note')}</option>`).join('')}</select></label>${this.pending ? '<p class="paste-hint">Reading screenshot…</p>' : ''}`;
    const select = this.container.querySelector('select');if (select) {select.value = this.destination;if (!select.value) {const option = document.createElement('option');option.value = this.destination;option.textContent = 'Selected note was removed — choose another';option.selected = true;select.append(option);}}
    this.onChange?.(this.images.length,!!this.pending);
  }
}
export function attachmentGallery(item,label='Screenshots') {
  return item.attachments?.length ? `<section class="attachment-gallery"><h3>${escape(label)}</h3><div>${item.attachments.map(image=>`<div class="saved-image"><button type="button" data-view-image="${escape(image.id)}" title="Open ${escape(image.name)}"><img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="${escape(image.name)}"></button><button type="button" class="remove-saved-image" data-delete-image="${escape(image.id)}" aria-label="Remove screenshot">${removeIcon}</button></div>`).join('')}</div></section>` : '';
}
// Screenshots kept on linked tasks stay there; a note shows them until it has its own copy.
export function linkedTaskImages(data,note) {
  const used = new Set((note.attachments || []).map(image=>image.copiedFrom));
  return data.tasks.filter(task=>task.noteIds.includes(note.id)).flatMap(task=>(task.attachments || []).filter(image=>!used.has(image.id)).map(image=>({image,task})));
}
export function linkedImageGallery(items) {
  return items.length ? `<section class="attachment-gallery linked-task-images"><h3>From linked tasks</h3><p class="quiet">Drag a screenshot into the note, or choose Add to note.</p><div>${items.map(({image,task})=>`<div class="linked-image" draggable="true" data-drag-image="${escape(image.id)}"><button type="button" data-view-image="${escape(image.id)}" title="${escape(task.title)}"><img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="${escape(image.name)}" draggable="false"></button><button type="button" class="use-linked-image" data-use-image="${escape(image.id)}">Add to note</button></div>`).join('')}</div></section>` : '';
}
export function installImageViewer(getData,{onCreateTask,onAnnotate}={}) {
  const dialog = document.createElement('dialog');dialog.className = 'image-viewer';dialog.innerHTML = '<header><span></span><button type="button" aria-label="Close screenshot">×</button></header><img alt="Screenshot">';document.body.append(dialog);
  dialog.querySelector('button').onclick = ()=>dialog.close();
  dialog.querySelector('header').insertAdjacentHTML('beforeend','<button type="button" data-image-task hidden>Create task from screenshot</button><button type="button" data-image-annotate hidden>Annotate</button>');
  let selected;
  dialog.querySelector('[data-image-task]').onclick=()=>{dialog.close();onCreateTask?.(selected);};
  dialog.querySelector('[data-image-annotate]').onclick=async()=>{dialog.close();await onAnnotate?.(selected);};
  dialog.addEventListener('click',event=>{if (event.target === dialog) dialog.close();});
  document.addEventListener('click',event=>{
    const id = event.target.closest('[data-view-image]')?.dataset.viewImage;if (!id) return;
    const data = getData(),image = [...data.tasks,...data.notes].flatMap(item=>item.attachments || []).find(image=>image.id === id);if (!image) return;
    selected=id;const inNote=data.notes.some(note=>note.attachments?.some(image=>image.id===id));dialog.querySelector('[data-image-task]').hidden=!inNote||!onCreateTask;dialog.querySelector('[data-image-annotate]').hidden=!inNote||!onAnnotate;
    dialog.querySelector('span').textContent = image.name;dialog.querySelector('img').src = image.annotatedDataUrl || image.dataUrl;dialog.querySelector('img').alt = image.name;dialog.showModal();
  });
}

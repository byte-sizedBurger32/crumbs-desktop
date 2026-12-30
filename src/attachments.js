import {linkedNotePrivacy} from './pan-privacy.js';

export const MAX_IMAGE_BYTES = 8*1024*1024;
export const MAX_WORKSPACE_BYTES = 64*1024*1024;
export const MAX_TRANSFER_BYTES = MAX_WORKSPACE_BYTES*2;
export const IMAGE_TYPES = ['image/png','image/jpeg','image/webp'];
export const IMAGE_EXTENSIONS = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
// The desktop store keeps image bytes in separate files and refers to them with these addresses.
const IMAGE_URL = 'crumbs://app/image/';
export const imageReference = name=>IMAGE_URL+name;
export function imageFileName(url) {const name = url.startsWith(IMAGE_URL) ? url.slice(IMAGE_URL.length) : '';return /^[0-9a-f]{32}\.(png|jpg|webp)$/.test(name) ? name : null;}
export const MAX_IMAGE_DIMENSION = 8192;
export const MAX_IMAGE_PIXELS = 32_000_000;
const DIMENSIONS_ERROR = 'Screenshots must be at most 8192 pixels on either side and 32 million pixels total.';

export function checkImageSize(width,height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 ||
      width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) throw Error(DIMENSIONS_ERROR);
}

function fourCC(bytes,offset,name) {
  return [...name].every((character,index)=>bytes[offset+index] === character.charCodeAt(0));
}

function jpegSize(bytes,view) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return;
  const frameMarkers = [0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf];
  for (let offset=2; offset+3<bytes.length;) {
    if (bytes[offset++] !== 0xff) return;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9 || offset+2 > bytes.length) return;
    const length = view.getUint16(offset);
    if (length < 2 || offset+length > bytes.length) return;
    if (frameMarkers.includes(marker)) {
      if (length < 8) return;
      return [view.getUint16(offset+5),view.getUint16(offset+3)];
    }
    offset += length;
  }
}

function webpSize(bytes,view) {
  if (!fourCC(bytes,0,'RIFF') || !fourCC(bytes,8,'WEBP') || bytes.length < 20) return;
  const end = view.getUint32(4,true) + 8;
  if (end > bytes.length) return;
  for (let offset=12; offset+8<=end;) {
    const size = view.getUint32(offset+4,true), start = offset+8;
    if (start+size > end) return;
    if (fourCC(bytes,offset,'VP8X') && size === 10) {
      const u24 = at=>bytes[at]+(bytes[at+1]<<8)+(bytes[at+2]<<16);
      return [1+u24(start+4),1+u24(start+7)];
    }
    if (fourCC(bytes,offset,'VP8L') && size >= 5 && bytes[start] === 0x2f) {
      const header = view.getUint32(start+1,true);
      return [1+(header&0x3fff),1+((header>>>14)&0x3fff)];
    }
    if (fourCC(bytes,offset,'VP8 ') && size >= 10 &&
        bytes[start+3] === 0x9d && bytes[start+4] === 1 && bytes[start+5] === 0x2a) {
      return [view.getUint16(start+6,true)&0x3fff,view.getUint16(start+8,true)&0x3fff];
    }
    offset = start+size+(size%2);
  }
}

export function validateImageBytes(bytes,mime) {
  if (bytes.length > MAX_IMAGE_BYTES) throw Error('Each screenshot must be a valid image up to 8 MB.');
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let size;
  if (mime === 'image/png' && bytes.length >= 33 && view.getUint32(0) === 0x89504e47 &&
      view.getUint32(4) === 0x0d0a1a0a && view.getUint32(8) === 13 && fourCC(bytes,12,'IHDR')) {
    size = [view.getUint32(16),view.getUint32(20)];
  } else if (mime === 'image/jpeg') size = jpegSize(bytes,view);
  else if (mime === 'image/webp') size = webpSize(bytes,view);
  if (!size) throw Error('The screenshot content does not match its format.');
  checkImageSize(...size);
}

function validateImageData(image) {
  const base64 = image.dataUrl.slice(`data:${image.mime};base64,`.length);
  const bytes = base64.length/4*3-(base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  if (!base64.length || base64.length%4 || bytes>MAX_IMAGE_BYTES || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw Error('Each screenshot must be a valid image up to 8 MB.');
  const decoded = atob(base64);
  const content = new Uint8Array(decoded.length);
  for (let index=0; index<decoded.length; index++) content[index] = decoded.charCodeAt(index);
  validateImageBytes(content,image.mime);
}
export function validateAttachments(attachments,ids = new Set()) {
  if (attachments === undefined) return;
  if (!Array.isArray(attachments)) throw Error('Invalid screenshot attachments.');
  for (const image of attachments) {
    if (!image || typeof image.id !== 'string' || !image.id || ids.has(image.id) || typeof image.name !== 'string' || !IMAGE_TYPES.includes(image.mime) || typeof image.dataUrl !== 'string' || (image.annotatedDataUrl !== undefined && typeof image.annotatedDataUrl !== 'string')) throw Error('Invalid screenshot attachment.');
    const stored = imageFileName(image.dataUrl);
    if (stored ? !stored.endsWith('.'+IMAGE_EXTENSIONS[image.mime]) : !image.dataUrl.startsWith(`data:${image.mime};base64,`)) throw Error('Invalid screenshot format.');
    if (!stored) validateImageData(image);
    if (image.annotatedDataUrl !== undefined) validateAttachments([{id:'annotation-preview',name:'Preview',mime:'image/png',dataUrl:image.annotatedDataUrl}]);
    if (image.annotations !== undefined) {
      if (!Array.isArray(image.annotations) || image.annotations.length>500) throw Error('Invalid screenshot annotations.');
      let points=0;
      for (const mark of image.annotations) {
        const unit=value=>Number.isFinite(value)&&value>=0&&value<=1;
        if (!mark || !['pen','highlight','text'].includes(mark.tool) || !/^#[0-9a-f]{6}$/i.test(mark.color) || !Number.isFinite(mark.size) || mark.size<=0 || mark.size>.2) throw Error('Invalid screenshot annotation.');
        if (mark.tool==='text') {if (!unit(mark.x)||!unit(mark.y)||typeof mark.text!=='string'||mark.text.length>500)throw Error('Invalid screenshot label.');}
        else {if(!Array.isArray(mark.points)||!mark.points.length||mark.points.length>5000||mark.points.some(point=>!Array.isArray(point)||point.length!==2||!point.every(unit)))throw Error('Invalid screenshot stroke.');points+=mark.points.length;}
      }
      if(points>50000)throw Error('This screenshot has too many annotation points.');
    }
    ids.add(image.id);
  }
}
export function attachScreenshots(data,task,draft) {
  if (!draft?.images?.length) return;
  validateAttachments(draft.images);
  const images = structuredClone(draft.images),destination = draft.destination || 'task';
  if (destination === 'task') {task.attachments = [...(task.attachments || []),...images];return;}
  let note;
  if (destination === 'new-note') {
    note = {id:crypto.randomUUID(),title:`${task.title || 'Task'} — screenshots`.slice(0,500),body:'',tags:[...task.tags],attachments:[],...linkedNotePrivacy(task)};data.notes.unshift(note);
  } else if (destination.startsWith('note:')) note = data.notes.find(note=>note.id === destination.slice(5));
  if (!note) throw Error('The selected note no longer exists. Choose another screenshot destination.');
  note.attachments = [...(note.attachments || []),...images];
  if (!task.noteIds.includes(note.id)) task.noteIds.push(note.id);
}
export function screenshotMarkdown(item) {
  return (item.attachments || []).filter(image=>!item.body?.includes(`(crumbs-image:${image.id})`)).map(image=>`![${image.name.replace(/[\[\]\\]/g,'\\$&')}](${image.annotatedDataUrl || image.dataUrl})`).join('\n\n');
}

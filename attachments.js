export const MAX_IMAGE_BYTES = 8*1024*1024;
export const MAX_WORKSPACE_BYTES = 64*1024*1024;
export const MAX_TRANSFER_BYTES = MAX_WORKSPACE_BYTES*2;
export const IMAGE_TYPES = ['image/png','image/jpeg','image/webp'];
export const IMAGE_EXTENSIONS = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
// The desktop store keeps image bytes in separate files and refers to them with these addresses.
const IMAGE_URL = 'crumbs://app/image/';
export const imageReference = name=>IMAGE_URL+name;
export function imageFileName(url) {const name = url.startsWith(IMAGE_URL) ? url.slice(IMAGE_URL.length) : '';return /^[0-9a-f]{32}\.(png|jpg|webp)$/.test(name) ? name : null;}
function validateImageData(image) {
  const base64 = image.dataUrl.slice(`data:${image.mime};base64,`.length);
  const bytes = base64.length/4*3-(base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  if (!base64.length || base64.length%4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || bytes>MAX_IMAGE_BYTES) throw Error('Each screenshot must be a valid image up to 8 MB.');
  const header = atob(base64.slice(0,24));
  const valid = image.mime === 'image/png' ? header.startsWith('\x89PNG\r\n\x1a\n') : image.mime === 'image/jpeg' ? header.startsWith('\xff\xd8\xff') : header.startsWith('RIFF') && header.slice(8,12) === 'WEBP';
  if (!valid) throw Error('The screenshot content does not match its format.');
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
    note = {id:crypto.randomUUID(),title:`${task.title || 'Task'} — screenshots`.slice(0,500),body:'',tags:[...task.tags],attachments:[]};data.notes.unshift(note);
  } else if (destination.startsWith('note:')) note = data.notes.find(note=>note.id === destination.slice(5));
  if (!note) throw Error('The selected note no longer exists. Choose another screenshot destination.');
  note.attachments = [...(note.attachments || []),...images];
  if (!task.noteIds.includes(note.id)) task.noteIds.push(note.id);
}
export function screenshotMarkdown(item) {
  return (item.attachments || []).filter(image=>!item.body?.includes(`(crumbs-image:${image.id})`)).map(image=>`![${image.name.replace(/[\[\]\\]/g,'\\$&')}](${image.annotatedDataUrl || image.dataUrl})`).join('\n\n');
}

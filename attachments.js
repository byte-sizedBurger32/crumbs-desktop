export const MAX_IMAGE_BYTES = 8*1024*1024;
export const MAX_WORKSPACE_BYTES = 64*1024*1024;
export const MAX_TRANSFER_BYTES = MAX_WORKSPACE_BYTES*2;
export const IMAGE_TYPES = ['image/png','image/jpeg','image/webp'];
export function validateAttachments(attachments,ids = new Set()) {
  if (attachments === undefined) return;
  if (!Array.isArray(attachments)) throw Error('Invalid screenshot attachments.');
  for (const image of attachments) {
    if (!image || typeof image.id !== 'string' || !image.id || ids.has(image.id) || typeof image.name !== 'string' || !IMAGE_TYPES.includes(image.mime) || typeof image.dataUrl !== 'string') throw Error('Invalid screenshot attachment.');
    const prefix = `data:${image.mime};base64,`;
    if (!image.dataUrl.startsWith(prefix)) throw Error('Invalid screenshot format.');
    const base64 = image.dataUrl.slice(prefix.length);
    const bytes = base64.length/4*3-(base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
    if (!base64.length || base64.length%4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || bytes>MAX_IMAGE_BYTES) throw Error('Each screenshot must be a valid image up to 8 MB.');
    const header = atob(base64.slice(0,24));
    const valid = image.mime === 'image/png' ? header.startsWith('\x89PNG\r\n\x1a\n') : image.mime === 'image/jpeg' ? header.startsWith('\xff\xd8\xff') : header.startsWith('RIFF') && header.slice(8,12) === 'WEBP';
    if (!valid) throw Error('The screenshot content does not match its format.');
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
  return (item.attachments || []).map(image=>`![${image.name.replace(/[\[\]\\]/g,'\\$&')}](${image.dataUrl})`).join('\n\n');
}

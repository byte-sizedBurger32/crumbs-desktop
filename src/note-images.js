export const NOTE_IMAGE_DRAG_TYPE='application/x-crumbs-note-image';
// Paragraph editing can put a placement directly beside prose.
export const placementPattern = () => /!\[([^\]\n]*)\]\(crumbs-image:([A-Za-z0-9-]+)\)(?:\{width=(\d+)\})?/g;
export function noteParts(body) {
  const parts = [];let cursor = 0;
  for (const match of body.matchAll(placementPattern())) {
    parts.push({kind:'text',text:body.slice(cursor,match.index),start:cursor,end:match.index});
    parts.push({kind:'image',id:match[2],name:match[1],width:Math.max(120,Math.min(1200,Number(match[3])||480)),start:match.index,end:match.index+match[0].length});cursor = match.index+match[0].length;
  }
  parts.push({kind:'text',text:body.slice(cursor),start:cursor,end:body.length});return parts;
}
export function imagePlacement(image,width=480) {return `![${image.name.replace(/[\]\n]/g,'') || 'Screenshot'}](crumbs-image:${image.id}){width=${Math.round(Math.max(120,Math.min(1200,width)))}}`;}
export function noteMarkdown(note) {
  return note.body.replace(placementPattern(),(token,name,id)=>{
    const image = note.attachments?.find(image=>image.id === id);
    return image ? `![${name}](${image.annotatedDataUrl || image.dataUrl})` : '[Screenshot removed]';
  });
}

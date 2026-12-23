// Source ranges use UTF-16 offsets, matching textarea selectionStart/selectionEnd.
export const itemPassages=item=>[item.source,...(item.passages || [])].filter(Boolean);
export function moveItemPassages(item,id,before,after){if(item.source?.noteId===id)item.source=moveAnchor(item.source,before,after);if(item.passages)item.passages=item.passages.map(source=>source.noteId===id?moveAnchor(source,before,after):source);}
export function removeItemPassages(item,id){if(item.source?.noteId===id)delete item.source;if(item.passages)item.passages=item.passages.filter(source=>source.noteId!==id);}
// The index follows itemPassages: the original source first, then added passages.
export function unlinkPassage(item,index){if(!itemPassages(item)[index])return false;if(item.source&&index===0)delete item.source;else item.passages.splice(index-(item.source?1:0),1);return true;}
export function textAnchor(noteId, body, start, end) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > body.length) throw Error('Select a passage first.');
  return { noteId, start, end, quote: body.slice(start,end), originalQuote: body.slice(start,end), missing: false };
}

export function moveAnchor(anchor, before, after) {
  if (before === after) return {...anchor};
  let prefix = 0, suffix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;
  while (suffix < before.length-prefix && suffix < after.length-prefix && before[before.length-1-suffix] === after[after.length-1-suffix]) suffix++;
  const oldEnd = before.length-suffix, newEnd = after.length-suffix, delta = after.length-before.length;
  const next = {...anchor};
  if (anchor.missing) {
    if (prefix === anchor.start && oldEnd === anchor.start && after.slice(prefix,prefix+anchor.quote.length) === anchor.quote) {
      return {...next,start:prefix,end:prefix+anchor.quote.length,missing:false};
    }
    const pos = oldEnd <= anchor.start ? anchor.start+delta : Math.min(anchor.start,after.length);
    next.start = next.end = Math.max(0,pos);
    // Native text undo can restore a removed passage at the same boundary.
    if (after.slice(next.start,next.start+anchor.quote.length) === anchor.quote) {
      next.end = next.start+anchor.quote.length; next.missing = false;
    }
    return next;
  }
  if (oldEnd <= anchor.start) { next.start += delta; next.end += delta; return next; }
  if (prefix >= anchor.end) return next;
  if (prefix < anchor.start && oldEnd > anchor.end) return {...next,start:prefix,end:prefix,missing:true};
  next.start = anchor.start < prefix ? anchor.start : prefix;
  next.end = anchor.end > oldEnd ? anchor.end+delta : newEnd;
  if (next.end <= next.start) { next.end = next.start; next.missing = true; return next; }
  next.quote = after.slice(next.start,next.end);
  return next;
}

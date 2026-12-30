// Everything PAN or a notification says about an item goes through displayTitle().
export const PRIVATE_LABEL='Private item';
export const SENSITIVE_FIELDS={tasks:['details'],schedules:['details'],notes:['body']};
// Titles that appear to contain the secret itself. "Change email password" is fine; "Wifi password: hunter2" is not.
const SECRET=[
  /\b(?:pass(?:word|phrase|code)|passwd|pwd|secret|api[ _-]?key|access[ _-]?key|private[ _-]?key|recovery[ _-]?(?:key|code)|token)s?\b\s*(?:[:=]|\bis\b)\s*\S/i,
  /\bpin\b\s*(?:[:=#]|\bis\b)?\s*\d{4,}/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}/,/\bgh[pousr]_[A-Za-z0-9]{20,}/,/\bgithub_pat_[A-Za-z0-9_]{20,}/,/\bAKIA[0-9A-Z]{16}\b/,/\bxox[abprs]-[A-Za-z0-9-]{10,}/,/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/
];
export const looksSecret=text=>SECRET.some(pattern=>pattern.test(String(text ?? '')));
export function displayTitle(item,limit=120) {
  if(!item || item.private===true || looksSecret(item.title))return PRIVATE_LABEL;
  const text=[...String(item.title ?? '').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim()];
  return !text.length?'Untitled item':text.length>limit?text.slice(0,limit-1).join('')+'…':text.join('');
}
export const isSensitive=(item,field)=>Array.isArray(item?.sensitive)&&item.sensitive.includes(field);
export function validPrivacy(item,collection) {
  return (item.private===undefined||typeof item.private==='boolean')&&(item.sensitive===undefined||Array.isArray(item.sensitive)&&new Set(item.sensitive).size===item.sensitive.length&&item.sensitive.every(field=>SENSITIVE_FIELDS[collection].includes(field)));
}
// Fields added in v2.0. The store keeps a dated copy of the workspace before the first one is saved.
export const usesNewFields=data=>[...data.tasks,...data.notes,...(data.schedules || [])].some(item=>item.private!==undefined||item.sensitive!==undefined||item.archived!==undefined);
// Text taken out of a private or sensitive note must not turn into a title PAN reads out.
export const inheritedPrivacy=note=>note&&(note.private||note.sensitive?.length)?{private:true}:{};
// Keep the source's privacy when opening a new note from a task or routine.
export function linkedNotePrivacy(source) {
  const sensitive = isSensitive(source,'details');
  return {...inheritedPrivacy(source),...(sensitive ? {sensitive:['body']} : {})};
}

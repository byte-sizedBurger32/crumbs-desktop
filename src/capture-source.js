export const CAPTURE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const CAPTURE_DIGEST = /^[0-9a-f]{64}$/;

// Keep the spelling the user confirmed. Reject ambiguous URL syntax before parsing.
export function captureUrl(value) {
  if (typeof value !== 'string' || value.length > 4096 ||
      /[\s\\\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(value)) return false;
  const authority = /^https?:\/\/([^/?#]+)/i.exec(value)?.[1];
  if (!authority || authority.includes('@')) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {return false;}
}

export function highlightSourceUrl(source, text) {
  if (!captureUrl(source) || typeof text !== 'string') return source;
  const words = text.trim().replace(/\s+/gu,' ');
  const excerpt = Array.from(words).slice(0,160).join('');
  const phrase = excerpt.length < words.length && excerpt.includes(' ') ? excerpt.slice(0,excerpt.lastIndexOf(' ')) : excerpt;
  if (!phrase) return source;
  try {
    const encoded = encodeURIComponent(phrase).replaceAll('-','%2D');
    const [page,fragment=''] = source.split(/#(.*)/s);
    const anchor = fragment.split(':~:',1)[0];
    const url = page+'#'+anchor+':~:text='+encoded;
    return captureUrl(url) ? url : source;
  } catch {return source;}
}

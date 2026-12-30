export const NEW_YEAR_RESOLUTION_TITLE = 'New Year’s Resolution';

export function newYearResolutionId(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  return `new-year-resolution-${year}`;
}

export function newYearResolutionEditingYear(date = new Date()) {
  if (date.getMonth() === 11) return date.getFullYear() + 1;
  return date.getMonth() === 0 ? date.getFullYear() : null;
}

export function isNewYearResolutionId(id) {
  return typeof id === 'string' && /^new-year-resolution-\d{4}$/.test(id);
}

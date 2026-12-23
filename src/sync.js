const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
// Merge only fields actually edited in a window. Conflicting edits never silently win.
export function mergeWorkspace(base, desired, current) {
  const result = structuredClone(current);
  for (const collection of ['tasks','notes','schedules']) {
    if(collection==='schedules' && !base.schedules && !desired.schedules && !current.schedules)continue;
    const before = new Map((base[collection] || []).map(item=>[item.id,item]));
    const after = new Map((desired[collection] || []).map(item=>[item.id,item]));
    const remote = new Map((result[collection] || []).map(item=>[item.id,item]));
    for (const [id,old] of before) {
      if (!after.has(id)) {
        if (remote.has(id) && !equal(remote.get(id),old)) throw Error('This item changed in another Crumbs window. Your draft is kept here; export it before reloading.');
        remote.delete(id); continue;
      }
      const edited = after.get(id); if (equal(old,edited)) continue;
      if (!remote.has(id)) throw Error('This item was deleted in another Crumbs window. Your draft is kept here; export it before reloading.');
      const target = remote.get(id);
      for (const key of new Set([...Object.keys(old),...Object.keys(edited)])) {
        if (equal(old[key],edited[key])) continue;
        if (!equal(target[key],old[key]) && !equal(target[key],edited[key])) throw Error('The same field changed in another Crumbs window. Your draft is kept here; export it before reloading.');
        if (edited[key] === undefined) delete target[key]; else target[key] = structuredClone(edited[key]);
      }
    }
    for (const [id,item] of after) if (!before.has(id)) {if (remote.has(id) && !equal(remote.get(id),item)) throw Error('Duplicate item identity.'); remote.set(id,structuredClone(item));}
    // Respect note/task ordering from the editing window, while retaining remote additions.
    const order = [...(desired[collection] || []).map(item=>item.id),...remote.keys()];
    result[collection] = [...new Set(order)].filter(id=>remote.has(id)).map(id=>remote.get(id));
  }
  return result;
}

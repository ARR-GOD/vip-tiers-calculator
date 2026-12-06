// ════════════════════════════════════════════════════════════════════
// Launch checklist — editing the saved rows (program_checklist)
// ════════════════════════════════════════════════════════════════════
//
// The checklist itself (template, conditions, progress) comes from
// @loyoly/program-engine (buildChecklist…). These helpers change the saved
// rows before they are written, and stamp them with the current time.

// UI patch ({ status, owner, dueDate, note }) → row columns.
export function checklistRowPatch(patch) {
  const row = {};
  if ('status' in patch) row.status = patch.status;
  if ('owner' in patch) row.owner = patch.owner || null;
  if ('dueDate' in patch) row.due_date = patch.dueDate || null;
  if ('note' in patch) row.note = patch.note?.trim() ? patch.note.trim() : null;
  return row;
}

// Saved rows changed at once, before the save (both sides keep raw rows).
export function patchChecklistRows(rows, key, rowPatch, author) {
  const stamp = { updated_at: new Date().toISOString(), updated_by_type: author.type, updated_by_name: author.name };
  return rows.some(r => r.item_key === key)
    ? rows.map(r => (r.item_key === key ? { ...r, ...rowPatch, ...stamp } : r))
    : [...rows, { item_key: key, status: 'todo', created_at: stamp.updated_at, ...rowPatch, ...stamp }];
}

export function addChecklistRow(rows, key, label, phase, author) {
  const at = new Date().toISOString();
  return [...rows, { item_key: key, label, phase, status: 'todo', created_at: at, updated_at: at, updated_by_type: author.type, updated_by_name: author.name }];
}

export const removeChecklistRow = (rows, key) => rows.filter(r => r.item_key !== key);

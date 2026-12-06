// ════════════════════════════════════════════════════════════════════
// Program persistence — Supabase table `vip_programs`
// ════════════════════════════════════════════════════════════════════
//
// Every program designed in the wizard is saved to Supabase and shared by the
// whole Loyoly team. App builds a snapshot of the wizard state on every change
// and hands it to a ProgramSaver, which debounces, serializes and retries the
// writes so that each modification ends up in the database.

import { supabase } from '../lib/supabase';
import { programState, stableStringify } from '@loyoly/program-engine';
import { normalizeDomain, folderKeyOf, isSelfServeFolder, agencyFolderKey } from './clientFolders';

const TABLE = 'vip_programs';
export const DEFAULT_PROGRAM_NAME = 'Programme principal';
const LIST_COLUMNS = 'id, hubspot_company_id, agency_id, folder_key, client_name, client_domain, client_plan, program_name, step, customers_count, tier_count, shared_with_client, published_version, published_at, created_by, updated_at, updated_by';

// ── Reads / deletes ──────────────────────────────────────────────────
export async function listPrograms() {
  const { data, error } = await supabase
    .from(TABLE)
    .select(LIST_COLUMNS)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function loadProgram(id) {
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

// Programs of a HubSpot company — its client folder.
export async function listCompanyPrograms(companyId) {
  const { data, error } = await supabase
    .from(TABLE)
    .select(LIST_COLUMNS)
    .eq('hubspot_company_id', String(companyId))
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function deleteProgram(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

export async function renameProgram(id, name) {
  const { error } = await supabase.from(TABLE).update({ program_name: name }).eq('id', id);
  if (error) throw error;
}

// A copy of a saved program, in the same client folder (not published).
export function copyProgramRow(source, name) {
  return {
    hubspot_company_id: source.hubspot_company_id ?? null,
    folder_key: source.folder_key ?? folderKeyOf(source),
    client_name: source.client_name,
    client_domain: source.client_domain ?? null,
    client_plan: source.client_plan ?? null,
    program_name: name,
    step: source.step ?? 1,
    state: source.state,
    customers: source.customers ?? [],
  };
}

export async function duplicateProgram(id, name) {
  const source = await loadProgram(id);
  const { data, error } = await supabase.from(TABLE).insert(copyProgramRow(source, name)).select('id').single();
  if (error) throw error;
  return data.id;
}

// The program format (programState, migrateProgramState, STATE_VERSION) is in
// @loyoly/program-engine.

// ── Snapshot of the wizard state ─────────────────────────────────────
// `target` is the mutable handle of the open program:
// { id, hubspotCompanyId, name, folderKey, agencyId }. id stays null until
// the first save inserts the row.
export function buildProgramSnapshot(target, s) {
  const client = programClientFields(s);
  const row = {
    ...client,
    folder_key: programFolderKey(target, client),
    step: s.step ?? 1,
    state: programState(s),
  };
  return { target, row, key: stableStringify(row), customers: s.customers };
}

// Folder of the open program. A self-serve brand's folder is its account's
// (never derived again); an agency's programs stay in its own folders.
export function programFolderKey(target, client) {
  if (isSelfServeFolder(target?.folderKey)) return target.folderKey;
  if (target?.agencyId) return agencyFolderKey(target.agencyId, client);
  return folderKeyOf({ hubspot_company_id: target?.hubspotCompanyId, ...client });
}

// Client a program is filed under: its HubSpot company, else the analyzed brand.
export function programClientFields({ selectedClient, brandAnalysis }) {
  return {
    client_name: selectedClient?.name || brandAnalysis?.brand_name || 'Configuration manuelle',
    client_domain: selectedClient?.domain || normalizeDomain(brandAnalysis?.brand_url) || null,
    client_plan: selectedClient?.plan || null,
  };
}

// ── Writes ───────────────────────────────────────────────────────────
// Insert on first save, update afterwards. Customers are only sent when they
// changed (the list can be large) — except on insert, which always carries them.
export async function persistProgram(target, row, customers, includeCustomers) {
  if (target.id) {
    const payload = includeCustomers ? { ...row, customers } : row;
    const { data, error } = await supabase.from(TABLE).update(payload).eq('id', target.id).select('id');
    if (error) throw error;
    if (data.length > 0) return;
    // The row was deleted in the meantime (by another CSM): recreate it.
    target.id = null;
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert(newProgramRow(target, row, customers))
    .select('id')
    .single();
  if (error) throw error;
  target.id = data.id;
}

// Row inserted by the first save of a program.
export function newProgramRow(target, row, customers) {
  return {
    ...row,
    customers,
    hubspot_company_id: target.hubspotCompanyId ?? null,
    program_name: target.name || DEFAULT_PROGRAM_NAME,
  };
}

// Debounced, serialized, retrying writer. One instance per App.
//   schedule(snapshot) — queue the latest state of a program
//   flush()            — write everything queued now; resolves when drained
//   markSaved(snapshot)— declare a freshly loaded program as already in the DB
//   hasUnsaved()       — true while something is queued or being written
export function createProgramSaver({ persist = persistProgram, onChange, debounceMs = 600, retryMs = 5000 }) {
  const queue = new Map();        // target → latest unsaved snapshot
  const latest = new WeakMap();   // target → last snapshot accepted (queued, in flight or saved)
  const saved = new WeakMap();    // target → customers array last written
  let running = null;
  let timer = null;
  let status = { status: 'idle', savedAt: null, error: null };

  const update = patch => {
    status = { ...status, ...patch };
    onChange?.(status);
  };

  const isSame = (a, b) => !!a && !!b && a.key === b.key && a.customers === b.customers;

  async function drain() {
    while (queue.size > 0) {
      const [target, snap] = queue.entries().next().value;
      queue.delete(target);
      update({ status: 'saving' });
      try {
        const includeCustomers = !saved.has(target) || saved.get(target) !== snap.customers;
        await persist(target, snap.row, snap.customers, includeCustomers);
        saved.set(target, snap.customers);
      } catch (error) {
        if (!queue.has(target)) queue.set(target, snap);
        update({ status: 'error', error });
        timer = setTimeout(flush, retryMs);
        return false;
      }
    }
    update({ status: 'saved', savedAt: Date.now(), error: null });
    return true;
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!running) {
      running = drain().finally(() => { running = null; });
    }
    return running;
  }

  function schedule(snap) {
    if (isSame(latest.get(snap.target), snap)) return;
    latest.set(snap.target, snap);
    queue.set(snap.target, snap);
    if (status.status !== 'error') update({ status: 'pending' });
    clearTimeout(timer);
    timer = setTimeout(flush, debounceMs);
  }

  function markSaved(snap) {
    latest.set(snap.target, snap);
    saved.set(snap.target, snap.customers);
  }

  const hasUnsaved = () => queue.size > 0 || running !== null;

  return { schedule, flush, markSaved, hasUnsaved };
}

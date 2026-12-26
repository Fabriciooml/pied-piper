/** Shapes returned by the backend. Mirrors backend/pied_piper/*.py. */

export interface Desfile {
  id: number;
  bloco_id: number;
  bloco: string;
  date: string; // ISO date, e.g. 2026-02-14
  time: string; // HH:MM
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
  // Unofficial: added by account holders, not by PBH.
  styles: string[];
  lgbt_friendly: boolean;
}

export interface Edition {
  year: number;
  provisional: boolean;
  source: string;
  updated_at: string | null; // when PBH data was last imported
  stale: boolean; // the last good import is older than 36 hours, or missing
}

export interface Me {
  username: string;
  is_admin: boolean;
}

export interface InviteCreated {
  token: string; // shown once
  expires_at: string;
}

export interface AccountRow {
  username: string;
  is_admin: boolean;
  is_active: boolean;
  created_at: string;
}

export interface SnapshotRow {
  id: number;
  edition_year: number;
  source: string;
  started_at: string;
  finished_at: string | null;
  status: "running" | "ok" | "failed";
  desfile_count: number | null;
  error: string | null;
}

export interface PullResult {
  snapshot_id: number;
  desfile_count: number;
  unchanged: boolean;
}

export interface RoteiroEntry {
  id: number; // the entry in this Roteiro
  pbh_id: number; // the Desfile
  position: number;
  note: string;
  stay_minutes: number; // how long the group plans to stay (PBH gives no end time)
  done: boolean;
  done_by: string | null;
  added_by: string;
  // Null when the Desfile is no longer in the programação.
  bloco: string | null;
  date: string | null;
  time: string | null;
  address: string | null;
  neighborhood: string | null;
  lat: number | null;
  lng: number | null;
}

export interface Roteiro {
  id: string;
  title: string;
  edition_year: number;
  created_by: string;
  updated_by: string;
  updated_at: string;
  entries: RoteiroEntry[];
}

export interface RoteiroSummary {
  id: string;
  title: string;
  edition_year: number;
  updated_by: string;
  updated_at: string;
  entry_count: number;
}

export interface BlocoTag {
  id: number;
  kind: "style" | "lgbt";
  value: string;
  added_by: string;
  added_at: string;
}

export interface DuplicateBloco {
  id: number;
  name: string;
  desfiles: number;
  tags: number;
}

export interface DuplicatePair {
  a: DuplicateBloco;
  b: DuplicateBloco;
}

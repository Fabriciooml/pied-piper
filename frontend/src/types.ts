/** Shapes returned by the backend. Mirrors backend/pied_piper/desfiles.py and edition.py. */

export interface Desfile {
  id: number;
  bloco: string;
  date: string; // ISO date, e.g. 2026-02-14
  time: string; // HH:MM
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
}

export interface Edition {
  year: number;
  provisional: boolean;
  source: string;
  updated_at: string | null; // when PBH data was last imported
  stale: boolean; // the last good import is older than 36 hours, or missing
}

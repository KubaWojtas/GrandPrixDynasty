import type { Race, RaceLapSnapshot } from '../app.models';

/**
 * Compact storage for a race in progress. The simulator keeps every lap of every car, and each lap repeats the full
 * event log so far: well over a megabyte of JSON, when a browser allows about five for the whole site. Packed, each
 * text is stored once, cars become rows under one list of column names, and a lap only lists its new events.
 * Nothing is lost: unpacking gives back what JSON would have stored.
 */
export type PackedSnapshots = {
  packed: 1;
  texts: string[];
  columns: string[];
  /** Columns whose values are positions in `texts`. */
  textColumns: string[];
  laps: { lap: number; rows: unknown[][]; sharedEvents: number; events: number[] }[];
};
export type PackedRace = Omit<Race, 'liveSnapshots'> & { liveSnapshots: PackedSnapshots };

export function packSnapshots(snapshots: RaceLapSnapshot[]): PackedSnapshots {
  const texts: string[] = [];
  const positions = new Map<string, number>();
  const textId = (text: string): number => {
    let id = positions.get(text);
    if (id === undefined) { id = texts.length; texts.push(text); positions.set(text, id); }
    return id;
  };
  const columns: string[] = [];
  const mixed = new Set<string>();
  const textual = new Set<string>();
  for (const snapshot of snapshots) for (const entry of snapshot.entries) for (const [key, value] of Object.entries(entry)) {
    if (value === undefined || value === null) continue;
    if (!columns.includes(key)) columns.push(key);
    (typeof value === 'string' ? textual : mixed).add(key);
  }
  const textColumns = columns.filter(key => textual.has(key) && !mixed.has(key));
  const isText = new Set(textColumns);
  let previous: string[] = [];
  const laps = snapshots.map(snapshot => {
    let sharedEvents = 0;
    while (sharedEvents < previous.length && sharedEvents < snapshot.events.length && previous[sharedEvents] === snapshot.events[sharedEvents]) sharedEvents++;
    previous = snapshot.events;
    const rows = snapshot.entries.map(entry => columns.map(key => {
      const value = (entry as Record<string, unknown>)[key];
      return value === undefined || value === null ? null : isText.has(key) ? textId(value as string) : value;
    }));
    return { lap: snapshot.lap, rows, sharedEvents, events: snapshot.events.slice(sharedEvents).map(textId) };
  });
  return { packed: 1, texts, columns, textColumns, laps };
}

export function unpackSnapshots(packed: PackedSnapshots): RaceLapSnapshot[] {
  const isText = new Set(packed.textColumns);
  let previous: string[] = [];
  return packed.laps.map(({ lap, rows, sharedEvents, events }) => {
    const entries = rows.map(row => {
      const entry: Record<string, unknown> = {};
      packed.columns.forEach((key, index) => {
        const value = row[index];
        if (value !== null && value !== undefined) entry[key] = isText.has(key) ? packed.texts[value as number] : value;
      });
      return entry as RaceLapSnapshot['entries'][number];
    });
    previous = [...previous.slice(0, sharedEvents), ...events.map(id => packed.texts[id])];
    return { lap, entries, events: previous };
  });
}

/** The race as it goes into the save. Anything without lap snapshots is stored unchanged. */
export function packRace(race: Race | null | undefined): Race | PackedRace | null | undefined {
  return Array.isArray(race?.liveSnapshots) ? { ...race, liveSnapshots: packSnapshots(race.liveSnapshots) } : race;
}

/** The race as the game uses it. Also accepts saves from before packing, which hold the plain list. */
export function unpackRace(race: Race | PackedRace | null | undefined): Race | null {
  if (!race) return null;
  const snapshots = race.liveSnapshots;
  return snapshots && 'packed' in snapshots ? { ...race, liveSnapshots: unpackSnapshots(snapshots) } : race as Race;
}

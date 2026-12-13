import { AsyncLocalStorage } from "node:async_hooks";
import { cloud } from "./cloud.ts";
import type { Row } from "./schema.ts";
type Event = {
  uid?: string;
  module?: string;
  record: string;
  actor: string;
  action: string;
  at: string;
  snapshot: string;
};
type FileMeta = {
  id: string;
  record: string;
  name: string;
  at: string;
  count: number;
};
type State = {
  rows: Map<string, Row>;
  changes: Map<string, Row>;
  events: Event[];
  uploads: { meta: FileMeta; body: Buffer }[];
};
const context = new AsyncLocalStorage<State>();
function state(rows: Row[] = []): State {
  return {
    rows: new Map(rows.map((r) => [r.id, r])),
    changes: new Map(),
    events: [],
    uploads: [],
  };
}
export function current() {
  const s = context.getStore();
  if (!s) throw Error("Contexto ausente");
  return s;
}
export function unitTest() {
  context.enterWith(state());
}
export function transaction<T>(f: () => T) {
  const prev = current(),
    next = structuredClone(prev);
  const result = context.run(next, f);
  Object.assign(prev, next);
  return result;
}
export function put(r: Row, archive = false) {
  const s = current();
  const key = r.m === "Equipe" ? "Email" : r.m === "Imóveis" ? "Código" : "";
  if (
    !archive &&
    key &&
    Array.from(s.rows.values()).some(
      (x) =>
        x.m === r.m &&
        x.id !== r.id &&
        x.d[key].toLowerCase() === r.d[key].toLowerCase(),
    )
  )
    throw Error("UNIQUE");
  if (archive) s.rows.delete(r.id);
  else s.rows.set(r.id, r);
  s.changes.set(r.id, r);
}
const block = 512 * 1024;
export function upload(record: string, name: string, body: Buffer) {
  const meta = {
    record,
    name,
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    count: Math.ceil(body.length / block),
  };
  current().uploads.push({ meta, body });
}
export async function downloadFile(id: string, authorize: (r: Row) => boolean) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return;
  const db = cloud();
  const meta = (await db.collection("gp_files").doc(id).get()).data() as
    FileMeta | undefined;
  if (!meta) return;
  const r = current().rows.get(meta.record);
  if (!r || !authorize(r)) return;
  const parts = await db.getAll(
    ...Array.from({ length: meta.count }, (_, i) =>
      db.doc("gp_files/" + id + "/parts/" + i),
    ),
  );
  const body = Buffer.concat(
    parts
      .sort((a, b) => Number(a.id) - Number(b.id))
      .map((p) => p.get("bytes")),
  );
  return { ...meta, r, body };
}
export async function history(ids: Set<string>) {
  const result: { events: any[]; files: any[] } = { events: [], files: [] };
  const keys = Array.from(ids);
  for (let i = 0; i < keys.length; i += 30) {
    for (const k of ["events", "files"] as const) {
      const q = await cloud()
        .collection("gp_" + k)
        .where("record", "in", keys.slice(i, i + 30))
        .get();
      for (let x of q.docs) {
        const { uid, ...entry } = x.data();
        result[k].push({ ...entry, seq: x.id });
      }
    }
  }
  for (let a of Object.values(result))
    a.sort((x, y) => y.at.localeCompare(x.at));
  return result;
}
export async function withStore<T>(
  mode: "public" | "lead" | "read" | "write",
  fn: () => Promise<T>,
) {
  const db = cloud(),
    records = db.collection("gp_records");
  const query = records.where("deleted", "==", false);
  const subset =
    mode === "public"
      ? query.where("m", "in", ["Imóveis", "Configurações"])
      : mode === "lead"
        ? query.where("m", "in", ["Imóveis", "Configurações", "Equipe"])
        : query;
  const load = (docs: FirebaseFirestore.QueryDocumentSnapshot[]) =>
    state(
      docs
        .map((x) => x.data() as Row)
        .sort((a, b) => b.created.localeCompare(a.created)),
    );
  if (mode === "public" || mode === "read")
    return context.run(load((await subset.get()).docs), fn);
  return db.runTransaction(async (tx) => {
    // Serialize competing first inserts even when the matching collection is empty.
    const guard = db.doc("gp_system/version");
    await tx.get(guard);
    const s = load((await tx.get(subset)).docs);
    const result = await context.run(s, fn);
    if (!s.events.length) return result;
    tx.set(guard, {
      revision: crypto.randomUUID(),
      updated: new Date().toISOString(),
    });
    for (const [id, r] of s.changes)
      tx.set(records.doc(id), { ...r, deleted: !s.rows.has(id) });
    for (const e of s.events) tx.create(db.collection("gp_events").doc(), e);
    for (const { meta, body } of s.uploads) {
      const ref = db.collection("gp_files").doc(meta.id);
      tx.create(ref, meta);
      for (let i = 0; i < meta.count; i++)
        tx.create(ref.collection("parts").doc(String(i)), {
          bytes: body.subarray(i * block, (i + 1) * block),
        });
    }
    return result;
  });
}

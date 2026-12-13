import { cloud } from "./lib/cloud.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serialize, deserialize } from "node:v8";
const db = cloud(),
  dir = process.env.GP_BACKUP || "data/backups";
try {
  const docs = await db.runTransaction(
    async (tx) => {
      const entries = [];
      for (const name of ["gp_system", "gp_records", "gp_events", "gp_files"]) {
        for (const doc of (await tx.get(db.collection(name))).docs) {
          entries.push([doc.ref.path, doc.data()]);
          if (name === "gp_files")
            for (const part of (await tx.get(doc.ref.collection("parts"))).docs)
              entries.push([part.ref.path, part.data()]);
        }
      }
      return entries;
    },
    { readOnly: true },
  );
  mkdirSync(dir, { recursive: true });
  const file = join(dir, Date.now() + ".firestore.v8");
  const bytes = serialize(docs);
  if (deserialize(bytes).length !== docs.length) throw Error("Cópia inválida");
  writeFileSync(file, bytes, { flag: "wx" });
  console.log(file, docs.length);
} finally {
  await db.terminate();
}

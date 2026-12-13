import { cloud } from "./lib/cloud.ts";
import { history } from "./lib/store.ts";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3000";
for (const path of [
  "/",
  "/acesso",
  "/contato",
  "/gestao",
  "/api?public",
  "/api",
]) {
  let res = await fetch(base + path);
  console.log(path, res.status);
  assert.equal(res.status, path === "/api" ? 403 : 200);
}
const lead = {
  nome: "Teste " + crypto.randomUUID(),
  telefone: "00000000000",
  email: "",
  tipo: "Contato",
  id: "",
  mensagem: "",
};
const db = cloud();
const records = db.collection("gp_records");
try {
  for (const consentimento of ["", "on"]) {
    let res = await fetch(base + "/api?lead", {
      method: "POST",
      body: JSON.stringify({ ...lead, consentimento }),
    });
    console.log("lead", res.status);
    assert.equal(res.status, consentimento ? 200 : 400);
  }
  const c = await records.where("d.Nome", "==", lead.nome).get();
  assert.equal(c.size, 1);
  const n = await records.where("d.Cliente", "==", c.docs[0].id).get();
  assert.equal(n.size, 1);
  const h = await history(new Set([c.docs[0].id, n.docs[0].id]));
  assert.equal(h.events.length, 2);
  console.log("Captação e auditoria confirmadas no Firestore");
} finally {
  const batch = db.batch();
  for (const c of (await records.where("d.Nome", "==", lead.nome).get()).docs) {
    for (const r of [
      c,
      ...(await records.where("d.Cliente", "==", c.id).get()).docs,
    ]) {
      for (const e of (
        await db.collection("gp_events").where("record", "==", r.id).get()
      ).docs)
        batch.delete(e.ref);
      batch.delete(r.ref);
    }
  }
  await batch.commit();
  assert.equal((await records.where("d.Nome", "==", lead.nome).get()).size, 0);
  await db.terminate();
}

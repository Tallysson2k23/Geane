import test from "node:test";
import {execFileSync} from "node:child_process";
import {readJson} from "./lib/response.ts";
test("Firebase Admin carrega sem require de ES modules",()=>{
  execFileSync(process.execPath,["--no-experimental-require-module","-e","require('firebase-admin/auth')"]);
});
test("Erros vazios e erros de autorização",async()=>{
  await assert.rejects(readJson(new Response(null,{status:500})),/HTTP 500/);
  await assert.rejects(readJson(Response.json({error:"Acesso restrito"},{status:403})),/Acesso restrito/);
});
import assert from "node:assert/strict";
import { unitTest } from "./lib/store.ts";
unitTest();
const { save, allowed, transaction, all, get, catalog } =
  await import("./lib/db.ts");
const user = { role: "Administrador", email: "admin" };
const add = (m, d) => transaction(() => save(user, { m, d }));
let c = add("Clientes", { Nome: "Teste", Telefone: "1111111111" }),
  p = add("Imóveis", {
    Título: "Teste",
    Código: "A",
    Valor: "300000",
    Localização: "Centro",
    Endereço: "Privado",
    Publicado: "Sim",
  });
test("Privacidade e acesso", () => {
  assert.equal(catalog()[0].d.Endereço, undefined);
  assert.equal(allowed({ role: "Corretor", email: "outro" }, c), false);
  assert.throws(() => add("Imóveis", p.d));
  assert.throws(() =>
    add("Agenda", { Título: "Teste", Data: "2026-12-10", Cliente: p.id }),
  );
});
test("Comissão, atomicidade e conflitos", () => {
  const deal = {
    Cliente: c.id,
    Imóvel: p.id,
    Etapa: "Negócio fechado",
    Valor: "300000",
    Comissão: "9000",
  };
  const n = add("Negociações", deal);
  assert.equal(get(p.id).d.Status, "Vendido");
  assert.equal(catalog().length, 0);
  assert.throws(() => add("Negociações", deal));
  assert.throws(() => transaction(() => save(user, n)));
  assert.equal(all().filter((r) => r.m === "Negociações").length, 1);
  const f = all().filter((r) => r.m === "Financeiro");
  assert.equal(f.length, 1);
  assert.equal(f[0].d.Valor, "9000");
  assert.equal(f[0].d.Status, "Pendente");
  assert.throws(() => transaction(() => save(user, c, true)));
});
test("Locação com contrato, conflito e rescisão", () => {
  const im = add("Imóveis", { ...p.d, Código: "L", Finalidade: "Locação" });
  const deal = {
    Cliente: c.id,
    Imóvel: im.id,
    Finalidade: "Locação",
    Etapa: "Negócio fechado",
    Valor: "2000",
    Início: "2026-12-01",
    Término: "2027-12-01",
  };
  add("Negociações", deal);
  const contract = all().find((x) => x.m === "Locações");
  assert.equal(get(im.id).d.Status, "Alugado");
  assert.throws(() => add("Locações", contract.d));
  transaction(() =>
    save(user, { ...contract, d: { ...contract.d, Status: "Rescindido" } }),
  );
  assert.equal(get(im.id).d.Status, "Disponível");
});
import { serverCredentials } from "./lib/cloud.ts";
test("Credencial de produção exige conta do projeto", () => {
  const key = {
    type: "service_account",
    project_id: "geanepinheirodatabase",
    client_email: "vercel@geanepinheirodatabase.iam.gserviceaccount.com",
    private_key: "BEGIN PRIVATE KEY (teste)",
  };
  assert.throws(() => serverCredentials());
  assert.throws(() =>
    serverCredentials(JSON.stringify({ ...key, project_id: "outro" })),
  );
  assert.equal(
    serverCredentials(JSON.stringify(key)).client_email,
    key.client_email,
  );
});

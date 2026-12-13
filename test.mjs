import test from "node:test";
import { execFileSync } from "node:child_process";
import { readJson } from "./lib/response.ts";
test("Firebase Admin carrega sem require de ES modules", () => {
  execFileSync(process.execPath, [
    "--no-experimental-require-module",
    "-e",
    "require('firebase-admin/auth')",
  ]);
});
test("Erros vazios e erros de autorização", async () => {
  await assert.rejects(
    readJson(new Response(null, { status: 500 })),
    /HTTP 500/,
  );
  await assert.rejects(
    readJson(Response.json({ error: "Acesso restrito" }, { status: 403 })),
    /Acesso restrito/,
  );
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
import { loginDetails, localDay, dateTime } from "./lib/access.ts";
test("Login usa horário de Brasília e localização aproximada sem armazenar IP", () => {
  const h = new Headers({
    "x-vercel-ip-city": "S%C3%A3o%20Paulo",
    "x-vercel-ip-country-region": "SP",
    "x-vercel-ip-country": "BR",
    "user-agent": "Windows Chrome/100",
    "x-forwarded-for": "192.0.2.1",
  });
  const a = loginDetails(h, Date.parse("2026-12-13T02:59:00Z") / 1000, true);
  assert.equal(a.location, "São Paulo, SP, BR");
  assert.equal(a.device, "Chrome · Windows");
  assert.equal(localDay(a.at), "2026-12-12");
  assert.match(dateTime(a.at), /23:59:00/);
  assert.equal(loginDetails(h, 1, false).location, "Localização indisponível");
  assert.equal(JSON.stringify(a).includes("192.0.2.1"), false);
});
test("Auditoria identifica a conta e módulo pelo servidor", async () => {
  const { current } = await import("./lib/store.ts");
  const actor = { ...user, uid: "uid-teste" };
  const row = transaction(() =>
    save(actor, {
      m: "Clientes",
      d: { Nome: "Teste de auditoria", Telefone: "11111111" },
    }),
  );
  const log = current().events.find((x) => x.record === row.id);
  assert.equal(log.uid, actor.uid);
  assert.equal(log.module, "Clientes");
  assert.equal(log.action, "Cadastro");
});
import {
  ranking,
  cash,
  timeline,
  reportDate,
  percent,
} from "./lib/insights.ts";
test("Ranking por cliente usa centavos, desempata nomes e exclui terceiros e pendências", () => {
  const r = (m, id, d) => ({ m, id, d, created: "2026-11-02T03:00:00Z" });
  const a = r("Clientes", "a", { Nome: "Ana" }),
    b = r("Clientes", "b", { Nome: "Ana" });
  const deal = r("Negociações", "n", {
    Cliente: "a",
    Valor: "550000",
    Etapa: "Negócio fechado",
  });
  const payment = (id, v, d) =>
    r("Financeiro", id, {
      Valor: v,
      Tipo: "Receita",
      Status: "Pago",
      Pagamento: "2026-12-05",
      ...d,
    });
  const list = [
    deal,
    payment("1", "0.10", { Cliente: "a" }),
    payment("2", "0.20", { Negociação: "n" }),
    payment("3", "0.30", { Cliente: "b" }),
    payment("4", "1000", { Cliente: "b", Tipo: "Terceiros" }),
    payment("5", "200", { Cliente: "b", Status: "Pendente" }),
    payment("6", "0.25", { Tipo: "Despesa" }),
    payment("7", "10", {}),
  ];
  const all = [a, b, ...list];
  const rank = ranking(list, all, "Receita recebida");
  assert.deepEqual(
    rank.map((x) => [x.id, x.place, x.value]),
    [
      ["a", 1, 0.3],
      ["b", 1, 0.3],
    ],
  );
  assert.equal(cash(list).balance, 10.35);
  assert.equal(ranking(list, all, "Volume fechado")[0].value, 550000);
  assert.equal(ranking(list, all, "Fechamentos")[0].value, 1);
  assert.equal(percent(0, 0), "—");
  assert.equal(reportDate(list[1]), "2026-12-05");
  const graph = timeline(list, "2026-11-01", "2026-12-31");
  assert.equal(graph.length, 2);
  assert.equal(graph[1].received, 10.6);
  assert.equal(graph[1].spent, 0.25);
  assert.equal(timeline([], "", "").length, 0);
});
import { demoSession } from "./lib/demo.ts";
import { fields } from "./lib/schema.ts";
test("Demonstração anual isolada, com vínculos, classificação e lançamentos", () => {
  for (const today of ["2026-12-13", "2027-01-01"]) {
    const demo = demoSession({ today, changes: {}, events: [] });
    const rows = demo.rows,
      ids = new Map(rows.map((r) => [r.id, r])),
      by = (m) => rows.filter((r) => r.m === m);
    assert.equal(ids.size, rows.length);
    assert.equal(by("Clientes").length, 360);
    assert.equal(by("Imóveis").length, 180);
    assert.equal(by("Locações").length, 48);
    assert.equal(by("Negociações").length, 288);
    assert.equal(
      by("Imóveis").filter((r) => r.d.Status === "Vendido").length,
      36,
    );
    assert.equal(
      by("Financeiro").filter((r) => r.d.Categoria === "Comissão").length,
      84,
    );
    assert.ok(by("Imóveis").every((r) => r.d.Publicado === "Não"));
    for (const r of rows) {
      assert.ok(r.created.slice(0, 10) <= today);
      for (const { key, required, t } of fields(r.m)) {
        if (required) assert.ok(r.d[key], r.m + key);
        if (t.startsWith("@") && r.d[key])
          assert.equal(ids.get(r.d[key])?.m, t.slice(1));
        if (t.includes("|"))
          assert.ok(t.split("|").includes(r.d[key]), r.m + key);
      }
    }
    const a = cash(rows);
    assert.ok(a.received > a.spent && a.spent > 0);
    assert.equal(timeline([...a.income, ...a.expense], "", "").length, 12);
    assert.ok(ranking(rows, rows, "Receita recebida").length > 50);
  }
});
test("Edições de apresentação persistem na simulação, sem alterar a base real", () => {
  const real = all().map((r) => r.id);
  const demo = demoSession();
  const next = demo
    .save({ m: "Preferências", d: { Indicadores: "Clientes|Imóveis" } })
    .save({
      m: "Clientes",
      d: { Nome: "Cliente de ensaio", Telefone: "00000000" },
    });
  const restored = demoSession(JSON.parse(JSON.stringify(next.state)));
  assert.equal(restored.rows.length, demo.rows.length + 2);
  assert.equal(
    restored.rows.find((r) => r.m === "Preferências").d.Indicadores,
    "Clientes|Imóveis",
  );
  assert.equal(demoSession().rows.length, demo.rows.length);
  assert.deepEqual(
    all().map((r) => r.id),
    real,
  );
});

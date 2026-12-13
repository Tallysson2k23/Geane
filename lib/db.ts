import { schemas, fields, day, type Row } from "./schema.ts";
import { current, put } from "./store.ts";
export { transaction } from "./store.ts";
export type User = { email: string; role: string; uid?: string };
export const admin = (u: User) => u.role === "Administrador";
export const boss = (u: User) => admin(u) || u.role === "Gerente";
export function modules(u: User) {
  return Object.keys(schemas).filter(
    (m) =>
      admin(u) ||
      m === "Preferências" ||
      (boss(u) && m !== "Equipe" && m !== "Configurações") ||
      (
        {
          Corretor: [
            "Clientes",
            "Imóveis",
            "Negociações",
            "Agenda",
            "Interesses",
            "Crédito",
            "Documentos",
            "Proprietários",
            "Empreendimentos",
          ],
          Financeiro: [
            "Financeiro",
            "Locações",
            "Clientes",
            "Imóveis",
            "Proprietários",
          ],
          Atendimento: ["Clientes", "Agenda", "Imóveis", "Interesses"],
        } as Record<string, string[]>
      )[u.role]?.includes(m),
  );
}
export function allowed(u: User, r: Row, write = false) {
  if (!modules(u).includes(r.m)) return false;
  if (r.m === "Preferências") return r.owner === u.email;
  if (boss(u)) return true;
  if (r.m === "Imóveis" && !write) return true;
  if (u.role === "Financeiro")
    return !write || ["Financeiro", "Locações"].includes(r.m);
  return r.owner === u.email;
}
export const all = () => Array.from(current().rows.values());
export const get = (id: string) => current().rows.get(id);
export function check(ok: any, msg = "Operação não permitida"): asserts ok {
  if (!ok) throw Error(msg);
}
export function log(r: Row, u: User, a: string) {
  current().events.push({
    record: r.id,
    actor: u.email,
    ...(u.uid ? { uid: u.uid } : {}),
    module: r.m,
    action: a,
    at: new Date().toISOString(),
    snapshot: JSON.stringify(r.d),
  });
}
const closed = "Negócio fechado";
export function save(
  u: User,
  input: Partial<Row>,
  remove = false,
  internal = false,
): Row {
  const old = input.id ? get(input.id) : undefined;
  check(
    !input.id || (old && old.updated === input.updated),
    "Registro alterado ou indisponível. Atualize a página.",
  );
  const m = old?.m || input.m!;
  check(Object.hasOwn(schemas, m));
  let now = new Date().toISOString();
  const r: Row = {
    id: old?.id || crypto.randomUUID(),
    m,
    created: old?.created || now,
    updated: now,
    owner: boss(u) && m !== "Preferências" ? input.owner || u.email : u.email,
    d: {},
  };
  if (!internal) check(allowed(u, old || r, true));
  if (internal && old) r.owner = old.owner;
  check(
    !(m === "Negociações" && old?.d.Etapa === closed),
    "Fechamento já registrado",
  );
  if (remove) {
    check(
      boss(u) &&
        old &&
        !all().some((x) =>
          fields(x.m).some((f) => f.t.startsWith("@") && x.d[f.key] === r.id),
        ),
      "Registro vinculado ou sem permissão",
    );
    check(!(m === "Locações" && old.d.Status === "Ativo"));
    put(old, true);
    log(old, u, "Arquivamento");
    return old;
  }
  let d = r.d;
  for (let { key, t, required } of fields(m)) {
    let v = (input.d?.[key] || "").trim();
    if (t.includes("|")) {
      v = v || t.split("|")[0];
      check(
        t.split("|").includes(v) || (key === "Etapa" && custom().includes(v)),
      );
    }
    check(v.length <= 8000 && (!required || v), "Confira " + key);
    if (v && t === "number")
      check(Number.isFinite(+v) && +v >= 0, "Confira " + key);
    if (v && t === "date")
      check(
        /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)),
        "Data inválida",
      );
    if (v && t.startsWith("@")) {
      let ref = get(v);
      check(
        ref && ref.m === t.slice(1) && (internal || allowed(u, ref)),
        "Vínculo inválido",
      );
    }
    if (v && t === "email") check(/^\S+@\S+\.\S+$/.test(v), "E-mail inválido");
    if (t !== "file") d[key] = v;
  }
  if (m === "Crédito" && d.Análise && !d.Reavaliação)
    d.Reavaliação = new Date(Date.parse(d.Análise) + Number(d.Prazo) * 86400000)
      .toISOString()
      .slice(0, 10);
  if (m === "Financeiro" && d.Status === "Pago" && !d.Pagamento)
    d.Pagamento = day();
  if (
    m === "Imóveis" &&
    old &&
    !internal &&
    ["Vendido", "Alugado"].includes(old.d.Status)
  )
    check(d.Status === old.d.Status, "Imóvel comprometido");
  if (m === "Negociações") {
    d.Desde = old?.d.Etapa === d.Etapa ? old.d.Desde : now;
    check(+d.Probabilidade <= 100);
    if (d.Etapa === "Negociação perdida")
      check(d["Motivo da perda"], "Informe o motivo da perda");
  }
  if (m === "Locações") {
    check(d.Início <= d.Término);
    if (old) check(old.d.Imóvel === d.Imóvel);
    const p = get(d.Imóvel)!;
    if (d.Status === "Ativo" && old?.d.Status !== "Ativo") {
      check(
        p.d.Status === "Disponível" && p.d.Finalidade === "Locação",
        "Imóvel indisponível",
      );
      save(u, { ...p, d: { ...p.d, Status: "Alugado" } }, false, true);
    }
    if (d.Status !== "Ativo" && old?.d.Status === "Ativo")
      save(u, { ...p, d: { ...p.d, Status: "Disponível" } }, false, true);
  }
  put(r);
  log(r, u, old ? "Alteração" : "Cadastro");
  if (
    m === "Negociações" &&
    d.Etapa === closed &&
    d.Finalidade !== "Captação"
  ) {
    let p = get(d.Imóvel);
    check(
      p &&
        p.d.Status === "Disponível" &&
        p.d.Finalidade === d.Finalidade &&
        +d.Valor > 0,
      "Confira disponibilidade, finalidade e valor",
    );
    check(boss(u) || p.owner === u.email);
    if (d.Finalidade === "Locação") {
      check(d.Início && d.Término, "Informe início e término da locação");
      save(
        u,
        {
          m: "Locações",
          owner: r.owner,
          d: {
            Cliente: d.Cliente,
            Imóvel: p.id,
            Proprietário: p.d.Proprietário,
            Valor: d.Valor,
            Início: d.Início,
            Término: d.Término,
          },
        },
        false,
        true,
      );
    } else save(u, { ...p, d: { ...p.d, Status: "Vendido" } }, false, true);
    if (+d.Comissão > 0)
      save(
        u,
        {
          m: "Financeiro",
          owner: r.owner,
          d: {
            Título: "Comissão • " + p.d.Código,
            Valor: d.Comissão,
            Vencimento: day(),
            Categoria: "Comissão",
            Cliente: d.Cliente,
            Imóvel: p.id,
            Negociação: r.id,
          },
        },
        false,
        true,
      );
  }
  return r;
}
export function custom() {
  return (all().find((x) => x.m === "Configurações")?.d.Etapas || "")
    .split("|")
    .filter(Boolean);
}
export function catalog() {
  return all()
    .filter(
      (r) =>
        (r.m === "Imóveis" &&
          r.d.Publicado === "Sim" &&
          r.d.Status === "Disponível") ||
        r.m === "Configurações",
    )
    .map(({ id, m, d }) => ({
      id,
      m,
      d: Object.fromEntries(
        (m === "Imóveis"
          ? "Título,Código,Tipo,Finalidade,Valor,Localização,Área,Quartos,Banheiros,Suítes,Vagas,Condomínio,IPTU,Características,Descrição,Fotos,Vídeo"
          : "Nome,WhatsApp,Email,Endereço,Cidade,Instagram,História,Logotipo"
        )
          .split(",")
          .map((k) => [k, d[k]]),
      ),
    }));
}

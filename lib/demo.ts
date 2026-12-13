import { fields, stages, day, type Row } from "./schema.ts";
import { bindRecords, type Change } from "./records.ts";

const agents = ["Laura Mendes", "Caio Vasques", "Rebeca Lins", "André Paiva"];
const emails = agents.map((_, i) => "corretor" + (i + 1) + "@example.invalid");
const names =
  "Alice Bruno Cecília Daniel Elisa Felipe Gabriela Hugo Isabela João Karina Lucas Mariana Nicolas Olívia Pedro Quitéria Rafael Sofia Thiago Valéria Yuri Bianca Diego Luana Murilo Clara Gabriel Ester Matheus".split(
    " ",
  );
const families =
  "Almeida Brito Castro Dantas Esteves Freitas Gomes Holanda Lima Maciel Nunes Oliveira Prado Ramos Souza Tavares".split(
    " ",
  );
const regions = [
  "Boa Viagem",
  "Graças",
  "Madalena",
  "Casa Forte",
  "Várzea",
  "Espinheiro",
  "Torre",
  "Pina",
  "Aflitos",
  "Rosarinho",
];
const team = "gestao@example.invalid";
const iso = (date: string) => date + "T15:00:00.000Z";
const shift = (date: string, n: number) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
const sequence = stages.split("|");
const contact = (n: number) => ({
  Nome: names[n % 30] + " " + families[Math.floor(n / 30)],
  Telefone: "(00) 90000-" + String(n).padStart(4, "0"),
  Email: "pessoa" + n + "@example.invalid",
  Endereço: "Rua Exemplo, " + (n + 1) + " • Recife, PE",
});
export function generateDemo(today = day()) {
  const rows: Row[] = [],
    events: Change[] = [];
  const yr = +today.slice(0, 4),
    m = +today.slice(5, 7) - 1;
  function date(i: number, d = 1) {
    const last = new Date(Date.UTC(yr, m - 11 + i + 1, 0)).getUTCDate();
    const s = new Date(Date.UTC(yr, m - 11 + i, Math.max(1, Math.min(last, d))))
      .toISOString()
      .slice(0, 10);
    return s > today ? today : s;
  }
  const first = date(0);
  function event(r: Row, at: string, action: string, d = r.d) {
    events.push({
      module: r.m,
      record: r.id,
      actor: r.owner,
      at: iso(at),
      action,
      snapshot: JSON.stringify(d),
    });
  }
  function add(
    module: string,
    at: string,
    values: Record<string, string | number>,
    owner = team,
  ) {
    const d: Record<string, string> = {};
    for (const { key, t } of fields(module))
      if (t !== "file")
        d[key] = String(
          values[key] ?? (t.includes("|") ? t.split("|")[0] : ""),
        );
    const r = {
      id: "demo-" + (rows.length + 1),
      m: module,
      owner,
      d,
      created: iso(at),
      updated: iso(at),
    };
    rows.push(r);
    event(r, at, "Cadastro");
    return r;
  }
  add("Configurações", first, {
    Nome: "Imobiliária • Demonstração",
    Cidade: "Recife, PE",
    Reativação: 30,
    "Orçamento mínimo": 350000,
  });
  agents.forEach((Nome, i) =>
    add("Equipe", first, {
      Nome,
      Email: emails[i],
      Perfil: "Corretor",
      Meta: 1200000 + i * 150000,
    }),
  );
  const projects = [
    "Jardim dos Ventos",
    "Vila das Palmeiras",
    "Varandas do Sol",
    "Parque das Orquídeas",
    "Terraços do Mar",
    "Alameda das Artes",
  ].map((Nome, i) =>
    add("Empreendimentos", first, {
      Nome,
      Localização: regions[i],
      Descrição: "Residencial demonstrativo em Recife",
    }),
  );
  const owners = Array.from({ length: 72 }, (_, i) =>
    add(
      "Proprietários",
      first,
      {
        ...contact(i + 360),
        Taxa: 8,
        Contrato: "ADM-" + (i + 1),
        Condições: "Repasse no 5º dia útil",
      },
      emails[i % 4],
    ),
  );
  const investors: Row[] = [];
  for (let month = 0; month < 12; month++) {
    const sales = [2, 3, 2, 3, 4, 3, 2, 4, 3, 3, 4, 3][month],
      rentals = [3, 4, 5, 3, 4, 4, 5, 3, 4, 5, 4, 4][month],
      closed = sales + rentals;
    const properties = Array.from({ length: 15 }, (_, j) => {
      const n = month * 15 + j,
        Tipo = [
          "Apartamento",
          "Casa",
          "Apartamento",
          "Cobertura",
          "Comercial",
          "Casa",
          "Apartamento",
        ][(n * 3) % 7],
        rent = j < closed ? j >= sales : (j + month) % 3 === 0;
      const area = 48 + ((n * 37) % 146),
        Valor = rent
          ? 1100 + ((n * 19) % 72) * 50
          : 170000 + ((n * 71) % 165) * 5000;
      const project =
        Tipo === "Apartamento" && j % 2 === 0 ? projects[n % 6] : null;
      const areaName = project?.d.Localização || regions[(n * 7 + month) % 10],
        cap = date(month, 1 + (j % 4));
      const rooms =
        Tipo === "Comercial" ? 0 : area > 140 ? 4 : area > 90 ? 3 : 2;
      return add(
        "Imóveis",
        cap,
        {
          Título:
            Tipo + " • " + (project?.d.Nome || areaName) + " · " + area + " m²",
          Código: "GP-" + (1001 + n),
          Tipo,
          Finalidade: rent ? "Locação" : "Venda",
          Valor,
          Localização: areaName,
          Proprietário: owners[(n * 5) % 72].id,
          Empreendimento: project?.id || "",
          Endereço: "Rua Modelo, " + (n + 10) + " • " + areaName,
          Área: area,
          Construída: area - 8,
          Quartos: rooms,
          Banheiros: area > 100 ? 3 : 2,
          Suítes: rooms ? 1 : 0,
          Vagas: area > 110 ? 2 : 1,
          Condomínio: Tipo === "Casa" ? 0 : 350 + (n % 9) * 60,
          IPTU: area * 9,
          Comissão: rent ? Valor : Valor * 0.05,
          Captação: cap,
          Características:
            n % 2 ? "Varanda, piscina, elevador" : "Garagem, jardim, portaria",
          Descrição: "Imóvel fictício para apresentação • " + areaName,
          Documentação: "Matrícula e certidões conferidas na simulação",
        },
        emails[n % 4],
      );
    });
    for (let j = 0; j < 30; j++) {
      const n = month * 30 + j,
        p = properties[j < 15 ? j : closed + ((j - 15) % (15 - closed))],
        pd = p.d,
        rent = pd.Finalidade === "Locação";
      const owner = p.owner,
        opening = date(month, j < closed ? 1 + (j % 4) : 4 + ((j * 13) % 18)),
        at = date(month, Number(opening.slice(8)) + 2 + ((n * 7) % 8));
      const loss =
        j >= closed && j < 24 && (j % 4 === 0 || (month < 7 && j % 3 !== 1));
      const step =
        j < closed ? 11 : loss ? 12 : month < 7 ? 13 : (j + month * 5) % 11;
      const created = date(month, +opening.slice(8) - 1);
      const c = add(
        "Clientes",
        created,
        {
          ...contact(n),
          Nascimento: 1960 + (n % 41) + "-0" + (1 + (n % 9)) + "-12",
          Profissão: [
            "Docente",
            "Analista",
            "Empresário",
            "Arquiteta",
            "Comerciante",
          ][n % 5],
          Renda: 4200 + ((n * 733) % 26000),
          Orçamento: Math.round(+pd.Valor * 1.1),
          Entrada: rent ? 0 : +pd.Valor * 0.2,
          Região: pd.Localização,
          Preferências: pd.Tipo + " com " + pd.Quartos + " quartos",
          Origem: [
            "Site",
            "Indicação",
            "Instagram",
            "WhatsApp",
            "Site",
            "Plantão",
            "Indicação",
          ][n % 7],
          Perfil:
            j === 0
              ? "Investidor"
              : rent
                ? "Locatário"
                : j < 24
                  ? "Comprador"
                  : "Potencial cliente",
          Segmento:
            pd.Tipo === "Comercial"
              ? "Comercial"
              : j === 0
                ? "Investimento"
                : rent
                  ? "Médio padrão"
                  : +pd.Valor < 300000
                    ? "Minha Casa Minha Vida"
                    : +pd.Valor < 650000
                      ? "Médio padrão"
                      : "Alto padrão",
          Status: loss || step === 13 ? "Inativo" : "Ativo",
          "Último atendimento": at,
          Retorno:
            month === 11 && j >= closed ? shift(today, (j % 14) - 3) : "",
          Observações: "Cadastro fictício para demonstração.",
        },
        owner,
      );
      if (month < 3 && j === 0) investors.push(c);
      const client = month >= 3 && j === 0 ? investors[month % 3] : c;
      const refs = { Cliente: client.id, Imóvel: p.id };
      add(
        "Interesses",
        opening,
        {
          ...refs,
          Finalidade: pd.Finalidade,
          Tipo: pd.Tipo,
          Região: pd.Localização,
          Orçamento: +pd.Valor * 1.15,
          Quartos: pd.Quartos,
          Características: pd.Características.split(",")[0],
        },
        owner,
      );
      if (j >= 24) continue;
      const target = sequence[step],
        amount = rent ? +pd.Valor : Math.round(+pd.Valor * (1 - (n % 4) / 100)),
        fee = rent ? amount : Math.round(amount * 0.05);
      const deal = add(
        "Negociações",
        opening,
        {
          ...refs,
          Finalidade: pd.Finalidade,
          Etapa: sequence[0],
          Valor: amount,
          Comissão: fee,
          Probabilidade: 10,
        },
        owner,
      );
      const d = deal.d;
      d.Desde = iso(at);
      deal.updated = iso(at);
      if (step >= 6) {
        d.Proposta = "Proposta à vista ou com financiamento";
        d.Condições = rent
          ? "Caução e pagamento mensal"
          : "Entrada e saldo na assinatura";
      }
      if (step === 12)
        d["Motivo da perda"] = [
          "Orçamento",
          "Prazo",
          "Outra região",
          "Desistência",
          "Crédito",
        ][n % 5];
      if (step === 11) {
        d.Assinatura = "Assinado";
        if (rent) {
          d.Início = at;
          d.Término = shift(at, 365);
        }
      }
      d.Etapa = target;
      d.Probabilidade = String(
        step === 11 ? 100 : step >= 12 ? 0 : 5 + step * 8,
      );
      if (step !== 0) event(deal, at, "Alteração");
      const visit = step >= 5 && step < 13;
      add(
        "Agenda",
        opening,
        {
          ...refs,
          Título: (visit ? "Visita • " : "Retorno • ") + client.d.Nome,
          Data: month === 11 && step < 11 ? shift(today, j % 8) : at,
          Hora: (9 + (n % 9)).toString().padStart(2, "0") + ":00",
          Tipo: visit ? "Visita" : "Retorno",
          Status: month === 11 && step < 11 ? "Pendente" : "Concluído",
          Prioridade: j % 4 === 0 ? "Alta" : "Normal",
        },
        owner,
      );
      if (!rent && (step === 11 || step === 8 || j % 5 === 0)) {
        const status =
          step === 11
            ? "Aprovado"
            : step === 8
              ? "Pendente"
              : loss
                ? "Negado"
                : "Pendente";
        add(
          "Crédito",
          opening,
          {
            Cliente: client.id,
            Instituição: ["Banco Horizonte", "Banco Vértice", "Banco Pontal"][
              n % 3
            ],
            Análise: at,
            Solicitado: amount * 0.8,
            Entrada: amount * 0.2,
            Aprovado: status === "Aprovado" ? amount * 0.8 : "",
            Status: status,
            Reavaliação:
              status === "Negado"
                ? shift(at, 90)
                : status === "Pendente" && month >= 10
                  ? shift(today, n % 9)
                  : "",
            Prazo: 90,
            Pendências: status === "Pendente" ? "Comprovante de renda" : "",
          },
          owner,
        );
      }

      if (step !== 11) continue;
      pd.Status = rent ? "Alugado" : "Vendido";
      p.updated = iso(at);
      event(p, at, "Alteração");
      const links = {
        ...refs,
        Proprietário: pd.Proprietário,
        Negociação: deal.id,
      };
      add(
        "Documentos",
        at,
        {
          ...links,
          Título:
            (rent ? "Contrato de locação" : "Contrato de compra e venda") +
            " • " +
            pd.Código,
          Validade: rent ? d.Término : "",
        },
        owner,
      );
      const pending = month === 11 && j % 3 === 0;
      add(
        "Financeiro",
        at,
        {
          ...links,
          Título: "Comissão • " + pd.Código,
          Valor: fee,
          Tipo: "Receita",
          Categoria: "Comissão",
          Vencimento: pending ? shift(today, 5) : at,
          Status: pending ? "Pendente" : "Pago",
          Pagamento: pending ? "" : at,
          "Centro de custo": "Comercial",
        },
        owner,
      );
      if (rent) {
        add(
          "Locações",
          at,
          {
            ...refs,
            Proprietário: pd.Proprietário,
            Valor: amount,
            Início: at,
            Término: d.Término,
            Vencimento: shift(today, (n % 18) - 2),
            Garantia: "Caução",
            Caução: amount * 2,
            Taxa: 8,
            Reajuste: "Anual",
            Vistoria: "Entrada realizada",
          },
          owner,
        );
        for (let k = month + 1; k < 12; k++) {
          const dt = date(k, 5 + (n % 5)),
            tax = Math.round(amount * 0.08);
          for (const [Tipo, Valor] of [
            ["Receita", tax],
            ["Terceiros", amount - tax],
            ["Repasse", amount - tax],
          ] as const) {
            const category =
              Tipo === "Receita"
                ? "Taxa administrativa"
                : Tipo === "Terceiros"
                  ? "Aluguel de terceiros"
                  : "Repasse";
            add(
              "Financeiro",
              dt,
              {
                ...links,
                Título: category + " • " + pd.Código,
                Tipo,
                Valor,
                Categoria: category,
                Vencimento: dt,
                Status: "Pago",
                Pagamento: dt,
                "Centro de custo": "Locações",
              },
              owner,
            );
          }
        }
      }
    }
    for (const [i, category] of [
      "Aluguel do escritório",
      "Publicidade",
      "Equipe",
      "Tecnologia",
      "Transporte",
    ].entries()) {
      const dt = date(month, 3 + i * 5),
        v = [3400, 1500, 12700, 650, 980][i] + ((month * 19 + i) % 8) * 85;
      add("Financeiro", dt, {
        Título: category,
        Tipo: "Despesa",
        Valor: v,
        Vencimento: dt,
        Pagamento: dt,
        Status: "Pago",
        Categoria: category,
        "Centro de custo": "Operação",
      });
    }
  }
  add("Financeiro", today, {
    Título: "Campanha de captação",
    Tipo: "Despesa",
    Valor: 1750,
    Vencimento: shift(today, 6),
    Categoria: "Publicidade",
  });
  return { rows: rows.reverse(), events: events.reverse(), first, today };
}
type Seed = ReturnType<typeof generateDemo>;
type Cache = {
  today: string;
  changes: Record<string, Row | null>;
  events: Change[];
};
export function demoSession(cache?: Cache) {
  const seed = generateDemo(cache?.today);
  const state: Cache = cache || { today: seed.today, changes: {}, events: [] };
  return assemble(seed, state);
}
function assemble(seed: Seed, state: Cache) {
  const map = new Map(seed.rows.map((r) => [r.id, r]));
  for (const [id, row] of Object.entries(state.changes)) {
    if (row) map.set(id, row);
    else map.delete(id);
  }
  const events = [...state.events, ...seed.events]
    .map((e, seq) => ({ ...e, seq }))
    .sort((a, b) => b.at.localeCompare(a.at));
  const rows = [...map.values()].sort((a, b) =>
    b.created.localeCompare(a.created),
  );
  const first = seed.first;
  return {
    first,
    state,
    rows,
    events,
    files: [],
    demo: true,
    u: { role: "Administrador", email: team },
    boss: true,
    custom: (rows.find((r) => r.m === "Configurações")?.d.Etapas || "")
      .split("|")
      .filter(Boolean),
    account: async () => ({
      session: iso(seed.today),
      accesses: [
        {
          at: iso(seed.today),
          location: "Recife, PE • Simulação",
          device: "Computador de demonstração",
        },
      ],
      actions: events
        .filter((e) => e.actor === team)
        .map((e) => ({ ...e, id: String(e.seq) })),
    }),
    save(input: Partial<Row>, remove = false) {
      const next = { rows: new Map(map), events: [] as Change[] };
      const changes = { ...state.changes };
      const db = bindRecords(
        () => next,
        (row, archive) => {
          const key =
            row.m === "Imóveis" ? "Código" : row.m === "Equipe" ? "Email" : "";
          if (
            !archive &&
            key &&
            [...next.rows.values()].some(
              (r) =>
                r.id !== row.id &&
                r.m === row.m &&
                r.d[key].toLowerCase() === row.d[key].toLowerCase(),
            )
          )
            throw Error("Código ou e-mail já cadastrado");
          changes[row.id] = archive ? null : row;
          if (archive) next.rows.delete(row.id);
          else next.rows.set(row.id, row);
        },
      );
      db.save({ role: "Administrador", email: team }, input, remove);
      return assemble(seed, {
        ...state,
        changes,
        events: [...next.events.reverse(), ...state.events],
      });
    },
  };
}
export type Demo = ReturnType<typeof demoSession>;

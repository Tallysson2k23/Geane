import { useState, useRef } from "react";
import { day, money, label, type Row, stages } from "../lib/schema";
import {
  total,
  cash,
  ranking,
  timeline,
  won as isWon,
  reportDate,
  percent,
  amount,
  bucket,
  shortDate,
} from "../lib/insights";
import { download } from "./panel";
import {
  Users,
  Wallet,
  ChartNoAxesCombined,
  Target,
  ChevronRight,
  Settings2,
  ArrowDownLeft,
  ArrowUpRight,
  Trophy,
  ChartColumn,
  ChartPie,
  Filter,
  Printer,
  Download,
  Handshake,
  Search,
  X,
} from "lucide-react";

type Metric = [string, Row[], string?, string?];
const modes = ["Receita recebida", "Volume fechado", "Fechamentos"];
const categories: Record<string, string[]> = {
  Negociações: ["Etapa", "Finalidade", "Motivo da perda"],
  Clientes: ["Origem", "Segmento", "Perfil", "Potencial", "Status"],
  Imóveis: ["Status", "Tipo", "Finalidade", "Localização"],
  Financeiro: ["Categoria", "Tipo", "Status"],
  Locações: ["Status", "Garantia"],
  Crédito: ["Status", "Instituição"],
  Agenda: ["Tipo", "Prioridade", "Status"],
  Interesses: ["Tipo", "Finalidade", "Região"],
  Proprietários: [],
  Empreendimentos: ["Localização"],
  Documentos: [],
};
const tones = [
  "#2178b5",
  "#e86b04",
  "#128579",
  "#8e72cc",
  "#d15866",
  "#91a9bd",
];
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="bi-empty">
      <ChartColumn size={28} />
      {children}
    </div>
  );
}
export default function Reports({
  rows,
  mod,
  card,
  persist,
  data,
}: {
  rows: Row[];
  mod: string;
  card: (r: Row) => React.ReactNode;
  persist: Function;
  data: any;
}) {
  const dashboard = mod === "Painel",
    can = (m: string) => data.modules.includes(m),
    finance = can("Financeiro");
  const cfg = rows.find((r) => r.m === "Configurações")?.d,
    pref = rows.find((r) => r.m === "Preferências");
  const subjects = Object.keys(categories).filter(can);
  const [from, A] = useState(""),
    [to, B] = useState(""),
    [range, P] = useState("0"),
    [who, C] = useState(""),
    [query, Q] = useState("");
  const [mode, M] = useState(modes[finance ? 0 : 2]),
    [subject, U] = useState(subjects[0] || "Clientes"),
    [group, G] = useState(categories[subjects[0]]?.[0] || "Corretor"),
    [expanded, E] = useState(false),
    [view, V] = useState("Resumo"),
    [chart, H] = useState(finance ? "Caixa" : "Negócios"),
    [more, N] = useState(false);
  const [selection, S] = useState<{ title: string; ids: Set<string> } | null>(
    null,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const index = new Map(rows.map((r) => [r.id, r]));
  const resolve = (key: string) => {
    const r = index.get(key);
    return r ? label(r) : "";
  };
  const list = rows.filter((r) => {
    if (mod === "Oportunidades") return true;
    const date = reportDate(r);
    return (
      (!from || date >= from) &&
      (!to || date <= to) &&
      (!who || who === r.owner) &&
      (!query ||
        normalize(
          [
            ...Object.values(r.d),
            resolve(r.d.Cliente),
            resolve(r.d.Imóvel),
          ].join(" "),
        ).includes(normalize(query)))
    );
  });
  const by = (m: string) => list.filter((r) => r.m === m);
  const clients = by("Clientes"),
    props = by("Imóveis"),
    deals = by("Negociações"),
    won = deals.filter(isWon),
    fin = by("Financeiro");
  const { income, expense, received, spent, balance } = cash(fin);
  const pending = fin.filter(
      (r) => r.d.Tipo === "Receita" && r.d.Status === "Pendente",
    ),
    commissions = fin.filter(
      (r) => r.d.Tipo === "Receita" && r.d.Categoria === "Comissão",
    );
  const metrics: Metric[] = [
    ["Receita recebida", income, amount(received), "Pagamentos confirmados"],
    [
      "Resultado de caixa",
      [...income, ...expense],
      amount(balance),
      "Receitas menos despesas",
    ],
    ["Negociações", deals, undefined, "Todas as etapas"],
    [
      "Conversão",
      deals,
      percent(won.length, deals.length),
      deals.length
        ? won.length + " de " + deals.length + " fechadas"
        : "Sem negociações",
    ],
    ["Clientes", clients, undefined, "Cadastrados no período"],
    ["Ativos", clients.filter((r) => r.d.Status === "Ativo")],
    ["Imóveis", props],
    ...["Disponível", "Vendido", "Alugado"].map((k): Metric => [
      k,
      props.filter((x) => x.d.Status === k),
      undefined,
      "Imóveis",
    ]),
    ["Vendas", won.filter((r) => r.d.Finalidade === "Venda")],
    ["Locações", by("Locações")],
    [
      "Crédito pendente",
      by("Crédito").filter((x) => x.d.Status === "Pendente"),
    ],
    ["Volume fechado", won, amount(total(won)), "Valor negociado"],
    ["Despesas pagas", expense, amount(spent)],
    [
      "Comissão",
      commissions,
      amount(total(commissions)),
      "Recebidas e pendentes",
    ],
    ["A receber", pending, amount(total(pending))],
  ];
  const visible = metrics.filter(([k]) =>
    can(
      [
        "Receita recebida",
        "Resultado de caixa",
        "Despesas pagas",
        "Comissão",
        "A receber",
      ].includes(k)
        ? "Financeiro"
        : ["Negociações", "Vendas", "Conversão", "Volume fechado"].includes(k)
          ? "Negociações"
          : ["Clientes", "Ativos"].includes(k)
            ? "Clientes"
            : k === "Crédito pendente"
              ? "Crédito"
              : k === "Locações"
                ? k
                : "Imóveis",
    ),
  );
  const [order, O] = useState<string[]>(
    pref?.d.Indicadores?.split("|").filter(Boolean) || visible.map((m) => m[0]),
  );
  const chosen = order
    .map((k) => visible.find((m) => m[0] === k))
    .filter((m): m is Metric => !!m);
  function show(title: string, items: Row[]) {
    S({ title, ids: new Set(items.map((r) => r.id)) });
    dialog.current?.showModal();
  }
  const period =
    from || to
      ? (from ? shortDate(from) : "Início") +
        " a " +
        (to ? shortDate(to) : "sem limite")
      : "Todo o período";
  function setPeriod(s: string) {
    P(s);
    if (s === "custom") return;
    const n = Number(s);
    A(
      n
        ? new Date(Date.parse(day()) - (n - 1) * 86400000)
            .toISOString()
            .slice(0, 10)
        : "",
    );
    B(n ? day() : "");
  }
  const rank = ranking(list, rows, mode);
  const rankingAllowed = can("Clientes") && (finance || can("Negociações"));
  const countMode = mode === "Fechamentos";
  const rankTotal = rank.reduce((s, r) => s + r.value, 0);
  const financial = chart === "Caixa";
  const series = timeline(
    financial ? [...income, ...expense] : deals,
    from,
    to,
  );
  const max = Math.max(
    1,
    ...series.flatMap((p) =>
      financial ? [p.received, p.spent] : [p.items.length],
    ),
  );
  const pipeline = bucket(deals, (r) => r.d.Etapa).sort(
    (a, b) =>
      stages.split("|").indexOf(a.title) - stages.split("|").indexOf(b.title),
  );
  const distribution = bucket(props, (r) => r.d.Status).sort(
    (a, b) => b.items.length - a.items.length,
  );
  let angle = 0;
  const slices = distribution
    .map((g, i) => {
      const a = angle;
      angle += (360 * g.items.length) / props.length;
      return tones[i % tones.length] + " " + a + "deg " + angle + "deg";
    })
    .join(",");
  const owner = (v: string) =>
    v === data.u.email
      ? "Você"
      : rows.find((x) => x.m === "Equipe" && x.d.Email === v)?.d.Nome || v;
  const reportRows = by(subject).filter(
    (r) => group !== "Motivo da perda" || r.d.Etapa === "Negociação perdida",
  );
  const groups = bucket(reportRows, (r) => {
    if (group === "Corretor") return r.owner;
    if (group === "Mês" || group === "Ano")
      return reportDate(r).slice(0, group === "Ano" ? 4 : 7);
    if (group === "Potencial" && r.d.Potencial === "Automático")
      return +r.d.Orçamento >= Number(cfg?.["Orçamento mínimo"] || 250000)
        ? "Alto"
        : +r.d.Orçamento
          ? "Médio"
          : "Baixo";
    return r.d[group];
  }).sort((a, b) =>
    ["Mês", "Ano"].includes(group)
      ? b.title.localeCompare(a.title)
      : b.items.length - a.items.length,
  );
  const display = (k: string) =>
    group === "Corretor" ? owner(k) : group === "Mês" ? shortDate(k) : k;
  const isRank = view === "Ranking",
    isFin = subject === "Financeiro",
    isDeal = subject === "Negociações";
  const headings = isRank
    ? [
        "Posição",
        "Cliente",
        mode,
        "Participação",
        countMode
          ? "Volume fechado"
          : mode === "Volume fechado"
            ? "Fechamentos"
            : "Lançamentos",
      ]
    : [
        group,
        "Quantidade",
        "Participação",
        ...(isFin
          ? ["Recebido", "Pago em despesas", "Resultado"]
          : isDeal
            ? ["Fechadas", "Volume fechado"]
            : []),
      ];
  const matrix: (string | number)[][] = isRank
    ? rank.map((r) => [
        r.place,
        r.title,
        r.value,
        percent(r.value, rankTotal),
        countMode ? total(r.items) : r.items.length,
      ])
    : groups.map((g) => {
        const c = cash(g.items),
          w = g.items.filter(isWon);
        return [
          display(g.title),
          g.items.length,
          percent(g.items.length, reportRows.length),
          ...(isFin
            ? [c.received, c.spent, c.balance]
            : isDeal
              ? [w.length, total(w)]
              : []),
        ];
      });
  const title = isRank
    ? "Ranking de clientes · " + mode
    : subject + " por " + group.toLowerCase();
  const context = [
    data.demo ? "DEMONSTRAÇÃO • Dados fictícios" : "",
    period,
    who ? owner(who) : "Toda a equipe",
    query,
  ]
    .filter(Boolean)
    .join(" · ");
  const currency = (i: number) =>
    isRank ? i === (countMode ? 4 : 2) : isFin ? i >= 3 : isDeal && i === 4;
  async function output(excel: boolean) {
    const lines = [[title], [context], headings, ...matrix];
    if (excel) {
      const { Workbook } = await import("exceljs"),
        book = new Workbook(),
        sheet = book.addWorksheet("Resumo", {
          views: [{ state: "frozen", ySplit: 3 }],
        });
      sheet.addRows(lines);
      for (let i = 1; i <= 2; i++) sheet.mergeCells(i, 1, i, headings.length);
      for (let i of [1, 3]) {
        const row = sheet.getRow(i);
        row.height = 24;
        row.eachCell((c) => {
          c.font = { bold: true, color: { argb: "FFFFFFFF" } };
          c.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF032E4E" },
          };
        });
      }
      headings.forEach((h, i) => {
        const col = sheet.getColumn(i + 1);
        col.width = i === (isRank ? 1 : 0) ? 36 : 22;
        if (currency(i)) col.numFmt = '"R$" #,##0.00';
      });
      sheet.autoFilter = {
        from: { row: 3, column: 1 },
        to: { row: 3, column: headings.length },
      };
      const detail = book.addWorksheet("Registros");
      detail.addRow(["Grupo", "Registro", "Data", "Responsável", "Valor (R$)"]);
      for (const g of isRank ? rank : groups)
        for (const r of g.items)
          detail.addRow([
            isRank ? g.title : display(g.title),
            label(r),
            shortDate(reportDate(r)),
            owner(r.owner),
            r.d.Valor ? +r.d.Valor : "",
          ]);
      detail.columns.forEach((c) => (c.width = 30));
      download(
        new Blob([await book.xlsx.writeBuffer()]),
        data.demo ? "demonstracao.xlsx" : "relatorio.xlsx",
      );
    } else
      download(
        new Blob([
          "\ufeff" +
            lines
              .map((row) =>
                row
                  .map(
                    (x) =>
                      '"' +
                      (typeof x === "number"
                        ? String(x).replace(".", ",")
                        : x.replace(/^\s*[=+@-]/, "'$&")
                      ).replaceAll('"', '""') +
                      '"',
                  )
                  .join(";"),
              )
              .join("\r\n"),
        ]),
        data.demo ? "demonstracao.csv" : "relatorio.csv",
      );
  }
  if (mod === "Oportunidades")
    return (
      <div className="grid">
        {clients.map((c) => {
          let reasons: string[] = [],
            d = c.d;
          if (d.Retorno && d.Retorno <= day()) reasons.push("Retorno pendente");
          if (
            Date.now() - Date.parse(d["Último atendimento"] || c.created) >
            Number(cfg?.Reativação || 30) * 86400000
          )
            reasons.push("Sem atendimento recente");
          for (let x of by("Crédito").filter((x) => x.d.Cliente === c.id))
            if (
              x.d.Status === "Pendente" ||
              (x.d.Status === "Negado" &&
                x.d.Reavaliação &&
                x.d.Reavaliação <= day())
            )
              reasons.push("Revisar crédito • " + x.d.Instituição);
          for (let i of by("Interesses").filter((x) => x.d.Cliente === c.id))
            for (let p of props) {
              let a = i.d,
                b = p.d;
              if (
                b.Status === "Disponível" &&
                a.Tipo === b.Tipo &&
                a.Finalidade === b.Finalidade &&
                +b.Valor <= Number(a.Orçamento || d.Orçamento) &&
                b.Localização.toLowerCase().includes(
                  (a.Região || d.Região).toLowerCase(),
                ) &&
                +b.Quartos >= +a.Quartos &&
                a.Características.toLowerCase()
                  .split(",")
                  .every((x) =>
                    b.Características.toLowerCase().includes(x.trim()),
                  )
              )
                reasons.push(
                  b.Título +
                    " • " +
                    b.Localização +
                    " • " +
                    money(b.Valor) +
                    " dentro do orçamento",
                );
            }
          return reasons.length ? (
            <div key={c.id} className="box">
              {card(c)}
              {reasons.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </div>
          ) : null;
        })}
      </div>
    );
  const selector = (
    <select
      aria-label="Critério do ranking"
      value={mode}
      onChange={(e) => M(e.target.value)}
    >
      {modes
        .filter((_, i) => (i === 0 ? finance : can("Negociações")))
        .map((x) => (
          <option key={x}>{x}</option>
        ))}
    </select>
  );
  const explanation =
    mode === "Receita recebida"
      ? "Receita recebida por cliente e participação no total identificado."
      : countMode
        ? "Quantidade de negociações fechadas por cliente."
        : "Valor total dos negócios fechados, sem descontar custos.";
  const rankingPanel = (
    <section className="bi-box">
      <div className="bi-heading">
        <h3>
          <Trophy />
          Clientes mais valiosos
        </h3>
        {selector}
      </div>
      <p>{explanation}</p>
      {!rank.length ? (
        <Empty>
          {mode === "Receita recebida"
            ? "Vincule uma receita paga a um cliente para iniciar o ranking."
            : "Nenhum fechamento vinculado a clientes no período."}
        </Empty>
      ) : (
        <>
          {(expanded ? rank : rank.slice(0, 5)).map((r) => (
            <button
              className="bi-rank"
              key={r.id}
              onClick={() => show(r.title + " · " + mode, r.items)}
            >
              <span className="position">{r.place}º</span>
              <span className="bi-name">
                <b>{r.title}</b>
                <span className="track">
                  <i style={{ width: (100 * r.value) / rank[0].value + "%" }} />
                </span>
              </span>
              <span className="bi-right">
                <b>{countMode ? r.value : amount(r.value)}</b>
                <small>{percent(r.value, rankTotal)}</small>
              </span>
            </button>
          ))}
          {rank.length > 5 && (
            <button className="bi-link" onClick={() => E(!expanded)}>
              {expanded ? "Mostrar cinco" : "Ver todos (" + rank.length + ")"}
            </button>
          )}
        </>
      )}
    </section>
  );
  const trend = (
    <section className="bi-box">
      <div className="bi-heading">
        <h3>
          <ChartColumn />
          {financial ? "Fluxo de caixa (R$)" : "Ritmo comercial"}
        </h3>
        {finance && can("Negociações") && (
          <select
            aria-label="Gráfico de evolução"
            value={chart}
            onChange={(e) => H(e.target.value)}
          >
            <option>Caixa</option>
            <option>Negócios</option>
          </select>
        )}
      </div>
      <div className="bi-legend">
        <span>
          <i />
          {financial ? "Receitas" : "Negociações"}
        </span>
        <span>
          <i />
          {financial ? "Despesas" : "Fechadas"}
        </span>
      </div>
      {!(financial ? income.length + expense.length : deals.length) ? (
        <Empty>
          {financial
            ? "O gráfico aparece ao registrar receitas ou despesas pagas."
            : "Nenhuma negociação neste período."}
        </Empty>
      ) : (
        <div className="bi-graph">
          <div className="bi-axis">
            {[1, 0.5, 0].map((x) => (
              <small key={x}>
                {financial
                  ? Intl.NumberFormat("pt-BR", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(max * x)
                  : Number.isInteger(max * x)
                    ? max * x
                    : ""}
              </small>
            ))}
          </div>
          <div className="bi-columns">
            {series.map((p) => {
              const a = financial ? p.received : p.items.length,
                b = financial ? p.spent : p.items.filter(isWon).length;
              const desc =
                p.title +
                " · " +
                (financial
                  ? "Receitas " + money(a) + " · Despesas " + money(b)
                  : a + " negociações · " + b + " fechadas");
              return (
                <button
                  key={p.title}
                  className="bi-column"
                  onClick={() => show(desc, p.items)}
                  title={desc}
                  aria-label={desc}
                >
                  <span style={{ height: (a / max) * 100 + "%" }} />
                  <span style={{ height: (b / max) * 100 + "%" }} />
                  <small>
                    {p.title.length === 6 ? (
                      <>
                        {p.title.slice(0, 3)}
                        <br />
                        {p.title.slice(-2)}
                      </>
                    ) : (
                      p.title
                    )}
                  </small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="bi-foot">
        {financial ? (
          <>
            <span>
              Entradas <b>{amount(received)}</b>
            </span>
            <span>
              Saídas <b>{amount(spent)}</b>
            </span>
          </>
        ) : (
          <>Data da entrada na etapa atual</>
        )}
      </div>
    </section>
  );
  const bars = (entries: typeof pipeline, n: number) =>
    entries.map((g, i) => (
      <button
        key={g.title}
        className="bi-bar"
        onClick={() => show(g.title, g.items)}
      >
        <span>{g.title}</span>
        <b>{g.items.length}</b>
        <small>{percent(g.items.length, n)}</small>
        <span className="track">
          <i
            style={{
              width: (100 * g.items.length) / n + "%",
              background: tones[i % tones.length],
            }}
          />
        </span>
      </button>
    ));
  const dealsPanel = (
    <section className="bi-box">
      <h3>
        <ChartNoAxesCombined />
        Negociações por etapa
      </h3>
      <p>Distribuição atual · {deals.length} no período</p>
      {pipeline.length ? (
        bars(pipeline, deals.length)
      ) : (
        <Empty>As etapas aparecem com a primeira negociação.</Empty>
      )}
    </section>
  );
  const inventory = (
    <section className="bi-box">
      <h3>
        <ChartPie />
        Carteira de imóveis
      </h3>
      <p>Por situação · cadastros do período</p>
      {props.length ? (
        <div className="bi-stock">
          <button
            aria-label="Ver imóveis"
            className="bi-donut"
            style={{ background: "conic-gradient(" + slices + ")" }}
            onClick={() => show("Imóveis", props)}
          >
            <span>
              <b>{props.length}</b>imóveis
            </span>
          </button>
          <div>{bars(distribution, props.length)}</div>
        </div>
      ) : (
        <Empty>Nenhum imóvel cadastrado no período.</Empty>
      )}
    </section>
  );
  return (
    <div className="bi">
      <div className="bi-filter">
        <label>
          <Filter size={14} /> Período
          <select value={range} onChange={(e) => setPeriod(e.target.value)}>
            {[0, 1, 7, 30, 90, 180, 365].map((n) => (
              <option key={n} value={n}>
                {!n
                  ? "Todo o período"
                  : n === 1
                    ? "Hoje"
                    : "Últimos " + n + " dias"}
              </option>
            ))}
            <option value="custom">Personalizado</option>
          </select>
        </label>
        {range === "custom" && (
          <>
            <label>
              De
              <input
                type="date"
                value={from}
                max={to}
                onChange={(e) => A(e.target.value)}
              />
            </label>
            <label>
              Até
              <input
                type="date"
                value={to}
                min={from}
                onChange={(e) => B(e.target.value)}
              />
            </label>
          </>
        )}
        <label>
          Responsável
          <select value={who} onChange={(e) => C(e.target.value)}>
            <option value="">Toda a equipe</option>
            {Array.from(new Set(rows.map((r) => r.owner))).map((s) => (
              <option key={s} value={s}>
                {owner(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Search size={14} /> Buscar
          <input
            placeholder="Cliente, imóvel ou termo"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
        </label>
        {(range !== "0" || who || query) && (
          <button
            className="bi-link"
            onClick={() => {
              setPeriod("0");
              Q("");
              C("");
            }}
          >
            Limpar filtros
          </button>
        )}
        {dashboard && (
          <button
            className="outline"
            onClick={() => N(!more)}
            aria-expanded={more}
          >
            <Settings2 size={16} />
            Indicadores
          </button>
        )}
      </div>
      {from && to && to < from ? (
        <p role="alert">A data final deve ser igual ou posterior à inicial.</p>
      ) : dashboard ? (
        <>
          {more && (
            <div className="bi-box">
              <p>
                Os quatro primeiros aparecem em destaque. Desmarque e marque
                para mudar a ordem.
              </p>
              <div className="bi-choices">
                {visible.map(([k]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={order.includes(k)}
                      onChange={() =>
                        O(
                          order.includes(k)
                            ? order.filter((x) => x !== k)
                            : [...order, k],
                        )
                      }
                    />
                    {k}
                  </label>
                ))}
              </div>
              <div className="row">
                <button
                  disabled={!chosen.length}
                  onClick={async () => {
                    if (
                      await persist({
                        ...pref,
                        m: "Preferências",
                        d: { ...pref?.d, Indicadores: order.join("|") },
                      })
                    )
                      N(false);
                  }}
                >
                  Salvar indicadores
                </button>
                <button
                  className="outline"
                  onClick={() => O(visible.map((m) => m[0]))}
                >
                  Restaurar ordem
                </button>
              </div>
            </div>
          )}
          <div className="bi-metrics">
            {chosen.slice(0, 4).map(([k, items, value, sub]) => {
              const Icon =
                k === "Conversão"
                  ? Target
                  : k === "Receita recebida"
                    ? ArrowDownLeft
                    : k === "Despesas pagas"
                      ? ArrowUpRight
                      : k === "Resultado de caixa"
                        ? Wallet
                        : k === "Clientes"
                          ? Users
                          : Handshake;
              return (
                <button
                  key={k}
                  className="bi-metric"
                  onClick={() => show(k, items)}
                >
                  <span>
                    <Icon size={18} />
                    {k}
                    <ChevronRight size={15} />
                  </span>
                  <strong
                    className={
                      k === "Resultado de caixa" && balance < 0
                        ? "negative"
                        : ""
                    }
                  >
                    {value ?? items.length}
                  </strong>
                  <small>{sub || "Ver registros"}</small>
                </button>
              );
            })}
          </div>
          <div className="bi-pair">
            {finance || can("Negociações") ? (
              trend
            ) : (
              <section className="bi-box">
                <h3>
                  <Users />
                  Origem dos clientes
                </h3>
                {clients.length ? (
                  bars(
                    bucket(clients, (r) => r.d.Origem),
                    clients.length,
                  )
                ) : (
                  <Empty>Sem clientes no período.</Empty>
                )}
              </section>
            )}
            {rankingAllowed ? rankingPanel : inventory}
          </div>
          {rankingAllowed && (
            <div className="bi-pair">
              {can("Negociações") ? (
                dealsPanel
              ) : (
                <section className="bi-box">
                  <h3>Receita por categoria</h3>
                  {income.length ? (
                    bars(
                      bucket(income, (r) => r.d.Categoria),
                      income.length,
                    )
                  ) : (
                    <Empty>Sem recebimentos.</Empty>
                  )}
                </section>
              )}
              {inventory}
            </div>
          )}
          {chosen.length > 4 && (
            <details className="bi-box">
              <summary>Outros indicadores ({chosen.length - 4})</summary>
              <div className="bi-choices">
                {chosen.slice(4).map(([k, items, value]) => (
                  <button
                    className="outline"
                    key={k}
                    onClick={() => show(k, items)}
                  >
                    {k} <b>{value ?? items.length}</b>
                  </button>
                ))}
              </div>
            </details>
          )}
        </>
      ) : (
        <>
          <section className="bi-box">
            <div className="bi-heading">
              <div className="bi-switch">
                {["Resumo", ...(rankingAllowed ? ["Ranking"] : [])].map((k) => (
                  <button
                    key={k}
                    aria-pressed={view === k}
                    onClick={() => V(k)}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <div className="bi-export">
                <button className="outline" onClick={() => output(false)}>
                  CSV
                </button>
                <button className="outline" onClick={() => output(true)}>
                  <Download size={15} /> Excel
                </button>
                <button className="outline" onClick={() => print()}>
                  <Printer size={15} /> PDF
                </button>
              </div>
            </div>
            <div className="bi-filter">
              {isRank ? (
                <label>Ordenar por{selector}</label>
              ) : (
                <>
                  <label>
                    Assunto
                    <select
                      value={subject}
                      onChange={(e) => {
                        U(e.target.value);
                        G(categories[e.target.value][0] || "Corretor");
                      }}
                    >
                      {subjects.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Agrupar por
                    <select value={group} onChange={(e) => G(e.target.value)}>
                      {[...categories[subject], "Corretor", "Mês", "Ano"].map(
                        (k) => (
                          <option key={k}>{k}</option>
                        ),
                      )}
                    </select>
                  </label>
                </>
              )}
            </div>
            <h3>{title}</h3>
            <p>{context}</p>
            {isRank ? (
              <p>{explanation}</p>
            ) : (
              <p>
                {reportRows.length} registros · {groups.length} grupos{" "}
                {isFin
                  ? "· Caixa considera apenas receitas e despesas pagas."
                  : isDeal
                    ? "· Data de entrada na etapa atual."
                    : ""}
              </p>
            )}
            {!isRank && group === "Potencial" && (
              <p>
                Potencial automático por orçamento. Baixo se ausente ou zero,
                médio abaixo de {money(cfg?.["Orçamento mínimo"] || 250000)},
                alto a partir desse valor.
              </p>
            )}
            {matrix.length ? (
              <div className="bi-table">
                <table>
                  <thead>
                    <tr>
                      {headings.map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.map((line, i) => {
                      const g = isRank ? rank[i] : groups[i];
                      const portion = isRank
                        ? rank[i].value / rankTotal
                        : g.items.length / reportRows.length;
                      return (
                        <tr
                          key={i}
                          onClick={() =>
                            show(String(line[isRank ? 1 : 0]), g.items)
                          }
                        >
                          {line.map((v, j) => (
                            <td key={j} data-label={headings[j]}>
                              {j === (isRank ? 1 : 0) ? (
                                <button className="bi-link">
                                  {v}
                                  <ChevronRight size={14} />
                                </button>
                              ) : j === (isRank ? 3 : 2) ? (
                                <div className="bi-share">
                                  <span className="track">
                                    <i style={{ width: portion * 100 + "%" }} />
                                  </span>
                                  {v}
                                </div>
                              ) : currency(j) ? (
                                money(v)
                              ) : (
                                v
                              )}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>
                Nenhum resultado. Experimente outro período ou assunto.
              </Empty>
            )}
          </section>
        </>
      )}
      <dialog className="bi-dialog" ref={dialog} onClose={() => S(null)}>
        <div className="bi-heading">
          <h3>{selection?.title}</h3>
          <button
            aria-label="Fechar detalhes"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <p>
          {selection?.ids.size || 0} registros · {period}
        </p>
        <div
          className="grid"
          onClick={(e) => {
            if ((e.target as Element).closest("button"))
              dialog.current?.close();
          }}
        >
          {list
            .filter((r) => selection?.ids.has(r.id))
            .map((r) => (
              <div key={r.id}>
                {card(r)}
                <small>
                  {shortDate(reportDate(r))} · {owner(r.owner)}
                </small>
              </div>
            ))}
        </div>
      </dialog>
    </div>
  );
}

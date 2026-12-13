import { useState } from "react";
import { day, money, label, type Row } from "../lib/schema";
import { download } from "./panel";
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
  const [from, A] = useState(""),
    [to, B] = useState(""),
    [who, C] = useState(""),
    [group, G] = useState("Etapa"),
    [selected, S] = useState<Row[]>([]),
    [query, Q] = useState("");
  const cfg = rows.find((x) => x.m === "Configurações")?.d,
    pref = rows.find((x) => x.m === "Preferências");
  const list = rows.filter((r) => {
    let date = (r.d.Pagamento || r.d.Desde || r.d.Data || r.created).slice(
      0,
      10,
    );
    return (
      date >= from &&
      (!to || date <= to) &&
      (!who || r.owner === who) &&
      JSON.stringify(r.d).toLowerCase().includes(query.toLowerCase())
    );
  });
  const by = (m: string) => list.filter((x) => x.m === m),
    clients = by("Clientes"),
    props = by("Imóveis"),
    deals = by("Negociações"),
    won = deals.filter((x) => x.d.Etapa === "Negócio fechado"),
    fin = by("Financeiro"),
    paid = fin.filter((x) => x.d.Status === "Pago"),
    inc = paid.filter((x) => x.d.Tipo === "Receita"),
    out = paid.filter((x) => x.d.Tipo === "Despesa"),
    sum = (a: Row[]) => a.reduce((n, x) => n + Number(x.d.Valor), 0);
  const metrics: [string, Row[], string?][] = [
    ["Clientes", clients],
    ["Ativos", clients.filter((x) => x.d.Status === "Ativo")],
    ["Imóveis", props],
    ...["Disponível", "Vendido", "Alugado"].map((s): [string, Row[]] => [
      s,
      props.filter((x) => x.d.Status === s),
    ]),
    ["Negociações", deals],
    ["Vendas", won.filter((x) => x.d.Finalidade === "Venda")],
    ["Locações", by("Locações")],
    [
      "Crédito pendente",
      by("Crédito").filter((x) => x.d.Status === "Pendente"),
    ],
    [
      "Conversão",
      deals,
      ((100 * won.length) / (deals.length || 1)).toFixed(1) + "%",
    ],
    ["Volume fechado", won, money(sum(won))],
    ["Receita recebida", inc, money(sum(inc))],
    ["Despesas pagas", out, money(sum(out))],
    ["Resultado de caixa", [...inc, ...out], money(sum(inc) - sum(out))],
    ...["Comissão", "A receber"].map((s): [string, Row[], string] => {
      let a = fin.filter((x) =>
        s === "Comissão"
          ? x.d.Categoria === s
          : x.d.Status === "Pendente" && x.d.Tipo === "Receita",
      );
      return [s, a, money(sum(a))];
    }),
  ];
  const [order, O] = useState<string[]>(
    pref?.d.Indicadores?.split("|") || metrics.map((x) => x[0]),
  );
  const groups = new Map<string, Row[]>();
  for (let r of list) {
    let v =
      group === "Corretor"
        ? r.owner === data.u.email
          ? "Você"
          : r.owner
        : group === "Mês"
          ? r.created.slice(0, 7)
          : group === "Ano"
            ? r.created.slice(0, 4)
            : r.d[group];
    if (v === "Automático" && group === "Potencial")
      v =
        +r.d.Orçamento >= Number(cfg?.["Orçamento mínimo"] || 250000)
          ? "Alto"
          : +r.d.Orçamento
            ? "Médio"
            : "Baixo";
    if (v) groups.set(v, [...(groups.get(v) || []), r]);
  }
  async function output(excel: boolean) {
    let matrix = [
      ["Grupo", "Quantidade", "Registros"],
      ...Array.from(groups, ([k, v]) => [
        k,
        String(v.length),
        v.map(label).join(", "),
      ]),
    ];
    if (excel) {
      let { Workbook } = await import("exceljs");
      let book = new Workbook();
      book.addWorksheet("Resumo").addRows(matrix);
      download(new Blob([await book.xlsx.writeBuffer()]), "resumo.xlsx");
    } else
      download(
        new Blob([
          "\ufeff" +
            matrix
              .map((a) =>
                a
                  .map(
                    (x) =>
                      '"' +
                      x.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') +
                      '"',
                  )
                  .join(";"),
              )
              .join("\r\n"),
        ]),
        "resumo.csv",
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
  return (
    <>
      <div className="row" onChange={() => S([])}>
        <select
          aria-label="Período"
          onChange={(e) => {
            let n = +e.target.value;
            A(
              n
                ? new Date(Date.parse(day()) - (n - 1) * 86400000)
                    .toISOString()
                    .slice(0, 10)
                : "",
            );
            B(n ? day() : "");
          }}
        >
          {[0, 1, 7, 30, 90, 180, 365].map((n) => (
            <option value={n} key={n}>
              {n ? n + " dias" : "Todo período"}
            </option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => A(e.target.value)} />
        <input type="date" value={to} onChange={(e) => B(e.target.value)} />
        <select value={who} onChange={(e) => C(e.target.value)}>
          <option value="">Toda equipe</option>
          {Array.from(new Set(rows.map((x) => x.owner))).map((s) => (
            <option key={s} value={s}>
              {s === data.u.email ? "Você" : s}
            </option>
          ))}
        </select>
        <input
          placeholder="Filtrar dados"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
      </div>
      {mod === "Painel" && (
        <>
          <details>
            <summary>Personalizar painel</summary>
            {metrics.map(([k]) => (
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
                {k}{" "}
              </label>
            ))}
            <button
              onClick={() =>
                persist({
                  ...pref,
                  m: "Preferências",
                  d: { ...pref?.d, Indicadores: order.join("|") },
                })
              }
            >
              Salvar ordem de seleção
            </button>
          </details>
          <div className="grid">
            {order.map((k) => {
              let t = metrics.find((x) => x[0] === k);
              return (
                t && (
                  <button className="item" key={k} onClick={() => S(t[1])}>
                    {k}
                    <strong>{t[2] || t[1].length}</strong>
                  </button>
                )
              );
            })}
          </div>
        </>
      )}
      <div className="box">
        <div className="row">
          <select value={group} onChange={(e) => G(e.target.value)}>
            {[
              "Etapa",
              "Status",
              "Segmento",
              "Origem",
              "Perfil",
              "Potencial",
              "Motivo da perda",
              "Tipo",
              "Finalidade",
              "Localização",
              "Corretor",
              "Mês",
              "Ano",
              "Categoria",
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <button onClick={() => output(false)}>CSV</button>
          <button onClick={() => output(true)}>Excel</button>
          <button onClick={() => print()}>Imprimir / PDF</button>
        </div>
        {group === "Potencial" && (
          <p>
            Automático pelo orçamento • baixo se ausente ou zero, médio abaixo
            de {money(cfg?.["Orçamento mínimo"] || 250000)}, alto a partir desse
            valor.
          </p>
        )}
        {!groups.size && "Sem registros para este agrupamento."}
        {Array.from(groups, ([k, v]) => (
          <button className="item" key={k} onClick={() => S(v)}>
            {k} · {v.length}
            <progress
              value={v.length}
              max={Math.max(...Array.from(groups.values(), (x) => x.length))}
            />
          </button>
        ))}
      </div>
      <div className="grid">{selected.map(card)}</div>
    </>
  );
}

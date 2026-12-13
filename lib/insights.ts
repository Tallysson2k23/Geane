import { localDay } from "./access.ts";
import { type Row, money } from "./schema.ts";
export const total = (rows: Row[]) =>
  rows.reduce((s, x) => s + Math.round(Number(x.d.Valor || 0) * 100), 0) / 100;
export const percent = (n: number, d: number) =>
  d
    ? (n / d).toLocaleString("pt-BR", {
        style: "percent",
        maximumFractionDigits: 1,
      })
    : "—";
export const won = (r: Row) =>
  r.m === "Negociações" && r.d.Etapa === "Negócio fechado";
export function reportDate(r: Row) {
  const d = r.d;
  const raw =
    (r.m === "Financeiro"
      ? d.Status === "Pago"
        ? d.Pagamento
        : d.Vencimento
      : r.m === "Negociações"
        ? d.Desde
        : r.m === "Locações"
          ? d.Início
          : r.m === "Agenda"
            ? d.Data
            : "") || r.created;
  return raw.length === 10 ? raw : localDay(raw);
}
export function bucket(rows: Row[], key: (x: Row) => string) {
  const map = new Map<string, Row[]>();
  for (const r of rows) {
    const k = key(r) || "Sem informação";
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  }
  return Array.from(map, ([title, items]) => ({ title, items }));
}
export function cash(rows: Row[]) {
  const paid = rows.filter(
    (r) => r.m === "Financeiro" && r.d.Status === "Pago",
  );
  const income = paid.filter((r) => r.d.Tipo === "Receita"),
    expense = paid.filter((r) => r.d.Tipo === "Despesa");
  const received = total(income),
    spent = total(expense);
  return {
    income,
    expense,
    received,
    spent,
    balance: Math.round((received - spent) * 100) / 100,
  };
}
export function ranking(rows: Row[], all: Row[], mode: string) {
  const clients = new Map(
    all.filter((r) => r.m === "Clientes").map((r) => [r.id, r.d.Nome]),
  );
  const deals = new Map(
    all.filter((r) => r.m === "Negociações").map((r) => [r.id, r.d.Cliente]),
  );
  const customer = (r: Row) => r.d.Cliente || deals.get(r.d.Negociação) || "";
  const source =
    mode === "Receita recebida" ? cash(rows).income : rows.filter(won);
  const count = mode === "Fechamentos";
  const sorted = bucket(
    source.filter((r) => clients.has(customer(r)) && (count || +r.d.Valor > 0)),
    customer,
  )
    .map(({ title: id, items }) => ({
      id,
      title: clients.get(id)!,
      items,
      value: count ? items.length : total(items),
    }))
    .sort(
      (a, b) => b.value - a.value || a.title.localeCompare(b.title, "pt-BR"),
    );
  let place = 0;
  return sorted.map((r, i) => {
    if (!i || r.value !== sorted[i - 1].value) place = i + 1;
    return { ...r, place };
  });
}
export const amount = (n: number) =>
  Number.isInteger(n) ? money(n).replace(/,00$/, "") : money(n);
export const shortDate = (s: string) => s.split("-").reverse().join("/");
export function timeline(rows: Row[], start: string, end: string) {
  const dates = rows.map(reportDate).sort();
  const first = start || dates[0],
    last = end || dates.at(-1);
  if (!first || !last || first > last) return [];
  const months =
    (+last.slice(0, 4) - +first.slice(0, 4)) * 12 +
    +last.slice(5, 7) -
    +first.slice(5, 7);
  const size =
    Date.parse(last) - Date.parse(first) <= 86400000 * 6
      ? 10
      : months < 12
        ? 7
        : 4;
  const groups = new Map(
    bucket(rows, (x) => reportDate(x).slice(0, size)).map((x) => [
      x.title,
      x.items,
    ]),
  );
  const d = new Date(first);
  if (size < 10) d.setUTCDate(1);
  if (size === 4) d.setUTCMonth(0);
  const out = [];
  while (
    d.toISOString().slice(0, size) <= last.slice(0, size) &&
    out.length < 150
  ) {
    const key = d.toISOString().slice(0, size),
      items = groups.get(key) || [];
    const title =
      size === 10
        ? shortDate(key).slice(0, 5)
        : size === 7
          ? d
              .toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" })
              .replace(".", "") +
            "/" +
            key.slice(2, 4)
          : key;
    out.push({ title, items, ...cash(items) });
    if (size === 10) d.setUTCDate(d.getUTCDate() + 1);
    else d.setUTCMonth(d.getUTCMonth() + (size === 7 ? 1 : 12));
  }
  return out;
}

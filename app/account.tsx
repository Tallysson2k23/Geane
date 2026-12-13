"use client";
import { useEffect, useState } from "react";
import { UserRound, Clock3, History, MapPin, Monitor } from "lucide-react";
import { dateTime, localDay } from "../lib/access";
import { label, type Row } from "../lib/schema";
type Access = { at: string; location: string; device: string };
type Action = {
  id: string;
  at: string;
  action: string;
  module: string;
  record?: string;
  detail?: string;
};
type Details = { accesses: Access[]; actions: Action[]; session: string };
export default function Account({
  api,
  user,
  mod,
  go,
  rows,
}: {
  api: (path: string) => Promise<Details>;
  user: { email: string; role: string };
  mod: string;
  go: React.MouseEventHandler<HTMLAnchorElement>;
  rows: Row[];
}) {
  const [info, set] = useState<Details>(),
    [error, fail] = useState(""),
    [type, T] = useState(""),
    [date, D] = useState(""),
    [q, Q] = useState(""),
    [limit, L] = useState(25);
  useEffect(() => {
    let active = true;
    api("?account")
      .then((x) => {
        if (active) set(x);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [api, user.email]);
  const audit = mod === "Auditoria";
  const accesses = info?.accesses || [];
  const actions: Action[] = [
    ...(info?.actions || []),
    ...accesses.map((a) => ({
      id: a.at,
      at: a.at,
      action: "Login",
      module: "Acesso",
      detail: a.location + " · " + a.device,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const titles = new Map(rows.map((r) => [r.id, label(r)]));
  function description(a: Action) {
    return (
      a.detail || (a.record && titles.get(a.record)) || "Registro indisponível"
    );
  }
  const filtered = actions.filter(
    (a) =>
      (!type || type === a.action) &&
      (!date || localDay(a.at) === date) &&
      [a.module, a.action, description(a)]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const session = info?.session;
  const latest = accesses[0];
  const last =
    session && (!latest || latest.at < session)
      ? {
          at: session,
          location: "Localização não registrada",
          device: "Dispositivo não registrado",
        }
      : latest;
  const previous = accesses.find((a) => a.at < (last?.at || ""));
  const login = (a: Access, title: string) => (
    <section className="box access-card">
      <b>
        <Clock3 size={17} />
        {title}
      </b>
      <h3>{dateTime(a.at)}</h3>
      <span>
        <MapPin size={16} />
        {a.location}
      </span>
      <span>
        <Monitor size={16} />
        {a.device}
      </span>
    </section>
  );
  return (
    <div className="account">
      <div className="account-tabs">
        {["Minha conta", "Auditoria"].map((x, i) => (
          <a
            key={x}
            aria-current={mod === x ? "page" : undefined}
            onClick={go}
            href={"/gestao/" + x}
          >
            {i ? <History size={18} /> : <UserRound size={18} />}
            {x}
          </a>
        ))}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !info ? (
        <progress aria-label="Consultando histórico" />
      ) : !audit ? (
        <>
          <div className="grid">
            <section className="box access-card">
              <b>
                <UserRound size={17} />
                Usuário conectado
              </b>
              <h3>{user.role}</h3>
              <span>{user.email}</span>
              <span>Sessão iniciada em {dateTime(info.session)}</span>
            </section>
            {last && login(last, "Último login")}
            {previous && login(previous, "Login anterior")}
          </div>
          <p>
            Horários de Brasília. A localização é aproximada e depende da rede
            usada no login.
          </p>
        </>
      ) : (
        <>
          <p>
            Atividades de <b>{user.email}</b> · Horário de Brasília
          </p>
          <div className="row">
            <input
              placeholder="Buscar atividade"
              aria-label="Buscar atividade"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            <select
              aria-label="Tipo de ação"
              value={type}
              onChange={(e) => T(e.target.value)}
            >
              <option value="">Todas as ações</option>
              {Array.from(new Set(actions.map((a) => a.action))).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Dia da atividade"
              value={date}
              onChange={(e) => D(e.target.value)}
            />
            <button
              className="outline"
              onClick={() => {
                T("");
                D("");
                Q("");
                L(25);
              }}
            >
              Limpar
            </button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["Data e hora", "Ação", "Módulo", "Detalhes"].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, limit).map((a) => (
                  <tr key={a.id}>
                    <td>{dateTime(a.at)}</td>
                    <td>
                      <b>{a.action}</b>
                    </td>
                    <td>{a.module}</td>
                    <td>{description(a)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && <p>Nenhuma atividade encontrada.</p>}
          </div>
          {filtered.length > limit && (
            <button onClick={() => L(limit + 25)}>Mostrar mais</button>
          )}
          <p>
            Inclui os últimos 50 logins registrados, cadastros, alterações,
            arquivamentos e ações em arquivos.
          </p>
        </>
      )}
    </div>
  );
}

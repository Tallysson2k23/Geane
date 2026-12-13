"use client";
import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import Account from "./account";
import { auth } from "../lib/firebase";
import { readJson } from "../lib/response";
import { demoSession, type Demo } from "../lib/demo";
import {
  browserSessionPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { type Row, money, fields, stages, label } from "../lib/schema";
import { Brand } from "./site";
import { Menu, Moon, Sun, Bell, LogOut, Settings } from "lucide-react";
import Reports from "./reports";
export async function api(path = "", body?: FormData) {
  const res = await fetch("/api" + path, {
    headers: {
      Authorization: "Bearer " + (await auth.currentUser?.getIdToken()),
    },
    method: body ? "POST" : "GET",
    body,
  });
  if (path.startsWith("?file=") && res.ok) return res.blob();
  if (res.status === 403 && auth.currentUser && path === "") {
    await signOut(auth);
    throw Error("Acesso encerrado");
  }
  if (res.status === 413)
    throw Error("Arquivo muito grande. Envie até 4 MB na Vercel.");
  return readJson(res);
}
export function download(b: Blob, name: string) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export default function Panel({
  page,
  mod: initial,
}: {
  page: string;
  mod: string;
}) {
  const pathname = usePathname();
  const mod = decodeURIComponent(pathname.split("/")[2] || initial);
  const account = mod === "Minha conta" || mod === "Auditoria";
  const version = useRef(0);
  const [live, D] = useState<any>(),
    [demo, setDemo] = useState<Demo>(),
    [msg, S] = useState(""),
    [email, E] = useState(""),
    [edit, X] = useState<Partial<Row>>(),
    [q, Q] = useState(""),
    [board, B] = useState(true),
    [dark, H] = useState(false),
    [mini, M] = useState(false),
    [sort, O] = useState(""),
    [reverse, R] = useState(false),
    [filter, F] = useState(""),
    [busy, W] = useState(false);
  const keyFor = (uid: string) => "geane:demo:v1:" + uid;
  const data = demo ? { ...demo, modules: live?.modules } : live;
  async function refresh(restore = false) {
    const current = ++version.current;
    const result = await api();
    if (current !== version.current) return;
    if (restore || result.u.role !== "Administrador") {
      let next: Demo | undefined;
      if (result.u.role === "Administrador") {
        try {
          const saved = sessionStorage.getItem(keyFor(result.u.uid));
          if (saved) next = demoSession(JSON.parse(saved));
        } catch {
          S(
            "Não foi possível recuperar a demonstração. Confira o modo antes de editar.",
          );
        }
      }
      setDemo(next);
      X(undefined);
    }
    D(result);
  }
  useEffect(() => {
    function sync() {
      try {
        H(localStorage.getItem("geane:theme") === "dark");
      } catch {}
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!msg.startsWith("Alterações salvas")) return;
    const timeout = window.setTimeout(() => S(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [msg]);
  function toggle() {
    H(!dark);
    try {
      localStorage.setItem("geane:theme", dark ? "light" : "dark");
    } catch {}
  }
  function go(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    if (e.currentTarget.pathname !== location.pathname)
      window.history.pushState(null, "", e.currentTarget.href);
  }
  useEffect(() => {
    Q("");
    F("");
    O("");
    R(false);
    X(undefined);
    B(true);
    if (matchMedia("(max-width:1050px)").matches) M(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  useEffect(() => {
    if (page === "acesso") return;
    let last = Date.now();
    function update() {
      if (document.hidden || !auth.currentUser || Date.now() - last < 30000)
        return;
      last = Date.now();
      refresh().catch((e) => S(e.message));
    }
    const timer = setInterval(update, 90000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [page]);
  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        if (!user) {
          version.current++;
          setDemo(undefined);
          D(undefined);
          if (page !== "acesso") location.replace("/acesso");
          return;
        }
        if (page !== "acesso") refresh(true).catch((e) => S(e.message));
      }),
    [page],
  );
  async function logout() {
    await signOut(auth);
    location.replace("/acesso");
  }
  if (page === "acesso")
    return (
      <div className={dark ? "login dark" : "login"}>
        <form
          className="box stack"
          onSubmit={async (e) => {
            e.preventDefault();
            let password = String(new FormData(e.currentTarget).get("senha"));
            try {
              await setPersistence(auth, browserSessionPersistence);
              await signInWithEmailAndPassword(auth, email, password);
              await api("?login", new FormData());
              location.replace("/gestao");
            } catch (e) {
              S(
                e instanceof Error && !e.message.includes("Firebase")
                  ? e.message
                  : "Confira seu e-mail, senha e a configuração do Firebase.",
              );
            }
          }}
        >
          <Brand />
          <h2>Acessar sistema</h2>
          <label>
            E-mail
            <input
              required
              type="email"
              value={email}
              onChange={(e) => E(e.target.value)}
            />
          </label>
          <label>
            Senha
            <input required type="password" name="senha" />
          </label>
          <button>Entrar</button>
          <button
            className="outline"
            type="button"
            onClick={() =>
              sendPasswordResetEmail(auth, email)
                .then(() => S("Confira sua caixa de entrada."))
                .catch(() => S("Confira seu e-mail e tente novamente."))
            }
          >
            Recuperar senha
          </button>
          <output>{msg}</output>
        </form>
      </div>
    );
  if (!data)
    return (
      <main className={"start-panel " + (dark ? "dark" : "")}>
        {msg || (
          <div role="status" aria-label="Abrindo sistema">
            <Brand />
            <progress />
          </div>
        )}
        {msg && <button onClick={logout}>Sair</button>}
      </main>
    );
  function changeMode() {
    if (busy || live.u.role !== "Administrador") return;
    if (
      demo &&
      !confirm(
        "Limpar a demonstração e as alterações simuladas desta aba? Os registros reais serão preservados.",
      )
    )
      return;
    try {
      const key = keyFor(live.u.uid);
      const next = demo ? undefined : demoSession();
      if (next) sessionStorage.setItem(key, JSON.stringify(next.state));
      else sessionStorage.removeItem(key);
      setDemo(next);
      X(undefined);
      Q("");
      S("");
      window.history.pushState(null, "", "/gestao/Painel");
    } catch {
      S(
        "Não foi possível alterar o modo. Verifique o armazenamento do navegador.",
      );
    }
  }
  const rows: Row[] = data.rows,
    mods: string[] = data.modules,
    section = mods.includes(mod),
    rowMap = new Map(rows.map((r) => [r.id, r])),
    find = (id: string) => rowMap.get(id),
    name = (id: string) => {
      let r = find(id);
      return r ? label(r) : id;
    },
    steps = [...new Set<string>([...stages.split("|"), ...data.custom])];
  async function persist(row: Partial<Row>, file?: File, remove = false) {
    if (busy) return false;
    W(true);
    try {
      if (demo) {
        if (file?.size)
          throw Error("Anexos estão desativados durante a demonstração.");
        const next = demo.save(row, remove);
        sessionStorage.setItem(keyFor(live.u.uid), JSON.stringify(next.state));
        setDemo(next);
        X(undefined);
        S("Alterações salvas na demonstração");
        return true;
      }
      let form = new FormData();
      form.set("row", JSON.stringify(row));
      if (file) form.set("file", file);
      if (remove) form.set("remove", "1");
      await api("", form);
      X(undefined);
      await refresh();
      S("Alterações salvas");
      return true;
    } catch (e) {
      S((e as Error).message);
      return false;
    } finally {
      W(false);
    }
  }
  const val = (r: Row, k: string) =>
    k === "Responsável"
      ? r.owner === data.u.email
        ? "Você"
        : r.owner
      : name(r.d[k] || "");
  const columns = section
    ? [
        ...fields(mod)
          .slice(0, 6)
          .map((x) => x.key),
        "Responsável",
      ]
    : [];
  const match = (r: Row) =>
    !q ||
    [r.m, r.owner, ...Object.values(r.d).map(name)]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase());
  let list = rows
    .filter(
      (r) =>
        r.m === mod &&
        match(r) &&
        (!filter || Object.values(r.d).includes(filter)),
    )
    .sort((a, b) =>
      sort
        ? val(a, sort).localeCompare(val(b, sort), "pt", { numeric: true }) *
          (reverse ? -1 : 1)
        : 0,
    );
  const alerts = rows.filter(
    (r) =>
      !["Pago", "Concluído", "Encerrado", "Rescindido"].includes(r.d.Status) &&
      [
        "Retorno",
        "Reavaliação",
        "Término",
        "Vencimento",
        "Validade",
        "Data",
      ].some((k) => r.d[k] && Date.parse(r.d[k]) <= Date.now() + 7 * 86400000),
  );
  const card = (r: Row) => (
    <button type="button" key={r.id} className="item" onClick={() => X(r)}>
      <small>
        {r.m} · {r.d.Cliente && name(r.d.Cliente)}
      </small>
      <b>{label(r)}</b>
      {r.d.Valor && money(r.d.Valor)}{" "}
      {r.d.Desde &&
        Math.floor((Date.now() - Date.parse(r.d.Desde)) / 86400000) +
          " dias na etapa"}
      {r.d.Data ||
        r.d.Retorno ||
        r.d.Reavaliação ||
        r.d.Vencimento ||
        r.d.Término ||
        r.d.Validade}
    </button>
  );
  const m = edit?.m || "",
    current = edit?.id ? find(edit.id) : undefined,
    related = current
      ? rows.filter((x) => Object.values(x.d).includes(current.id))
      : [];
  return (
    <div
      className={"workspace " + (dark ? "dark " : "") + (mini ? "mini" : "")}
    >
      <aside>
        <Brand />
        {[
          "Painel",
          ...mods.filter((x) => !["Preferências", "Configurações"].includes(x)),
          "Oportunidades",
          "Relatórios",
          "Notificações",
        ].map((x) => (
          <a
            key={x}
            className={mod === x ? "selected" : ""}
            href={"/gestao/" + x}
            onClick={go}
          >
            {x}
          </a>
        ))}
        <div className="settings-group">
          <strong>
            <Settings size={16} /> Configurações
          </strong>
          {[
            "Minha conta",
            "Auditoria",
            ...(mods.includes("Configurações")
              ? ["Configurações", "Demonstração"]
              : []),
          ].map((x) => (
            <a
              key={x}
              onClick={go}
              className={mod === x ? "selected" : ""}
              href={"/gestao/" + x}
            >
              {x === "Configurações" ? "Empresa" : x}
            </a>
          ))}
        </div>
      </aside>
      <article>
        {demo && (
          <div className="demo-banner">
            <b>DEMONSTRAÇÃO · Dados fictícios</b>
            <a href="/gestao/Demonstração" onClick={go}>
              Gerenciar demonstração →
            </a>
          </div>
        )}
        <div className="row toolbar">
          <button aria-label="Menu" onClick={() => M(!mini)}>
            <Menu />
          </button>
          <input
            placeholder="Pesquisa global"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <button
            aria-label={dark ? "Ativar modo claro" : "Ativar modo escuro"}
            onClick={toggle}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <a href="/gestao/Notificações" onClick={go}>
            <Bell size={18} /> {alerts.length}
          </a>
          <button aria-label="Sair" onClick={logout}>
            <LogOut />
          </button>
        </div>
        <div className="row">
          <h2>{mod}</h2>
          {section && (
            <button onClick={() => X({ m: mod })}>+ Novo registro</button>
          )}
        </div>
        {q && (
          <details open>
            <summary>Resultados globais</summary>
            <div className="grid">
              {rows.filter(match).slice(0, 30).map(card)}
            </div>
          </details>
        )}
        {mod === "Demonstração" && live.u.role === "Administrador" ? (
          <section className="box demo-control">
            <strong>
              {demo ? "Demonstração ativa nesta aba" : "Dados reais em uso"}
            </strong>
            <h3>Um ano de operação simulada</h3>
            <div className="grid">
              {[
                ["360", "clientes"],
                ["180", "imóveis"],
                ["288", "negociações"],
                ["84", "fechamentos"],
              ].map(([n, k]) => (
                <div key={k}>
                  <b>{n}</b> {k}
                </div>
              ))}
            </div>
            <p>
              O cenário inicial inclui equipe, agenda, crédito, documentos de
              exemplo e fluxo de caixa. Nenhum imóvel fictício aparece no site
              público.
            </p>
            <p>
              As alterações ficam nesta aba até você fechá-la ou limpar a
              demonstração. A próxima ativação recria os exemplos. Use apenas
              informações fictícias. O envio de arquivos fica desativado.
            </p>
            <button onClick={changeMode} disabled={busy}>
              {demo ? "Limpar dados demonstrativos" : "Ativar demonstração"}
            </button>
          </section>
        ) : account ? (
          <Account
            key={demo ? "demo" : "live"}
            api={demo ? demo.account : api}
            mod={mod}
            go={go}
            user={data.u}
            rows={rows}
          />
        ) : section ? (
          <>
            <div className="row">
              <select
                aria-label="Filtro"
                value={filter}
                onChange={(e) => F(e.target.value)}
              >
                <option value="">Todos os registros</option>
                {fields(mod)
                  .filter((x) => x.t.includes("|"))
                  .map((x) => (
                    <optgroup key={x.key} label={x.key}>
                      {x.t.split("|").map((y) => (
                        <option key={y}>{y}</option>
                      ))}
                    </optgroup>
                  ))}
              </select>
              {mod === "Negociações" && (
                <button onClick={() => B(!board)}>
                  {board ? "Lista" : "Kanban"}
                </button>
              )}
              <small>{list.length} registros</small>
            </div>
            {mod === "Negociações" && board ? (
              <div className="kanban">
                {steps.map((s) => (
                  <div
                    key={s}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      let r = find(e.dataTransfer.getData("text/plain"));
                      if (r?.m === "Negociações") {
                        let n = { ...r, d: { ...r.d, Etapa: s } };
                        if (
                          ["Negócio fechado", "Negociação perdida"].includes(s)
                        )
                          X(n);
                        else persist(n);
                      }
                    }}
                  >
                    <b>{s}</b>
                    {list
                      .filter((r) => r.d.Etapa === s)
                      .map((r) => (
                        <div
                          key={r.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/plain", r.id)
                          }
                        >
                          {card(r)}
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {columns.map((k) => (
                        <th key={k}>
                          <button
                            onClick={() => {
                              O(k);
                              R(k === sort && !reverse);
                            }}
                          >
                            {k} ↕
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.id} onClick={() => X(r)}>
                        {columns.map((k, i) => (
                          <td key={k}>
                            {i ? (
                              val(r, k)
                            ) : (
                              <button className="outline">
                                {val(r, k) || "Abrir"}
                              </button>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : mod === "Notificações" ? (
          <div className="grid">
            {alerts.length
              ? alerts.map(card)
              : "Nenhuma pendência nos próximos sete dias."}
          </div>
        ) : (
          <Reports
            key={mod + (demo ? "-demo" : "")}
            {...{ rows, mod, card, persist, data }}
          />
        )}

        {edit && (
          <div className="shade">
            <form
              key={edit.id || m}
              className="box modal"
              onSubmit={(e) => {
                e.preventDefault();
                let f = new FormData(e.currentTarget),
                  d: Record<string, string> = {};
                for (let { key, t } of fields(m))
                  if (t !== "file") d[key] = String(f.get(key) || "");
                persist(
                  {
                    ...edit,
                    d,
                    owner: String(
                      f.get("_owner") ||
                        (data.boss ? data.u.email : edit.owner) ||
                        "",
                    ),
                  },
                  f.get("Arquivo") as File,
                );
              }}
            >
              <div className="row">
                <h2>{m}</h2>
                <button type="button" onClick={() => X(undefined)}>
                  Fechar
                </button>
              </div>
              <div className="grid">
                {fields(m).map(({ key, t, required }) => {
                  let props = {
                    name: key,
                    required,
                    defaultValue: edit.d?.[key],
                  };
                  return (
                    <label key={key}>
                      {key}
                      {required ? " *" : ""}
                      {key === "Fotos"
                        ? " (URLs HTTPS separadas por espaço)"
                        : key === "Etapas"
                          ? " (extras separadas por |)"
                          : ""}
                      {t.startsWith("@") ? (
                        <select {...props}>
                          <option value="">Selecione</option>
                          {rows
                            .filter((r) => r.m === t.slice(1))
                            .map((r) => (
                              <option key={r.id} value={r.id}>
                                {label(r)} ·{" "}
                                {r.d.Código || r.d.Telefone || r.id.slice(0, 6)}
                              </option>
                            ))}
                        </select>
                      ) : t.includes("|") ? (
                        <select {...props}>
                          {(key === "Etapa" ? steps : t.split("|")).map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      ) : t === "text" ? (
                        <textarea {...props} />
                      ) : (
                        <input
                          {...props}
                          type={t === "string" ? "text" : t}
                          disabled={!!demo && t === "file"}
                          step={t === "number" ? "0.01" : undefined}
                        />
                      )}
                    </label>
                  );
                })}
                {data.boss && (
                  <label>
                    Responsável
                    <input
                      name="_owner"
                      placeholder="Você"
                      defaultValue={
                        edit.owner === data.u.email ? "" : edit.owner || ""
                      }
                    />
                  </label>
                )}
              </div>
              <div className="row">
                <button disabled={busy}>Salvar</button>
                {current && data.boss && (
                  <button
                    className="outline"
                    type="button"
                    onClick={() =>
                      confirm("Arquivar este registro?") &&
                      persist(current, undefined, true)
                    }
                  >
                    Arquivar
                  </button>
                )}
              </div>
              {current && (
                <>
                  <h3>Histórico e vínculos</h3>
                  {m === "Clientes" && (
                    <p>
                      Receita recebida ·{" "}
                      {money(
                        related
                          .filter(
                            (x) =>
                              x.m === "Financeiro" &&
                              x.d.Status === "Pago" &&
                              x.d.Tipo === "Receita",
                          )
                          .reduce((a, x) => a + Number(x.d.Valor), 0),
                      )}
                    </p>
                  )}
                  {data.files
                    .filter((f: any) => f.record === current.id)
                    .map((f: any) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          api("?file=" + f.id).then((b) => download(b, f.name))
                        }
                      >
                        {f.name} · {f.at.slice(0, 10)}
                      </button>
                    ))}
                  <div className="grid">{related.map(card)}</div>
                  {data.events
                    .filter((e: any) =>
                      [current, ...related].some((x) => x.id === e.record),
                    )
                    .map((e: any) => (
                      <details key={e.seq}>
                        <summary>
                          {new Date(e.at).toLocaleString("pt-BR")} ·{" "}
                          {e.actor === data.u.email ? "Você" : e.actor} ·{" "}
                          {e.action} · {name(e.record)}
                        </summary>
                        {Object.entries(JSON.parse(e.snapshot)).map(([k, v]) =>
                          v ? (
                            <p key={k}>
                              {k} · {name(String(v))}
                            </p>
                          ) : null,
                        )}
                      </details>
                    ))}
                </>
              )}
            </form>
          </div>
        )}
        {msg && (
          <button className="toast" onClick={() => S("")}>
            {msg} ×
          </button>
        )}
      </article>
    </div>
  );
}

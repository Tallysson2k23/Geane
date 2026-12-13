"use client";
import { useEffect, useState } from "react";
import { readJson } from "../lib/response";
import {
  MessageCircle,
  ArrowUpRight,
  MapPin,
  Search,
  House,
  Wallet,
  Menu,
  ArrowRight,
  SlidersHorizontal,
  BedDouble,
  Ruler,
} from "lucide-react";
import { types, money, type Row } from "../lib/schema";
export function Brand() {
  return (
    <a className="brand" href="/">
      <img
        src="/logo.png"
        width="1649"
        height="954"
        alt="Geane Pinheiro Imóveis — A construção do seu sonho em nossas mãos — CRECI 17867-J"
      />
    </a>
  );
}
const photos = (r: Row) =>
  r.d.Fotos?.split(/\s+/).filter((x) => /^https:\/\//.test(x)) || [];
export default function Site({ page, id }: { page?: string; id?: string }) {
  const [data, set] = useState<Row[]>(),
    [mode, M] = useState("Venda"),
    [city, C] = useState(""),
    [type, T] = useState(""),
    [max, V] = useState(""),
    [beds, B] = useState(""),
    [more, A] = useState(false),
    [menu, N] = useState(false),
    [msg, S] = useState(""),
    [pic, P] = useState(0),
    [kind, K] = useState("Interesse"),
    [busy, W] = useState(false);
  useEffect(() => {
    fetch("/api?public")
      .then(readJson)
      .then((result: Row[]) => {
        set(result);
        if (
          location.search === "?whatsapp" &&
          result.some((r) => r.m === "Configurações" && r.d.WhatsApp)
        )
          K("WhatsApp");
      })
      .catch(() => S("Falha ao consultar imóveis"));
  }, []);
  let list = data?.filter((x) => x.m === "Imóveis"),
    p = list?.find((x) => x.id === id),
    cfg = data?.find((x) => x.m === "Configurações")?.d,
    wa = cfg?.WhatsApp?.replace(/\D/g, ""),
    results = list?.filter(
      ({ d }) =>
        d.Finalidade === mode &&
        (!type || d.Tipo === type) &&
        d.Localização.toLowerCase().includes(city.toLowerCase()) &&
        (!max || +d.Valor <= +max) &&
        +d.Quartos >= +beds,
    );
  const contact = (
    <form
      className="box stack"
      onSubmit={async (e) => {
        e.preventDefault();
        let f = e.currentTarget;
        W(true);
        try {
          const res = await fetch("/api?lead", {
            method: "POST",
            body: JSON.stringify({
              ...Object.fromEntries(new FormData(f)),
              tipo: kind,
              id: p?.id || "",
            }),
          });
          let b = await res.json();
          if (!res.ok) S(b.error);
          else {
            S("Recebemos seu contato. Obrigada!");
            f.reset();
            if (kind === "WhatsApp" && wa)
              location.href =
                "https://wa.me/" +
                wa +
                "?text=" +
                encodeURIComponent(
                  "Olá! Tenho interesse em " +
                    (p?.d.Título || "atendimento imobiliário"),
                );
          }
        } catch {
          S("Erro de conexão");
        } finally {
          W(false);
        }
      }}
    >
      <h2>{p ? "Tenho interesse" : "Fale conosco"}</h2>
      {wa && (
        <button
          className="outline"
          type="button"
          aria-pressed={kind === "WhatsApp"}
          onClick={() => K("WhatsApp")}
        >
          WhatsApp · {cfg?.WhatsApp}
        </button>
      )}
      <input name="nome" placeholder="Nome completo" required minLength={2} />
      <input
        name="telefone"
        placeholder="Telefone com DDD"
        required
        minLength={8}
      />
      <input name="email" type="email" placeholder="E-mail" />
      <select
        aria-label="Atendimento"
        value={kind}
        onChange={(e) => K(e.target.value)}
      >
        <option>Interesse</option>
        <option>Visita</option>
        <option>Contato</option>
        {wa && <option>WhatsApp</option>}
      </select>
      <textarea
        name="mensagem"
        placeholder="Mensagem ou data desejada para visita"
      />
      <label>
        <input required type="checkbox" name="consentimento" /> Autorizo o
        registro dos meus dados para atendimento pela Geane Pinheiro Imóveis.
      </label>
      <button disabled={busy}>
        {busy
          ? "Enviando…"
          : kind === "Visita"
            ? "Solicitar visita"
            : kind === "WhatsApp"
              ? "Continuar no WhatsApp"
              : "Enviar contato"}{" "}
        <ArrowRight size={17} />
      </button>
      <output>{msg}</output>
    </form>
  );
  return (
    <>
      <header>
        <Brand />
        <nav className={menu ? "open" : ""}>
          <a href="/">Início</a>
          <a href="/#imoveis">Imóveis</a>
          <a href="/#sobre">Sobre nós</a>
          <a href="/#servicos">Serviços</a>
          <a href="/contato">Contato</a>
        </nav>
        <a className="btn" href="/acesso">
          Acessar sistema <ArrowUpRight size={17} />
        </a>
        <button aria-label="Menu" className="mobile" onClick={() => N(!menu)}>
          <Menu />
        </button>
      </header>
      {page === "contato" ? (
        <main className="narrow">{contact}</main>
      ) : page === "imoveis" ? (
        p ? (
          <main className="detail">
            <div>
              <a href="/#imoveis">← Voltar aos imóveis</a>
              <h1>{p.d.Título}</h1>
              {photos(p).length > 0 && (
                <>
                  <img src={photos(p)[pic]} alt={p.d.Título} />
                  <div className="row">
                    {photos(p).map((s, i) => (
                      <button key={i} onClick={() => P(i)}>
                        Foto {i + 1}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {p.d.Vídeo?.startsWith("https://") && (
                <video controls src={p.d.Vídeo} />
              )}
              <h2>{money(p.d.Valor)}</h2>
              {Object.entries(p.d)
                .filter(
                  ([k, v]) =>
                    v && !["Título", "Valor", "Fotos", "Vídeo"].includes(k),
                )
                .map(([k, v]) => (
                  <p key={k}>
                    <b>{k}</b> · {v}
                  </p>
                ))}
            </div>
            {contact}
          </main>
        ) : (
          <main>{msg || (data ? "Imóvel indisponível" : "Carregando…")}</main>
        )
      ) : (
        <>
          <section className="hero">
            <div className="eyebrow">
              GEANE PINHEIRO IMÓVEIS · CRECI 17867-J
            </div>
            <h1>
              A construção do
              <br />
              seu sonho <br />
              <i>em nossas mãos.</i>
            </h1>
            <p>
              Encontre imóveis para comprar ou alugar
              <br className="desktop" /> com a Geane Pinheiro Imóveis.
            </p>
          </section>
          <main className="home">
            <div className="finder">
              <div className="tabs">
                {["Venda", "Locação"].map((x, i) => (
                  <button
                    key={x}
                    className={mode === x ? "active" : ""}
                    onClick={() => M(x)}
                  >
                    {i ? "Alugar" : "Comprar"}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  location.hash = "imoveis";
                  document.getElementById("imoveis")?.scrollIntoView();
                }}
              >
                <label>
                  <MapPin />
                  Localização
                  <input
                    placeholder="Cidade ou bairro"
                    value={city}
                    onChange={(e) => C(e.target.value)}
                  />
                </label>
                <label>
                  <House />
                  Tipo de imóvel
                  <select value={type} onChange={(e) => T(e.target.value)}>
                    <option value="">Todos os tipos</option>
                    {types.split("|").map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <Wallet />
                  Valor máximo
                  <input
                    placeholder="Sem limite"
                    type="number"
                    min="0"
                    value={max}
                    onChange={(e) => V(e.target.value)}
                  />
                </label>
                <button
                  className="outline"
                  type="button"
                  aria-label="Mais filtros"
                  onClick={() => A(!more)}
                >
                  <SlidersHorizontal size={20} />
                </button>
                <button>
                  <Search size={20} />
                  Buscar imóveis
                </button>
                {more && (
                  <label>
                    <BedDouble />
                    Quartos
                    <input
                      type="number"
                      min="0"
                      placeholder="Mínimo"
                      value={beds}
                      onChange={(e) => B(e.target.value)}
                    />
                  </label>
                )}
              </form>
            </div>
            <section id="imoveis">
              <div className="eyebrow">PORTFÓLIO</div>
              <h2>Imóveis para {mode === "Venda" ? "comprar" : "alugar"}</h2>
              <div className="grid">
                {results?.map((r) => (
                  <a className="card" key={r.id} href={"/imoveis/" + r.id}>
                    {photos(r)[0] && (
                      <img src={photos(r)[0]} alt={r.d.Título} />
                    )}
                    <div>
                      <small>{r.d.Localização}</small>
                      <h3>{r.d.Título}</h3>
                      <p className="row">
                        <Ruler size={16} />
                        {r.d.Área} m² <BedDouble size={16} />
                        {r.d.Quartos} quartos
                      </p>
                      <strong>{money(r.d.Valor)}</strong>
                    </div>
                  </a>
                ))}
              </div>
              {!results?.length && (
                <p>
                  {msg ||
                    (!data
                      ? "Carregando…"
                      : "Nenhum imóvel disponível nesta seleção. ")}
                  <a href="/contato">
                    <u>Cadastre seu interesse</u> ↗
                  </a>
                </p>
              )}
            </section>
            <section id="sobre">
              <div className="eyebrow">SOBRE NÓS</div>
              <h2>Geane Pinheiro Imóveis</h2>
              <p>
                {cfg?.História ||
                  "Acompanhamos compradores, locatários e proprietários desde o primeiro contato até a conclusão do negócio."}
              </p>
            </section>
            <section id="servicos">
              <h2>Nossos serviços</h2>
              <div className="grid">
                {["Compra e venda", "Locação", "Intermediação imobiliária"].map(
                  (x) => (
                    <a key={x} className="box" href="/contato">
                      {x} ↗
                    </a>
                  ),
                )}
              </div>
            </section>
          </main>
        </>
      )}
      {wa && !page && (
        <a className="btn whatsapp" href="/contato?whatsapp">
          <MessageCircle size={19} /> WhatsApp
        </a>
      )}
      <footer>
        <Brand />
        <div className="contacts">
          <strong>Geane Pinheiro Imóveis · CRECI 17867-J</strong>
          {cfg?.Cidade && <span>{cfg.Cidade}</span>}
          {cfg?.Endereço && <span>{cfg.Endereço}</span>}
          {wa && <a href="/contato?whatsapp">WhatsApp · {cfg?.WhatsApp}</a>}
          {cfg?.Email && <span>{cfg.Email}</span>}
          {cfg?.Instagram && <span>Instagram · {cfg.Instagram}</span>}
          <a href="/contato">Contato ↗</a>
        </div>
        <button
          onClick={async (e) => {
            let b = e.currentTarget;
            await (await import("../lib/firebase")).analytics();
            b.textContent = "Estatísticas ativadas nesta página";
          }}
        >
          Permitir estatísticas
        </button>
      </footer>
    </>
  );
}

import { cloud } from "../../lib/cloud";
import { loginDetails } from "../../lib/access";
import { withStore, upload, downloadFile, history } from "../../lib/store";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { z } from "zod";
import {
  all,
  get,
  log,
  modules,
  allowed,
  catalog,
  save,
  check,
  boss,
  custom,
} from "../../lib/db";
export const dynamic = "force-dynamic";
const json = Response.json.bind(Response);
const app =
  getApps()[0] || initializeApp({ projectId: "geanepinheirodatabase" });
async function verify(req: Request) {
  const token = req.headers.get("authorization")?.slice(7);
  if (!token) return;
  const info = await getAuth(app)
    .verifyIdToken(token)
    .catch(() => null);
  if (!info?.email) return;
  return {
    email: info.email.toLowerCase(),
    uid: info.uid,
    authTime: info.auth_time,
    email_verified: info.email_verified,
  };
}
async function identity(info: {
  email: string;
  uid: string;
  email_verified?: boolean;
}) {
  let email = info.email;
  const role =
    info.uid ===
    (process.env.ADMIN_UID ||
      (await cloud().doc("gp_system/firstAdmin").get()).get("uid"))
      ? "Administrador"
      : info.email_verified
        ? all().find(
            (r) => r.m === "Equipe" && r.d.Email.toLowerCase() === email,
          )?.d.Perfil
        : null;
  if (role) return { email, role, uid: info.uid };
}
function logins(uid: string) {
  return cloud()
    .collection("gp_accounts")
    .doc(encodeURIComponent(uid))
    .collection("logins");
}
export async function GET(req: Request) {
  let url = new URL(req.url);
  if (url.searchParams.has("public"))
    return withStore("public", async () => json(catalog()));
  const info = await verify(req);
  if (!info) return json({ error: "Sessão inválida" }, { status: 403 });
  return withStore(
    url.searchParams.has("file") ? "write" : "read",
    async () => {
      let u = await identity(info);
      if (!u)
        return json(
          {
            error:
              "Acesso restrito. Confira a autorização da conta e a verificação do e-mail.",
          },
          { status: 403 },
        );
      if (url.searchParams.has("account")) {
        const [accesses, events] = await Promise.all([
          logins(info.uid).orderBy("at", "desc").limit(50).get(),
          cloud()
            .collection("gp_events")
            .where("actor", "==", u.email)
            .select("uid", "action", "at", "module", "record")
            .get(),
        ]);
        const visible = new Map(
          all()
            .filter((r) => allowed(u!, r))
            .map((r) => [r.id, r.m]),
        );
        return json(
          {
            session: new Date(info.authTime * 1000).toISOString(),
            accesses: accesses.docs.map((x) => x.data()),
            actions: events.docs
              .filter((x) =>
                x.get("uid")
                  ? x.get("uid") === info.uid
                  : visible.has(x.get("record")),
              )
              .map((x) => ({
                id: x.id,
                at: x.get("at"),
                action: x.get("action"),
                record: x.get("record"),
                module:
                  x.get("module") || visible.get(x.get("record")) || "Registro",
              })),
          },
          { headers: { "Cache-Control": "private, no-store" } },
        );
      }
      let file = url.searchParams.get("file");
      if (file) {
        const f = await downloadFile(file, (r) => allowed(u!, r));
        if (!f) return new Response(null, { status: 403 });
        log(f.r, u, "Download");
        return new Response(f.body, {
          headers: {
            "Content-Disposition":
              "attachment; filename*=UTF-8''" + encodeURIComponent(f.name),
            "Content-Type": "application/octet-stream",
            "Cache-Control": "no-store",
          },
        });
      }
      const rows = all().filter((r) => allowed(u!, r)),
        ids = new Set(rows.map((r) => r.id));
      return json(
        {
          u,
          rows,
          modules: modules(u),
          boss: boss(u),
          custom: custom(),
          ...(await history(ids)),
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    },
  );
}
let hits = 0,
  start = Date.now();
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get("content-length")) > 11500000)
      return new Response(null, { status: 413 });
    if (new URL(req.url).searchParams.has("lead")) {
      if (Date.now() - start > 60000) {
        hits = 0;
        start = Date.now();
      }
      check(++hits <= 60, "Tente novamente em um minuto");
      const b = z
        .object({
          nome: z.string().trim().min(2).max(150),
          telefone: z.string().regex(/^[+() 0-9-]{8,24}$/),
          email: z.union([z.email(), z.literal("")]),
          mensagem: z.string().max(1500),
          id: z.string(),
          tipo: z.enum(["Contato", "Visita", "Interesse", "WhatsApp"]),
          consentimento: z.literal("on"),
        })
        .parse(await req.json());
      await withStore("lead", async () => {
        let p = catalog().find((x) => x.id === b.id && x.m === "Imóveis");
        check(!b.id || p, "Imóvel indisponível");
        let u = { email: "site", role: "Administrador" },
          owner =
            all()
              .find((r) => r.m === "Equipe" && r.d.Perfil === "Atendimento")
              ?.d.Email.toLowerCase() || "site";
        let c = save(u, {
          m: "Clientes",
          owner,
          d: {
            Nome: b.nome,
            Telefone: b.telefone,
            Email: b.email,
            Origem: "Site • " + b.tipo,
            Observações: b.mensagem,
            "Base legal":
              "Consentimento para contato • " + new Date().toISOString(),
          },
        });
        save(u, {
          m: "Negociações",
          owner,
          d: {
            Cliente: c.id,
            Imóvel: b.id,
            Finalidade: p?.d.Finalidade || "Venda",
            Valor: p?.d.Valor || "",
            Observações: b.tipo + " " + b.mensagem,
          },
        });
        if (p)
          save(u, {
            m: "Interesses",
            owner,
            d: {
              Cliente: c.id,
              Imóvel: b.id,
              Finalidade: p.d.Finalidade,
              Tipo: p.d.Tipo,
              Região: p.d.Localização,
            },
          });
      });
      return json({ ok: true });
    }
    const info = await verify(req);
    if (!info) return json({ error: "Sem autorização" }, { status: 403 });
    if (new URL(req.url).searchParams.has("login")) {
      return await withStore("read", async () => {
        if (!(await identity(info)))
          return json(
            {
              error:
                "Acesso restrito. Confira a autorização da conta e a verificação do e-mail.",
            },
            { status: 403 },
          );
        const ref = logins(info.uid).doc(String(info.authTime));
        await cloud().runTransaction(async (tx) => {
          if (!(await tx.get(ref)).exists)
            tx.create(
              ref,
              loginDetails(
                req.headers,
                info.authTime,
                process.env.VERCEL === "1",
              ),
            );
        });
        return json({ ok: true });
      });
    }
    const form = await req.formData();
    return await withStore("write", async () => {
      const u = await identity(info);
      if (!u) return json({ error: "Sem autorização" }, { status: 403 });
      const input = z
        .object({
          id: z.string().optional(),
          updated: z.string().optional(),
          m: z.string(),
          owner: z.string().max(200).optional(),
          d: z.record(z.string(), z.string()),
        })
        .parse(JSON.parse(String(form.get("row"))));
      const file = form.get("file"),
        buf =
          file instanceof File && file.size
            ? Buffer.from(await file.arrayBuffer())
            : null;
      const limit = process.env.VERCEL ? 4 : 8;
      check(
        !buf || buf.length <= limit * 1048576,
        "Limite de " + limit + " MB",
      );

      const r = save(u, input, form.has("remove"));
      if (buf && file instanceof File) {
        check(r.m === "Documentos");
        upload(r.id, file.name, buf);
        log(r, u, "Upload");
      }
      return json(r);
    });
  } catch (e) {
    return json(
      {
        error:
          e instanceof z.ZodError
            ? "Confira os dados informados"
            : e instanceof Error && e.message.startsWith("UNIQUE")
              ? "Código ou e-mail já cadastrado"
              : e instanceof Error && e.message.length < 90
                ? e.message
                : "Não foi possível salvar",
      },
      { status: 400 },
    );
  }
}

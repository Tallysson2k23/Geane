import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { cloud } from "./lib/cloud.ts";
import { createRequire } from "node:module";
let io;
async function setup() {
  if (process.env.ADMIN_UID)
    throw Error("Já existe um administrador configurado em ADMIN_UID.");
  const db = cloud();
  try {
    const ref = db.doc("gp_system/firstAdmin");
    if ((await ref.get()).exists)
      throw Error("O primeiro administrador já foi definido.");
    io = createInterface({ input: stdin, output: stdout });
    const email = (
      await io.question("E-mail do usuário criado no Firebase Authentication: ")
    )
      .trim()
      .toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw Error("E-mail inválido.");
    const uid = (
      await io.question("UID copiado do Firebase (não informe senha): ")
    ).trim();
    if (!uid || uid.length > 128) throw Error("UID inválido.");
    const cli = createRequire(import.meta.url)(process.env.GP_CLI);
    const account = cli
      .getAllAccounts()
      .find((a) => a.user.sub === process.env.GP_ACCOUNT);
    if (!account) throw Error("Sessão da CLI indisponível.");
    const token = await cli.getAccessToken(account.tokens.refresh_token, []);
    const response = await fetch(
      "https://identitytoolkit.googleapis.com/v1/projects/geanepinheirodatabase/accounts:lookup",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ localId: [uid] }),
      },
    );
    if (!response.ok)
      throw Error(
        "Confira a ativação do Authentication e as permissões da CLI. HTTP " +
          response.status,
      );
    const user = (await response.json()).users?.[0];
    if (
      !user ||
      user.localId !== uid ||
      user.email?.toLowerCase() !== email ||
      user.disabled
    )
      throw Error(
        "A conta não corresponde ao e-mail e UID informados ou está desativada.",
      );
    if (
      (
        await io.question(
          "Conceder acesso administrativo a " + email + "? Digite SIM: ",
        )
      ).trim() !== "SIM"
    )
      return;
    await ref.create({ uid, created: new Date().toISOString() });
    console.log(
      "Administrador configurado. Entre em http://127.0.0.1:3000/acesso",
    );
  } finally {
    await db.terminate();
  }
}
try {
  await setup();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  io?.close();
}

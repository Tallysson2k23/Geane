import { Firestore } from "@google-cloud/firestore";
import { OAuth2Client } from "google-auth-library";

import { resolve } from "node:path";
const projectId = "geanepinheirodatabase";
function localAuth() {
  const authClient = new OAuth2Client();
  const cli = process
    .getBuiltinModule("module")
    .createRequire(resolve("package.json"))(process.env.GP_CLI!);
  authClient.refreshHandler = async () => {
    const account = cli
      .getAllAccounts()
      .find((x: any) => x.user.sub === process.env.GP_ACCOUNT);
    if (!account) throw Error("Sessão local do Firebase indisponível");
    const t = await cli.getAccessToken(account.tokens.refresh_token, []);
    return {
      access_token: t.access_token,
      expiry_date: t.expires_at || Date.now() + 3000000,
    };
  };
  return { authClient };
}
export function serverCredentials(raw?: string) {
  if (!raw) throw Error("Configure FIREBASE_SERVICE_ACCOUNT_JSON no servidor.");
  const key = JSON.parse(raw);
  if (
    key?.type !== "service_account" ||
    key.project_id !== projectId ||
    !key.client_email?.endsWith(
      "@geanepinheirodatabase.iam.gserviceaccount.com",
    ) ||
    !key.private_key?.includes("BEGIN PRIVATE KEY")
  )
    throw Error("Conta de serviço incompatível com o projeto.");
  return { client_email: key.client_email, private_key: key.private_key };
}
let db: Firestore;
export function cloud() {
  return (db ??= new Firestore({
    projectId,
    ...(process.env.VERCEL || process.env.FIREBASE_SERVICE_ACCOUNT_JSON
      ? {
          credentials: serverCredentials(
            process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
          ),
        }
      : process.env.GP_CLI && !process.env.GOOGLE_APPLICATION_CREDENTIALS
        ? localAuth()
        : {}),
  }));
}

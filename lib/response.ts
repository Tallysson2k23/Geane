export async function readJson(response: Response) {
  const body = await response.json().catch(() => null);
  if (!body || typeof body !== "object")
    throw Error("O servidor não respondeu como esperado (HTTP " + response.status + "). Tente novamente em instantes.");
  if (!response.ok)
    throw Error(body.error || "Falha no servidor (HTTP " + response.status + ").");
  return body;
}

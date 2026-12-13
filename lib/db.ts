import { current, put } from "./store.ts";
import { bindRecords } from "./records.ts";
export { transaction } from "./store.ts";
export { admin, boss, modules, allowed, check, type User } from "./records.ts";
export const { save, log, custom, get, all } = bindRecords(current, put);
export function catalog() {
  return all()
    .filter(
      (r) =>
        (r.m === "Imóveis" &&
          r.d.Publicado === "Sim" &&
          r.d.Status === "Disponível") ||
        r.m === "Configurações",
    )
    .map(({ id, m, d }) => ({
      id,
      m,
      d: Object.fromEntries(
        (m === "Imóveis"
          ? "Título,Código,Tipo,Finalidade,Valor,Localização,Área,Quartos,Banheiros,Suítes,Vagas,Condomínio,IPTU,Características,Descrição,Fotos,Vídeo"
          : "Nome,WhatsApp,Email,Endereço,Cidade,Instagram,História,Logotipo"
        )
          .split(",")
          .map((k) => [k, d[k]]),
      ),
    }));
}

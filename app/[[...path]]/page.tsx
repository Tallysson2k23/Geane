import Site from "../site";
import Panel from "../panel";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  let [page, id] = (await params).path?.map(decodeURIComponent) || [];
  return page === "gestao" || page === "acesso" ? (
    <Panel page={page} mod={id || "Painel"} />
  ) : (
    <Site page={page} id={id} />
  );
}

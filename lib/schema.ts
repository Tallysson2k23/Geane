export const stages =
  "Novo lead|Primeiro contato|Em atendimento|Cliente qualificado|Busca de imóvel|Visita agendada|Proposta apresentada|Em negociação|Análise de crédito|Aguardando documentação|Contrato em andamento|Negócio fechado|Negociação perdida|Aguardando reativação";
export const types = "Casa|Apartamento|Terreno|Comercial|Cobertura|Chácara";
const contact = "*Telefone,WhatsApp,Email:email,CPF ou CNPJ,Endereço";
export const schemas: Record<string, string> = {
  Clientes:
    "*Nome," +
    contact +
    ",Nascimento:date,Profissão,Renda:number,Orçamento:number,Entrada:number,Região,Preferências,Origem,Perfil:Potencial cliente|Comprador|Locatário|Proprietário|Vendedor|Investidor,Segmento:Não definido|Minha Casa Minha Vida|Popular|Médio padrão|Alto padrão|Luxo|Investimento|Comercial,Potencial:Automático|Alto|Médio|Baixo,Status:Ativo|Inativo,Último atendimento:date,Retorno:date,Base legal,Observações:text",
  Proprietários:
    "*Nome," +
    contact +
    ",Condições:text,Taxa:number,Contrato,Observações:text",
  Empreendimentos: "*Nome,Localização,Descrição:text",
  Imóveis:
    "*Título,*Código,Tipo:" +
    types +
    ",Finalidade:Venda|Locação,*Valor:number,*Localização,Status:Disponível|Reservado|Vendido|Alugado|Indisponível,Publicado:Não|Sim,Proprietário:@Proprietários,Empreendimento:@Empreendimentos,Endereço,Coordenadas,Área:number,Construída:number,Quartos:number,Banheiros:number,Suítes:number,Vagas:number,Condomínio:number,IPTU:number,Comissão:number,Captação:date,Características,Descrição:text,Fotos:text,Vídeo,Documentação:text",
  Interesses:
    "*Cliente:@Clientes,Imóvel:@Imóveis,Finalidade:Venda|Locação,Tipo:" +
    types +
    ",Região,Orçamento:number,Quartos:number,Características",
  Negociações:
    "*Cliente:@Clientes,Imóvel:@Imóveis,Finalidade:Venda|Locação|Captação,Etapa:" +
    stages +
    ",Valor:number,Probabilidade:number,Comissão:number,Divisão,Início:date,Término:date,Proposta:text,Contraproposta,Condições,Documentação,Assinatura,Motivo da perda,Pós-venda,Observações:text",
  Crédito:
    "*Cliente:@Clientes,*Instituição,Abertura:date,Análise:date,Solicitado:number,Aprovado:number,Entrada:number,Status:Pendente|Aprovado|Negado,Pendências,Motivo,Documentos,Prazo:30|60|90|180|365,Reavaliação:date",
  Agenda:
    "*Título,*Data:date,Hora:time,Cliente:@Clientes,Imóvel:@Imóveis,Tipo:Visita|Reunião|Retorno|Crédito|Assinatura|Vencimento|Tarefa,Prioridade:Normal|Alta|Baixa,Status:Pendente|Concluído,Repetição:Nunca|Semanal|Mensal,Observações:text",
  Locações:
    "*Imóvel:@Imóveis,*Cliente:@Clientes,Proprietário:@Proprietários,*Valor:number,*Início:date,*Término:date,Vencimento:date,Status:Ativo|Rescindido|Encerrado,Garantia,Caução:number,Reajuste,Multa:number,Juros:number,Taxa:number,Repasses,Vistoria,Manutenção,Ocorrências:text",
  Financeiro:
    "*Título,Tipo:Receita|Despesa|Terceiros|Repasse,*Valor:number,*Vencimento:date,Status:Pendente|Pago,Pagamento:date,Categoria,Centro de custo,Cliente:@Clientes,Imóvel:@Imóveis,Proprietário:@Proprietários,Negociação:@Negociações,Conciliação,Observações:text",
  Documentos:
    "*Título,Cliente:@Clientes,Proprietário:@Proprietários,Imóvel:@Imóveis,Negociação:@Negociações,Validade:date,Arquivo:file",
  Equipe:
    "*Nome,*Email:email,Perfil:Corretor|Atendimento|Financeiro|Gerente|Administrador,Meta:number",
  Configurações:
    "*Nome,WhatsApp,Email:email,Endereço,Cidade,Instagram,História:text,Logotipo,Reativação:number,Orçamento mínimo:number,Etapas:text",
  Preferências: "Indicadores,Modelos:text",
};
export const fields = (m: string) =>
  schemas[m].split(",").map((s) => {
    const [key, t = "string"] = s.replace(/^\*/, "").split(":");
    return { key, t, required: s.startsWith("*") };
  });
export type Row = {
  id: string;
  m: string;
  owner: string;
  created: string;
  updated: string;
  d: Record<string, string>;
};
export const label = (r: Row) =>
  r.d.Nome || r.d.Título || r.d.Instituição || r.d.Etapa || r.d.Tipo || r.id;
export const money = (n: any) =>
  Number(n || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
export const day = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

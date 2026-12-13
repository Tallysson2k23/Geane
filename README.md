# Geane Pinheiro | Gestão imobiliária

Versão local para homologação. Use Node 24, npm ci, npm run build e npm run start -- -H 127.0.0.1. Em desenvolvimento use npm run dev. A aplicação usa o Cloud Firestore remoto, inclusive em desenvolvimento.

## Primeiro acesso

1. No [Firebase Authentication](https://console.firebase.google.com/project/geanepinheirodatabase/authentication/users), habilite o provedor E-mail/senha, confira os domínios autorizados para recuperação e crie a conta da administradora.
2. Copie o UID do usuário em Authentication. Abra Configurar administrador.cmd na pasta do projeto ou rode npm.cmd run admin. Informe o e-mail e o UID. Após validar a conta no projeto, o comando pede SIM e cria gp_system/firstAdmin uma única vez. Nunca digite a senha no terminal. A conta pode entrar imediatamente. ADMIN_UID tem precedência se configurado.
3. Entre em /acesso. O backend verifica o token do projeto geanepinheirodatabase. Para os demais usuários, provisione contas no Firebase com e-mail verificado e cadastre o mesmo endereço em Equipe. O cadastro interno sozinho não cria a identidade. Use endereços em minúsculas para atribuir responsáveis.
4. Edite a ficha existente em Configurações com história, WhatsApp internacional completo e critérios de reativação. Cadastre imóveis disponíveis com Publicado igual a Sim. Fotos aceitam URLs HTTPS separadas por espaços e Vídeo recebe a URL HTTPS direta. A foto de capa é [ilustrativa](https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1920&q=85).
5. Teste /contato. Os leads ficam com o atendente cadastrado mais recentemente ou com o responsável interno site. Administrador ou gerente deve transferir os registros vinculados individualmente. O botão de estatísticas inicializa Analytics apenas após solicitação.

## Operação e permissões

- Administrador acessa todos os módulos. Gerente acessa operações e arquivos, sem equipe ou configurações. Preferências são individuais.
- Corretor edita sua carteira e consulta imóveis. Atendimento trabalha com clientes, agenda, interesses e imóveis. Ambos consultam todos os imóveis, inclusive campos internos. Revise esse alcance antes de colocar dados pessoais no sistema.
- Financeiro edita lançamentos e locações, consulta clientes, imóveis e proprietários. A API valida a permissão em cada gravação. Algumas ações visíveis na interface podem ser recusadas pelo servidor.
- A comissão é o valor monetário total. Fechar uma venda ou locação gera uma receita pendente quando há comissão. Marque a receita como paga para entrar no resultado de caixa. Valores de terceiros e repasses ficam fora do resultado. Uma locação fechada exige início e término e gera o contrato. Cadastre o aluguel como valor mensal. Para encerrar, edite o contrato. Não há estorno automático.
- Filtros de período usam pagamento, entrada na etapa, data da tarefa ou criação, nessa prioridade. O agrupamento soma registros de todos os módulos que tenham o campo selecionado. PDF usa a impressão do navegador.

## API e dados

GET /api?public devolve apenas imóveis disponíveis publicados e informações institucionais. POST /api?lead recebe JSON com nome, telefone, email, mensagem, id do imóvel ou string vazia, tipo (Contato, Interesse, Visita ou WhatsApp) e consentimento igual a "on".

As demais chamadas exigem Authorization Bearer com ID token Firebase. GET /api retorna registros permitidos, eventos, metadados de arquivos e módulos. POST /api recebe multipart com row em JSON (m e d para criar, acrescente id e updated para editar), file opcional até 8 MB e remove para arquivar. GET /api?file=ID baixa uma versão autorizada. Campos em lib/schema.ts.

O banco padrão do projeto geanepinheirodatabase está na região southamerica-east1. As regras firestore.rules bloqueiam acesso pelo SDK cliente. O servidor valida os tokens e autoriza as operações. A coleção gp_records guarda registros por UUID, gp_events mantém auditoria, gp_files guarda versões com subcoleções parts e gp_system/version coordena gravações concorrentes. Vínculos são validados pelo servidor. SQLite não é usado e a cópia local anterior foi preservada.

A configuração local usa GP_CLI e GP_ACCOUNT em .env.local para aproveitar a sessão autorizada da CLI do Firebase. Essa integração depende do cache npm e da sessão local. Não publique esse arquivo. Para hospedagem, omita essas variáveis e configure Application Default Credentials com uma identidade dedicada ao projeto e acesso de leitura e gravação no Firestore (roles/datastore.user). Não distribua credenciais no navegador.

Execute node --env-file=.env.local backup.mjs para gerar uma cópia local no formato V8 do Node. GP_BACKUP define a pasta. São pares de caminho e dados, incluindo anexos. Proteja esse arquivo. A restauração e o agendamento ainda não foram automatizados.

## Verificação e limites

Execute npm test para testes isolados. Com a aplicação rodando na porta 3000, node --env-file=.env.local http-test.mjs cria um contato temporário no banco real, verifica vínculos e remove os documentos de teste. O marcador de versão permanece. A leitura de listas e gravação de cadastros ainda percorrem coleções amplas, o que aumenta custos e contenção conforme o volume cresce.

Antes da produção, valide login e papéis com contas reais, restrinja campos por perfil, configure HTTPS, criptografia de disco, proteção contra abuso, varredura de anexos, backups externos agendados e retenção. Revise consentimentos e atendimento de direitos dos titulares. Planeje consultas por carteira, paginação no servidor e armazenamento privado de objetos antes de escalar.

Ainda pendentes ou parciais estão portal do cliente, calendário recorrente, automações de cobrança e repasse, distribuição avançada de leads, administração granular, alertas externos, metas, modelos salvos, relatórios especializados, personalização visual e gestão do ciclo de vida dos dados. Não há integração bancária, assinatura digital ou envio automático de mensagens.
 
## Vercel
Use o preset Next.js e a pasta que contém package.json. Configure FIREBASE_SERVICE_ACCOUNT_JSON apenas em Production, como Sensitive, usando o conteúdo completo do JSON de uma conta de serviço dedicada do projeto geanepinheirodatabase com roles/datastore.user. Não salve o arquivo na pasta do projeto. Não copie .env.local nem configure ADMIN_UID na Vercel. O administrador já está em gp_system/firstAdmin. Sem credencial separada os previews não acessam o Firestore. Limite por anexo na Vercel de 4 MB. A API ainda lê históricos completos. Planeje paginação antes de ampliar o volume.

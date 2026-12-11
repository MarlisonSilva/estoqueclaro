# EstoqueClaro

Sistema de Apoio à Decisão (SAD) para gestão de estoque de uma loja de produtos
personalizados: canecas, garrafas e quebra-cabeças sublimados e cadernos.

## Que problema resolve

- **Estoque cego**: insumos ficam em caixas fechadas, sem baixa automática. O gestor só
  descobre a falta na hora de produzir. Aqui, toda produção dá baixa automática e o
  sistema avisa **quando comprar** cada insumo.
- **Custo oculto**: um caderno A5 é capa + miolo + laminação + espiral + tinta, e ainda
  tem perda de produção. A ficha técnica calcula o **custo real** e o preço sugerido.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma (PostgreSQL / Supabase) · Zod · Recharts · Vitest

## Requisitos

- Node.js 20 ou superior (testado com Node 22)
- npm
- Um banco PostgreSQL (o projeto usa o Supabase)

## Como instalar e rodar

```bash
# 1. Instalar dependências (gera o Prisma Client automaticamente)
npm install

# 2. Criar o arquivo de ambiente e preencher DATABASE_URL e DIRECT_URL (ver .env.example)
cp .env.example .env

# 3. Aplicar as migrações no banco
npx prisma migrate deploy

# 4. Popular com os dados da loja (out/2024 até hoje)
npx prisma db seed

# 5. Subir o servidor de desenvolvimento
npm run dev
```

Acesse http://localhost:3000.

> Rodar `npx prisma db seed` de novo **apaga e recria** todos os dados. Em banco remoto o
> seed leva cerca de um minuto (~350 pedidos).

- `DATABASE_URL`: Transaction pooler do Supabase (porta 6543, com `?pgbouncer=true`), usada pelo app.
- `DIRECT_URL`: Session pooler (porta 5432), usada por `migrate`, seed e testes.
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`: URL e chave publishable do projeto (login).
- `AUTH_EMAILS_PERMITIDOS`: e-mails que podem entrar, separados por vírgula. Vazio = ninguém entra.

> **npm 11+**: se aparecer aviso de `allow-scripts` e o Prisma reclamar de engine ausente,
> rode `npm approve-scripts prisma @prisma/client @prisma/engines esbuild` e depois `npm install`.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm test` | Testes unitários das regras + testes de integração dos services (Vitest) |
| `npm run test:watch` | Testes em modo observação |
| `npm run lint` | ESLint |
| `npm run auditar` | Confere se o saldo de cada insumo bate com a soma das movimentações |
| `npx prisma studio` | Navegar no banco pelo navegador |
| `npx prisma db seed` | Recriar os dados da loja |

## Testes

```bash
npm test
```

- `src/lib/regras/*.test.ts`: funções puras de cálculo, sem banco.
- `src/services/*.test.ts`: services com transação, rodando no schema **`teste`** do mesmo
  Postgres (via `DIRECT_URL`), criado e esvaziado a cada execução por `test/setup-banco.ts`.
  O schema `public`, com os dados reais, nunca é tocado.

## Dados de exemplo

O seed reconstrói a loja desde out/2024 a partir de `prisma/dados/historico.json`, extraído da planilha
`docs/controle_financeiro.xlsx` (vendas por mês e produto e compras de insumos; sem maquinário e sem nomes de clientes).
Usa as mesmas regras do sistema (saldo nunca negativo, custo médio ponderado, perda da ficha técnica),
com gerador pseudoaleatório fixo, então sempre gera os mesmos dados.

- Vendas: as da planilha em dobro, espalhadas pelos dias do mês. Mês sem registro = mesmo mês do ano
  anterior ±15%. Cadernos a partir de jan/2026 (primeira compra de wire-o), de 2 a 6 por mês.
  Mês em que um produto não vendeu recebe 1 ou 2 unidades.
- Compras: as da planilha, nas datas e preços dela, mais reposição quando o saldo cai abaixo do gatilho,
  na mesma quantidade e preço da última compra.
  Insumos sem compra na planilha (papelão, sulfite, papel fotográfico, laminação, tinta de impressora) usam custo de referência.
- 16 insumos e 12 produtos: canecas de porcelana, interior colorido, polímero e alumínio (com caixinha
  ou saquinho de presente), garrafa, quebra-cabeça, caderno A5 e universitário (preço da calculadora de produção).
- ~350 pedidos e ~1.400 movimentações.
- Os alertas usam os últimos 30 dias a partir de **hoje**. Se você abrir o sistema dias
  depois do seed sem registrar nada, o consumo médio cai. Rode o seed de novo para
  recomeçar a partir da data atual.

## Telas

| Tela | O que faz |
|---|---|
| **Painel** (`/`) | Valor em estoque, pedidos em produção e insumos que exigem atenção; rosca da saúde do estoque que filtra a lista de riscos (dias até acabar × prazo de entrega × validade); margem real × meta por produto com sugestão; vendas por categoria |
| **Pedidos** (`/pedidos`) | Pendentes por padrão (concluídos e cancelados pelo filtro); registro e fluxo de status com baixa automática, bloqueio por falta e estorno |
| **Insumos** (`/insumos`) | Lista com situação, saldo, custo, valor e data estimada de fim (só para quem precisa de compra); no detalhe: quando acaba, até quando comprar, lotes e validades, consumo mensal com previsão, lançamento de movimentação e histórico |
| **Produtos** (`/produtos`) | Custo, preço, preço para a meta, margem e situação; no detalhe, composição e custos por unidade e previsão de demanda mensal |
| **Financeiro** (`/financeiro`) | Receitas × despesas dos últimos 12 meses; ranking de vendas (receita ou unidades); lucro por produto; recomendações de preço (subir, promoção, reajuste, sem vendas) |

O histórico completo de movimentações (`/movimentacoes`, filtros e paginação) fica acessível pela tela de Insumos.

Documentação técnica completa: [`DOCUMENTACAO_TECNICA.md`](DOCUMENTACAO_TECNICA.md).

## Estrutura de pastas

```
prisma/
  schema.prisma          modelo do banco
  seed.ts                dados da loja reconstruídos de dados/historico.json
scripts/
  auditar-estoque.ts     auditoria saldo × movimentações
test/
  setup-banco.ts         prepara o schema de teste (Postgres, schema "teste")
src/
  app/                   telas (App Router) e server actions (actions.ts de cada tela)
  components/            formulários, tabelas, semáforo e gráficos (graficos/)
  lib/
    db.ts                Prisma Client
    erros.ts             erro de regra de negócio e tradução para mensagens
    formatacao.ts        moeda, números e datas em pt-BR
    regras/              regras de negócio em funções puras + testes
      estoque.ts         saldo, sinal dos movimentos, custo médio ponderado
      custo.ts           custo da ficha técnica, perda, preço sugerido, margem real
      producao.ts        fluxo de status, necessidade de insumos, faltas, estorno
      alertas.ts         consumo médio, dias restantes, ponto de pedido, semáforo
      validade.ts        lotes em estoque e lotes que vencem antes de ser usados (FEFO)
      previsao.ts        série mensal, médias móveis, suavização exponencial, Holt, erros
      financeiro.ts      resumo mensal de receitas e despesas
      vendas.ts          variação anual de vendas e sugestão de preço
    validacao/           schemas Zod dos formulários
  services/              acesso ao banco e transações + testes de integração
```

### Arquitetura

`regras` (cálculo puro, sem banco) → `services` (banco e transações) → `app` (telas e
server actions). As telas nunca calculam nada de negócio. Para adicionar depois uma API
REST, integração com Mercado Pago, área do cliente ou autenticação, basta chamar os
mesmos services: nenhuma regra precisa ser reescrita.

### Login (Supabase Auth)

- Todas as telas exigem login (e-mail e senha). O `src/middleware.ts` redireciona para `/login`
  e **toda server action** chama `exigirUsuario()` antes de qualquer coisa, porque server actions
  são endpoints públicos.
- Só entra quem está logado **e** na lista `AUTH_EMAILS_PERMITIDOS`.
- Crie o usuário no painel: Authentication > Users > Add user (marque "Auto Confirm User") e
  desligue o cadastro aberto em Authentication > Sign In / Providers > "Allow new users to sign up".
- As tabelas têm RLS ligado e nenhuma policy: a Data API do Supabase (chave anon, pública) não
  lê nem grava nada. O app acessa o banco pelo Prisma, como dono das tabelas.

### Deploy na Vercel

1. Suba o repositório no GitHub e importe o projeto na Vercel (framework Next.js, detectado sozinho).
2. Em Settings > Environment Variables, defina as 5 variáveis do `.env` (`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `AUTH_EMAILS_PERMITIDOS`).
3. Aplique as migrações no banco antes do primeiro deploy: `npx prisma migrate deploy`
   (a Vercel só roda o build, não as migrações).
4. Dados sensíveis ficam só no `.env` e nas variáveis da Vercel; o `.env` está no `.gitignore`.

Pontos de atenção: valores monetários usam `Float` (considere `Decimal`). A baixa de saldo
trava a linha do insumo com `SELECT ... FOR UPDATE` (ver `src/services/movimentacoes.ts`).

## Regras de negócio

Dias, meses e horários seguem o fuso `America/Sao_Paulo` (`src/lib/fuso.ts`), qualquer que seja o fuso do servidor.

### Movimentações de estoque
- Tipos: `ENTRADA` (compra), `SAIDA_PRODUCAO`, `PERDA`, `AJUSTE` (inventário) e `ESTORNO`
  (devolve a baixa de um pedido cancelado).
- A quantidade é sempre positiva e o tipo define o sinal. A exceção é `AJUSTE`, que guarda a
  diferença com sinal (ex.: `-12` quando a contagem física achou 12 a menos).
- O saldo do insumo só muda junto com uma movimentação, na mesma transação. **O saldo
  nunca fica negativo.**
- Compras recalculam o custo unitário pelo **custo médio ponderado**:
  `(saldo × custo atual + qtd comprada × custo da compra) ÷ (saldo + qtd comprada)`.

- **Inventário**: no lançamento de `AJUSTE` o gestor informa a quantidade **contada**; o
  sistema grava a diferença para o saldo atual.
- Insumo com histórico ou usado em ficha técnica não é excluído, só **desativado** (o
  histórico e o financeiro continuam corretos). Insumo nunca usado pode ser excluído.
- Saldo e custo não são editáveis no cadastro; só mudam por movimentação.
- A unidade de medida trava depois da primeira movimentação ou do uso em ficha técnica.

### Composição e custos (ficha técnica)
- Quantidade consumida = quantidade × (1 + % de perda).
- Custo real = Σ (quantidade com perda × custo médio atual do insumo) + custo operacional.
  A tela mostra quanto do custo é só perda de produção.
- Preço sugerido = custo ÷ (1 − margem-alvo). Ex.: custo R$ 10 com margem de 40% → R$ 16,67.
- Margem real = (preço praticado − custo) ÷ preço praticado. Se o preço praticado ficar
  vazio, vale o sugerido. Margem real abaixo da meta aparece em vermelho.
- Margem-alvo vai de 0% a 95%. Produto com pedidos não é excluído, só desativado.

### Pedidos
- Fluxo: `Aguardando arte → Em produção → Concluído`. Dá para cancelar nas duas primeiras
  etapas. Concluído e cancelado são finais.
- **Iniciar produção** dá baixa de todos os insumos da ficha, já com a perda
  (qtd por unidade × qtd do pedido × (1 + perda)), gerando uma `SAIDA_PRODUCAO` por insumo.
- Se faltar qualquer insumo, a produção é **bloqueada** e o sistema informa o que falta e
  quanto. Nada é baixado: a transação inteira é desfeita.
- Pedidos aguardando arte já mostram na lista se o saldo atual cobre a produção.
- **Cancelar** um pedido em produção gera `ESTORNO` de tudo que foi baixado, pelo custo médio
  atual. O estorno nunca devolve em dobro.
- Sem preço informado, o pedido usa o preço praticado do produto (ou o sugerido).
- Pedidos concluídos entram no financeiro pela data de conclusão.

### Alertas e ponto de pedido
- Consumo diário = o **maior** entre a previsão do próximo mês ÷ 30 e a média dos últimos 30 dias
  (saídas de produção + perdas − estornos). A previsão usa meses fechados e não vê um pico em curso;
  a média recente vê. Compras e ajustes de inventário não contam como consumo.
- Dias restantes = saldo ÷ consumo diário (sem consumo: não acaba). **Acaba em** = hoje + dias restantes;
  **comprar até** = acaba em − prazo de entrega.
- Ponto de pedido = consumo diário × prazo de entrega + estoque mínimo (o mínimo é o estoque de segurança).
- Situação:
  - ✕ **Esgotado**: saldo zero.
  - 🔴 **Crítico**: saldo abaixo do mínimo **ou** acaba antes de a compra chegar (dias restantes < prazo).
    Mostra quantos dias fica sem material se comprar hoje (prazo − dias restantes).
  - 🟡 **Comprar**: saldo atingiu o ponto de pedido.
  - 🟢 **Ok**.
- Compra sugerida = consumo × (prazo + 30 dias) + mínimo − saldo, arredondada para cima.
- Ordem de urgência: situação, depois menor folga (dias restantes − prazo), depois saldo relativo ao mínimo.
- Painel, lista de insumos e detalhe usam o mesmo cálculo (`regras/alertas.ts`).

### Validade por lote
- Cada compra (`ENTRADA`) pode ter validade. Vazia = não vence.
- Lotes em estoque: o saldo atual é atribuído às compras mais recentes.
- Consumo futuro por **FEFO** (vence antes, sai antes; sem validade por último). Cada lote acaba em
  `hoje + quantidade acumulada até ele ÷ consumo diário`.
- Alerta quando **validade ≤ dia em que o lote acaba + 7 dias** (margem de erro da previsão).
  Ex.: vence dia 14 e acaba dia 12 → alerta. Sem consumo, todo lote com validade é alertado.

### Previsão (período mensal)
- Insumos: consumo mensal de todos os meses **completos** desde o primeiro consumo do insumo. Produtos: unidades pedidas por mês nos últimos 12 meses (sem cancelados).
- Métodos comparados:
  - Média móvel simples, k = 2, 3 e 4: `F(t+1) = [Y(t) + … + Y(t−k+1)] ÷ k`.
  - Média móvel ponderada, k = 2, 3 e 4: pesos 1..k, o mês mais recente pesa k.
  - Suavização exponencial simples: `L(t) = α·Y(t) + (1−α)·L(t−1)`, α de 0,1 a 0,9.
  - Holt (nível + tendência): `L(t) = α·Y(t) + (1−α)(L + T)`, `T(t) = β(L(t) − L) + (1−β)T`, β de 0,1 a 0,5.
    Previsão nunca negativa.
- Erros do 5º mês em diante, iguais para todos (EQM, RQEM, EAM, EPAM). Vence o menor EQM; empate fica com o
  método mais simples. Com menos de 5 meses não há previsão (o sistema avisa e usa a média de 30 dias).
- Sazonalidade (Holt-Winters) ficou de fora: com 2 anos de dados, estimar 12 fatores sazonais (2 observações
  cada) seria instável. A sazonalidade entra nas vendas pela comparação com o mesmo período do ano anterior.

### Painel
- Indicadores: valor em estoque, pedidos em produção e insumos que exigem atenção.
- Saúde do estoque: rosca com os insumos por situação; clicar filtra a lista ao lado.
- Lista de riscos numa escala de dias: barra = dias até acabar, traço = prazo de entrega, losango = validade do lote que vence antes de ser usado. Cores: vencido, esgotado, acaba antes da entrega, vence antes de usar, hora de comprar, normal.
- Vendas por categoria (categoria cadastrada no produto): rosca da receita de 12 meses; clicar mostra os produtos da categoria.
- Produtos acabados não entram na rosca: o sistema não guarda estoque de produto pronto.
- Margem por produto: barra = margem real, traço = meta; situação (sem lucro, abaixo, na meta, acima = meta + 10 pontos) e sugestão.

### Financeiro
- Receitas = valor dos pedidos concluídos, no mês da conclusão.
- Despesas = compras de insumos (movimentações de entrada).
- Visão de caixa simples: não inclui custos fixos.

### Sugestão de preço
- Variação de vendas = unidades dos últimos 3 meses completos ÷ mesmos meses do ano anterior − 1
  (comparar com o ano anterior anula a sazonalidade).
- Regras, nesta ordem (`regras/vendas.ts`, usada no painel e no financeiro):
  1. Margem real abaixo da meta → **subir** para o preço da meta (custo ÷ (1 − meta)). Nunca promoção.
  2. Sem vendas nos últimos 3 meses → **sem vendas** (sinal, sem desconto).
  3. Vendas caindo 10% ou mais → **promoção** com o maior desconto que mantém a meta (5% a 15%);
     sem essa folga, **manter** (o desconto tiraria a margem da meta).
  4. Vendas subindo 15% ou mais → testar **reajuste** de 5%.
  5. Senão, manter (sem histórico do ano anterior, também manter).
- O preço nunca variou no histórico, então não há como medir elasticidade: é uma regra, não uma previsão.

## Andamento

- [x] Fase 1 — setup, schema, seed
- [x] Fase 2 — insumos e movimentações
- [x] Fase 3 — fichas técnicas e custo/preço
- [x] Fase 4 — pedidos com baixa automática e estorno
- [x] Fase 5 — alertas, ponto de pedido e dashboard
- [x] Fase 6 — financeiro, testes finais e README
- [x] Fase 7 — previsão de consumo mensal por média móvel
- [x] Fase 8 — Postgres (Supabase), login com Supabase Auth, RLS e deploy
- [x] Fase 9 — redesenho da interface: hierarquia de cor (tinta, marca, status), menu agrupado com ícones, dashboard com destaque da decisão do dia, gráfico de previsão com seleção de linhas
- [x] Fase 10 — enxugamento: 5 telas (Painel, Pedidos, Insumos, Produtos, Financeiro), validade por lote, estado "Esgotado", previsão por média móvel × suavização exponencial × Holt, sugestão de preço
- [x] Fase 11 — central de decisões: um só cálculo de consumo (previsão × média recente), FEFO, média ponderada, previsão de demanda por produto, situação de margem, sugestões "sem vendas" e "evitar desconto", paginação do histórico, `DOCUMENTACAO_TECNICA.md`
- [x] Fase 12 — painel visual: rosca da saúde do estoque ligada à lista de riscos em dias, vendas por categoria (`Produto.categoria`), ranking e receita × margem no financeiro

## Fora do escopo desta versão

Simulador 3D, integração com Mercado Pago, área do cliente e perfis de acesso (todo usuário permitido tem acesso total).

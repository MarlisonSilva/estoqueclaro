# EstoqueClaro: documentação técnica

Referência técnica do sistema: tecnologias, arquitetura, banco, regras de negócio, fórmulas,
previsões, alertas e fluxos. Tudo aqui existe no código; versões conferidas com `npm ls` e `node -v`.
Base para o documento PDF final.

## 1. O que é

Sistema de Apoio à Decisão (SAD) para o estoque de uma loja de produtos personalizados
(canecas, garrafas e quebra-cabeças sublimados e cadernos). Responde a quatro perguntas do administrador:

1. Qual insumo já faltou, qual vai faltar antes de a compra chegar e qual é hora de comprar?
2. Qual lote vai vencer antes de ser usado?
3. Qual produto vende sem lucro ou abaixo da margem desejada, e a que preço deveria ir?
4. Como estão receitas, despesas e vendas por produto, e onde cabe promoção ou reajuste?

## 2. Tecnologias e versões

### Linguagem e plataforma

| Item | Versão | Papel |
|---|---|---|
| TypeScript | 5.9.3 | Linguagem de todo o código (telas, regras, serviços, seed, testes). |
| Node.js | 22.15.0 (mínimo 20) | Executa servidor, scripts e testes. |
| npm | — | Pacotes e scripts. |

### Aplicação web

| Item | Versão | Papel |
|---|---|---|
| Next.js (App Router) | 15.5.28 | Framework React com renderização no servidor. Cada pasta de `src/app` é uma tela; `actions.ts` são *server actions*. Todas as telas são `force-dynamic` (dados sempre atuais). |
| React / React DOM | 19.1.0 | Interface. Telas são *Server Components* (consultam os services direto); formulários e gráficos Recharts são *Client Components*. |
| Tailwind CSS (+ @tailwindcss/postcss) | 4.3.3 | Estilo por classes; peças reutilizadas (`.cartao`, `.tabela`, `.btn-primario`, `.secao`) em `src/app/globals.css`. |
| Recharts | 2.15.4 | Gráficos SVG: roscas (saúde do estoque, vendas por categoria), receitas × despesas, receita × margem, série mensal com previsão. Já instalada: nenhuma biblioteca nova. Barras de dias e de margem são HTML, porque cada linha leva texto e link. |
| next/font | — | Fontes servidas pelo próprio app. |

Os gráficos "dias até acabar × prazo" e "margem × meta" são HTML/CSS (gráfico de bala): cada linha leva
texto e ação (registrar compra, sugestão de preço), o que um SVG não comporta bem.

### Dados

| Item | Versão | Papel |
|---|---|---|
| PostgreSQL (Supabase) | gerenciado | Banco relacional. |
| Prisma ORM (`prisma`, `@prisma/client`) | 6.19.3 | Acesso tipado, migrações (`prisma/migrations`), seed. Consultas agregadas por mês usam `$queryRaw` (SQL parametrizado). |
| Supavisor (pooler) | — | `DATABASE_URL` (6543, modo transação) para o app; `DIRECT_URL` (5432) para migração, seed e testes. |
| Row Level Security | — | Ligado em todas as tabelas, sem policy: a Data API pública do Supabase não lê nem grava nada. |

### Autenticação e validação

| Item | Versão | Papel |
|---|---|---|
| Supabase Auth | — | Login por e-mail e senha. |
| @supabase/ssr / @supabase/supabase-js | 0.12.7 / 2.119.2 | Sessão em cookie, lida no servidor. |
| Middleware do Next.js | — | Redireciona para `/login` quem não está logado. |
| `exigirUsuario()` + `AUTH_EMAILS_PERMITIDOS` | — | Toda server action confere o usuário e a lista de e-mails permitidos. |
| Zod | 3.25.76 | Valida todo formulário no servidor (números em formato brasileiro, datas, faixas). |

### Qualidade e ferramentas

| Item | Versão | Papel |
|---|---|---|
| Vitest | 3.2.7 | Testes das regras puras e de integração dos services (schema `teste` do Postgres). |
| ESLint + eslint-config-next | 9.39.5 / 15.5.28 | Padrões de código e regras do React/Next. |
| tsx | 4.23.15 | Executa TypeScript direto: seed e `npm run auditar`. |
| Vercel | — | Hospedagem do Next.js. Migrações rodam à parte (`npx prisma migrate deploy`). |
| GitHub | — | Versionamento e pull requests. |
| GitGuardian | — | Checagem de segredos nos PRs. |

## 3. Arquitetura

```
src/lib/regras   cálculo puro, sem banco, testado     (alertas, previsão, custo, vendas, validade...)
      ↓
src/services     banco e transações                     (Prisma, uma consulta agregada por tela quando possível)
      ↓
src/app          telas (Server Components) e server actions
```

- As telas não calculam regra de negócio. Cada critério tem **uma** implementação:
  "quando acaba" e "quanto comprar" em `regras/alertas.ts`; situação de margem em `regras/custo.ts`;
  sugestão de preço em `regras/vendas.ts`; método de previsão em `regras/previsao.ts`.
- Painel, lista de insumos e detalhe do insumo usam o mesmo `analisarEstoque()`; painel e financeiro
  usam o mesmo `desempenhoProdutos()`.

### Pastas

```
prisma/          schema.prisma, migrations/, seed.ts (operação desde out/2024 a partir de dados/historico.json, extraído da planilha da loja)
scripts/         auditar-estoque.ts (saldo × soma das movimentações)
test/            setup-banco.ts (prepara o schema "teste"), url-teste.ts
src/app/         /, /pedidos, /insumos, /insumos/[id], /insumos/novo, /movimentacoes,
                 /produtos, /produtos/[id], /financeiro, /login
src/components/  formulários, Modal (+ ModalNovo*), FiltroAutoEnvio, tabelas, Semaforo, SugestaoPreco, graficos/
src/lib/         db, auth, fuso, formatacao, erros, regras/, validacao/, supabase/
src/services/    alertas, previsao, financeiro, insumos, movimentacoes, pedidos, produtos
```

### Componentes principais

| Componente | Uso |
|---|---|
| `PainelEstoque` | Painel: rosca dos insumos por situação (Normal, Compra recomendada, Crítico, Esgotado) + lista de riscos em barras na escala de dias (barra = dias até acabar, traço = prazo de entrega, losango = validade do lote em risco). Clicar numa fatia, na legenda ou em "Lote vence antes de usar" filtra a lista; clicar numa linha abre o insumo. As linhas vêm de `regras/painel.ts`. |
| `VendasCategorias` | Painel: rosca da receita de 12 meses por categoria de produto, legenda com unidades e %; clicar numa categoria mostra os produtos dela em barras. |
| `DesempenhoProdutos` | Financeiro: uma tabela por produto com unidades, receita em barra, lucro estimado (receita × margem real) em barra colorida pela situação da margem e tendência anual; ordena por receita, lucro ou unidades. |
| `GraficoMargens` | Painel: um produto por linha; barra = margem real, traço = meta; situação e sugestão. Exporta `ESTILO_MARGEM`, usado em Produtos e no Financeiro. |
| `GraficoPrevisao` | Detalhe de insumo e de produto: série real, ajuste do método e previsão tracejada. |
| `GraficoGanhosGastos` | Financeiro: receitas e despesas em linhas e o resultado do mês em barras, num eixo só; dica com os três valores por mês. |
| `SugestaoPreco` | Sugestão de preço em uma linha (painel e financeiro). |
| `Semaforo` | Selo de situação do insumo (ícone + rótulo, nunca só cor). |
| `FormMovimentacao` | Lança entrada (com custo e validade do lote), saída manual, perda e ajuste por contagem. Estorno só nasce do cancelamento de pedido. |
| `TabelaMovimentacoes` | Histórico com data, tipo (selo com cor + rótulo), quantidade, custo total e unitário, motivo, pedido e validade. |
| `Modal` | Cadastro em modal (`<dialog>` nativo): botão no topo da tela, Esc/fundo/× fecham, conteúdo remonta a cada abertura. Usado por novo produto, insumo, pedido e movimentação. |
| `FiltroAutoEnvio` | Formulário de filtro GET que envia ao trocar um select ou data; busca envia com Enter. |

## 4. Banco de dados

Migrações: `20261122000000_inicial`, `20261122120000_habilitar_rls`, `20261210000000_validade_lote`, `20261210000000_categoria_produto`.
A fase 12 só adicionou `Produto.categoria` (texto, default "Sem categoria"): nenhum dado é reescrito.

| Tabela | Campos principais | Observações |
|---|---|---|
| `Insumo` | nome (único), categoria, unidade, quantidadeEstoque, estoqueMinimo, custoUnitario, prazoEntregaDias, ativo | Saldo e custo médio só mudam com uma movimentação, na mesma transação. |
| `Movimentacao` | insumoId, tipo, quantidade, custoUnitario, custoTotal, motivo, data, validade, pedidoId | Tipos: ENTRADA, SAIDA_PRODUCAO, PERDA, AJUSTE, ESTORNO. Quantidade positiva, exceto AJUSTE (delta com sinal). `validade` só em ENTRADA. Índices (insumoId, data) e (pedidoId). |
| `Produto` | nome (único), categoria, custoOperacional, margemAlvo, precoVenda (nulo = sugerido), ativo | |
| `FichaItem` | produtoId, insumoId, quantidade por unidade, perdaPercentual | Único por (produto, insumo). Cascata ao excluir produto. |
| `Pedido` | cliente, produtoId, quantidade, precoUnitario, status, criadoEm, concluidoEm | Status: AGUARDANDO_ARTE, EM_PRODUCAO, CONCLUIDO, CANCELADO. Índice em status. |

Relações: Insumo 1—N Movimentacao; Produto 1—N FichaItem N—1 Insumo; Produto 1—N Pedido;
Pedido 1—N Movimentacao (baixas e estornos do pedido).

Enums são `String` validados por Zod/TypeScript. Valores monetários são `Float`, arredondados a centavos
nas regras.

## 5. Regras de negócio e fórmulas

Datas e meses seguem o fuso `America/Sao_Paulo` (`src/lib/fuso.ts`), inclusive nas agregações SQL
(`AT TIME ZONE`).

### Movimentações

- Saldo nunca fica negativo (`aplicarMovimento` recusa).
- Custo médio ponderado a cada compra: `(saldo × custo atual + qtd × custo da compra) ÷ (saldo + qtd)`.
- Inventário: o gestor informa a quantidade contada; grava-se a diferença como AJUSTE.
- `SELECT ... FOR UPDATE` trava o insumo durante a baixa: duas baixas simultâneas não leem o mesmo saldo.

### Composição e custos (ficha técnica)

- Quantidade com perda = quantidade × (1 + perda).
- Custo por unidade = Σ (quantidade com perda × custo médio do insumo) + custo operacional.
  Cada componente entra uma vez: insumos (já com perda) + operacional.
- **Preço para a meta = custo ÷ (1 − margem desejada)** (margem sobre o preço, não markup sobre o custo).
  Ex.: custo R$ 26,31, margem 45% → R$ 47,84. (Markup de 45% daria R$ 38,15, margem real de só 31%.)
- Margem real = (preço − custo) ÷ preço.
- Situação da margem (`situacaoMargem`): **sem lucro** (≤ 0), **abaixo da meta** (< meta − 0,5 ponto),
  **na meta**, **acima da meta** (≥ meta + 10 pontos).

### Pedidos e produção

```
AGUARDANDO_ARTE ──► EM_PRODUCAO ──► CONCLUIDO
       │                 │
       └──► CANCELADO ◄──┘
```

- **Iniciar produção** (AGUARDANDO_ARTE → EM_PRODUCAO): uma SAIDA_PRODUCAO por insumo da ficha,
  `qtd por unidade × qtd do pedido × (1 + perda)`. Se faltar algum insumo, nada é baixado e a mensagem
  lista o que falta e quanto. Produto sem ficha não entra em produção.
- **Concluir** não movimenta estoque (a baixa já aconteceu): não há baixa em dobro.
- **Cancelar em produção** gera ESTORNO de `saídas − estornos já feitos` por insumo: chamar duas vezes
  não devolve em dobro. Cancelar antes da produção não movimenta nada.
- Tudo numa transação com o pedido travado (`FOR UPDATE`).
- A lista de pedidos abre com os pendentes e mostra, para os que aguardam arte, os insumos que faltariam.

### Alertas de estoque

- Consumo diário = **maior** entre previsão do próximo mês ÷ 30 e média dos últimos 30 dias
  (saída de produção + perda − estorno). A previsão usa meses fechados e não vê um pico em curso;
  a média recente vê. Errar para cima custa estoque; para baixo, para a produção.
- Dias restantes = saldo ÷ consumo. **Acaba em** = hoje + dias. **Comprar até** = acaba em − prazo.
- Ponto de pedido = consumo × prazo + estoque mínimo (estoque de segurança definido pelo administrador).
- Situações:
  - **Esgotado**: saldo ≤ 0.
  - **Crítico**: saldo < mínimo, ou dias restantes < prazo. Dias sem material = prazo − dias restantes.
  - **Comprar**: saldo ≤ ponto de pedido.
  - **Ok**.
- Compra sugerida = ⌈consumo × (prazo + 30) + mínimo − saldo⌉.
- Ordem: situação, menor folga (dias − prazo), saldo relativo ao mínimo.

### Validade por lote

- Cada ENTRADA é um lote, com validade opcional.
- Lotes em estoque: o saldo atual é atribuído às compras mais recentes.
- Consumo futuro por **FEFO** (vence antes, sai antes; sem validade por último).
- Lote acaba em `hoje + quantidade acumulada até ele ÷ consumo diário`.
- **Alerta quando validade ≤ dia em que o lote acaba + 7 dias.** Ex.: vence 14/12, acaba 12/12 → alerta.
  Sem consumo, todo lote com validade é alertado; lote vencido é marcado.

### Previsão

Série mensal de meses completos (o mês corrente fica de fora), agregada no banco:

- Insumo: consumo líquido (saída + perda − estorno), nunca negativo. Histórico inteiro, a partir do primeiro mês com consumo do insumo: o consumo da loja é estável e ruidoso, e com série longa a suavização exponencial de α baixo (média longa) vence as médias curtas.
- Produto: unidades pedidas (data do pedido, sem cancelados), últimos 12 meses. É a demanda; não há estoque de produto
  acabado (a loja produz sob encomenda), então não há "esgotamento" de produto.

| Método | Fórmula | Parâmetros |
|---|---|---|
| Média móvel simples | `F(t+1) = [Y(t) + … + Y(t−k+1)] ÷ k` | k = 2, 3, 4 |
| Média móvel ponderada | `F(t+1) = Σ i·Y(t−k+i) ÷ Σ i`, i = 1..k | k = 2, 3, 4 |
| Suavização exponencial simples | `L(t) = α·Y(t) + (1−α)·L(t−1)` | α = 0,1 … 0,9 |
| Holt (nível + tendência) | `L(t) = α·Y(t) + (1−α)(L + T)`, `T(t) = β(L(t) − L) + (1−β)T`, `F(t+h) = L + h·T ≥ 0` | α = 0,1 … 0,9; β = 0,1 … 0,5 |

- Erros medidos do 5º mês em diante, no mesmo intervalo para todos: EQM, RQEM (√EQM), EAM, EPAM
  (ignora meses com zero). Vence o menor EQM; empate fica com o mais simples (ordem da tabela).
- Menos de 5 meses: sem previsão; a tela avisa e o alerta usa a média de 30 dias.
- A tela mostra o método vencedor, o erro médio (±RQEM) e a tabela de comparação.
- Sazonalidade (Holt-Winters) não foi implementada: com 2 anos, 12 fatores teriam 2 observações cada.

### Financeiro e recomendações comerciais

- Receitas = pedidos concluídos, no mês da conclusão. Despesas = compras de insumos. Resultado = diferença.
  Visão de caixa simples, sem custos fixos.
- Por produto (12 meses): unidades, receita, margem real e variação = unidades dos últimos 3 meses
  completos ÷ mesmos meses do ano anterior − 1 (anula a sazonalidade). Sem base no ano anterior: "—".
- Sugestão (`sugestaoPreco`), nesta ordem:
  1. Margem abaixo da meta → **subir** para o preço da meta. Nunca promoção para margem baixa.
     Com vendas em alta, o motivo diz isso.
  2. Nenhuma venda nos últimos 3 meses → **sem vendas** (sinal; desconto não é sugerido sem dado que o justifique).
  3. Vendas caindo ≥ 10% → **promoção** com o maior desconto que mantém a meta, de 5% a 15%;
     sem essa folga → **manter** ("um desconto tiraria a margem da meta").
  4. Vendas subindo ≥ 15% → **reajuste**: testar +5%.
  5. Senão, **manter** (sem histórico do ano anterior, também manter).
- O preço nunca variou no histórico: não há como medir elasticidade. É regra, não previsão de vendas.

## 6. Telas

| Tela | Conteúdo |
|---|---|
| Painel `/` | Faixa com 3 indicadores (valor em estoque, em produção, insumos que exigem atenção); saúde do estoque (rosca) ligada à lista de riscos em dias (esgotamento e validade); margem × meta com sugestão; vendas por categoria. |
| Pedidos `/pedidos` | Resumo (aguardando arte, em produção, sem insumo para produzir); filtros por status em chips com contagem (pendentes por padrão), produto e cliente; novo pedido em modal; ações de status; faltas de insumo. |
| Insumos `/insumos` | Resumo (valor em estoque, ativos, exigem atenção); chips de categoria, busca, inativos; saldo e mínimo, barra de duração em dias (prazo de entrega e validade marcados), custo e valor; novo insumo em modal. |
| Insumo `/insumos/[id]` | Saldo, acaba em, comprar até, custo médio; lotes e validades; consumo mensal e previsão; lançamento; últimas movimentações com atalhos por tipo; dados do insumo. |
| Movimentações `/movimentacoes` | Resumo de 30 dias (compras, usado na produção, perdas); chips por tipo com contagem; filtros por insumo e período; nova movimentação em modal (`?nova=1` abre direto); 50 por página. |
| Produtos `/produtos` | Resumo (ativos, margem média, abaixo da meta); chips de categoria, inativos; custo, preço, barra de margem × meta com situação, preço para a meta; novo produto em modal. |
| Produto `/produtos/[id]` | Custo, preço, margem, preço para a meta; composição e custos por unidade; demanda mensal com previsão. |
| Financeiro `/financeiro` | Resumo de 12 meses (receitas, despesas, resultado e % da receita); entrou × saiu mês a mês com mês atual, melhor e pior mês; desempenho por produto numa tabela; recomendações de preço que pedem ação. |

## 7. Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Dependências (gera o Prisma Client). |
| `npx prisma migrate deploy` | Aplica as migrações. |
| `npx prisma db seed` | **Apaga e recria** os dados da loja a partir de `prisma/dados/historico.json`. |
| `npm run dev` | Servidor de desenvolvimento (http://localhost:3000). |
| `npm run build` / `npm start` | Build e servidor de produção. |
| `npm test` | Todos os testes (regras + services no schema `teste`). Em máquina com pouca memória: `npx vitest run --no-file-parallelism`. |
| `npm run lint` | ESLint. |
| `npx tsc --noEmit` | Checagem de tipos. |
| `npm run auditar` | Confere saldo × soma das movimentações. |

Testes: `src/lib/regras/*.test.ts` (puros) e `src/services/*.test.ts` (integração: movimentações,
pedidos com baixa/bloqueio/estorno, consistência saldo × histórico, agregação mensal com fuso).

## 8. Alterações estruturais da fase 11

- **Um só cálculo de consumo**: o alerta passou a usar a previsão (ou a média recente, se maior). Antes, o
  painel usava a média de 30 dias e o detalhe do insumo outra data e outra compra sugerida
  (`quantidadeCompra`, `dataQueAcaba`), que foram removidas.
- **Agregação no banco**: `seriesDeConsumo` e `seriesDeDemanda` somam por mês em SQL, no fuso da loja,
  em vez de trazer milhares de movimentações.
- **FEFO** no consumo futuro dos lotes (antes, FIFO).
- **Média móvel ponderada** entre os métodos de previsão.
- **Previsão de demanda por produto** na página do produto.
- **Situação de margem** em quatro níveis e sugestões "sem vendas" e "manter: desconto tiraria a margem".
- **`desempenhoProdutos`** compartilhado por painel e financeiro.
- **Paginação** do histórico de movimentações.
- "Ficha técnica" renomeada para **"Composição e custos"** na tela (o termo técnico segue no código e nesta documentação).
- Pedidos: as faltas dos pedidos aguardando arte saem de uma consulta só (antes, uma por pedido).

## 9. Limitações conhecidas e melhorias futuras

- **Compras em trânsito não existem**: uma compra só entra no sistema quando chega (ENTRADA). O alerta não
  sabe de pedido de compra já feito ao fornecedor. Melhoria: registro de compra pendente com data prevista.
- **Pedidos aguardando arte não reservam estoque**: a lista mostra a falta, mas o alerta não desconta a
  necessidade desses pedidos do saldo.
- **Lote estimado**: a baixa não grava de qual lote saiu; os lotes em estoque são estimados (compras mais
  recentes) e o consumo futuro supõe FEFO. Melhoria: escolher o lote na baixa.
- **Sem estoque de produto acabado**: a previsão de produto é de demanda, não de esgotamento.
- **Sazonalidade** só nas vendas (comparação anual); a previsão de consumo não modela sazonalidade.
- **Sugestão de preço por regra**: sem variação de preço no histórico, não há elasticidade estimada.
- **Financeiro de caixa simples**: sem custos fixos, impostos ou taxas.
- **Valores em `Float`**: considerar `Decimal` para dinheiro.
- **Acesso único**: todo usuário permitido tem acesso total (sem perfis).
- **Interface**: validada por tipos, lint e testes de regra/serviço; não há testes automatizados de tela.

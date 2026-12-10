# EstoqueClaro: tecnologias e ferramentas

Referência técnica de tudo que o sistema usa e por quê. Base para o documento PDF final.

## Linguagem e plataforma

| Item | Versão | Papel |
|---|---|---|
| TypeScript | 5 | Linguagem de todo o código (telas, regras, serviços, seed, testes). Tipagem estática pega erros antes de rodar. |
| Node.js | 20+ (testado com 22) | Ambiente que executa o servidor, os scripts e os testes. |
| npm | 10/11 | Gerenciador de pacotes e scripts (`npm run dev`, `npm test`...). |

## Aplicação web

| Item | Versão | Papel |
|---|---|---|
| Next.js (App Router) | 15.5 | Framework React com renderização no servidor. Cada pasta em `src/app` é uma tela; `actions.ts` são *server actions* (funções do servidor chamadas pelos formulários). |
| React | 19.1 | Biblioteca de interface. A maioria das telas é *Server Component* (consulta o banco direto); formulários e gráficos são *Client Components*. |
| Tailwind CSS | 4 | Estilo por classes utilitárias; peças reutilizadas (`.cartao`, `.tabela`, `.btn-primario`) ficam em `src/app/globals.css`. |
| Recharts | 2.15 | Gráficos SVG: receitas × despesas, margem por produto, consumo mensal com previsão. |
| next/font (Figtree, Geist Mono) | — | Fontes servidas pelo próprio app, sem chamada externa no navegador. |

O gráfico "quando cada insumo acaba" é HTML/CSS puro (gráfico de bala), porque cada linha leva texto e botão de ação.

## Dados

| Item | Versão | Papel |
|---|---|---|
| PostgreSQL (Supabase) | 15+ | Banco relacional. Tabelas: `Insumo`, `Movimentacao`, `Produto`, `FichaItem`, `Pedido`. |
| Prisma ORM | 6.19 | Acesso tipado ao banco, migrações (`prisma/migrations`) e seed. `SELECT ... FOR UPDATE` trava o insumo durante a baixa de estoque, evitando corrida entre duas baixas. |
| Supavisor (pooler do Supabase) | — | `DATABASE_URL` (porta 6543, modo transação) para o app; `DIRECT_URL` (porta 5432) para migração, seed e testes. |
| Row Level Security (RLS) | — | Ligado em todas as tabelas, sem policy: a API pública do Supabase não lê nem grava nada. Só o app, via Prisma, acessa os dados. |

## Autenticação e segurança

| Item | Versão | Papel |
|---|---|---|
| Supabase Auth | — | Login por e-mail e senha. |
| @supabase/ssr, @supabase/supabase-js | 0.12 / 2.119 | Sessão em cookie, lida no servidor. |
| Middleware do Next.js | — | Redireciona para `/login` quem não está logado. |
| `exigirUsuario()` | — | Chamado no início de toda server action (server actions são endpoints públicos). |
| `AUTH_EMAILS_PERMITIDOS` | — | Lista de e-mails autorizados; vazio = ninguém entra. |

## Validação

| Item | Versão | Papel |
|---|---|---|
| Zod | 3.25 | Valida todo formulário no servidor (números em formato brasileiro, datas, faixas). Erros voltam por campo. |

## Qualidade

| Item | Versão | Papel |
|---|---|---|
| Vitest | 3.2 | Testes unitários das regras puras (`src/lib/regras/*.test.ts`) e de integração dos serviços, num schema `teste` separado do Postgres. |
| ESLint (eslint-config-next) | 9 | Padrões de código e regras do React/Next. |
| tsx | 4 | Executa TypeScript direto: seed (`prisma/seed.ts`) e auditoria (`npm run auditar`). |

## Hospedagem

| Item | Papel |
|---|---|
| Vercel | Deploy do Next.js; variáveis de ambiente configuradas no painel. Migrações rodam à parte (`npx prisma migrate deploy`). |
| GitHub | Versionamento do código. |

## Arquitetura

```
regras (cálculo puro, sem banco, testado)  →  services (banco e transações)  →  app (telas e server actions)
```

As telas não calculam nada de negócio. Uma API REST ou um app móvel futuro chamariam os mesmos services.

## Métodos quantitativos (apoio à decisão)

| Método | Onde | Uso |
|---|---|---|
| Custo médio ponderado | `regras/estoque.ts` | Custo do insumo recalculado a cada compra. |
| Ponto de pedido | `regras/alertas.ts` | Consumo diário × prazo de entrega + estoque mínimo. |
| Consumo médio móvel de 30 dias | `regras/alertas.ts` | Dias até acabar e situação (acabou, crítico, comprar, ok). |
| FIFO por lote | `regras/validade.ts` | Saber quais lotes estão em estoque e se vencem antes de acabar (margem de 7 dias). |
| Média móvel simples (k = 2, 3, 4) | `regras/previsao.ts` | Previsão de consumo mensal. |
| Suavização exponencial simples | `regras/previsao.ts` | Previsão que pesa mais os meses recentes (α escolhido por menor erro). |
| Holt (suavização com tendência) | `regras/previsao.ts` | Previsão que segue tendência de alta ou queda (α e β por menor erro). |
| EQM, RQEM, EAM, EPAM | `regras/previsao.ts` | Comparação dos métodos nos mesmos meses; vence o menor EQM. |
| Estoque de segurança z × RQEM (z = 1,645) | `regras/previsao.ts` | ~95% de nível de serviço na compra sugerida. |
| Markup sobre margem | `regras/custo.ts` | Preço = custo ÷ (1 − margem-alvo). |
| Variação anual de vendas | `regras/vendas.ts` | Últimos 3 meses × mesmos meses do ano anterior, base das sugestões de promoção e reajuste. |

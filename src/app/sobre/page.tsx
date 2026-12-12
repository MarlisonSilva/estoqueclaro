const PASSOS = [
  { titulo: "Painel", texto: "Veja de relance a saúde do estoque, o que está acabando e o que comprar. O semáforo mostra quais insumos exigem ação." },
  { titulo: "Insumos", texto: "Cadastre os materiais (canecas, tintas, papéis…) e acompanhe quantidade, validade e previsão de falta. Registre entradas e perdas na movimentação." },
  { titulo: "Produtos", texto: "Monte a ficha técnica de cada produto: os insumos usados e a perda de produção. O sistema calcula custo real, margem e preço sugerido." },
  { titulo: "Pedidos", texto: "Lance o pedido do cliente. Ao produzir, os insumos são baixados automaticamente; se faltar algo, o sistema avisa o que falta." },
  { titulo: "Financeiro", texto: "Compare o que entrou e o que saiu mês a mês e veja quais produtos dão mais lucro e quais merecem ajuste de preço." },
];

const EQUIPE = [
  { nome: "Juan Vitório", email: "juanvitorioclash@gmail.com" },
  { nome: "Marlison", email: "marlisonsoaresjp@gmail.com" },
];

export default function SobrePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="rounded-xl bg-tinta px-6 py-10 text-white">
        <h1 className="text-3xl font-bold tracking-tight">EstoqueClaro</h1>
        <p className="mt-3 max-w-2xl text-slate-200">
          Sistema de apoio à decisão para a gestão de estoque de uma loja de produtos personalizados. Ele dá baixa
          automática nos insumos a cada produção, avisa <strong>quando comprar</strong> e calcula o{" "}
          <strong>custo real</strong> de cada produto.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="secao">Como usar</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="cartao">
              <span className="text-xs font-semibold text-marca">Passo {i + 1}</span>
              <h3 className="font-semibold text-tinta">{p.titulo}</h3>
              <p className="mt-1 text-sm text-slate-600">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="secao">Equipe de desenvolvimento</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {EQUIPE.map((m) => (
            <li key={m.email} className="cartao">
              <p className="font-semibold text-tinta">{m.nome}</p>
              <a className="link-acao break-all" href={`mailto:${m.email}`}>
                {m.email}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

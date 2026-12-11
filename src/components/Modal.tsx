"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * Botão que abre um modal (<dialog> nativo: Esc fecha, foco fica preso dentro).
 * Clique no fundo ou no × também fecha. O conteúdo remonta a cada abertura, para não reaproveitar erros da tentativa anterior.
 */
export function Modal({
  botao,
  titulo,
  descricao,
  abertoAoCarregar,
  children,
}: {
  botao: string;
  titulo: string;
  descricao?: string;
  /** Abre já ao carregar a página (atalhos como ?nova=1). */
  abertoAoCarregar?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [chave, setChave] = useState(0);

  const abrir = () => {
    setChave((c) => c + 1);
    ref.current?.showModal();
  };
  const fechar = () => ref.current?.close();

  useEffect(() => {
    if (abertoAoCarregar && !ref.current?.open) ref.current?.showModal();
  }, [abertoAoCarregar]);

  return (
    <>
      <button type="button" onClick={abrir} className="btn-primario">
        {botao}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={id}
        onClick={(e) => e.target === e.currentTarget && fechar()}
        className="m-auto max-h-[calc(100vh-2rem)] w-[min(40rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-tinta/40"
      >
        <div className="p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 id={id} className="secao text-lg">{titulo}</h2>
              {descricao && <p className="text-sm text-slate-500">{descricao}</p>}
            </div>
            <button type="button" onClick={fechar} aria-label="Fechar" className="rounded p-1 text-xl leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-600">
              ×
            </button>
          </div>
          <div key={chave}>{children}</div>
        </div>
      </dialog>
    </>
  );
}

"use client";

import { criarInsumoAction } from "@/app/insumos/actions";
import { FormInsumo } from "./FormInsumo";
import { Modal } from "./Modal";

/** Ao criar, a action redireciona para a página do insumo. */
export function ModalNovoInsumo({ categorias }: { categorias: string[] }) {
  return (
    <Modal botao="+ Novo insumo" titulo="Novo insumo" descricao="Saldo e custo iniciais entram como a primeira movimentação de entrada.">
      <FormInsumo action={criarInsumoAction} categorias={categorias} />
    </Modal>
  );
}

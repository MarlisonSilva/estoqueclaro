"use client";

import { criarProdutoAction } from "@/app/produtos/actions";
import { FormProduto } from "./FormProduto";
import { Modal } from "./Modal";

/** Ao criar, a action redireciona para a página do produto. */
export function ModalNovoProduto() {
  return (
    <Modal botao="+ Novo produto" titulo="Novo produto" descricao="Depois de criar, você monta a ficha técnica na página do produto.">
      <FormProduto action={criarProdutoAction} />
    </Modal>
  );
}

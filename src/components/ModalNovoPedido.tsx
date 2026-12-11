"use client";

import { FormPedido } from "./FormPedido";
import { Modal } from "./Modal";

type ProdutoOpcao = { id: number; nome: string; preco: number };

/** O modal fica aberto depois de registrar, para lançar vários pedidos em sequência; a lista atrás já atualiza. */
export function ModalNovoPedido({ produtos }: { produtos: ProdutoOpcao[] }) {
  return (
    <Modal botao="+ Novo pedido" titulo="Novo pedido" descricao="Entra como Aguardando arte; o estoque só baixa quando a produção começa.">
      <FormPedido produtos={produtos} />
    </Modal>
  );
}

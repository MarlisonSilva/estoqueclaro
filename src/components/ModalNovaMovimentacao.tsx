"use client";

import { FormMovimentacao } from "./FormMovimentacao";
import { Modal } from "./Modal";

type InsumoOpcao = { id: number; nome: string; unidade: string; quantidadeEstoque: number; custoUnitario: number };

/** Fica aberto depois de registrar, para lançar várias em sequência; a lista atrás já atualiza. */
export function ModalNovaMovimentacao({ insumos, insumoInicial, aberto }: { insumos: InsumoOpcao[]; insumoInicial?: number; aberto?: boolean }) {
  return (
    <Modal
      botao="+ Nova movimentação"
      titulo="Nova movimentação"
      descricao="Compra, saída, perda ou contagem de inventário. Pedidos em produção já baixam o estoque sozinhos."
      abertoAoCarregar={aberto}
    >
      <FormMovimentacao insumos={insumos} insumoInicial={insumoInicial} />
    </Modal>
  );
}

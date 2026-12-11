-- Validade por lote: cada ENTRADA pode registrar a data de vencimento do que foi comprado.
ALTER TABLE "Movimentacao" ADD COLUMN "validade" TIMESTAMP(3);

-- Só adiciona coluna com default: não reescreve nem apaga dados existentes.
ALTER TABLE "Produto" ADD COLUMN "categoria" TEXT NOT NULL DEFAULT 'Sem categoria';

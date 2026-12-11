"use client";

import type { ReactNode } from "react";

/** Formulário GET que envia sozinho ao trocar um <select> ou uma data; campos de texto enviam com Enter. */
export function FiltroAutoEnvio({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <form
      className={className}
      onChange={(e) => {
        const alvo = e.target as unknown as HTMLInputElement;
        if (alvo.tagName === "SELECT" || alvo.type === "date") e.currentTarget.requestSubmit();
      }}
    >
      {children}
    </form>
  );
}

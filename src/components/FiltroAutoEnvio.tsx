"use client";

import type { ReactNode } from "react";

/** Formulário GET que envia sozinho ao trocar um <select>; campos de texto enviam com Enter. */
export function FiltroAutoEnvio({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <form
      className={className}
      onChange={(e) => {
        if ((e.target as HTMLElement).tagName === "SELECT") e.currentTarget.requestSubmit();
      }}
    >
      {children}
    </form>
  );
}

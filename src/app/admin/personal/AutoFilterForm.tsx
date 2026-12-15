"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useTransition } from "react";

/**
 * Filtros de Personal que se aplican solos: la búsqueda mientras se escribe (tras una pausa breve) y los
 * desplegables y casillas al momento. Los filtros quedan en la dirección de la página, como antes.
 */
export function AutoFilterForm({ children, className }: { children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const apply = (form: HTMLFormElement) => {
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === "string" && v.trim() !== "") params.append(k, v.trim());
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        apply(e.currentTarget);
      }}
      onChange={(e) => {
        const form = e.currentTarget;
        const el = e.target as unknown as HTMLInputElement;
        // Al escribir se espera a que haga una pausa; desplegables y casillas, al momento
        const typing = el.tagName === "INPUT" && el.type !== "checkbox";
        clearTimeout(timer.current);
        timer.current = setTimeout(() => apply(form), typing ? 300 : 0);
      }}
    >
      {children}
      <span className="self-center text-sm text-stone-400" aria-live="polite">{pending ? "Buscando…" : ""}</span>
    </form>
  );
}

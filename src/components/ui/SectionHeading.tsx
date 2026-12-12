import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
  title: string;
  children?: ReactNode;
  className?: string;
}

/** Título de sección: centrado en móvil, a la izquierda desde sm (regla A3). */
export function SectionHeading({ title, children, className }: Props) {
  return (
    <div className={cn("mx-auto max-w-2xl text-center sm:mx-0 sm:text-left", className)}>
      <h2 className="font-display text-3xl font-bold leading-[1.08] text-brand-cocoa sm:text-5xl">{title}</h2>
      {children && <p className="mt-3 text-base leading-relaxed sm:mt-4 sm:text-lg text-brand-cocoaMuted">{children}</p>}
    </div>
  );
}

import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "outline";

interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: Variant;
  icon?: ReactNode;
}

const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-display text-lg font-semibold " +
  "transition-[background-color,transform,box-shadow] duration-200 ease-out active:translate-y-0.5 " +
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

const variants: Record<Variant, string> = {
  primary: "bg-brand-berry text-white shadow-plate hover:bg-brand-berryHover",
  outline: "border-2 border-brand-berry text-brand-berryText hover:bg-brand-blush/30",
};

/** Clases del botón, para usar el mismo aspecto en un <button> (ej. cuando falta completar datos). */
export function buttonClass(variant: Variant = "primary", className?: string): string {
  return cn(base, variants[variant], className);
}

/** Botón como enlace (todas las acciones del sitio llevan a otra sección o a WhatsApp). */
export function ButtonLink({ variant = "primary", icon, className, children, ...props }: ButtonLinkProps) {
  const external = props.href?.startsWith("http");
  return (
    <a
      className={buttonClass(variant, className)}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...props}
    >
      {icon}
      {children}
    </a>
  );
}

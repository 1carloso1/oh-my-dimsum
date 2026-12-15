import { cn } from "@/lib/utils";

/** Esqueleto que se ve al instante mientras llega la pantalla (las pestañas y la barra de arriba no se mueven). */
export function PageSkeleton({ maxWidth = "max-w-2xl" }: { maxWidth?: string }) {
  const block = "animate-pulse rounded-2xl bg-brand-blush/30 motion-reduce:animate-none";
  return (
    <main className={cn("mx-auto px-5 py-6", maxWidth)} aria-busy="true" aria-label="Cargando">
      <div className={cn(block, "h-9 w-40")} />
      <div className="mt-6 space-y-4">
        <div className={cn(block, "h-24")} />
        <div className={cn(block, "h-24")} />
        <div className={cn(block, "h-24")} />
      </div>
    </main>
  );
}

import type { MenuCategory } from "@/types";
import { cn, formatMXN } from "@/lib/utils";
import { useMenu } from "@/hooks/useMenu";
import { SoldOutTag } from "@/components/ui/SoldOutTag";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { tones } from "./tones";

/** Recuadro de una categoría del menú con sus productos, precios y botón +. */
export function CategoryBox({ category }: { category: MenuCategory }) {
  const { isSoldOut } = useMenu();
  return (
    <div className={cn("rounded-blob border-[3px] px-5 pb-4 sm:px-7", tones[category.tone].box)}>
      {/* El título va dentro del flujo y sube sobre el borde: si es largo y ocupa dos líneas, empuja la lista en vez de taparla. */}
      <h3
        className={cn(
          "-mt-6 mb-2 block w-fit max-w-full rounded-full px-5 py-1.5 font-display text-xl font-bold sm:text-2xl",
          tones[category.tone].tab,
        )}
      >
        {category.title}
      </h3>
      {category.description && (
        <p className="mb-1 text-base leading-snug text-brand-cocoaMuted">{category.description}</p>
      )}
      <ul className="divide-y-2 divide-dotted divide-brand-cocoa/15">
        {category.items.map((item) => {
          const soldOut = isSoldOut(item.id);
          return (
          <li key={item.id} className={cn("flex items-center gap-3 py-3.5", soldOut && "opacity-70")}>
            <span className="flex-1">
              <span className="block text-lg leading-snug text-brand-cocoa">
                {item.name}
                {soldOut && <SoldOutTag />}
              </span>
              {item.description && (
                <span className="mt-0.5 block text-sm leading-snug text-brand-cocoaMuted">{item.description}</span>
              )}
            </span>
            <span className={cn("font-display text-xl font-bold text-brand-cocoa", soldOut && "line-through decoration-2")}>
              {formatMXN(item.price)}
            </span>
            <QuantityStepper item={item} />
          </li>
          );
        })}
      </ul>
    </div>
  );
}

import Image from "next/image";
import { navLinks, site } from "@/lib/data/site";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-brand-blush/60 bg-brand-bg/90 backdrop-blur-md">
      <nav aria-label="Principal" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <a href="#inicio" className="flex items-center gap-2.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brand-cocoa">
          <Image src="/brand/logo-oh-my-dimsum.webp" alt="" width={40} height={40} />
          <span className="font-display text-xl font-bold text-brand-cocoa">{site.name}</span>
        </a>

        <ul className="hidden items-center gap-7 md:flex">
          {navLinks.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="font-display text-lg font-medium text-brand-cocoa transition-colors duration-150 hover:text-brand-berryText focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brand-cocoa"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <a
          href={buildWhatsAppLink()}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-brand-berry px-4 py-2 font-display text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-berryHover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
        >
          Pedir
        </a>
      </nav>
    </header>
  );
}

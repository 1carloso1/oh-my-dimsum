import Image from "next/image";
import { navLinks, site } from "@/lib/data/site";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { MobileMenu } from "./MobileMenu";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-brand-blush/60 bg-brand-bg/90 backdrop-blur-md">
      <nav aria-label="Principal" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8">
        <a href="#inicio" className="flex items-center gap-2 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brand-cocoa">
          <Image src="/brand/logo-oh-my-dimsum.webp" alt="" width={40} height={40} />
          <span className="whitespace-nowrap font-display text-base font-bold text-brand-cocoa min-[380px]:text-xl">{site.name}</span>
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

                <div className="flex items-center gap-1.5">
          <a
            href={buildWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-brand-berry px-3.5 py-2 font-display text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-berryHover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
          >
            Pedir
          </a>
          <MobileMenu links={navLinks} />
        </div>
      </nav>
    </header>
  );
}

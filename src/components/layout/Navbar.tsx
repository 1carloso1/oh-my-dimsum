import Image from "next/image";
import { navLinks, site } from "@/lib/data/site";
import { OrderButton } from "./OrderButton";
import { MobileMenu } from "./MobileMenu";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-brand-blush/60 bg-brand-bg/90 backdrop-blur-md">
      <nav aria-label="Principal" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8">
        <a href="#inicio" className="flex items-center gap-2 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brand-cocoa">
          <Image src="/brand/logo-oh-my-dimsum.webp" alt="" width={40} height={40} />
          <span className="whitespace-nowrap font-display text-sm font-bold text-brand-cocoa min-[360px]:text-base min-[380px]:text-xl">{site.name}</span>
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
          <OrderButton />
          <MobileMenu links={navLinks} />
        </div>
      </nav>
    </header>
  );
}

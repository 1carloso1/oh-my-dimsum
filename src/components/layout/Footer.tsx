import Image from "next/image";
import { navLinks, site } from "@/lib/data/site";

export function Footer() {
  return (
    <footer className="bg-brand-cocoa pb-24 pt-12 text-brand-cream sm:pb-12">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-5 text-center sm:flex-row sm:justify-between sm:px-8 sm:text-left">
        <div className="flex items-center gap-4">
          <Image src="/brand/logo-oh-my-dimsum.webp" alt="" width={56} height={56} />
          <div>
            <p className="font-display text-2xl font-bold text-brand-bg">{site.name}</p>
            <p className="text-base">{site.slogan}</p>
            <p className="text-base text-brand-cream/80">{site.city}</p>
          </div>
        </div>
        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {navLinks.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="text-base hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-cream">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className="mx-auto mt-10 max-w-6xl px-5 text-center text-sm text-brand-cream/80 sm:px-8 sm:text-left">
        © {new Date().getFullYear()} {site.name}
      </p>
    </footer>
  );
}

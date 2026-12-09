import { OrderProvider } from "@/hooks/useOrder";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { HeroSection } from "@/components/sections/HeroSection";
import { ProductosSection } from "@/components/sections/ProductosSection";
import { MenuSection } from "@/components/sections/MenuSection";
import { ProcesoSection } from "@/components/sections/ProcesoSection";
import { TestimoniosSection } from "@/components/sections/TestimoniosSection";
import { FAQSection } from "@/components/sections/FAQSection";
import { ContactoSection } from "@/components/sections/ContactoSection";
import { MascotaBorde } from "@/components/ui/MascotaBorde";
import { OrderBar } from "@/components/ui/OrderBar";
import { OrderModal } from "@/components/ui/OrderModal";
import { PlateBuilderModal } from "@/components/ui/PlateBuilderModal";
import { WhatsAppFloat } from "@/components/ui/WhatsAppFloat";

export default function Home() {
  return (
    <OrderProvider>
      <Navbar />
      <main>
        <HeroSection />
        <ProductosSection />
        <MascotaBorde id="menu" />
        <MenuSection />
        <ProcesoSection />
        <TestimoniosSection />
        <FAQSection />
        <MascotaBorde id="contacto" />
        <ContactoSection />
      </main>
      <Footer />
      <OrderBar />
      <OrderModal />
      <PlateBuilderModal />
      <WhatsAppFloat />
    </OrderProvider>
  );
}
  
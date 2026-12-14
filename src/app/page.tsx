import { DeliveryTimesProvider } from "@/hooks/useDeliveryTimes";
import { loadDeliveryTimes } from "@/lib/deliveryTimesServer";
import { MenuProvider } from "@/hooks/useMenu";
import { OrderProvider } from "@/hooks/useOrder";
import { loadMenu } from "@/lib/menu/server";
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

// La página se arma de nuevo cada minuto para reflejar los horarios y el menú de la base de datos (y al guardarlos, al instante).
export const revalidate = 60;

export default async function Home() {
  const [times, menu] = await Promise.all([loadDeliveryTimes(), loadMenu()]);
  return (
    <DeliveryTimesProvider times={times}>
    <MenuProvider menu={menu}>
    <OrderProvider>
      <Navbar />
      <main>
        <HeroSection times={times} />
        <MenuSection times={times} />
        <MascotaBorde id="menu" />
        <ProductosSection />
        <ProcesoSection />
        <TestimoniosSection />
        <FAQSection times={times} />
        <MascotaBorde id="contacto" />
        <ContactoSection times={times} />
      </main>
      <Footer />
      <OrderBar />
      <OrderModal />
      <PlateBuilderModal />
      <WhatsAppFloat />
    </OrderProvider>
    </MenuProvider>
    </DeliveryTimesProvider>
  );
}
  
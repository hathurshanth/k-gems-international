import { LocationsProvider } from "@/components/locations/Locations";
import type { Metadata } from "next";
import { site } from "@/lib/site";
import { structured } from "@/lib/seo";
import { ShowroomProvider } from "@/lib/showroom-settings";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import "./globals.css";
import "./inventory.css";
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.name,
  description: site.description,
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
          }}
        />
        <ShowroomProvider>
          <LocationsProvider>
            <Header />
            <main id="main">{children}</main>
            <Footer />
          </LocationsProvider>
        </ShowroomProvider>
      </body>
    </html>
  );
}

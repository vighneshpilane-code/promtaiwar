import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { Navbar } from "@/components/layout/Navbar";
import { CityAssistantDrawer } from "@/components/layout/CityAssistantDrawer";

export const metadata: Metadata = {
  title: "City Life AI | Explore Smarter • Travel Safer • Understand Your City",
  description:
    "Full-stack smart-city web application uniting 2D/3D mapping, demographic analytics, building cadastre records, safety incident tracking, and a grounded AI assistant.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-city-bg text-slate-100 antialiased">
        <SessionProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <div className="flex-1">{children}</div>
          </div>
          <CityAssistantDrawer />
        </SessionProvider>
      </body>
    </html>
  );
}

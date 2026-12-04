import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "City Life AI | Explore Smarter • Travel Safer • Understand Your City",
  description:
    "Smart-city web application uniting interactive mapping, demographic analytics, building cadastre records, safety alerts, and an AI assistant.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-city-bg text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}

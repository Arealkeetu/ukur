import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import AppShell from "./AppShell";

const jakarta = Plus_Jakarta_Sans({
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ukur, FADS Studio",
  description: "Customers, measurements, orders and invoices for a baju kurung boutique.",
};

export const viewport: Viewport = {
  themeColor: "#FBFAF8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-linen text-ink font-sans">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

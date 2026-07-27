import type { Metadata } from "next";
import { Outfit, Bebas_Neue, Noto_Nastaliq_Urdu } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const bebasNeue = Bebas_Neue({
  variable: "--font-bebas-neue",
  weight: "400",
  subsets: ["latin"],
});

// preload: false — the CSS variable this sets is applied globally via the
// <html> className below, so next/font's default eager <link rel="preload">
// would fetch this font's ~240 KB on every single page, including ones
// (like the public /p/[id] product page, spec §7.2's "scan with their own
// phone -> opens instantly" path) that render no Urdu text at all when a
// product has no name_ur set. With preload disabled, the browser only
// fetches it once it actually lays out text using this font-family —
// font-display stays "swap" (next/font's default), so Urdu text still
// renders immediately in a fallback font rather than blocking.
const notoNastaliqUrdu = Noto_Nastaliq_Urdu({
  variable: "--font-noto-nastaliq",
  subsets: ["arabic"],
  preload: false,
});

export const metadata: Metadata = {
  title: "RK Engineering ERP",
  description: "Business management system for RK Engineering — people, money, products, and bookings, all in one place.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();
  const dir = locale === "ur" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${outfit.variable} ${bebasNeue.variable} ${notoNastaliqUrdu.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider messages={messages}>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Hair & Scalp · RF Health", template: "%s · RF Health Hair & Scalp" },
  description: "RF Health Hair & Scalp: follow each hair patient from the first visit to visible results.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f766e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Browser add-ons put their own attributes on these two tags; that is not an error in the page.
    <html lang="en-IN" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

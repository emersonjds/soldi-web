import type { ReactNode } from "react";

import type { Metadata, Viewport } from "next";

import { APP_CONFIG } from "@/config/app-config";
import { fontVars } from "@/lib/fonts/registry";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(APP_CONFIG.url),
  title: APP_CONFIG.meta.title,
  description: APP_CONFIG.meta.description,
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR" data-theme-preset="soldi" suppressHydrationWarning>
      <body className={`${fontVars} min-h-screen antialiased`}>{children}</body>
    </html>
  );
}

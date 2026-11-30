import type { Metadata } from "next";
import { Geist, Fraunces } from "next/font/google";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-display", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Amigo Secreto", template: "%s · Amigo Secreto" },
  description:
    "Organize seu amigo secreto: convide amigos, faça o sorteio e monte listas de presentes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Suspense fallback={<HeaderShell />}>
          <SiteHeader />
        </Suspense>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
        <footer className="border-t border-border py-6 text-center text-xs text-muted">
          Feito para o fim de ano 🎁
        </footer>
      </body>
    </html>
  );
}

function HeaderShell() {
  return <div className="h-16 border-b border-border bg-surface/80" />;
}

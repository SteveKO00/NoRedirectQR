import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import en from "@/messages/en.json";
import { themeInitScript } from "@/components/layout/ThemeToggle";
import { LogoMark } from "@/components/layout/LogoMark";

export const metadata: Metadata = {
  title: `${en.notFound.title} — NoRedirectQR`,
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-bg text-fg antialiased">
        <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
          <LogoMark className="h-12 w-12" />
          <p className="font-mono text-sm text-muted">404</p>
          <h1 className="text-3xl font-bold">{en.notFound.title}</h1>
          <p className="text-muted">{en.notFound.text}</p>
          <Link href="/" className="btn-primary mt-2 rounded-lg px-5 py-3 font-semibold">
            {en.notFound.home}
          </Link>
        </main>
      </body>
    </html>
  );
}

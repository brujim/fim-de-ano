import Link from "next/link";
import { getSession } from "@/lib/auth";
import { Avatar } from "./avatar";
import { SignOutButton } from "./sign-out-button";

export async function SiteHeader() {
  const session = await getSession();
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={session ? "/painel" : "/"} className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden>🎁</span>
          <span className="font-display text-lg font-semibold tracking-tight">Amigo Secreto</span>
        </Link>
        {session ? (
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/painel" className="btn-ghost hidden px-3 sm:inline-flex">Meus grupos</Link>
            <Link href="/minha-lista/buscar" className="btn-ghost hidden px-3 sm:inline-flex">Buscar presentes</Link>
            <Link href="/minha-lista" className="btn-ghost px-3">Minha lista</Link>
            <div className="ml-2 flex items-center gap-2">
              <Avatar user={session.user} size={32} />
              <SignOutButton />
            </div>
          </nav>
        ) : (
          <Link href="/entrar" className="btn-primary">Entrar</Link>
        )}
      </div>
    </header>
  );
}

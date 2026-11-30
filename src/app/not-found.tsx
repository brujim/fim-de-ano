import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-5xl" aria-hidden>🧦</p>
      <h1 className="mt-4 font-display text-3xl font-semibold">Não encontrado</h1>
      <p className="mt-2 text-muted">Esta página não existe ou você não tem acesso a ela.</p>
      <Link href="/painel" className="btn-primary mt-6">Voltar ao início</Link>
    </div>
  );
}

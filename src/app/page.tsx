import Link from "next/link";

const STEPS = [
  { emoji: "✉️", title: "Crie o grupo", text: "Defina nome, data e valor sugerido e compartilhe o link de convite." },
  { emoji: "🎲", title: "Faça o sorteio", text: "Com todos dentro, o organizador sorteia. Cada um só vê quem tirou." },
  { emoji: "📝", title: "Monte sua lista", text: "Cole links do Mercado Livre, Amazon, Magalu ou KaBuM! e pronto." },
  { emoji: "🤫", title: "Combine em segredo", text: "Marque o que já foi comprado — todos veem, menos o dono da lista." },
];

export default function Home() {
  return (
    <div className="space-y-16 py-6">
      <section className="mx-auto max-w-2xl text-center">
        <p className="mb-4 inline-block rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
          Amigo secreto sem planilha
        </p>
        <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
          O sorteio é secreto.<br />
          <span className="text-primary">O presente, certeiro.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-lg text-lg text-muted">
          Crie o grupo, convide a turma por link, sorteie em um clique e veja a lista de desejos de
          quem você tirou.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/entrar?modo=cadastro" className="btn-primary px-7 py-3 text-base">Começar agora</Link>
          <Link href="/entrar" className="btn-secondary px-7 py-3 text-base">Já tenho conta</Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <div key={s.title} className="card">
            <div className="mb-3 flex items-center gap-2">
              <span className="text-2xl" aria-hidden>{s.emoji}</span>
              <span className="text-xs font-semibold text-muted">Passo {i + 1}</span>
            </div>
            <h2 className="font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm text-muted">{s.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

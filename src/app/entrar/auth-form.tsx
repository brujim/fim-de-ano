"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/painel";
}

export function AuthForm({ googleEnabled }: { googleEnabled: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<"entrar" | "cadastro">(
    params.get("modo") === "cadastro" ? "cadastro" : "entrar",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email"));
    const password = String(fd.get("password"));
    const res =
      mode === "cadastro"
        ? await authClient.signUp.email({ email, password, name: String(fd.get("name")) })
        : await authClient.signIn.email({ email, password });
    setPending(false);
    if (res.error) {
      setError(translate(res.error.code, res.error.message));
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <div className="card p-7">
      <h1 className="font-display text-3xl font-semibold">
        {mode === "cadastro" ? "Criar conta" : "Bem-vindo de volta"}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {mode === "cadastro" ? "Leva menos de um minuto." : "Entre para ver seus grupos e listas."}
      </p>

      {googleEnabled && (
        <>
          <button
            type="button"
            className="btn-secondary mt-6 w-full"
            onClick={() => authClient.signIn.social({ provider: "google", callbackURL: next })}
          >
            <GoogleIcon /> Continuar com Google
          </button>
          <div className="my-5 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-border" /> ou com e-mail <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form onSubmit={onSubmit} className={`space-y-4 ${googleEnabled ? "" : "mt-6"}`}>
        {mode === "cadastro" && (
          <div>
            <label className="label" htmlFor="name">Nome</label>
            <input id="name" name="name" required minLength={2} className="input" autoComplete="name" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" required className="input" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Senha</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            className="input"
            autoComplete={mode === "cadastro" ? "new-password" : "current-password"}
          />
          {mode === "cadastro" && <p className="mt-1 text-xs text-muted">Mínimo de 8 caracteres.</p>}
        </div>
        {error && <p role="alert" className="rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">{error}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? "Aguarde…" : mode === "cadastro" ? "Criar conta" : "Entrar"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === "cadastro" ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
        <button
          type="button"
          className="font-semibold text-primary hover:underline"
          onClick={() => {
            setError(null);
            setMode(mode === "cadastro" ? "entrar" : "cadastro");
          }}
        >
          {mode === "cadastro" ? "Entrar" : "Cadastre-se"}
        </button>
      </p>
    </div>
  );
}

function translate(code: string | undefined, fallback?: string) {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "E-mail ou senha incorretos.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Já existe uma conta com este e-mail.";
    case "PASSWORD_TOO_SHORT":
      return "A senha precisa ter pelo menos 8 caracteres.";
    case "INVALID_EMAIL":
      return "E-mail inválido.";
    default:
      return fallback ?? "Algo deu errado. Tente novamente.";
  }
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

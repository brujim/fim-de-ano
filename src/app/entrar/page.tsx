import type { Metadata } from "next";
import { Suspense } from "react";
import { isGoogleEnabled } from "@/lib/auth";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <div className="mx-auto max-w-md">
      <Suspense fallback={<div className="card h-96 animate-pulse" />}>
        <AuthForm googleEnabled={isGoogleEnabled} />
      </Suspense>
    </div>
  );
}

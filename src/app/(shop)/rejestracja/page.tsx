import Link from "next/link";
import { connection } from "next/server";
import { PageTitle } from "@/components/PageTitle";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

export const metadata = {
  title: "Rejestracja",
  robots: { index: false, follow: false },
};

export default async function RegisterPage() {
  // Strict-CSP route: must render per request so its scripts carry the nonce
  await connection();
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-16">
      <div className="rounded-2xl bg-card p-6 shadow-card sm:p-8">
        <PageTitle className="mb-8">Utwórz konto</PageTitle>
        <RegisterForm />
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Masz już konto?{" "}
          <Link href="/logowanie" className="font-medium text-primary hover:underline">
            Zaloguj się
          </Link>
        </p>
      </div>
    </div>
  );
}

import Link from "next/link";

export default function ClientPortalHomePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-h1 font-semibold text-neutral-900">Bem-vindo</h1>
        <p className="text-body-sm text-neutral-600">
          Aqui você acompanha seus dados na clínica e exerce seus direitos de privacidade.
        </p>
      </div>
      <Link
        href="/portal/privacidade"
        className="inline-flex items-center rounded-md bg-primary-600 px-4 py-2 text-body-sm font-medium text-white hover:bg-primary-800"
      >
        Privacidade / Meus dados
      </Link>
    </div>
  );
}

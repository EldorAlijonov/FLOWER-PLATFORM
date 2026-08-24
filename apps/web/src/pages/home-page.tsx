import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <main className="min-h-screen bg-[#cbd9ce] px-4 py-10 text-ink-950">
      <section className="mx-auto max-w-3xl rounded-md border border-ink-200 bg-[#dfe8df] p-6 shadow-sm">
        <p className="text-sm font-semibold text-brand-700">FLOWER PLATFORM</p>
        <h1 className="mt-3 text-2xl font-semibold">Flower shop boshqaruv platformasi</h1>
        <p className="mt-3 text-sm text-ink-600">
          Shop CRM va Service Panel auth orqali alohida ochiladi.
        </p>
        <Link
          className="mt-6 inline-flex rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          to="/login"
        >
          Kirish
        </Link>
      </section>
    </main>
  );
}

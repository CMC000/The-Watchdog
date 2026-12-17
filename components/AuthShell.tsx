export default function AuthShell({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-6">
        <div className="text-sm font-semibold tracking-tight">
          SpendWatch <span className="font-normal text-neutral-500">v0.2</span>
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-600">{subtitle}</p>}
      </div>
      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">{children}</div>
    </main>
  );
}

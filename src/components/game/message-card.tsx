import { SiteHeader } from '@/components/site-header'

/** A centred glass card for the moments when there is no board to show. */
export function MessageCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="grid flex-1 place-items-center px-4 pb-24">
        <section className="glass animate-rise w-full max-w-md space-y-5 p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-balance">
            {title}
          </h1>
          {children}
        </section>
      </main>
    </div>
  )
}

import {
  Link,
  useRouter,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

export function NotFoundPage() {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <div className="max-w-md space-y-6 text-center">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {text('Page not found')}
        </h1>
        <p className="text-muted-foreground">
          {text('This page doesn’t exist. Check the address or return to the home page.')}
        </p>
        <Button asChild>
          <Link to="/">{text('Go home')}</Link>
        </Button>
      </div>
    </main>
  )
}

export function RouteErrorPage({ reset }: ErrorComponentProps) {
  const router = useRouter()
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)

  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <div className="max-w-md space-y-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">
          {text('This page couldn’t load')}
        </h1>
        <p role="alert" className="text-muted-foreground">
          {text('Please try again, or return to the home page.')}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            onClick={() => {
              void router.invalidate()
              reset()
            }}
          >
            {text('Try again')}
          </Button>
          <Button variant="outline" asChild>
            <a href="/">{text('Go home')}</a>
          </Button>
        </div>
      </div>
    </main>
  )
}

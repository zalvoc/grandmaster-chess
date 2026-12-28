import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

/** Needs a second press within three seconds, so a stray tap can't end a game. */
export function ConfirmButton({
  children,
  confirmLabel,
  onConfirm,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'onClick'> & {
  confirmLabel: string
  onConfirm: () => void
}) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(timer)
  }, [armed])

  return (
    <Button
      {...props}
      variant={armed ? 'destructive' : props.variant}
      onClick={() => {
        setArmed(!armed)
        if (armed) onConfirm()
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  )
}

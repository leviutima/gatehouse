import { ShieldCheck } from 'lucide-react'

interface BrandMarkProps {
  size?: 'sm' | 'lg'
}

const sizes = {
  sm: { tile: 'size-7 rounded-md', icon: 'size-4' },
  lg: { tile: 'size-12 rounded-lg', icon: 'size-6' },
}

export function BrandMark({ size = 'sm' }: BrandMarkProps) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center bg-foreground text-background ${sizes[size].tile}`}
    >
      <ShieldCheck className={sizes[size].icon} strokeWidth={2} />
    </span>
  )
}

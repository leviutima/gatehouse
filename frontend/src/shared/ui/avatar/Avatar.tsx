import { initials } from './initials.ts'

const sizes = {
  sm: 'size-8 text-xs',
  lg: 'size-16 text-xl md:size-20 md:text-2xl',
} as const

interface AvatarProps {
  name: string
  size?: keyof typeof sizes
}

export function Avatar({ name, size = 'sm' }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={`monogram-tile grid shrink-0 place-items-center rounded-full border border-border font-semibold text-foreground select-none ${sizes[size]}`}
    >
      {initials(name)}
    </span>
  )
}

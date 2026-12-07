interface BrandMarkProps {
  size?: 'sm' | 'lg'
}

const sizes = {
  sm: { tile: 'size-7 rounded-md', icon: 'size-[18px]' },
  lg: { tile: 'size-12 rounded-xl', icon: 'size-7' },
}

export function BrandMark({ size = 'sm' }: BrandMarkProps) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center bg-foreground text-background ${sizes[size].tile}`}
    >
      <svg viewBox="0 0 32 32" fill="currentColor" className={sizes[size].icon}>
        <path
          fillRule="evenodd"
          d="M4 29V15.5C4 8.87 9.37 3.5 16 3.5S28 8.87 28 15.5V29h-6.25V15.75a5.75 5.75 0 0 0-11.5 0V29H4Z"
        />
        <path
          opacity={0.42}
          fillRule="evenodd"
          d="M11.5 29V15.75a4.5 4.5 0 0 1 9 0V29h-1.1V15.75a3.4 3.4 0 0 0-6.8 0V29h-1.1Z"
        />
        <path d="M16 15a2.4 2.4 0 0 1 1.3 4.42l.7 4.83h-4l.7-4.83A2.4 2.4 0 0 1 16 15Z" />
      </svg>
    </span>
  )
}

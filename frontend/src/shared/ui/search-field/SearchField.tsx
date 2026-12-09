import { Input } from '@leviutima/ds'
import { Search } from 'lucide-react'

interface SearchFieldProps {
  label: string
  value: string
  placeholder?: string
  onChange(value: string): void
}

export function SearchField({ label, value, placeholder, onChange }: SearchFieldProps) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onChange('')
        }}
        className="pl-8"
      />
    </div>
  )
}

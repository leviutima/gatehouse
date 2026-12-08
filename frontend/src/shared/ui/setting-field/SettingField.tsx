import { Field } from '@leviutima/ds'
import type { FieldProps } from '@leviutima/ds'
import { cloneElement, isValidElement, useId } from 'react'
import type { ReactElement } from 'react'
import { InfoTip } from '../info-tip/InfoTip.tsx'

interface SettingFieldProps extends Omit<FieldProps, 'label' | 'children'> {
  label: string
  tip: string
  children: ReactElement<{ 'aria-labelledby'?: string; required?: boolean }>
}

export function SettingField({ label, tip, required, id, children, ...props }: SettingFieldProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const labelId = `${controlId}-label`

  return (
    <Field
      {...props}
      id={controlId}
      label={
        <span className="inline-flex items-center gap-1">
          <span id={labelId}>
            {label}
            {required && (
              <span aria-hidden="true" className="text-muted-foreground">
                {' *'}
              </span>
            )}
          </span>
          <InfoTip label={label}>{tip}</InfoTip>
        </span>
      }
    >
      {isValidElement(children)
        ? cloneElement(children, { 'aria-labelledby': labelId, required })
        : children}
    </Field>
  )
}

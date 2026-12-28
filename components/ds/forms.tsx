"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

export function CsField({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  const id = React.useId()
  return (
    <label className="cs-field" htmlFor={id}>
      <span className="cs-label">{label}</span>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>, {
            id,
            "aria-invalid": Boolean(error) || undefined,
            "aria-describedby": error || hint ? `${id}-help` : undefined,
          })
        : children}
      {error ? (
        <span className="cs-error" id={`${id}-help`}>
          {error}
        </span>
      ) : hint ? (
        <span className="cs-hint" id={`${id}-help`}>
          {hint}
        </span>
      ) : null}
    </label>
  )
}

export function CsInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("cs-input", props.className)} {...props} />
}

export function CsTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("cs-textarea", props.className)} {...props} />
}

export function CsSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn("cs-select", props.className)} {...props} />
}

export function CsToggle({
  label,
  hideLabel,
  checked,
  defaultChecked,
  disabled,
  onChange,
}: {
  label: string
  hideLabel?: boolean
  checked?: boolean
  defaultChecked?: boolean
  disabled?: boolean
  onChange?: (checked: boolean) => void
}) {
  return (
    <label className="cs-toggle">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        defaultChecked={defaultChecked}
        disabled={disabled}
        aria-checked={checked ?? defaultChecked ?? false}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <span className="cs-switch" aria-hidden="true" />
      <span className={hideLabel ? "cs-sr-only" : undefined}>{label}</span>
    </label>
  )
}

export function CsSlider({
  label,
  value,
  min = 0,
  max = 100,
  disabled,
  onChange,
}: {
  label: string
  value: number
  min?: number
  max?: number
  disabled?: boolean
  onChange?: (value: number) => void
}) {
  return (
    <label className="cs-field">
      <span className="cs-label">
        {label} <span className="cs-mono cs-mute">{value}</span>
      </span>
      <input
        className="cs-slider"
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        style={{ "--cs-fill": `${((value - min) / Math.max(1, max - min)) * 100}%` } as React.CSSProperties}
        onChange={(event) => onChange?.(Number(event.target.value))}
      />
    </label>
  )
}

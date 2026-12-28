import * as React from "react"

type IconProps = React.SVGProps<SVGSVGElement>

function icon(path: React.ReactNode) {
  return function DsIcon({ className, ...props }: IconProps) {
    return (
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        fill="none"
        aria-hidden="true"
        className={className}
        {...props}
      >
        {path}
      </svg>
    )
  }
}

export const IconTally = icon(
  <>
    <rect x="2" y="6" width="12" height="4" fill="currentColor" />
    <rect x="5" y="3" width="6" height="2" fill="currentColor" opacity="0.45" />
  </>,
)

export const IconCut = icon(
  <>
    <path d="M2 4h5l2 4-2 4H2" stroke="currentColor" strokeWidth="1.6" />
    <path d="M14 4H9L7 8l2 4h5" stroke="currentColor" strokeWidth="1.6" />
  </>,
)

export const IconTake = icon(
  <path d="M3 8h8M8 4l5 4-5 4" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="miter" />,
)

export const IconBus = icon(
  <>
    <rect x="2" y="3" width="12" height="3" fill="currentColor" />
    <rect x="2" y="10" width="12" height="3" fill="currentColor" opacity="0.45" />
  </>,
)

export const IconMark = icon(
  <path d="M4 2v12M4 3h8l-2 3 2 3H4" stroke="currentColor" strokeWidth="1.6" fill="none" />,
)

export const IconNest = icon(
  <>
    <path d="M2 10c2 3 10 3 12 0" stroke="currentColor" strokeWidth="1.6" />
    <path d="M4 9c1-3 7-3 8 0" stroke="currentColor" strokeWidth="1.6" />
  </>,
)

export const IconSearch = icon(
  <>
    <rect x="3" y="3" width="7" height="7" stroke="currentColor" strokeWidth="1.6" />
    <path d="M10 10l3 3" stroke="currentColor" strokeWidth="1.6" />
  </>,
)

export const IconClose = icon(
  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.7" />,
)

export const IconWarn = icon(
  <>
    <path d="M8 2l6 12H2L8 2z" stroke="currentColor" strokeWidth="1.6" />
    <path d="M8 6v4M8 12h.01" stroke="currentColor" strokeWidth="1.6" />
  </>,
)

export const IconCheck = icon(
  <path d="M3 8l3 3 7-7" stroke="currentColor" strokeWidth="1.8" />,
)

export const IconMenu = icon(
  <>
    <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.7" />
  </>,
)

export const IconChevron = icon(
  <path d="M5 3l6 5-6 5" stroke="currentColor" strokeWidth="1.7" />,
)

export const IconLive = icon(
  <>
    <rect x="7" y="2" width="2" height="2" fill="currentColor" />
    <rect x="5" y="4" width="6" height="2" fill="currentColor" />
    <rect x="3" y="6" width="10" height="2" fill="currentColor" />
    <rect x="7" y="8" width="2" height="6" fill="currentColor" />
  </>,
)

export const IconStudio = icon(
  <>
    <rect x="2" y="3" width="12" height="10" fill="currentColor" opacity="0.28" />
    <rect x="2" y="3" width="12" height="2" fill="currentColor" />
    <rect x="2" y="11" width="12" height="2" fill="currentColor" />
    <rect x="2" y="3" width="2" height="10" fill="currentColor" />
    <rect x="12" y="3" width="2" height="10" fill="currentColor" />
    <rect x="5" y="6" width="3" height="3" fill="currentColor" />
    <rect x="8" y="8" width="4" height="2" fill="currentColor" />
  </>,
)

export const IconOverlay = icon(
  <>
    <rect x="2" y="5" width="9" height="7" fill="currentColor" opacity="0.35" />
    <rect x="5" y="3" width="9" height="7" fill="currentColor" opacity="0.55" />
    <rect x="4" y="4" width="9" height="8" stroke="currentColor" strokeWidth="1.5" />
  </>,
)

export const IconSpace = icon(
  <>
    <rect x="6" y="2" width="4" height="4" fill="currentColor" />
    <rect x="3" y="8" width="10" height="2" fill="currentColor" />
    <rect x="4" y="10" width="8" height="4" fill="currentColor" />
  </>,
)

export const IconBell = icon(
  <>
    <rect x="7" y="1" width="2" height="2" fill="currentColor" />
    <rect x="5" y="3" width="6" height="2" fill="currentColor" />
    <rect x="4" y="5" width="8" height="2" fill="currentColor" />
    <rect x="3" y="7" width="10" height="2" fill="currentColor" />
    <rect x="3" y="9" width="10" height="2" fill="currentColor" />
    <rect x="2" y="11" width="12" height="2" fill="currentColor" />
    <rect x="7" y="13" width="2" height="2" fill="currentColor" />
  </>,
)

export const IconMegaphone = icon(
  <>
    <rect x="1" y="6" width="2" height="4" fill="currentColor" />
    <rect x="3" y="5" width="2" height="6" fill="currentColor" />
    <rect x="5" y="4" width="2" height="8" fill="currentColor" />
    <rect x="7" y="3" width="3" height="10" fill="currentColor" />
    <rect x="10" y="2" width="3" height="12" fill="currentColor" />
    <rect x="13" y="4" width="2" height="2" fill="currentColor" />
    <rect x="13" y="10" width="2" height="2" fill="currentColor" />
    <rect x="4" y="11" width="2" height="3" fill="currentColor" />
  </>,
)

export const IconHome = icon(
  <>
    <rect x="7" y="2" width="2" height="2" fill="currentColor" />
    <rect x="5" y="4" width="6" height="2" fill="currentColor" />
    <rect x="3" y="6" width="10" height="2" fill="currentColor" />
    <rect x="4" y="8" width="8" height="6" fill="currentColor" />
    <rect x="7" y="10" width="2" height="4" fill="currentColor" opacity="0.35" />
  </>,
)

export const IconControls = icon(
  <>
    <rect x="2" y="3" width="5" height="4" fill="currentColor" />
    <rect x="9" y="3" width="5" height="4" fill="currentColor" opacity="0.45" />
    <rect x="2" y="9" width="5" height="4" fill="currentColor" opacity="0.45" />
    <rect x="9" y="9" width="5" height="4" fill="currentColor" />
  </>,
)

export const IconTarget = icon(
  <>
    <rect x="6" y="1" width="4" height="2" fill="currentColor" />
    <rect x="3" y="3" width="10" height="2" fill="currentColor" />
    <rect x="2" y="5" width="2" height="6" fill="currentColor" />
    <rect x="12" y="5" width="2" height="6" fill="currentColor" />
    <rect x="3" y="11" width="10" height="2" fill="currentColor" />
    <rect x="6" y="13" width="4" height="2" fill="currentColor" />
    <rect x="6" y="6" width="4" height="4" fill="currentColor" />
  </>,
)

export const IconWheel = icon(
  <>
    <rect x="6" y="1" width="4" height="2" fill="currentColor" />
    <rect x="3" y="3" width="10" height="2" fill="currentColor" />
    <rect x="2" y="5" width="2" height="6" fill="currentColor" />
    <rect x="12" y="5" width="2" height="6" fill="currentColor" />
    <rect x="3" y="11" width="10" height="2" fill="currentColor" />
    <rect x="6" y="13" width="4" height="2" fill="currentColor" />
    <rect x="7" y="6" width="2" height="4" fill="currentColor" />
    <rect x="5" y="7" width="6" height="2" fill="currentColor" />
  </>,
)

export const IconShare = icon(
  <>
    <rect x="2" y="6" width="4" height="4" fill="currentColor" />
    <rect x="10" y="2" width="4" height="4" fill="currentColor" />
    <rect x="10" y="10" width="4" height="4" fill="currentColor" />
    <rect x="6" y="7" width="4" height="2" fill="currentColor" />
    <rect x="8" y="4" width="2" height="3" fill="currentColor" />
    <rect x="8" y="9" width="2" height="3" fill="currentColor" />
  </>,
)

export const IconChallenge = icon(
  <>
    <rect x="3" y="2" width="2" height="12" fill="currentColor" />
    <rect x="5" y="3" width="8" height="2" fill="currentColor" />
    <rect x="5" y="5" width="6" height="2" fill="currentColor" />
    <rect x="5" y="7" width="8" height="2" fill="currentColor" />
  </>,
)

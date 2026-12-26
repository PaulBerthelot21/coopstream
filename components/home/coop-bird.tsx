import styles from "./coop-bird.module.css"

export function CoopBird() {
  return (
    <div className={styles.scene} aria-hidden="true">
      <svg className={styles.svg} viewBox="0 0 420 250" fill="none">
        <ellipse
          className={styles.shadow}
          cx="226"
          cy="206"
          rx="88"
          ry="6.5"
          fill="color-mix(in srgb, var(--foreground) 13%, transparent)"
        />

        <path
          d="M48 190c74-12 154-14 220-6 42 5 80 14 114 26"
          stroke="#7a4e2c"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M112 184c-9 11-11 20-7 26M340 198c9 9 11 17 7 24"
          stroke="#6a4326"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        <g className={styles.bird}>
          <g className={styles.tail}>
            <path
              d="M162 136c-46-8-86 2-118 24 38-8 70-6 104 2-4-10-2-18 14-26Z"
              fill="#5c4336"
            />
            <path
              d="M164 144c-36 0-68 10-92 28 30-6 58-6 86 0-2-10 0-18 6-28Z"
              fill="color-mix(in srgb, var(--primary) 28%, #6d4c3c)"
            />
          </g>

          <path
            d="M160 112c-8 16-4 40 14 54 22 16 58 20 90 8 26-10 44-30 44-52 0-24-18-40-44-44-32-6-76 6-104 34Z"
            fill="#4a342a"
          />
          <path
            d="M198 146c2 16 18 28 40 28 18 0 32-8 38-20-16 4-36 4-52-4-10-4-18-6-26-4Z"
            fill="color-mix(in srgb, var(--primary) 44%, #efc49a)"
          />

          <g className={styles.wing}>
            <path
              d="M180 120c-2 18 8 36 24 46 26-8 46-24 54-46-22-8-50-10-78 0Z"
              fill="#7a5644"
            />
            <path
              d="M192 130c2 12 8 22 18 30 14-6 26-16 34-30-14-4-34-6-52 0Z"
              fill="#5a4034"
            />
          </g>

          <path
            d="M214 176c0 7 0 11 1 14M234 178c1 7 2 11 3 14"
            stroke="#7a4e2c"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M210 190h12M232 192h12"
            stroke="#7a4e2c"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          <g className={styles.head}>
            <path
              d="M268 74c16-6 34 4 38 20 4 16-6 30-22 34-18 4-34-6-36-22-2-16 6-28 20-32Z"
              fill="#3f2c24"
            />
            <path
              d="M292 100c16-1 30 5 36 12-12 4-24 5-36-1 1-4 1-7 0-11Z"
              fill="var(--primary)"
            />
            <g className={styles.eye}>
              <circle cx="284" cy="90" r="4.8" fill="#f6efe6" />
              <circle cx="285.2" cy="89.4" r="2.3" fill="#1a1410" />
              <circle cx="286" cy="88.6" r="0.75" fill="#fffaf5" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}

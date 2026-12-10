import type { Config } from 'tailwindcss'
import plugin from 'tailwindcss/plugin'
import preset from '@cosmika/ui/tailwind-preset'

const config: Config = {
  presets: [preset],
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  plugins: [
    // The type scale of record screens (tables, panels, view bars): 13px is
    // the body size there, 11px the group label. Named `type-*` and not
    // `text-*` on purpose: the class merger reads an unknown `text-*` as a
    // color and drops it next to a real text color.
    plugin(({ addUtilities }) => {
      addUtilities({
        '.type-record': { fontSize: '0.8125rem', lineHeight: '1.25rem' },
        '.type-2xs': { fontSize: '0.6875rem', lineHeight: '1rem' },
      })
    }),
  ],
  theme: {
    extend: {
      maxWidth: { command: '40rem', panel: '25rem' },
      minWidth: { 'conversation-table': '60rem' },
      maxHeight: { command: 'min(40rem, 80dvh)' },
      gridTemplateColumns: { 'record-field': '11.25rem minmax(0, 1fr)' },
      // Tag colors, defined in src/app/records.css for light and dark.
      colors: {
        // The dimmed backdrop behind a panel laid over the screen.
        scrim: 'rgb(0 0 0 / 0.4)',
        tag: {
          gray: { DEFAULT: 'var(--tag-gray-bg)', fg: 'var(--tag-gray-fg)' },
          sky: { DEFAULT: 'var(--tag-sky-bg)', fg: 'var(--tag-sky-fg)' },
          blue: { DEFAULT: 'var(--tag-blue-bg)', fg: 'var(--tag-blue-fg)' },
          purple: { DEFAULT: 'var(--tag-purple-bg)', fg: 'var(--tag-purple-fg)' },
          pink: { DEFAULT: 'var(--tag-pink-bg)', fg: 'var(--tag-pink-fg)' },
          red: { DEFAULT: 'var(--tag-red-bg)', fg: 'var(--tag-red-fg)' },
          orange: { DEFAULT: 'var(--tag-orange-bg)', fg: 'var(--tag-orange-fg)' },
          yellow: { DEFAULT: 'var(--tag-yellow-bg)', fg: 'var(--tag-yellow-fg)' },
          green: { DEFAULT: 'var(--tag-green-bg)', fg: 'var(--tag-green-fg)' },
          turquoise: { DEFAULT: 'var(--tag-turquoise-bg)', fg: 'var(--tag-turquoise-fg)' },
        },
      },
      spacing: {
        // The label column of a record's field list.
        field: '6.5rem',
        // The navigation sidebar.
        nav: '13.75rem',
        // A record side panel.
        panel: '25rem',
      },
    },
  },
}

export default config

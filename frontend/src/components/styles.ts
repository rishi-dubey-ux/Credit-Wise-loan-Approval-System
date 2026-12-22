import { cn } from '../lib/cn'

// Every button is a `group` so its icon can react to hover (see `nudge`).
// Only transform/colour properties transition; motion is gated by `motion-safe:`.
const buttonBase =
  'group inline-flex items-center justify-center gap-2 rounded-xl font-medium ' +
  'transition-[transform,translate,scale,rotate,background-color,border-color,color,box-shadow] duration-200 ease-out ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ' +
  'focus-visible:ring-offset-white dark:focus-visible:ring-offset-navy-900 disabled:cursor-not-allowed disabled:opacity-50'

export const buttonStyles = {
  primary: cn(
    buttonBase,
    'shimmer bg-gradient-to-r from-emerald-500 to-green-500 px-5 py-3 text-white shadow-[0_8px_24px_-8px_rgb(16_185_129/0.6)]',
    'hover:from-emerald-400 hover:to-green-400 hover:shadow-[0_12px_34px_-6px_rgb(16_185_129/0.75)]',
    'motion-safe:hover:scale-[1.02] motion-safe:active:scale-[0.98] disabled:hover:scale-100',
    'dark:text-navy-950 dark:hover:shadow-[0_0_36px_-4px_rgb(34_197_94/0.75)]',
  ),
  secondary: cn(
    buttonBase,
    'border border-slate-200 bg-white px-4 py-2.5 text-slate-700',
    'hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-slate-900 hover:shadow-[0_0_0_3px_rgb(16_185_129/0.08)]',
    'dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200',
    'dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/10 dark:hover:text-white dark:hover:shadow-[0_0_20px_-6px_rgb(16_185_129/0.7)]',
    'motion-safe:active:scale-[0.98]',
  ),
}

/** Icon micro-interactions inside a `group` (buttons). */
export const nudge = {
  right: 'transition-transform duration-200 ease-out motion-safe:group-hover:translate-x-0.5',
  up: 'transition-transform duration-200 ease-out motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5',
  down: 'transition-transform duration-200 ease-out motion-safe:group-hover:translate-y-0.5 motion-safe:group-hover:translate-x-0.5',
  spin: 'transition-transform duration-300 ease-out motion-safe:group-hover:-rotate-90',
  pop: 'transition-transform duration-200 ease-out motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6',
}

/** Opt-in lift + glow for cards and tiles. */
export const liftable =
  'hover-glow transition-[transform,translate,scale,rotate,background-color,border-color] duration-200 ease-out motion-safe:hover:-translate-y-0.5'

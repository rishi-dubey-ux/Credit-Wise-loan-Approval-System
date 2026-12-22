import { cn } from '../lib/cn'

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ' +
  'focus-visible:ring-offset-white dark:focus-visible:ring-offset-navy-900 disabled:cursor-not-allowed disabled:opacity-50'

export const buttonStyles = {
  primary: cn(
    buttonBase,
    'bg-gradient-to-r from-emerald-500 to-green-500 px-5 py-3 text-white shadow-[0_8px_24px_-8px_rgb(16_185_129/0.6)]',
    'hover:from-emerald-400 hover:to-green-400 hover:shadow-[0_10px_32px_-6px_rgb(16_185_129/0.75)] active:scale-[0.98]',
    'dark:text-navy-950',
  ),
  secondary: cn(
    buttonBase,
    'border border-slate-200 bg-white px-4 py-2.5 text-slate-700 hover:border-slate-300 hover:bg-slate-50',
    'dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800/80',
  ),
}

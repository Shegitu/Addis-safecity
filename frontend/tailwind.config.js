const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: c('primary'), secondary: c('secondary'), emergency: c('emergency'),
        warning: c('warning'), success: c('success'),
        bg: c('bg'), surface: c('surface'), line: c('border'), fg: c('text'), muted: c('muted'),
        onprimary: c('on-primary'),
      },
      fontFamily: {
        sans: ['"Atkinson Hyperlegible"', '"Noto Sans Ethiopic"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

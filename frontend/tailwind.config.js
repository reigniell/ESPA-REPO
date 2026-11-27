/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // The old app's "formal green and white" theme (ESPA/frontend/src/App.css).
      colors: {
        brand: {
          DEFAULT: '#004d40',
          dark: '#00332c',
          darker: '#001a15',
          light: '#00665b',
        },
        surface: '#f9f9f9',
      },
      fontFamily: {
        // Long-form writing (the concept paper editor) uses a serif, like the old builder.
        serif: ['Georgia', 'serif'],
      },
      // The How it works page's sample card, as it changes from step to step.
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { 'fade-in': 'fade-in 300ms ease-out' },
    },
  },
  plugins: [],
};

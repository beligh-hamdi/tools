// Tailwind (CDN) theme. Loaded right after the Tailwind script on every page.
tailwind.config = {
  theme: {
    extend: {
      colors: {
        paper: '#fbfaf7',
        ink: '#35342f',
        muted: '#7a786f',
        line: '#e4e2d9',
        hover: '#f3f1ea',
        rust: '#b8400e',
        sage: { DEFAULT: '#cfe6d6', border: '#b3d5bd', ink: '#1f4a2c' }
      },
      fontFamily: {
        mono: ['ui-monospace', 'SF Mono', 'Menlo', 'monospace']
      }
    }
  }
};

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Long-lived libraries in their own chunks, so they cache across app
        // releases. Explicit lists only: a catch-all node_modules group would
        // pull Tone.js (loaded on first audio use) back into the eager bundle.
        codeSplitting: {
          groups: [
            {
              name: 'graph',
              test: /node_modules[\\/](react-force-graph-2d|force-graph|react-kapsule|kapsule|d3-[^\\/]+|@tweenjs|canvas-color-tracker|bezier-js|accessor-fn|index-array-by|tinycolor2|float-tooltip|lodash-es|preact)[\\/]/,
            },
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|styled-components|stylis|@emotion)[\\/]/,
            },
          ],
        },
      },
    },
  },
})

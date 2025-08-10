import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { resolve } from 'path'
import { visualizer } from 'rollup-plugin-visualizer'
import { splitVendorChunkPlugin } from 'vite'

export default defineConfig({
  plugins: [
    react({
      // Enable React Fast Refresh optimizations
      fastRefresh: true,
      jsxImportSource: '@emotion/react',
    }),
    splitVendorChunkPlugin(),
    // Bundle analyzer - only in analyze mode
    process.env.ANALYZE && visualizer({
      filename: 'dist/stats.html',
      open: true,
      gzipSize: true,
    })
  ].filter(Boolean),
  
  server: {
    port: 3000,
    host: true,
    // Enable HTTP/2 and compression
    hmr: {
      overlay: false,
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@/components': resolve(__dirname, './src/components'),
      '@/pages': resolve(__dirname, './src/pages'),
      '@/hooks': resolve(__dirname, './src/hooks'),
      '@/services': resolve(__dirname, './src/services'),
      '@/types': resolve(__dirname, './src/types'),
      '@/contexts': resolve(__dirname, './src/contexts'),
      '@/utils': resolve(__dirname, './src/utils'),
      '@/assets': resolve(__dirname, './src/assets'),
    },
  },
  
  build: {
    outDir: 'dist',
    sourcemap: process.env.NODE_ENV \!== 'production',
    minify: 'terser',
    cssMinify: true,
    
    // Optimize chunk sizes
    chunkSizeWarningLimit: 1000,
    
    rollupOptions: {
      output: {
        // Optimized manual chunks for better caching
        manualChunks: (id) => {
          // React ecosystem
          if (id.includes('react') || id.includes('react-dom')) {
            return 'react-vendor'
          }
          
          // MUI components
          if (id.includes('@mui/material') || id.includes('@emotion')) {
            return 'mui-core'
          }
          
          // MUI icons - separate chunk due to tree shaking
          if (id.includes('@mui/icons-material')) {
            return 'mui-icons'
          }
          
          // MUI data components (heavy)
          if (id.includes('@mui/x-data-grid') || id.includes('@mui/x-charts') || id.includes('@mui/x-date-pickers')) {
            return 'mui-x'
          }
          
          // Chart libraries
          if (id.includes('recharts') || id.includes('chart.js') || id.includes('react-chartjs-2')) {
            return 'charts'
          }
          
          // React Query and data fetching
          if (id.includes('@tanstack/react-query') || id.includes('axios')) {
            return 'data-fetching'
          }
          
          // Form handling
          if (id.includes('react-hook-form') || id.includes('yup') || id.includes('@hookform')) {
            return 'forms'
          }
          
          // Utilities and other libraries
          if (id.includes('dayjs') || id.includes('lodash') || id.includes('js-cookie')) {
            return 'utils'
          }
          
          // WebSocket and real-time
          if (id.includes('socket.io') || id.includes('use-websocket')) {
            return 'realtime'
          }
          
          // Node modules that aren't categorized above
          if (id.includes('node_modules')) {
            return 'vendor'
          }
        },
        
        // Optimize asset naming for better caching
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId ? chunkInfo.facadeModuleId.split('/').pop().replace('.tsx', '').replace('.ts', '') : 'unknown'
          return `js/[name]-[hash].js`
        },
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.')
          const ext = info[info.length - 1]
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(ext)) {
            return `img/[name]-[hash].${ext}`
          }
          if (/woff2?|eot|ttf|otf/i.test(ext)) {
            return `fonts/[name]-[hash].${ext}`
          }
          return `assets/[name]-[hash].${ext}`
        },
      },
      
      // External dependencies that should not be bundled
      external: [],
    },
    
    // Terser optimization options
    terserOptions: {
      compress: {
        drop_console: process.env.NODE_ENV === 'production',
        drop_debugger: process.env.NODE_ENV === 'production',
        pure_funcs: process.env.NODE_ENV === 'production' ? ['console.log', 'console.debug'] : [],
      },
      format: {
        comments: false,
      },
    },
    
    // CSS code splitting
    cssCodeSplit: true,
    
    // Enable CSS target for better browser support
    target: ['es2015', 'chrome63', 'firefox67', 'safari12'],
  },
  
  optimizeDeps: {
    include: [
      // Pre-bundle these dependencies for better dev performance
      'react',
      'react-dom',
      'react-router-dom',
      '@mui/material',
      '@mui/icons-material',
      '@emotion/react',
      '@emotion/styled',
      '@tanstack/react-query',
      'axios',
      'dayjs',
      'react-hook-form',
      'yup',
      'notistack',
      'js-cookie',
    ],
    exclude: [
      // Don't pre-bundle these heavy dependencies
      '@mui/x-data-grid',
      '@mui/x-charts',
      'recharts',
      'chart.js',
    ],
  },
  
  // Enable experimental features for better performance
  experimental: {
    renderBuiltUrl(filename, { hostType }) {
      if (hostType === 'js') {
        return { js: `/${filename}` }
      } else {
        return { relative: true }
      }
    }
  },
  
  // CSS preprocessing optimizations
  css: {
    devSourcemap: true,
    preprocessorOptions: {
      scss: {
        additionalData: '@import "@/styles/variables.scss";',
      },
    },
  },
  
  // Enable JSON importing optimizations
  json: {
    namedExports: true,
    stringify: false,
  },
})
EOF < /dev/null

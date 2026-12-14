import { defineConfig } from '@tarojs/cli'

export default defineConfig({
  env: { WX_APPID: 'wx81507c53995c8de4' },
  projectName: '流水账',
  date: '2026-12-14',
  designWidth: 750,
  deviceRatio: { 640: 2.34 / 2, 750: 1, 828: 1.81 / 2 },
  sourceRoot: 'src',
  outputRoot: 'dist',
  plugins: [],
  defineConstants: {},
  copy: {
    patterns: [{ from: 'src/assets', to: 'dist/assets' }],
    options: {},
  },
  framework: 'react',
  compiler: 'webpack5',
  mini: {
    postcss: { pxtransform: { enable: true } },
  },
  h5: {},
})

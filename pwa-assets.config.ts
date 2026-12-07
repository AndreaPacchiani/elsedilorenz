// Generatore di icone e schermate di avvio (splash) per la PWA.
// Per rigenerarle dopo aver cambiato public/logo.svg:  npm run icone
import {
  createAppleSplashScreens,
  defineConfig,
  type Preset,
} from '@vite-pwa/assets-generator/config'

const SFONDO = '#0b0f14'

const preset: Preset = {
  transparent: { sizes: [64, 192, 512], favicons: [[48, 'favicon.ico']] },
  maskable: { sizes: [512], padding: 0.1, resizeOptions: { background: SFONDO } },
  apple: { sizes: [180], padding: 0.1, resizeOptions: { background: SFONDO } },
  appleSplashScreens: createAppleSplashScreens(
    {
      padding: 0.65,
      resizeOptions: { background: SFONDO, fit: 'contain' },
      linkMediaOptions: { log: true, addMediaScreen: true, basePath: '/', xhtml: false },
      png: { compressionLevel: 9, quality: 70 },
      name: (landscape, size) =>
        `splash/apple-splash-${landscape ? 'landscape' : 'portrait'}-${size.width}x${size.height}.png`,
    },
    [
      'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone Air', 'iPhone 17',
      'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16', 'iPhone 16e',
      'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 14 Plus', 'iPhone 13 mini',
      'iPhone 11 Pro Max', 'iPhone 11', 'iPhone 8 Plus', 'iPhone SE 4.7"',
      'iPad Pro 12.9"', 'iPad Pro 11"', 'iPad Air 10.9"', 'iPad 10.2"', 'iPad mini 8.3"',
    ],
  ),
}

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset,
  images: ['public/logo.svg'],
})

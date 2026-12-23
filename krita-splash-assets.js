// Browser-safe equivalent of Krita's krita/data/splash/splash.qrc.
// Qt's qrc:/splash aliases are served as ordinary local asset URLs here.
export const kritaSplashResources = Object.freeze({
  '/splash/banner.svg': 'assets/krita/splash/banner.svg',
  '/splash/0.png': 'assets/krita/splash/0.png',
  '/splash/1.png': 'assets/krita/splash/1.png',
  '/splash/corpo1.jpg': 'assets/krita/splash/corpo1.jpg'
});
export const resolveKritaSplashResource = alias => kritaSplashResources[alias] || null;

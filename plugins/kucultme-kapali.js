// R8 kod küçültmesi, Expo'nun yansıma ile kurduğu görünümlerin (3D sahne, kamera)
// yapıcılarını siliyor ve uygulama açılırken çöküyor. Bu yüzden küçültme kapalı.
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    const before = c.modResults.contents;
    c.modResults.contents = before
      .replace(/\bminifyEnabled\b[^\n]*/g, 'minifyEnabled false')
      .replace(/\bshrinkResources\b[^\n]*/g, 'shrinkResources false');
    // Şablon değişirse sessizce küçültülmüş APK üretme.
    if (c.modResults.contents === before) throw new Error('minifyEnabled satırı bulunamadı');
    return c;
  });

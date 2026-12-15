// Yatay ekran, telefon 180° çevrilince de döner (Android). Döndürme kilidi açık olsa da sensöre uyar.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    activity.$['android:screenOrientation'] = 'sensorLandscape';
    return c;
  });

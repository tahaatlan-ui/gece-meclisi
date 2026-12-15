// three'nin CommonJS dosyası (three.cjs) 0.187'de Node'a özgü process.emitWarning
// çağırır ve uygulama açılırken çöker. Her yerde ES modülü sürümü kullanılır.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Derlemede hazırlanan köy dosyası (scripts/bake.ts).
config.resolver.assetExts.push('bin');
const three = path.join(__dirname, 'node_modules', 'three', 'build', 'three.module.js');

config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === 'three' ? { type: 'sourceFile', filePath: three } : context.resolveRequest(context, moduleName, platform);

module.exports = config;

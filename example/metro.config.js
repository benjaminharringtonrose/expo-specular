const { getDefaultConfig } = require('expo/metro-config');
const { withSpecular } = require('expo-specular/metro');

module.exports = withSpecular(getDefaultConfig(__dirname));

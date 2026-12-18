const appJson = require("./app.json");

const isProduction = process.env.EAS_BUILD_PROFILE === "production";
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

if (isProduction && (!apiUrl || !apiUrl.startsWith("https://"))) {
  throw new Error("Build production membutuhkan EXPO_PUBLIC_API_URL dengan HTTPS.");
}

module.exports = ({ config }) => ({
  ...appJson.expo,
  ...config,
  plugins: [
    ...(appJson.expo.plugins || []),
    [
      "expo-build-properties",
      {
        android: {
          usesCleartextTraffic: !isProduction,
        },
      },
    ],
  ],
});

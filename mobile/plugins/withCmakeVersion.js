const {withAppBuildGradle} = require('expo/config-plugins');

// The default CMake of the Android SDK (3.22.1) ships with a version of ninja
// that fails on paths longer than 260 characters on Windows, which the native
// code of react-native-gesture-handler and safe-area-context exceeds.
// Windows must also allow long paths (LongPathsEnabled = 1 in the registry).
module.exports = (config, {version}) =>
  withAppBuildGradle(config, gradleConfig => {
    const {modResults} = gradleConfig;
    const block = `    externalNativeBuild {
        cmake {
            version "${version}"
        }
    }
`;
    if (!modResults.contents.includes(block)) {
      modResults.contents = modResults.contents.replace(
        /^android \{\r?\n/m,
        match => match + block,
      );
    }
    return gradleConfig;
  });

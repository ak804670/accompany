const { withMainApplication, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const LIVEKIT_PROGUARD_RULES = `
# LiveKit Prefixed WebRTC ProGuard Rules
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keepclasseswithmembernames,includedescriptorclasses class livekit.org.webrtc.** {
    native <methods>;
}

-keepclasseswithmembers,includedescriptorclasses class * {
    @livekit.**.CalledByNative <methods>;
}

-keepclasseswithmembers,includedescriptorclasses class * {
    @livekit.**.CalledByNativeUnchecked <methods>;
}

-keep class livekit.org.webrtc.** { *; }
-keep class livekit.org.jni_zero.** { *; }
-keep class com.oney.WebRTCModule.** { *; }
-keep class com.livekit.reactnative.** { *; }

-dontwarn livekit.org.webrtc.**
-dontwarn livekit.org.jni_zero.**
-dontwarn com.oney.WebRTCModule.**
-dontwarn com.livekit.reactnative.**
`;

module.exports = function withLiveKitMainApplication(config) {
  config = withMainApplication(config, (modConfig) => {
    if (modConfig.modResults.language !== 'kt') return modConfig;

    let source = modConfig.modResults.contents;
    if (!source.includes('import com.livekit.reactnative.LiveKitReactNative')) {
      source = source.replace(
        /^import /m,
        'import com.livekit.reactnative.LiveKitReactNative\nimport com.livekit.reactnative.audio.AudioType\nimport ',
      );
    }
    if (!source.includes('LiveKitReactNative.setup(this')) {
      source = source.replace('super.onCreate()', 'super.onCreate()\n    LiveKitReactNative.setup(this, AudioType.CommunicationAudioType())');
    }
    modConfig.modResults.contents = source;
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro'
      );
      if (fs.existsSync(proguardPath)) {
        const content = fs.readFileSync(proguardPath, 'utf8');
        if (!content.includes('LiveKit Prefixed WebRTC ProGuard Rules')) {
          fs.appendFileSync(proguardPath, LIVEKIT_PROGUARD_RULES);
        }
      }
      return modConfig;
    },
  ]);

  return config;
};

import 'react-native-gesture-handler';
import './global.css';

import { registerRootComponent } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { registerGlobals } from '@livekit/react-native';

import { App } from '@/shell/App';

try {
  registerGlobals();
} catch (error) {
  console.warn('Failed to register LiveKit globals at startup:', error);
}

SplashScreen.preventAutoHideAsync().catch(() => undefined);

registerRootComponent(App);

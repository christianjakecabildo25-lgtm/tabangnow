import Constants from 'expo-constants';
import { Platform } from 'react-native';

const PORT = 5000;

function getHost() {
  if (Platform.OS === 'web') return 'localhost';
  // Expo knows the computer's Wi-Fi address, e.g. "192.168.1.5:8081"
  const hostUri = Constants.expoConfig?.hostUri;
  return hostUri ? hostUri.split(':')[0] : 'localhost';
}

export const API_URL = `http://${getHost()}:${PORT}/api/v1`;
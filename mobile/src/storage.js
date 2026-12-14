import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'tabangnow_token';

export async function saveToken(token) {
  if (Platform.OS === 'web') {
    try { localStorage.setItem(KEY, token); } catch (e) {}
    return;
  }
  await SecureStore.setItemAsync(KEY, token);
}

export async function getToken() {
  if (Platform.OS === 'web') {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  return SecureStore.getItemAsync(KEY);
}

export async function clearToken() {
  if (Platform.OS === 'web') {
    try { localStorage.removeItem(KEY); } catch (e) {}
    return;
  }
  await SecureStore.deleteItemAsync(KEY);
}
/**
 * DeviceIdentity - Generates and persists a unique device UUID and display name.
 * Uses AsyncStorage for persistence across app launches.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const DEVICE_ID_KEY = '@vartalab_device_id';
const DEVICE_NAME_KEY = '@vartalab_device_name';

function generateUUID(): string {
  // Simple UUID v4 generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function generateDefaultName(): string {
  const adjectives = ['Shadow', 'Cipher', 'Ghost', 'Phantom', 'Stealth', 'Echo', 'Raven', 'Viper', 'Onyx', 'Storm'];
  const nouns = ['Agent', 'Node', 'Unit', 'Cell', 'Hawk', 'Wolf', 'Fox', 'Lynx', 'Cobra', 'Falcon'];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 100);
  return `${adj}${noun}${num}`;
}

class DeviceIdentityManager {
  private deviceId: string | null = null;
  private deviceName: string | null = null;

  async initialize(): Promise<void> {
    // Load or create device ID
    let storedId = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!storedId) {
      storedId = generateUUID();
      await AsyncStorage.setItem(DEVICE_ID_KEY, storedId);
    }
    this.deviceId = storedId;

    // Load or create device name
    let storedName = await AsyncStorage.getItem(DEVICE_NAME_KEY);
    if (!storedName) {
      storedName = generateDefaultName();
      await AsyncStorage.setItem(DEVICE_NAME_KEY, storedName);
    }
    this.deviceName = storedName;
  }

  getDeviceId(): string {
    if (!this.deviceId) {
      throw new Error('DeviceIdentity not initialized. Call initialize() first.');
    }
    return this.deviceId;
  }

  getDeviceName(): string {
    if (!this.deviceName) {
      throw new Error('DeviceIdentity not initialized. Call initialize() first.');
    }
    return this.deviceName;
  }

  async setDeviceName(name: string): Promise<void> {
    this.deviceName = name;
    await AsyncStorage.setItem(DEVICE_NAME_KEY, name);
  }
}

export const DeviceIdentity = new DeviceIdentityManager();

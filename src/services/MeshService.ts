/**
 * MeshService - Core mesh networking layer for VartaLab.
 *
 * Uses react-native-wifi-p2p for Wi-Fi Direct communication.
 * Implements flooding-based mesh relay protocol:
 *   - Messages carry: id, senderId, targetId, content, ttl, timestamp
 *   - If a received message is not for this device, it's relayed to all other peers
 *   - TTL prevents infinite loops; message ID dedup prevents re-forwarding
 */

import {
  initialize,
  startDiscoveringPeers,
  stopDiscoveringPeers,
  connect,
  cancelConnect,
  createGroup,
  removeGroup,
  getAvailablePeers,
  getConnectionInfo,
  sendMessage,
  sendMessageTo,
  receiveMessage,
  subscribeOnPeersUpdates,
  subscribeOnConnectionInfoUpdates,
} from 'react-native-wifi-p2p';
import { PermissionsAndroid, Platform } from 'react-native';
import { DeviceIdentity } from './DeviceIdentity';
import { CryptoService } from './CryptoService';

// ─── Types ────────────────────────────────────────────

export interface MeshMessage {
  id: string;
  senderId: string;
  senderName: string;
  targetId: string;     // '*' for broadcast
  content: string;       // encrypted content
  ttl: number;
  timestamp: number;
  type: 'chat' | 'discovery' | 'ack';
}

export interface PeerInfo {
  deviceAddress: string;
  deviceName: string;
  isGroupOwner: boolean;
  status: number;
  primaryDeviceType?: string;
  secondaryDeviceType?: string;
}

export interface ConnectedPeer {
  deviceAddress: string;
  deviceName: string;
  deviceId: string;
  isConnected: boolean;
}

export type MessageCallback = (message: MeshMessage, decryptedContent: string) => void;
export type PeerCallback = (peers: PeerInfo[]) => void;
export type ConnectionCallback = (info: any) => void;

// ─── Constants ────────────────────────────────────────

const MAX_TTL = 5;
const MAX_SEEN_MESSAGES = 500;
const MESSAGE_LISTEN_INTERVAL = 1000;

// ─── Service ──────────────────────────────────────────

class MeshNetworkService {
  private isInitialized = false;
  private isGroupOwner = false;
  private seenMessages: Set<string> = new Set();
  private messageCallbacks: MessageCallback[] = [];
  private peerCallbacks: PeerCallback[] = [];
  private connectionCallbacks: ConnectionCallback[] = [];
  private connectedPeers: Map<string, ConnectedPeer> = new Map();
  private clientAddresses: Set<string> = new Set(); // IPs of connected clients
  private messageListenerActive = false;
  private discoveredPeers: PeerInfo[] = [];

  // ─── Initialization ──────────────────────────────

  async init(): Promise<boolean> {
    if (this.isInitialized) {return true;}

    try {
      // Request permissions on Android
      if (Platform.OS === 'android') {
        const granted = await this.requestPermissions();
        if (!granted) {
          console.warn('[MeshService] Permissions not granted');
          return false;
        }
      }

      // Initialize Wi-Fi P2P
      try {
        await initialize();
      } catch (e: any) {
        if (e?.code === '0x2' || e?.message?.includes('initialized once')) {
          console.log('[MeshService] Native module already initialized.');
        } else {
          throw e; // rethrow other errors
        }
      }

      // Subscribe to peer discovery updates
      subscribeOnPeersUpdates(({ devices }: { devices: PeerInfo[] }) => {
        this.discoveredPeers = devices;
        this.peerCallbacks.forEach(cb => cb(devices));
      });

      // Subscribe to connection updates
      subscribeOnConnectionInfoUpdates((info: any) => {
        this.isGroupOwner = info?.isGroupOwner || false;
        
        // Always ensure we are listening if connected
        if (info?.groupFormed) {
          this.startMessageListener();
          // If we are a client, start the heartbeat process so the GO learns our IP
          if (!this.isGroupOwner) {
            this.sendHeartbeat();
          }
        } else {
          this.messageListenerActive = false;
        }

        this.connectionCallbacks.forEach(cb => cb(info));
      });

      this.isInitialized = true;
      console.log('[MeshService] Initialized successfully');
      return true;
    } catch (error) {
      console.error('[MeshService] Init failed:', error);
      return false;
    }
  }

  private async requestPermissions(): Promise<boolean> {
    try {
      const permissions = [
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ];

      // Android 13+ needs NEARBY_WIFI_DEVICES
      if (Platform.Version >= 33) {
        permissions.push(
          'android.permission.NEARBY_WIFI_DEVICES' as any
        );
      }

      const results = await PermissionsAndroid.requestMultiple(permissions);
      return Object.values(results).every(
        result => result === PermissionsAndroid.RESULTS.GRANTED
      );
    } catch (error) {
      console.error('[MeshService] Permission request failed:', error);
      return false;
    }
  }

  // ─── Peer Discovery ──────────────────────────────

  async startDiscovery(): Promise<boolean> {
    try {
      let retries = 3;
      while (retries > 0) {
        try {
          await startDiscoveringPeers();
          console.log('[MeshService] Discovery started');
          return true;
        } catch (error: any) {
          console.log(`[MeshService] Discovery attempt failed. Retries left: ${retries - 1}`, error);
          retries--;
          if (retries === 0) throw error;
          await this.sleep(1000);
        }
      }
      return false;
    } catch (error) {
      console.error('[MeshService] Discovery failed completely:', error);
      return false;
    }
  }

  async stopDiscovery(): Promise<void> {
    try {
      await stopDiscoveringPeers();
    } catch (error) {
      console.error('[MeshService] Stop discovery failed:', error);
    }
  }

  async getAvailablePeersList(): Promise<PeerInfo[]> {
    try {
      const { devices } = await getAvailablePeers();
      this.discoveredPeers = devices;
      return devices;
    } catch (error) {
      console.error('[MeshService] Get peers failed:', error);
      return [];
    }
  }

  getDiscoveredPeers(): PeerInfo[] {
    return this.discoveredPeers;
  }

  // ─── Connection Management ────────────────────────

  async connectToPeer(deviceAddress: string): Promise<boolean> {
    try {
      console.log('[MeshService] Initiating connection to:', deviceAddress);
      await connect(deviceAddress);
      // We rely on subscribeOnConnectionInfoUpdates to set flags and trigger heartbeats later
      return true;
    } catch (error) {
      console.error('[MeshService] Connect failed:', error);
      return false;
    }
  }

  async createMeshGroup(): Promise<boolean> {
    try {
      try {
        await removeGroup();
      } catch (e) {
        // Ignore
      }
      try {
        // Aggressive teardown: explicitly disconnect any stuck sessions
        await cancelConnect();
      } catch (e) {
        // Ignore
      }
      
      // Retry logic for Android's ERROR_BUSY (code: 2)
      let retries = 3;
      while (retries > 0) {
        try {
          await createGroup();
          this.isGroupOwner = true;
          console.log('[MeshService] Group created (this device is owner)');
          return true;
        } catch (error: any) {
          console.log(`[MeshService] Create group attempt failed. Retries left: ${retries - 1}`, error);
          retries--;
          if (retries === 0) throw error;
          await this.sleep(1000); // Wait 1s before retrying
        }
      }
      return false;
    } catch (error) {
      console.error('[MeshService] Create group failed completely:', error);
      return false;
    }
  }

  async disconnectFromPeer(): Promise<void> {
    try {
      this.messageListenerActive = false;
      this.clientAddresses.clear();
      if (this.isGroupOwner) {
        await removeGroup();
      } else {
        await cancelConnect();
      }
      this.connectedPeers.clear();
    } catch (error) {
      console.error('[MeshService] Disconnect failed:', error);
    }
  }

  // ─── Message Sending ──────────────────────────────

  async sendChatMessage(targetId: string, content: string): Promise<boolean> {
    const message: MeshMessage = {
      id: this.generateMessageId(),
      senderId: DeviceIdentity.getDeviceId(),
      senderName: DeviceIdentity.getDeviceName(),
      targetId,
      content: CryptoService.encrypt(content),
      ttl: MAX_TTL,
      timestamp: Date.now(),
      type: 'chat',
    };

    return this.sendMeshMessage(message);
  }

  async broadcastMessage(content: string): Promise<boolean> {
    return this.sendChatMessage('*', content);
  }

  private async sendMeshMessage(message: MeshMessage): Promise<boolean> {
    try {
      // Mark as seen to prevent echo
      this.seenMessages.add(message.id);
      this.trimSeenMessages();

      const serialized = JSON.stringify(message);
      await this.transmitRawMessage(serialized);
      
      console.log('[MeshService] Message sent:', message.id);
      return true;
    } catch (error) {
      console.error('[MeshService] Send failed:', error);
      return false;
    }
  }
  
  private async transmitRawMessage(serialized: string): Promise<void> {
    // If we are Group Owner, we must send to each known client IP individually
    if (this.isGroupOwner) {
      if (this.clientAddresses.size === 0) {
        console.log('[MeshService] GO has no client IPs recorded yet to send to!');
        return;
      }
      for (const address of this.clientAddresses) {
        try {
          await sendMessageTo(serialized, address);
        } catch (e) {
          console.debug(`[MeshService] Failed sending to client ${address}`, e);
        }
      }
    } else {
      // Clients just send directly to GO
      // Important: Force the native module to initialize wifiP2pInfo to prevent NPE
      await getConnectionInfo();
      await sendMessage(serialized);
    }
  }
  
  private async sendHeartbeat() {
    const message: MeshMessage = {
      id: this.generateMessageId(),
      senderId: DeviceIdentity.getDeviceId(),
      senderName: DeviceIdentity.getDeviceName(),
      targetId: '*',
      content: CryptoService.encrypt('HEARTBEAT'),
      ttl: 1,
      timestamp: Date.now(),
      type: 'discovery',
    };
    
    // The Group Owner needs a moment to open its server socket.
    // Retry sending the heartbeat until the GO is successfully reachable.
    for (let i = 0; i < 5; i++) {
        try {
            await this.sleep(1000); // Delay before attempt
            // Important: Force the native module to initialize wifiP2pInfo to prevent NPE
            await getConnectionInfo();
            await sendMessage(JSON.stringify(message));
            this.seenMessages.add(message.id);
            console.log('[MeshService] Heartbeat sent successfully. GO is ready.');
            return; // Success
        } catch(e) {
            console.debug(`[MeshService] Waiting for GO to be ready to receive heartbeat... (attempt ${i + 1})`);
        }
    }
    console.warn('[MeshService] Heartbeat failed after 5 retries. GO might not be listening.');
  }

  // ─── Message Receiving & Relay ─────────────────────

  private startMessageListener(): void {
    if (this.messageListenerActive) {return;}
    this.messageListenerActive = true;

    const listen = async () => {
      while (this.messageListenerActive) {
        try {
          // Use { meta: true } to extract the underlying client IP
          const result: any = await receiveMessage({ meta: true });
          console.log('[MeshService] Raw receive object:', result);
          if (result) {
            let rawStr = result;
            if (result.message) {
              rawStr = result.message;
              if (result.fromAddress) {
                // Register the sender's IP so we can route back to them later
                console.log('[MeshService] Registered client IP:', result.fromAddress);
                this.clientAddresses.add(result.fromAddress);
              }
            }
            console.log('[MeshService] Extracted payload snippet:', rawStr.substring(0, 50));
            this.handleIncomingMessage(rawStr);
          }
        } catch (error) {
          // receiveMessage may throw when no message; that's ok
          // console.debug('[MeshService] Listen cycle:', error);
        }

        // Brief pause between listen cycles
        await this.sleep(MESSAGE_LISTEN_INTERVAL);
      }
    };

    listen();
  }

  private async handleIncomingMessage(raw: string): Promise<void> {
    try {
      const message: MeshMessage = JSON.parse(raw);

      // Deduplication: skip if already seen
      if (this.seenMessages.has(message.id)) {
        return;
      }
      this.seenMessages.add(message.id);
      this.trimSeenMessages();

      const myId = DeviceIdentity.getDeviceId();

      // Check if message is for this device or is a broadcast
      if (message.targetId === myId || message.targetId === '*') {
        // Deliver to UI
        const decrypted = CryptoService.decrypt(message.content);
        this.messageCallbacks.forEach(cb => cb(message, decrypted));
      }

      // Relay: if message is NOT for this device (or is broadcast), and TTL > 0, forward it
      if (message.targetId !== myId && message.ttl > 0) {
        const relayMessage: MeshMessage = {
          ...message,
          ttl: message.ttl - 1,
        };
        try {
          await this.transmitRawMessage(JSON.stringify(relayMessage));
          console.log(
            `[MeshService] Relayed message ${message.id} (TTL: ${relayMessage.ttl})`
          );
        } catch (relayError) {
          console.debug('[MeshService] Relay failed:', relayError);
        }
      }
    } catch (error) {
      console.error('[MeshService] Parse message failed:', error);
    }
  }

  // ─── Event Subscriptions ──────────────────────────

  onMessage(callback: MessageCallback): () => void {
    this.messageCallbacks.push(callback);
    return () => {
      this.messageCallbacks = this.messageCallbacks.filter(cb => cb !== callback);
    };
  }

  onPeersUpdated(callback: PeerCallback): () => void {
    this.peerCallbacks.push(callback);
    return () => {
      this.peerCallbacks = this.peerCallbacks.filter(cb => cb !== callback);
    };
  }

  onConnectionChanged(callback: ConnectionCallback): () => void {
    this.connectionCallbacks.push(callback);
    return () => {
      this.connectionCallbacks = this.connectionCallbacks.filter(cb => cb !== callback);
    };
  }

  // ─── Helpers ──────────────────────────────────────

  private generateMessageId(): string {
    return `msg-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  }

  private trimSeenMessages(): void {
    if (this.seenMessages.size > MAX_SEEN_MESSAGES) {
      const arr = Array.from(this.seenMessages);
      this.seenMessages = new Set(arr.slice(arr.length - MAX_SEEN_MESSAGES / 2));
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getIsGroupOwner(): boolean {
    return this.isGroupOwner;
  }
}

export const MeshService = new MeshNetworkService();

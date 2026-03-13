# VartaLab – Secure P2P Mesh Communication Platform

Build a dark-themed, premium mobile app for **encrypted peer-to-peer messaging** that works without internet via Wi-Fi Direct. Devices communicate directly and **relay messages through intermediate nodes** (mesh networking) so user1→user3 goes through user2 if not in direct range.

## Architecture Overview

```mermaid
graph LR
    A[Device A] <-->|Wi-Fi Direct| B[Device B]
    B <-->|Wi-Fi Direct| C[Device C]
    A -.->|Relayed via B| C
```

**Mesh Protocol (Flooding with TTL):**
1. Each device has a unique `deviceId` (UUID generated on first launch)
2. Messages carry: `id`, `senderId`, `targetId`, `content`, `ttl`, `timestamp`
3. On receive: if `targetId === myId`, deliver to UI; otherwise decrement TTL and forward to all other connected peers
4. Message deduplication via a Set of seen message IDs

---

## Proposed Changes

### Design System

#### [NEW] [theme.ts](file:///c:/Users/ASUS/Desktop/vartalab/src/theme.ts)
Dark color palette (deep navy, electric cyan accents), font sizes, spacing.

---

### Mesh Networking Layer

#### [NEW] [MeshService.ts](file:///c:/Users/ASUS/Desktop/vartalab/src/services/MeshService.ts)
Core mesh networking service wrapping `react-native-wifi-p2p`:
- **`initialize()`** – init Wi-Fi P2P, request permissions
- **`startDiscovery()`** – discover nearby peers
- **`connectToPeer()`** – connect to a discovered peer
- **`sendMeshMessage(targetId, content)`** – send with routing header
- **`onMessageReceived(callback)`** – listener; auto-relays if not for this device
- **`getConnectedPeers()`** – list connected devices
- Flooding relay: forwards messages to all peers when target ≠ self, with TTL decrement and dedup

#### [NEW] [CryptoService.ts](file:///c:/Users/ASUS/Desktop/vartalab/src/services/CryptoService.ts)
Simple XOR cipher + base64 encoding for message encryption (hackathon-grade; demonstrates the concept of E2E encryption without heavy native crypto dependencies).

#### [NEW] [DeviceIdentity.ts](file:///c:/Users/ASUS/Desktop/vartalab/src/services/DeviceIdentity.ts)
Generates and persists a unique device UUID + display name using AsyncStorage.

---

### Screens

#### [NEW] [HomeScreen.tsx](file:///c:/Users/ASUS/Desktop/vartalab/src/screens/HomeScreen.tsx)
Premium dark landing page with animated glow, "Start Secure Chat" CTA, feature pills.

#### [NEW] [ChatListScreen.tsx](file:///c:/Users/ASUS/Desktop/vartalab/src/screens/ChatListScreen.tsx)
- Discovery panel: shows nearby discovered peers
- Connect button per peer
- Active connections list → tap to open chat
- Floating "Scan for Peers" button

#### [NEW] [ChatScreen.tsx](file:///c:/Users/ASUS/Desktop/vartalab/src/screens/ChatScreen.tsx)
- Real message exchange via `MeshService.sendMeshMessage()`
- Message bubbles (sent = cyan, received = dark grey)
- Encryption indicator in header
- Messages auto-relay to target if not directly connected

---

### Navigation

#### [NEW] [navigation.tsx](file:///c:/Users/ASUS/Desktop/vartalab/src/navigation.tsx)
React Navigation stack: Home → ChatList → Chat.

---

### Entry Point

#### [MODIFY] [App.tsx](file:///c:/Users/ASUS/Desktop/vartalab/App.tsx)
Wire navigation + SafeAreaProvider + dark StatusBar.

---

### Dependencies to Install

| Package | Purpose |
|---------|---------|
| `react-native-wifi-p2p` | Wi-Fi Direct P2P communication |
| `@react-native-async-storage/async-storage` | Persist device identity |
| `@react-navigation/native` | Navigation container |
| `@react-navigation/native-stack` | Stack navigator |
| `react-native-screens` | Native screen optimization |

---

## Verification Plan

### Manual Verification (2+ Android devices)
1. Install app on 2+ Android devices
2. Both devices tap "Start Secure Chat" → see ChatList
3. Tap "Scan for Peers" → devices discover each other
4. Connect → open chat → send messages back and forth
5. **Mesh relay test**: Add a 3rd device, move device A out of range of C but keep B in range of both → A's messages to C route through B

> [!IMPORTANT]
> Wi-Fi Direct requires Android physical devices (not emulator). The user will need 2+ phones to test real P2P. For single-device testing, the UI and navigation flow can be verified on an emulator.

/**
 * ChatListScreen - Peer discovery & connection management
 * Shows discovered peers, active connections, and peer scanning
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  Animated,
  RefreshControl,
} from 'react-native';
import { Colors, Spacing, FontSize, BorderRadius, Shadows } from '../theme';
import { MeshService, PeerInfo } from '../services/MeshService';
import { DeviceIdentity } from '../services/DeviceIdentity';

interface ChatListScreenProps {
  navigation: any;
}

const ChatListScreen: React.FC<ChatListScreenProps> = ({ navigation }) => {
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isHosting, setIsHosting] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isConnecting, setIsConnecting] = useState<string | null>(null);
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const scanPulse = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    initializeServices();
  }, []);

  useEffect(() => {
    if (isScanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanPulse, { toValue: 1.2, duration: 800, useNativeDriver: true }),
          Animated.timing(scanPulse, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    } else {
      scanPulse.setValue(1);
    }
  }, [isScanning, scanPulse]);

  const initializeServices = async () => {
    try {
      await DeviceIdentity.initialize();
      setDeviceName(DeviceIdentity.getDeviceName());
      setDeviceId(DeviceIdentity.getDeviceId());

      const success = await MeshService.init();
      setIsInitialized(success);

      if (success) {
        // Subscribe to peer updates
        MeshService.onPeersUpdated((updatedPeers) => {
          setPeers(updatedPeers);
        });
      } else {
        Alert.alert(
          'Permission Required',
          'VartaLab needs Location permission for Wi-Fi Direct peer discovery.'
        );
      }
    } catch (error) {
      console.error('Init failed:', error);
    }
  };

  const handleScanPeers = async () => {
    if (!isInitialized) {
      Alert.alert('Not Ready', 'Mesh networking is not initialized.');
      return;
    }

    setIsScanning(true);
    try {
      await MeshService.startDiscovery();
      // Wait a bit for peers to accumulate
      setTimeout(async () => {
        const found = await MeshService.getAvailablePeersList();
        setPeers(found);
        setIsScanning(false);
      }, 5000);
    } catch (error) {
      setIsScanning(false);
      Alert.alert('Scan Failed', 'Could not scan for peers. Ensure Wi-Fi is enabled.');
    }
  };

  const handleCreateGroup = async () => {
    setIsHosting(true);
    try {
      const success = await MeshService.createMeshGroup();
      if (success) {
        Alert.alert('Group Created', 'Your device is now a mesh relay node. Other devices can connect to you.');
      } else {
        Alert.alert('Host Failed', 'Could not create a mesh group. Please turn your Wi-Fi OFF and ON again, then retry.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to create group.');
    } finally {
      setIsHosting(false);
    }
  };

  const handleConnectPeer = async (peer: PeerInfo) => {
    setIsConnecting(peer.deviceAddress);
    try {
      const success = await MeshService.connectToPeer(peer.deviceAddress);
      if (success) {
        setConnectedAddress(peer.deviceAddress);
        navigation.navigate('Chat', {
          peerAddress: peer.deviceAddress,
          peerName: peer.deviceName || 'Unknown Peer',
        });
      } else {
        Alert.alert('Connection Failed', 'Could not connect to peer.');
      }
    } catch (error) {
      Alert.alert('Error', 'Connection attempt failed.');
    } finally {
      setIsConnecting(null);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const found = await MeshService.getAvailablePeersList();
    setPeers(found);
    setRefreshing(false);
  }, []);

  const renderPeerItem = ({ item }: { item: PeerInfo }) => {
    const isConnected = item.deviceAddress === connectedAddress;
    const isLoading = item.deviceAddress === isConnecting;

    return (
      <TouchableOpacity
        style={[styles.peerCard, isConnected && styles.peerCardConnected]}
        onPress={() => isConnected
          ? navigation.navigate('Chat', {
              peerAddress: item.deviceAddress,
              peerName: item.deviceName || 'Unknown Peer',
            })
          : handleConnectPeer(item)
        }
        activeOpacity={0.7}
        disabled={isLoading}
      >
        <View style={[styles.peerAvatar, isConnected && styles.peerAvatarConnected]}>
          <Text style={styles.peerAvatarText}>
            {(item.deviceName || '?')[0].toUpperCase()}
          </Text>
          {isConnected && <View style={styles.onlineDot} />}
        </View>

        <View style={styles.peerInfo}>
          <Text style={styles.peerName}>{item.deviceName || 'Unknown Device'}</Text>
          <Text style={styles.peerAddress}>
            {item.deviceAddress.substring(0, 17)}
          </Text>
          <View style={styles.peerStatusRow}>
            <View style={[styles.statusBadge, isConnected ? styles.statusConnected : styles.statusAvailable]}>
              <Text style={styles.statusText}>
                {isConnected ? '● Connected' : '○ Available'}
              </Text>
            </View>
            <Text style={styles.encryptedBadge}>🔐 E2E</Text>
          </View>
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.cyan} />
        ) : (
          <Text style={styles.connectArrow}>
            {isConnected ? '💬' : '→'}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>📡</Text>
      <Text style={styles.emptyTitle}>No Peers Found</Text>
      <Text style={styles.emptyText}>
        Tap "Scan for Peers" to discover nearby{'\n'}
        devices running VartaLab
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Mesh Network</Text>
          <Text style={styles.headerSubtitle}>
            Your node: {deviceName}
          </Text>
        </View>
        <TouchableOpacity 
          style={[styles.createGroupBtn, isHosting && { opacity: 0.7 }]} 
          onPress={handleCreateGroup}
          disabled={isHosting}
        >
          {isHosting ? (
            <ActivityIndicator size="small" color={Colors.cyan} />
          ) : (
            <Text style={styles.createGroupText}>🌐 Host</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Device ID Badge */}
      <View style={styles.deviceBadge}>
        <Text style={styles.deviceBadgeLabel}>Device ID</Text>
        <Text style={styles.deviceBadgeId}>{deviceId.substring(0, 8)}...</Text>
        <View style={styles.meshIndicator}>
          <Text style={styles.meshIndicatorText}>
            {isInitialized ? '🟢 Mesh Ready' : '🔴 Offline'}
          </Text>
        </View>
      </View>

      {/* Peers List */}
      <FlatList
        data={peers}
        renderItem={renderPeerItem}
        keyExtractor={(item) => item.deviceAddress}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.cyan}
            colors={[Colors.cyan]}
          />
        }
      />

      {/* Scan FAB */}
      <Animated.View style={[styles.fabContainer, { transform: [{ scale: scanPulse }] }]}>
        <TouchableOpacity
          style={[styles.fab, isScanning && styles.fabScanning]}
          onPress={handleScanPeers}
          disabled={isScanning}
          activeOpacity={0.8}
        >
          {isScanning ? (
            <ActivityIndicator color={Colors.bgPrimary} size="small" />
          ) : (
            <Text style={styles.fabIcon}>📡</Text>
          )}
          <Text style={styles.fabText}>
            {isScanning ? 'Scanning...' : 'Scan Peers'}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgPrimary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.md,
  },
  headerTitle: {
    fontSize: FontSize.xxl,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  createGroupBtn: {
    backgroundColor: Colors.bgCard,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.borderAccent,
  },
  createGroupText: {
    fontSize: FontSize.sm,
    color: Colors.cyan,
    fontWeight: '600',
  },

  // Device badge
  deviceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    backgroundColor: Colors.bgCard,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  deviceBadgeLabel: {
    fontSize: FontSize.xs,
    color: Colors.textMuted,
    marginRight: Spacing.sm,
  },
  deviceBadgeId: {
    fontSize: FontSize.sm,
    color: Colors.textAccent,
    fontWeight: '600',
    fontFamily: 'monospace',
    flex: 1,
  },
  meshIndicator: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingVertical: 4,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  meshIndicatorText: {
    fontSize: FontSize.xs,
    color: Colors.emerald,
    fontWeight: '600',
  },

  // Peer cards
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 120,
  },
  peerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  peerCardConnected: {
    borderColor: Colors.cyan,
    backgroundColor: 'rgba(6, 182, 212, 0.05)',
  },
  peerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.bgSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  peerAvatarConnected: {
    borderColor: Colors.cyan,
  },
  peerAvatarText: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  onlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.online,
    borderWidth: 2,
    borderColor: Colors.bgCard,
  },
  peerInfo: {
    flex: 1,
  },
  peerName: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  peerAddress: {
    fontSize: FontSize.xs,
    color: Colors.textMuted,
    fontFamily: 'monospace',
    marginBottom: Spacing.xs,
  },
  peerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.full,
  },
  statusConnected: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  statusAvailable: {
    backgroundColor: 'rgba(100, 116, 139, 0.15)',
  },
  statusText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  encryptedBadge: {
    fontSize: FontSize.xs,
    color: Colors.cyan,
  },
  connectArrow: {
    fontSize: 22,
    color: Colors.cyan,
    marginLeft: Spacing.sm,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyIcon: {
    fontSize: 60,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },

  // FAB
  fabContainer: {
    position: 'absolute',
    bottom: Spacing.xl,
    alignSelf: 'center',
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cyan,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.full,
    ...Shadows.glow,
  },
  fabScanning: {
    backgroundColor: Colors.purple,
  },
  fabIcon: {
    fontSize: 18,
    marginRight: Spacing.sm,
  },
  fabText: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.bgPrimary,
  },
});

export default ChatListScreen;

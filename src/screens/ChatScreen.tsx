/**
 * ChatScreen - Encrypted P2P messaging interface
 * Sends and receives messages via MeshService with relay support
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { Colors, Spacing, FontSize, BorderRadius } from '../theme';
import { MeshService, MeshMessage } from '../services/MeshService';
import { DeviceIdentity } from '../services/DeviceIdentity';

interface ChatMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: number;
  isMine: boolean;
  isEncrypted: boolean;
  relayHops?: number;
}

interface ChatScreenProps {
  route: any;
  navigation: any;
}

const ChatScreen: React.FC<ChatScreenProps> = ({ route, navigation }) => {
  const { peerName, peerAddress } = route.params;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isConnected, setIsConnected] = useState(true);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });

    // Subscribe to incoming messages
    const unsubscribe = MeshService.onMessage(
      (message: MeshMessage, decryptedContent: string) => {
        const newMsg: ChatMessage = {
          id: message.id,
          text: decryptedContent,
          senderId: message.senderId,
          senderName: message.senderName,
          timestamp: message.timestamp,
          isMine: false,
          isEncrypted: true,
        };

        setMessages(prev => [...prev, newMsg]);
      }
    );

    // Monitor connection status
    const unsubConn = MeshService.onConnectionChanged((info: any) => {
      setIsConnected(!!info?.groupFormed);
    });

    return () => {
      unsubscribe();
      unsubConn();
    };
  }, [navigation]);

  const handleSend = async () => {
    if (!inputText.trim()) {return;}

    const myId = DeviceIdentity.getDeviceId();
    const myName = DeviceIdentity.getDeviceName();
    const text = inputText.trim();

    // Add to local messages immediately
    const localMsg: ChatMessage = {
      id: `local-${Date.now()}`,
      text,
      senderId: myId,
      senderName: myName,
      timestamp: Date.now(),
      isMine: true,
      isEncrypted: true,
    };

    setMessages(prev => [...prev, localMsg]);
    setInputText('');

    // Send via mesh network (broadcasts to connected peers)
    // The message will be relayed through intermediate nodes if needed
    await MeshService.broadcastMessage(text);
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const fadeAnim = new Animated.Value(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    return (
      <Animated.View
        style={[
          styles.messageBubbleContainer,
          item.isMine ? styles.myMessageContainer : styles.theirMessageContainer,
          { opacity: fadeAnim },
        ]}
      >
        {!item.isMine && (
          <View style={styles.senderAvatar}>
            <Text style={styles.senderAvatarText}>
              {item.senderName[0].toUpperCase()}
            </Text>
          </View>
        )}
        <View
          style={[
            styles.messageBubble,
            item.isMine ? styles.myBubble : styles.theirBubble,
          ]}
        >
          {!item.isMine && (
            <Text style={styles.senderName}>{item.senderName}</Text>
          )}
          <Text style={[styles.messageText, item.isMine && styles.myMessageText]}>
            {item.text}
          </Text>
          <View style={styles.messageFooter}>
            <Text style={[styles.messageTime, item.isMine && styles.myTimeText]}>
              {formatTime(item.timestamp)}
            </Text>
            {item.isEncrypted && (
              <Text style={styles.encryptedIcon}>🔒</Text>
            )}
          </View>
        </View>
      </Animated.View>
    );
  };

  const renderEmptyChat = () => (
    <View style={styles.emptyChatState}>
      <Text style={styles.emptyChatIcon}>🔐</Text>
      <Text style={styles.emptyChatTitle}>End-to-End Encrypted</Text>
      <Text style={styles.emptyChatText}>
        Messages are encrypted and sent directly{'\n'}
        through the mesh network.{'\n\n'}
        If the peer is out of range, messages{'\n'}
        will relay through intermediate nodes.
      </Text>
      <View style={styles.securityBadges}>
        <View style={styles.secBadge}>
          <Text style={styles.secBadgeText}>🕸️ Mesh Relay</Text>
        </View>
        <View style={styles.secBadge}>
          <Text style={styles.secBadgeText}>👻 Zero Trace</Text>
        </View>
        <View style={styles.secBadge}>
          <Text style={styles.secBadgeText}>🔄 Forward Secrecy</Text>
        </View>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      {/* Custom Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <View style={styles.headerRow}>
            <Text style={styles.headerName}>{peerName}</Text>
            <View style={[styles.connectionDot, isConnected ? styles.dotOnline : styles.dotOffline]} />
          </View>
          <Text style={styles.headerStatus}>
            {isConnected ? '● Connected · Encrypted' : '○ Disconnected'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <View style={styles.encryptionBadge}>
            <Text style={styles.encryptionBadgeText}>🔐 E2E</Text>
          </View>
        </View>
      </View>

      {/* Relay indicator */}
      <View style={styles.relayBanner}>
        <Text style={styles.relayText}>
          🕸️ Mesh routing active · Messages relay through peers
        </Text>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        ListEmptyComponent={renderEmptyChat}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
        onLayout={() => flatListRef.current?.scrollToEnd()}
        inverted={false}
      />

      {/* Input Bar */}
      <View style={styles.inputContainer}>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type a secure message..."
            placeholderTextColor={Colors.textMuted}
            multiline
            maxLength={2000}
          />
        </View>
        <TouchableOpacity
          style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!inputText.trim()}
          activeOpacity={0.7}
        >
          <Text style={styles.sendIcon}>↑</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgPrimary,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.bgSecondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  backArrow: {
    fontSize: 20,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  headerInfo: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerName: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginRight: Spacing.sm,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotOnline: {
    backgroundColor: Colors.online,
  },
  dotOffline: {
    backgroundColor: Colors.offline,
  },
  headerStatus: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    marginLeft: Spacing.sm,
  },
  encryptionBadge: {
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.borderAccent,
  },
  encryptionBadgeText: {
    fontSize: FontSize.xs,
    color: Colors.cyan,
    fontWeight: '600',
  },

  // Relay banner
  relayBanner: {
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(139, 92, 246, 0.2)',
  },
  relayText: {
    fontSize: FontSize.xs,
    color: Colors.purple,
    textAlign: 'center',
    fontWeight: '500',
  },

  // Messages
  messagesList: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    flexGrow: 1,
  },
  messageBubbleContainer: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
    alignItems: 'flex-end',
  },
  myMessageContainer: {
    justifyContent: 'flex-end',
  },
  theirMessageContainer: {
    justifyContent: 'flex-start',
  },
  senderAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  senderAvatarText: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  messageBubble: {
    maxWidth: '75%',
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  myBubble: {
    backgroundColor: Colors.bgBubbleSent,
    borderBottomRightRadius: 4,
    marginLeft: 'auto',
  },
  theirBubble: {
    backgroundColor: Colors.bgBubbleReceived,
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontSize: FontSize.xs,
    color: Colors.cyan,
    fontWeight: '700',
    marginBottom: 4,
  },
  messageText: {
    fontSize: FontSize.md,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  myMessageText: {
    color: '#FFFFFF',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  messageTime: {
    fontSize: FontSize.xs,
    color: Colors.textMuted,
  },
  myTimeText: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  encryptedIcon: {
    fontSize: 10,
  },

  // Empty state
  emptyChatState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
  },
  emptyChatIcon: {
    fontSize: 50,
    marginBottom: Spacing.md,
  },
  emptyChatTitle: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  emptyChatText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  securityBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  secBadge: {
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  secBadgeText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    fontWeight: '600',
  },

  // Input
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.bgSecondary,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  inputWrapper: {
    flex: 1,
    backgroundColor: Colors.bgInput,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.md,
    marginRight: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    maxHeight: 120,
  },
  textInput: {
    fontSize: FontSize.md,
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm + 2,
    minHeight: 40,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: Colors.bgCard,
  },
  sendIcon: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.bgPrimary,
  },
});

export default ChatScreen;

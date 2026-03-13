/**
 * HomeScreen - Premium dark landing page for VartaLab
 * Features: animated glow, pulsing shield icon, feature pills, hero CTA
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
import { Colors, Spacing, FontSize, BorderRadius, Shadows } from '../theme';

const { width, height } = Dimensions.get('window');

// Floating particle for mesh network effect
const Particle = ({ delay, x, y, size }: { delay: number; x: number; y: number; size: number }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = () => {
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.loop(
            Animated.sequence([
              Animated.timing(opacity, { toValue: 0.6, duration: 2000, useNativeDriver: true }),
              Animated.timing(opacity, { toValue: 0.1, duration: 2000, useNativeDriver: true }),
            ])
          ),
          Animated.loop(
            Animated.sequence([
              Animated.timing(translateY, { toValue: -20, duration: 3000, useNativeDriver: true }),
              Animated.timing(translateY, { toValue: 20, duration: 3000, useNativeDriver: true }),
            ])
          ),
        ]),
      ]).start();
    };
    animate();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          left: x,
          top: y,
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    />
  );
};

// Shield icon built with Views
const ShieldIcon = () => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 1500, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0.8, duration: 1500, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
        ]),
      ])
    ).start();
  }, [pulseAnim, glowAnim]);

  return (
    <Animated.View style={[styles.shieldContainer, { transform: [{ scale: pulseAnim }] }]}>
      <Animated.View style={[styles.shieldGlow, { opacity: glowAnim }]} />
      <View style={styles.shield}>
        <Text style={styles.shieldIcon}>🛡️</Text>
      </View>
      <View style={styles.signalRing1} />
      <View style={styles.signalRing2} />
      <View style={styles.signalRing3} />
    </Animated.View>
  );
};

// Feature pill component
const FeaturePill = ({ icon, label }: { icon: string; label: string }) => (
  <View style={styles.featurePill}>
    <Text style={styles.featurePillIcon}>{icon}</Text>
    <Text style={styles.featurePillText}>{label}</Text>
  </View>
);

interface HomeScreenProps {
  navigation: any;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const fadeIn = useRef(new Animated.Value(0)).current;
  const slideUp = useRef(new Animated.Value(50)).current;
  const buttonScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeIn, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(slideUp, { toValue: 0, duration: 1000, useNativeDriver: true }),
      ]),
      Animated.spring(buttonScale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  }, [fadeIn, slideUp, buttonScale]);

  // Generate random particles
  const particles = Array.from({ length: 15 }, (_, i) => ({
    id: i,
    x: Math.random() * width,
    y: Math.random() * height,
    size: 3 + Math.random() * 5,
    delay: Math.random() * 2000,
  }));

  const handleStartChat = () => {
    navigation.navigate('ChatList');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bgPrimary} />

      {/* Floating particles */}
      {particles.map(p => (
        <Particle key={p.id} delay={p.delay} x={p.x} y={p.y} size={p.size} />
      ))}

      {/* Gradient overlay circles */}
      <View style={styles.gradientCircle1} />
      <View style={styles.gradientCircle2} />

      {/* Main content */}
      <Animated.View
        style={[
          styles.content,
          { opacity: fadeIn, transform: [{ translateY: slideUp }] },
        ]}
      >
        {/* Shield icon */}
        <ShieldIcon />

        {/* Title */}
        <Text style={styles.title}>VartaLab</Text>
        <Text style={styles.subtitle}>Encrypted. Decentralized. Unstoppable.</Text>

        {/* Description */}
        <Text style={styles.description}>
          Secure peer-to-peer messaging through mesh networks.{'\n'}
          No servers. No internet. No trace.
        </Text>

        {/* CTA Button */}
        <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={handleStartChat}
            activeOpacity={0.8}
          >
            <View style={styles.ctaGlow} />
            <Text style={styles.ctaIcon}>⚡</Text>
            <Text style={styles.ctaText}>Start Secure Chat</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Feature Pills */}
        <View style={styles.featureGrid}>
          <FeaturePill icon="🔐" label="E2E Encryption" />
          <FeaturePill icon="🕸️" label="Mesh Network" />
          <FeaturePill icon="👻" label="Zero Trace" />
          <FeaturePill icon="🔄" label="Forward Secrecy" />
        </View>
      </Animated.View>

      {/* Bottom version tag */}
      <Text style={styles.versionTag}>v1.0.0 · Hackathon Build</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    zIndex: 10,
  },

  // Gradient circles (background decoration)
  gradientCircle1: {
    position: 'absolute',
    width: 400,
    height: 400,
    borderRadius: 200,
    backgroundColor: 'rgba(6, 182, 212, 0.06)',
    top: -100,
    right: -100,
  },
  gradientCircle2: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
    bottom: -50,
    left: -80,
  },

  // Particles
  particle: {
    position: 'absolute',
    backgroundColor: Colors.cyan,
    zIndex: 1,
  },

  // Shield
  shieldContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  shieldGlow: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: Colors.cyanGlow,
  },
  shield: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: Colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.cyan,
    zIndex: 10,
  },
  shieldIcon: {
    fontSize: 40,
  },
  signalRing1: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.2)',
  },
  signalRing2: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.1)',
  },
  signalRing3: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.05)',
  },

  // Typography
  title: {
    fontSize: FontSize.hero,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: 2,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: FontSize.md,
    color: Colors.cyan,
    fontWeight: '600',
    letterSpacing: 3,
    textTransform: 'uppercase',
    marginBottom: Spacing.lg,
  },
  description: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },

  // CTA Button
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cyan,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.xl,
    marginBottom: Spacing.xxl,
    ...Shadows.glow,
    overflow: 'hidden',
  },
  ctaGlow: {
    position: 'absolute',
    top: -20,
    left: -20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  ctaIcon: {
    fontSize: 22,
    marginRight: Spacing.sm,
  },
  ctaText: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.bgPrimary,
    letterSpacing: 0.5,
  },

  // Feature pills
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  featurePillIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  featurePillText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    fontWeight: '600',
    letterSpacing: 0.5,
  },

  // Version
  versionTag: {
    position: 'absolute',
    bottom: Spacing.lg,
    fontSize: FontSize.xs,
    color: Colors.textMuted,
    letterSpacing: 1,
  },
});

export default HomeScreen;

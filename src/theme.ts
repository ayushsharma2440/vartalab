/**
 * VartaLab Design System
 * Dark cybersecurity aesthetic with electric cyan accents
 */

export const Colors = {
  // Backgrounds
  bgPrimary: '#0A0E1A',
  bgSecondary: '#111827',
  bgCard: '#1A1F35',
  bgInput: '#1E2340',
  bgBubbleSent: '#0E7490',
  bgBubbleReceived: '#1F2937',

  // Accents
  cyan: '#06B6D4',
  cyanLight: '#22D3EE',
  cyanGlow: 'rgba(6, 182, 212, 0.3)',
  cyanGlowStrong: 'rgba(6, 182, 212, 0.6)',
  emerald: '#10B981',
  purple: '#8B5CF6',
  amber: '#F59E0B',
  rose: '#F43F5E',

  // Text
  textPrimary: '#F1F5F9',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textAccent: '#22D3EE',

  // Borders
  border: '#1E293B',
  borderAccent: 'rgba(6, 182, 212, 0.3)',

  // Status
  online: '#10B981',
  offline: '#64748B',
  encrypted: '#06B6D4',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const FontSize = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 28,
  hero: 42,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
};

export const Shadows = {
  glow: {
    shadowColor: Colors.cyan,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
};

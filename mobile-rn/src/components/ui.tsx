import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useApp } from '../store';
import { font, radius } from '../theme';

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = useApp();
  return (
    <View
      style={[
        {
          backgroundColor: theme.surfaceSolid,
          borderColor: theme.border,
          borderWidth: 1,
          borderRadius: radius.lg,
          padding: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Btn({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useApp();
  const bg =
    variant === 'primary' ? theme.primary : variant === 'danger' ? 'rgba(239,68,68,0.12)' : theme.surface2;
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? theme.err : theme.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          backgroundColor: bg,
          borderColor: variant === 'ghost' ? theme.border : 'transparent',
          borderWidth: 1,
          paddingVertical: 12,
          paddingHorizontal: 16,
          borderRadius: radius.md,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon && <MaterialIcons name={icon} size={17} color={fg} />}
          <Text style={{ color: fg, fontWeight: font.bold, fontSize: 14 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboard,
  multiline,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboard?: 'default' | 'email-address' | 'numeric';
  multiline?: boolean;
}) {
  const { theme } = useApp();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: theme.text2, fontSize: 12, fontWeight: font.medium }}>{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.text3}
        secureTextEntry={secure}
        keyboardType={keyboard ?? 'default'}
        autoCapitalize="none"
        multiline={multiline}
        style={{
          backgroundColor: theme.surfaceSolid,
          borderColor: theme.borderStrong,
          borderWidth: 1,
          borderRadius: radius.md,
          paddingHorizontal: 13,
          paddingVertical: 11,
          color: theme.text,
          fontSize: 15,
          minHeight: multiline ? 96 : undefined,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

export function Badge({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'ok' | 'warn' | 'err' | 'brand' }) {
  const { theme } = useApp();
  const color = tone === 'ok' ? theme.ok : tone === 'warn' ? theme.warn : tone === 'err' ? theme.err : tone === 'brand' ? theme.primary : theme.text2;
  return (
    <View
      style={{
        borderColor: color,
        borderWidth: 1,
        backgroundColor: `${color}1a`,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: radius.pill,
      }}
    >
      <Text style={{ color, fontSize: 10.5, fontWeight: font.bold, textTransform: 'uppercase', letterSpacing: 0.4 }}>
        {text}
      </Text>
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  const { theme } = useApp();
  return (
    <Text
      style={{
        color: theme.text3,
        fontSize: 11,
        fontWeight: font.black,
        letterSpacing: 1.1,
        textTransform: 'uppercase',
        marginTop: 18,
        marginBottom: 8,
      }}
    >
      {children}
    </Text>
  );
}

export function Empty({ icon, text }: { icon: React.ComponentProps<typeof MaterialIcons>['name']; text: string }) {
  const { theme } = useApp();
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
      <MaterialIcons name={icon} size={34} color={theme.text3} />
      <Text style={{ color: theme.text3, fontSize: 13, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

export function Notice({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'ok' | 'err' | 'warn' }) {
  const { theme } = useApp();
  const color = tone === 'ok' ? theme.ok : tone === 'err' ? theme.err : tone === 'warn' ? theme.warn : theme.text2;
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: `${color}66`,
        backgroundColor: `${color}14`,
        borderRadius: radius.md,
        padding: 11,
        marginVertical: 8,
      }}
    >
      <Text style={{ color, fontSize: 12.5, lineHeight: 18 }}>{text}</Text>
    </View>
  );
}

export const textStyles = StyleSheet.create<Record<string, TextStyle>>({
  h1: { fontSize: 26, fontWeight: font.black, letterSpacing: -0.6 },
  h2: { fontSize: 18, fontWeight: font.black, letterSpacing: -0.3 },
  body: { fontSize: 14, lineHeight: 21 },
  small: { fontSize: 12, lineHeight: 17 },
});

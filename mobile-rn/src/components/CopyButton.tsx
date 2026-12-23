import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useApp } from '../store';
import { font, radius } from '../theme';

type Props = {
  text: string;
  label?: string;
  copiedLabel?: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  compact?: boolean;
  block?: boolean;
};

/** Custom gradient copy control — native clipboard ka koi default UI nahi, apna state. */
export default function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  icon = 'content-copy',
  compact = false,
  block = false,
}: Props) {
  const { theme } = useApp();
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy() {
    try {
      await Clipboard.setStringAsync(text);
      setDone(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1600);
    } catch {
      setDone(false);
    }
  }

  const colors: [string, string] = done ? ['#10b981', '#059669'] : [theme.primary, theme.primary2];

  return (
    <Pressable onPress={() => void copy()} disabled={!text} style={{ opacity: text ? 1 : 0.5, alignSelf: block ? 'stretch' : 'flex-start' }}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          paddingVertical: compact ? 5 : 9,
          paddingHorizontal: compact ? 9 : 13,
          borderRadius: compact ? radius.sm : radius.md,
        }}
      >
        <MaterialIcons name={done ? 'check' : icon} size={compact ? 13 : 15} color="#fff" />
        <Text style={{ color: '#fff', fontSize: compact ? 10.5 : 12.5, fontWeight: font.bold }}>
          {done ? copiedLabel : label}
        </Text>
      </LinearGradient>
    </Pressable>
  );
}

import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/store';
import { font } from '../src/theme';
import type { ThemeName } from '../src/theme';

const THEMES: { id: ThemeName; label: string; swatch: string[] }[] = [
  { id: 'light', label: 'Light', swatch: ['#E3FDFF', '#E9E4FF'] },
  { id: 'dark', label: 'Dark', swatch: ['#0b1020', '#141034'] },
  { id: 'blue', label: 'Blue', swatch: ['#0015FF', '#000B66'] },
];

export default function Settings() {
  const { theme, themeName, setTheme, user, signOut } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.grad1 }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn label="" variant="ghost" icon="arrow-back" onPress={() => router.back()} style={{ paddingHorizontal: 12 }} />
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>Settings</Text>
      </View>

      <SectionTitle>Appearance</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {THEMES.map((t) => (
          <Btn
            key={t.id}
            label={t.label}
            variant={themeName === t.id ? 'primary' : 'ghost'}
            onPress={() => setTheme(t.id)}
            style={{ flex: 1 }}
          />
        ))}
      </View>

      <SectionTitle>Account</SectionTitle>
      <Card style={{ gap: 6 }}>
        <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 14 }}>{user?.name || user?.email || 'Guest'}</Text>
        <Text style={{ color: theme.text3, fontSize: 12 }}>
          {user ? `${user.email} · ${user.role} · ${user.credits.toLocaleString('en-IN')} credits` : 'Sign in karke credits aur history sync karo.'}
        </Text>
      </Card>

      {user ? (
        <Btn label="Sign Out" variant="danger" icon="logout" onPress={async () => { await signOut(); router.replace('/'); }} />
      ) : (
        <Btn label="Sign In" icon="login" onPress={() => router.push('/login')} />
      )}

      <SectionTitle>About</SectionTitle>
      <Card style={{ gap: 4 }}>
        <Text style={{ color: theme.text2, fontSize: 12 }}>Zikriyon AI · ZEAIPC</Text>
        <Text style={{ color: theme.text3, fontSize: 11 }}>Founder: Arman Ansari · v1.0.0</Text>
      </Card>
    </ScrollView>
  );
}

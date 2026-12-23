import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Badge, Btn, Card, Empty, Field, Notice, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/store';
import { keysApi, PUBLIC_API_BASE, type ApiKey } from '../src/api';
import { font } from '../src/theme';

export default function Keys() {
  const { theme, user } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setKeys((await keysApi.list()).keys);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load keys');
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    if (!name.trim()) return;
    setBusy(true);
    setError('');
    try {
      const d = await keysApi.create({ name: name.trim(), rpm: 20, dailyRequests: 500, dailyTokens: 200000 });
      setRaw(d.rawKey);
      setName('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Key creation failed');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(k: ApiKey) {
    try {
      await keysApi.revoke(k.id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revoke failed');
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.grad1 }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn label="" variant="ghost" icon="arrow-back" onPress={() => router.back()} style={{ paddingHorizontal: 12 }} />
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>API Keys</Text>
      </View>

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.text3, fontSize: 11, fontWeight: font.bold, letterSpacing: 1 }}>PUBLIC API BASE</Text>
        <Text style={{ color: theme.text, fontSize: 13, fontWeight: font.bold }}>{PUBLIC_API_BASE}</Text>
        <Btn label="Copy base URL" variant="ghost" icon="content-copy" onPress={() => void Clipboard.setStringAsync(PUBLIC_API_BASE)} />
      </Card>

      {error ? <Notice text={error} tone="err" /> : null}
      {!user ? <Notice text="Sign in karke keys banao." tone="warn" /> : null}

      {user ? (
        <Card style={{ gap: 10 }}>
          <Field label="Key name" value={name} onChangeText={setName} placeholder="my-app" />
          <Btn label="Create key" icon="add" onPress={create} loading={busy} />
        </Card>
      ) : null}

      {raw ? (
        <Card style={{ gap: 8 }}>
          <Notice text="Copy your key now — ye sirf ek baar dikhta hai." tone="ok" />
          <Text style={{ color: theme.accent, fontFamily: 'monospace', fontSize: 12 }}>{raw}</Text>
          <Btn label="Copy key" icon="content-copy" onPress={() => void Clipboard.setStringAsync(raw)} />
          <Btn label="Saved" variant="ghost" onPress={() => setRaw('')} />
        </Card>
      ) : null}

      <SectionTitle>Your keys</SectionTitle>
      {keys.length === 0 ? (
        <Empty icon="vpn-key" text="Abhi koi key nahi hai." />
      ) : (
        keys.map((k) => (
          <Card key={k.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 14 }}>
                {k.name} · {k.prefix}…
              </Text>
              <Badge text={k.status} tone={k.status === 'active' ? 'ok' : 'err'} />
            </View>
            <Text style={{ color: theme.text3, fontSize: 11 }}>
              {k.rpm} rpm · {k.dailyRequests.toLocaleString('en-IN')} req/day · {k.dailyTokens.toLocaleString('en-IN')} tokens/day
            </Text>
            {k.status === 'active' ? <Btn label="Revoke" variant="danger" onPress={() => void revoke(k)} /> : null}
          </Card>
        ))
      )}

      <SectionTitle>Python SDK</SectionTitle>
      <Card>
        <Text style={{ color: theme.text2, fontFamily: 'monospace', fontSize: 11.5, lineHeight: 17 }}>
          {`pip install zeaipc\n\nfrom zeaipc import ZikriyonAI\n\nclient = ZikriyonAI(api_key="sk-arc-YOUR_KEY")\nprint(client.chat("Namaste, tum kaun ho?"))\n\nfor chunk in client.stream("Apna intro 2 lines mein do"):\n    print(chunk, end="", flush=True)`}
        </Text>
      </Card>
    </ScrollView>
  );
}

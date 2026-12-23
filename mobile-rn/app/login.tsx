import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, Field, Notice } from '../src/components/ui';
import { useGoogleSignIn } from '../src/googleAuth';
import { useApp } from '../src/store';
import { font } from '../src/theme';

export default function Login() {
  const { theme, signIn, signUp, refresh } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referral, setReferral] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const google = useGoogleSignIn(() => {
    void refresh();
    router.replace('/');
  });

  async function submit() {
    setBusy(true);
    setError('');
    try {
      if (mode === 'signup') await signUp(name, email.trim(), password, referral || undefined);
      else await signIn(email.trim(), password);
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kuch galat ho gaya');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.grad1 }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: insets.top + 24, gap: 16 }}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 26, fontWeight: font.black, color: theme.text, letterSpacing: -0.6 }}>
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </Text>
          <Text style={{ color: theme.text2, fontSize: 13, textAlign: 'center' }}>
            {mode === 'login' ? 'Sign in to continue to Zikriyon AI' : 'Chat history, ZIK Credits, UPI billing aur API keys.'}
          </Text>
        </View>

        <Card style={{ gap: 12 }}>
          {error ? <Notice text={error} tone="err" /> : null}
          {mode === 'signup' ? <Field label="Name" value={name} onChangeText={setName} placeholder="Arman Ansari" /> : null}
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboard="email-address" />
          <Field label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secure />
          {mode === 'signup' ? (
            <Field label="Referral code (optional)" value={referral} onChangeText={(v) => setReferral(v.toUpperCase())} placeholder="ZEA1234AB" />
          ) : null}
          <Btn label={mode === 'login' ? 'Sign In' : 'Create account'} icon="login" onPress={submit} loading={busy} />
          <Text
            onPress={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setError('');
            }}
            style={{ color: theme.primary, fontWeight: font.bold, fontSize: 13, textAlign: 'center' }}
          >
            {mode === 'login' ? "Account nahi hai? Sign up" : 'Pehle se account hai? Sign in'}
          </Text>
        </Card>

        <Card style={{ gap: 10 }}>
          <Btn
            label="Continue with Google"
            icon="account-circle"
            variant="ghost"
            onPress={() => void google.signIn()}
            loading={google.busy}
            disabled={!google.ready}
          />
          {google.error ? <Notice text={google.error} tone="err" /> : null}
          <Text style={{ color: theme.text3, fontSize: 11, textAlign: 'center', lineHeight: 16 }}>
            Google se login karne par wahi account banega jo web par hai (same Firebase project).
          </Text>
        </Card>

        <Btn label="Back to chat" variant="ghost" onPress={() => router.replace('/')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

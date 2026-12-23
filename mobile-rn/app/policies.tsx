import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, SectionTitle } from '../src/components/ui';
import { useApp } from '../src/store';
import { PUBLIC_API_BASE } from '../src/api';
import { font } from '../src/theme';

const FAQ: [string, string][] = [
  ['ZIK Credit kya hai?', '1 ZIK Credit = ₹0.01. Tokens se aapka wasta nahi — recharge karo, chat karo, cost har jawab ke neeche dikhti hai.'],
  ['Ek message ka kitna kharch?', 'Fast chat ₹0.05–0.20, normal ₹0.20–0.50, research ₹0.50–2.'],
  ['Credits expire hote hain?', 'Pack ke hisaab se 7 se 365 din. No-Expiry pack kabhi expire nahi hota.'],
  ['Payment kaise karein?', 'UPI seedha zikreameen@okhdfcbank par. Order banao, QR scan karo, 12-digit UTR daalo — team verify karke credits daal deti hai.'],
  ['API keys kahan rehti hain?', 'EC2 gateway par banti hain. Hum sirf prefix rakhte hain, poori key ek baar dikhti hai.'],
];

export default function Policies() {
  const { theme } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.grad1 }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn label="" variant="ghost" icon="arrow-back" onPress={() => router.back()} style={{ paddingHorizontal: 12 }} />
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: font.black }}>Help &amp; Policies</Text>
      </View>

      <SectionTitle>How it works</SectionTitle>
      {FAQ.map(([q, a]) => (
        <Card key={q} style={{ gap: 4 }}>
          <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 13.5 }}>{q}</Text>
          <Text style={{ color: theme.text2, fontSize: 12.5, lineHeight: 19 }}>{a}</Text>
        </Card>
      ))}

      <SectionTitle>Policies</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 13.5 }}>Refund</Text>
        <Text style={{ color: theme.text2, fontSize: 12.5, lineHeight: 19 }}>
          Order ID ke saath likho; approve hone par wahi UPI ID par refund. Refunded order ke unused credits wallet se hat jaate
          hain. Kharch ho chuke credits refundable nahi.
        </Text>
        <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 13.5 }}>Fair use</Text>
        <Text style={{ color: theme.text2, fontSize: 12.5, lineHeight: 19 }}>
          Passes personal use ke liye. Per-minute aur per-day limits lagti hain taaki sabke liye fast rahe.
        </Text>
        <Text style={{ color: theme.text, fontWeight: font.bold, fontSize: 13.5 }}>Privacy</Text>
        <Text style={{ color: theme.text2, fontSize: 12.5, lineHeight: 19 }}>
          Chats aapke account ke saath hamare Postgres me store hote hain. Payment me sirf order ID aur UTR rakhte hain — UPI PIN
          kabhi nahi.
        </Text>
      </Card>

      <SectionTitle>Developer API</SectionTitle>
      <Card style={{ gap: 6 }}>
        <Text style={{ color: theme.text3, fontSize: 11, fontWeight: font.bold }}>BASE URL</Text>
        <Text style={{ color: theme.text, fontSize: 12.5, fontWeight: font.bold }}>{PUBLIC_API_BASE}</Text>
        <Text style={{ color: theme.text2, fontFamily: 'monospace', fontSize: 11, lineHeight: 16 }}>
          {`pip install zeaipc\n\nfrom zeaipc import ZikriyonAI\n\nclient = ZikriyonAI(api_key="sk-arc-YOUR_KEY")\nprint(client.chat("Namaste, tum kaun ho?"))`}
        </Text>
      </Card>
    </ScrollView>
  );
}

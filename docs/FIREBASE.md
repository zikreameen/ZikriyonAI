# Firebase + Postgres — kaise saath kaam karte hain

ZikriyonAI me do layers hain aur dono ek saath chalte hain:

| Layer | Kya rakhta hai | Kaun likhta hai |
|---|---|---|
| **Firebase Auth** | Google identity, ID token | Browser (Firebase SDK) |
| **Firebase Firestore / RTDB** | profile mirror (`users/{uid}`), presence (`status/{uid}`) | Browser, rules se locked |
| **PostgreSQL (Prisma)** | wallet, credits, orders, UTR, API keys, chats, usage | Sirf server (`/api/**`) |

Paisa, credits aur API keys **kabhi** Firebase me nahi jaate — sirf Postgres me, server ke peeche.

## Flow

1. User "Continue with Google" dabata hai → Firebase popup → Google.
2. Client `user.getIdToken()` leta hai aur `POST /api/auth/firebase` par bhejta hai.
3. Server token ko Google ke public certificates se verify karta hai (RS256, `aud` = project id,
   `iss` = `https://securetoken.google.com/zikriyon-ai`). Koi service-account JSON ki zaroorat nahi.
4. Server `User` row upsert karta hai (`firebaseUid`, `photoUrl`, `provider`) aur apna HttpOnly
   session cookie set karta hai — uske baad saara app Postgres se chalta hai.
5. Client Firestore me `users/{uid}` mirror likhta hai aur RTDB me `status/{uid}` = online set karta hai
   (tab band hone par `onDisconnect` offline kar deta hai).

Same email se pehle password account tha to dono link ho jaate hain (`provider = password+google`),
wallet aur credits wahi rehte hain.

## Rules deploy karna

```bash
npm i -g firebase-tools
firebase login
firebase use zikriyon-ai
firebase deploy --only firestore:rules,database
```

`firestore.rules` aur `database.rules.json` repo me hain. Dono default-deny hain:
sirf apna hi `users/{uid}` document aur apna hi `status/{uid}` likh sakte ho, baaki sab band.

## Console me ek baar check karo

* Authentication → Sign-in method → **Google** enabled ho.
* Authentication → Settings → Authorized domains me `zikriyonai.zeaipc.in` aur `localhost` ho.
* Realtime Database banaya ho (rules file ke liye), warna sirf Firestore chalega — app phir bhi kaam karega.

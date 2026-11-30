<p align="center"><img src="public/logo.png" width="260" alt="WordMates"></p>

# WordMates

A real-time multiplayer word game. Guess the hidden word in a few tries, alone or with friends.

University team project. Play it at **[wordmates.vercel.app](https://wordmates.vercel.app)**.

## What you can do

- Play solo, co-op or versus
- Pick the word length (4 to 6 letters)
- Create a lobby and share an invite link. The lobby stays open even if the host closes the tab
- Add friends, chat during a game and get invites as notifications
- Daily puzzle with a streak, plus personal stats
- Log in with email or Google, or just play as a guest
- Light and dark theme, sound effects, English and Greek interface

## Built with

Next.js, TypeScript, Tailwind CSS, Firebase (Auth, Firestore, Realtime Database), Framer Motion. Deployed on Vercel.

## Run it locally

You need a Firebase project with Authentication and Firestore turned on. Put its web config in `.env.local`, then:

```bash
npm install
npm run dev
```

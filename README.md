<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-dark.svg">
    <img src="public/brand/logo-light.svg" width="520" alt="WordMates">
  </picture>
</p>

<p align="center">
  A real-time multiplayer word game. Guess the hidden word in a few tries, alone or with friends.
</p>

<p align="center">
  <a href="https://wordmates.vercel.app"><strong>Play at wordmates.vercel.app</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs" alt="Next.js 15">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Firebase-Auth%20%C2%B7%20Firestore%20%C2%B7%20RTDB-FFCA28?logo=firebase&logoColor=000" alt="Firebase">
  <img src="https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/Vercel-deployed-000?logo=vercel" alt="Deployed on Vercel">
</p>

<br>

<table align="center">
  <tr>
    <td align="center"><img src="docs/media/gameplay.gif" width="250" alt="Solving a word in three guesses"></td>
    <td align="center"><img src="docs/media/home.jpg" width="250" alt="Front page"></td>
    <td align="center"><img src="docs/media/win.jpg" width="250" alt="Win sheet with the word's definition"></td>
  </tr>
  <tr>
    <td align="center"><sub>Classic round</sub></td>
    <td align="center"><sub>Front page</sub></td>
    <td align="center"><sub>Win, with the definition</sub></td>
  </tr>
</table>

University team project.

## Modes

| | |
|---|---|
| **The Daily Word** | One word a day for everyone, with a streak and a shareable newspaper card |
| **Solo** | 4, 5 or 6 letters, with an optional 3 or 5 minute round clock |
| **Multiplayer** | Versus or co-op, over several rounds, with turn clocks. Share an invite link or open a public lobby |
| **Speed** | Two minutes to solve as many words as you can. Streaks add time |
| **Rack, Trail, Splice, Twenty-One** | Short word games to play solo, against a bot, against a friend or together |

<table align="center">
  <tr>
    <td align="center"><img src="docs/media/rack.jpg" width="250" alt="Rack against the bot"></td>
    <td align="center"><img src="docs/media/solved.jpg" width="250" alt="Solved burst"></td>
  </tr>
  <tr>
    <td align="center"><sub>Rack vs the bot</sub></td>
    <td align="center"><sub>Solved</sub></td>
  </tr>
</table>

## Also in the box

- Every game shows the same banner: mode, round, clock, and who is seated and has the game open
- Friends, chat during a game, and lobby invites as notifications
- Ratings and standings, personal stats, rewards and a market for themes, frames and name colours
- Log in with email or Google, or play as a guest
- Light and dark theme, sound effects, vibration, English and Greek interface

## Built with

Next.js, TypeScript, Tailwind CSS, Firebase (Auth, Firestore, Realtime Database), Framer Motion. Deployed on Vercel.

## Run it locally

You need a Firebase project with Authentication, Firestore and the Realtime Database turned on. Put its web config in `.env.local`, then:

```bash
npm install
npm run dev
```

The dev server starts on port 9002, or the next free port.

## Brand

The wordmark and icon are drawn from the masthead font, [UnifrakturMaguntia](https://fonts.google.com/specimen/UnifrakturMaguntia) (SIL Open Font License). The files are in [`public/brand`](public/brand).

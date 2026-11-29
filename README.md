# Global Penpal Postcards

Build "GlobalMeet", a safe student pen-pal social app. Use React + TypeScript + Tailwind. Set up the backend yourself (Lovable Cloud or Supabase): authentication, database tables, file storage and Row Level Security. Keep security rules strict.
Features:
1. Email sign-up, login, logout. Sign-up has a checkbox: "I am 13 or older and accept the community rules".
2. Profile: name, country, language, bio, interests. "Delete my account" removes my profile and all my content, then signs me out.
3. Feed: posts with optional photo or video upload (images/videos only, max 25 MB). I can delete my own posts. Likes and comments.
4. Pen pals: browse members, send a request, accept or decline, remove a pen pal.
5. Report and Block buttons on posts and profiles.
6. Admin: only the signed-in user with email ariyantsf@gmail.com sees an Admin page. It lists reports and has "Delete post" and "Remove profile" buttons. Enforce admin rights in the database rules, not only in the UI.
Rules: the app name is "GlobalMeet" everywhere. English UI only. Mobile-first. No sample or fake data, show empty states. Do not add anything not listed.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://global-penpal-postcards.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/32cff825-0863-4f79-b0f1-ffafe84a761e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

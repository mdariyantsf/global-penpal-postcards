# GlobalMeet

**A safe pen-pal community for students around the world.**

Live app: https://global-penpal-postcards.lovable.app

GlobalMeet helps students aged 13 and over meet peers from other countries, become pen pals and share photos, videos and ideas. It was built for the CSC Winter Sparkathon 2026 (theme: technology that helps people connect, support each other and share meaningful experiences).

## Features
- Email sign-up and login. Sign-up requires confirming "I am 13 or older and accept the community rules".
- Student profile: name, country, language, bio and interests.
- Delete my account: removes my profile and all my content, then signs me out.
- Feed: posts with an optional photo or video (images and videos only, maximum 25 MB). Members can delete their own posts, like and comment.
- Pen pals: browse members, send a request, accept or decline requests, remove a pen pal.
- Safety tools: Report and Block on posts and profiles.
- Admin page: available to one designated administrator account only. It lists reports and can delete posts and remove profiles. Admin rights are enforced by database security rules, not only by the interface.
- No sample or fake data: empty screens show an empty state.

## Not included
Direct messaging and voice or video calls are not part of this version. Private contact between students needs proper moderation, so we left it out on purpose.

## Safety and privacy
- No phone number, home address or school is requested.
- Uploads are limited to images and videos.
- Row Level Security is enabled on the database. Secret keys are never stored in the frontend.
- This is a student project, not a staffed moderation service. Reports are reviewed manually by the administrator.

## Tech
React, TypeScript, Tailwind CSS, TanStack Router/Start, shadcn/ui, Supabase-based backend (authentication, database, file storage) created with Lovable.

## Run locally
```
git clone https://github.com/mdariyantsf/global-penpal-postcards.git
cd global-penpal-postcards
npm install
npm run dev
```
Backend keys are provided through the project's environment settings. Do not commit secret keys.

## Credits and outside resources
Lovable (app builder and hosting), Supabase, React, TypeScript, Tailwind CSS, TanStack, shadcn/ui, sonner, and the other open-source packages listed in `package.json`. No external AI service is called by the app.

## AI use
See [AI_USE_DISCLOSURE.md](AI_USE_DISCLOSURE.md).

Created by Ariyan Tausif.

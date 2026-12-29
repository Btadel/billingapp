# Bi Link

[![Build](https://github.com/Btadel/billingapp/actions/workflows/build.yml/badge.svg)](https://github.com/Btadel/billingapp/actions/workflows/build.yml)

A bilingual writing tool: type in French, get an English translation as you write, along with a word-by-word mapping between the two texts.

**Live demo:** https://billingapp-eta.vercel.app

![Bi Link screenshot](docs/screenshot.png)

## Features

- **Live translation** in both directions: write in French or in English, the other side follows as you type and the translation is streamed word by word
- **Word mapping**: every word or expression is linked to its equivalent in the other text
- **Linked highlighting**: put the cursor on a word (or hover a pair in the mapping) and its translation lights up on the other side
- **Formal / informal** tone (tu / vous in French)
- **Auto-switch**: when you type a word in the wrong language, it gets replaced in place by the right one
- Copy buttons, dark mode and a mobile layout

## Tech stack

- React 19 with Vite
- Zustand for state management
- Framer Motion for animations
- A small serverless function (`api/translate.js`) that calls the OpenAI Chat Completions API, so the API key never reaches the browser

## Getting started

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/Btadel/billingapp.git
cd billingapp
npm install
cp .env.example .env   # then put your OpenAI API key in .env
npm run dev
```

The app runs at http://localhost:3000. In development, Vite serves `/api/translate` itself, so there is nothing else to start.

| Variable | Description |
| --- | --- |
| `OPENAI_API_KEY` | Required. Only read on the server side |
| `OPENAI_MODEL` | Optional, defaults to `gpt-5.4-mini` |
| `OPENAI_BASE_URL` | Optional, for an OpenAI compatible endpoint |
| `OPENAI_REASONING_EFFORT` | Optional, defaults to `none` (fastest). Set it empty for models that don't support it |

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production into `build/` |
| `npm run preview` | Serve the production build locally |

## Deployment

The project deploys as is on Vercel: the front end is built with Vite and `api/translate.js` becomes a serverless function. Set `OPENAI_API_KEY` in the project's environment variables.

## Project structure

```
api/              Serverless endpoint used in production
server/           Translation logic shared by the endpoint and the dev server
src/
├── components/   Text panels, toolbar, word mapping
├── lib/          API client and word helpers
├── store.js      Zustand store
└── useTranslator.js  Debounced, cancellable translation requests
```

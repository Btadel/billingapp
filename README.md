# Bi Link

A bilingual writing tool: type in French, get an English translation as you write, along with a word-by-word mapping between the two texts.

**Live demo:** https://billingapp-eta.vercel.app

![Bi Link screenshot](docs/screenshot.png)

## Features

- **Live translation** of the French text into English, debounced while you type
- **Word mapping** panel that shows which source words match which target words
- **Formal / informal** tone selector
- **Switch mode**: when you type a word in the other language, it is translated and replaced in place
- **Text selection** in the editor, with draggable highlights

## Tech stack

- React 19 with Vite
- Zustand for state management
- Framer Motion for animations
- Axios + OpenAI Chat Completions API for translation

## Getting started

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/Btadel/billingapp.git
cd billingapp
npm install
cp .env.example .env   # then put your OpenAI API key in .env
npm run dev
```

The app runs at http://localhost:3000.

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production into `build/` |
| `npm run preview` | Serve the production build locally |

## Project structure

```
src/
├── components/   UI components (editor, word mapping, switches)
├── model/        Zustand store for the editor state
├── utils/        API calls and parsing of the translation output
└── font/         Stylesheets
```

## Note on the API key

The key is read from `VITE_OPENAI_API_KEY` at build time, so it ends up in the client bundle. This is fine for a personal demo, but a public deployment should route requests through a small backend instead.

<div align="center">

# 🏙 Gitropolis

**Every commit builds a city.**

Transform any GitHub profile into an immersive, interactive 3D city.  
Repositories become skyscrapers. Codebase size and commits shape the skyline. Languages form the neighbourhoods.

[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)
[![Built with React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-0.168-black?logo=three.js)](https://threejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite)](https://vitejs.dev)

</div>

---

## 🧠 What is Gitropolis?

Gitropolis turns your GitHub profile into a **living, explorable 3D city**. Instead of only reading numbers, you *experience* your developer history as a miniature metropolis.

- Your repositories become **buildings** (up to 60)
- A bigger codebase and more commits make a building **taller**
- Commit count decides a building's **architectural style**
- Window brightness reflects **how recently** you pushed
- Repositories with the same language are placed together in **neighbourhoods**
- The **Town Hall** at the city centre stands for your largest repository and opens your developer profile

---

## ✨ Features

### 🏗 City Generation
- Buildings generated from real GitHub data
- **Height** driven by repository size, commit count, age, forks, open issues and recent pushes
- **Footprint** driven by repository size, then shaped by the architectural style
- **Window brightness** based on days since the last push (archived repositories sit dark)
- Stable layout: seeded by username, so the same data gives the same city
- City size grows with the number of repositories

### 🏛 Architecture

Each building takes one of seven styles from its commit count:

| Commits | Style |
|---|---|
| 50+ | Glass tower |
| 40–49 | Art deco |
| 30–39 | Podium + tower |
| 20–29 | Office block |
| 12–19 | Residential |
| 6–11 | Industrial |
| 1–5 | Brutalist |

If no commit count is available, the style is picked from the language (or the height).

- **21 language colour styles**, plus a default for other languages
- The **Town Hall**: a tiered tower with a spire, set in a plaza with a pool and palms

### 🌃 Environment
- **Night** and **Day** themes with a one-click toggle
- Night sky with stars, Milky Way, crescent moon, shooting stars and meteors
- Day sky with a glowing sun
- Island setting with beach, ocean, palm trees and distant hills

### 🚗 Living City
- Cars, bikes and buses driving on the roads
- Animated traffic signals, with vehicles stopping for red lights
- Streetlights with an amber glow at night
- Round and pine trees along the roads
- Zebra crossings at intersections

### 🌦 Weather

Click the weather button to cycle through the modes. **Auto** is the default and changes the weather every 30 seconds.

| Mode | Effect |
|---|---|
| Sunny | Clear sky |
| Cloudy | Drifting clouds |
| Rain | Rain streaks and puddles |
| Storm | Heavy rain, lightning and dark clouds |
| Snow | Snowflakes and snow cover |
| Fog | Heavy rolling fog |
| Sandstorm | Blowing sand and dust |

### 🗺 Navigation
- **Orbital view:** rotate, zoom and pan around the city
- **On-screen controls:** zoom buttons and a rotate/pan toggle
- **Reset:** return the camera to the overview
- **Street view:** walk the city at eye level
- **Mini-map:** live overhead map
  - Rotating or north-up mode
  - Expandable view with a language legend
  - Click to fly to a spot or open a building
  - Scroll to zoom, double-click to reset

### 🔍 Interaction
- Hover a building for its name
- Click a building for the **repository panel**: description, stars, forks, watchers, issues, language, size, last update, architecture, commits, topics and a GitHub link, with previous/next buttons
- Click the Town Hall for the **City Hall panel**: profile, community and repository totals, notable repositories, commit counts and language breakdown
- Search repositories by name, then pick a result to fly to it

### 📤 Saving and Sharing
- **Screenshot:** download a PNG of the city
- **Direct link:** the address bar becomes `?user=<username>`, which you can copy and share

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) 18 or later
- npm 9 or later

### Installation

```bash
# Clone the repository
git clone https://github.com/ratishjp18/gitropolis.git
cd gitropolis

# Install dependencies
npm install --legacy-peer-deps

# Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and enter any public GitHub username.

`--legacy-peer-deps` is needed because `@react-three/drei` 10 declares React Three Fiber 9 as a peer dependency, while this project uses Fiber 8.

### Scripts

| Command | Does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |

### GitHub token (recommended)

Without a token, GitHub allows 60 API requests per hour per IP. Loading one profile with many repositories can use all of them, because commit counts need one request per repository (up to 60). When a commit count cannot be fetched, the building falls back to a style based on its language.

A personal access token raises the limit to 5,000 per hour and also enables branch counts:

```bash
cp .env.example .env
```

```env
# .env
VITE_GITHUB_TOKEN=ghp_your_token_here
```

No scopes are required to read public data.

> ⚠️ `VITE_` variables are embedded in the built JavaScript. Do not publish a build that was made with your token.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript 5.5 |
| 3D Engine | Three.js 0.168 |
| React 3D | React Three Fiber 8 + @react-three/drei |
| Post-processing | @react-three/postprocessing (Bloom, Vignette) |
| State | Zustand 5 |
| Styling | Tailwind CSS 3.4 |
| Build | Vite 5.4 |
| Data | GitHub REST API v3 (no backend, fully client-side) |
| Caching | localStorage (5 minutes for profile and repositories, 1 hour for commit and branch counts) |

---

## 🏗 Project Structure

```
src/
├── components/
│   ├── city/
│   │   ├── Building.tsx        # Seven architectural styles and window textures
│   │   ├── CityEnvironment.tsx # Sky, lighting, fog, moon, sun
│   │   ├── Ground.tsx          # Roads, terrain, beach and ocean
│   │   ├── Streetlights.tsx    # Lamp posts
│   │   ├── TownHall.tsx        # Central landmark tower and plaza
│   │   ├── TrafficSignals.tsx  # Animated signals
│   │   ├── Trees.tsx           # Round and pine trees
│   │   ├── Vehicles.tsx        # Cars, bikes, buses
│   │   └── Weather.tsx         # Weather modes and auto-cycle
│   ├── ui/
│   │   ├── BuildingModal.tsx   # Repository panel
│   │   ├── HoverTooltip.tsx    # Name on hover
│   │   ├── LoadingScreen.tsx   # Loading animation
│   │   ├── Logo.tsx            # App logo
│   │   ├── MiniMap.tsx         # Overhead map
│   │   ├── StatsPanel.tsx      # Stats sidebar (not currently shown)
│   │   ├── Toolbar.tsx         # Main controls
│   │   └── TownHallModal.tsx   # City Hall profile panel
│   ├── CityScene.tsx           # 3D canvas, cameras, street view
│   ├── ErrorBoundary.tsx       # Error screen with reload button
│   └── LandingPage.tsx         # Landing page with demo city
├── lib/
│   ├── cityGenerator.ts        # Layout, sizing, vehicles, signals
│   ├── github.ts               # GitHub API client with caching
│   ├── liveCamera.ts           # Camera state shared with the mini-map
│   ├── seededRandom.ts         # Deterministic random numbers
│   ├── themes.ts               # Day and night themes
│   └── trafficSystem.ts        # Signal timing
├── store/
│   └── store.ts                # Zustand global state
├── types/
│   └── index.ts                # Shared TypeScript types
├── App.tsx                     # App views and on-screen map controls
└── main.tsx                    # Entry point
```

---

## 📖 How City Generation Works

1. **Fetch:** public profile and up to 400 repositories, then commit counts for up to 60 of them
2. **Group and sort:** repositories are grouped by language (largest group first) and ranked by stars, forks, watchers and recency
3. **Select:** the first 60 in that order are kept
4. **Landmark:** the largest of those (by size) goes to the centre as the Town Hall, with a clear plaza around it
5. **Place:** the rest spiral outward from the centre, so each language forms a neighbourhood
6. **Size:** height grows logarithmically with size and commits (capped at 32 units); footprint grows with size
7. **Roads and life:** roads, streetlights, trees, vehicles and signals are added around the occupied blocks
8. **Render:** React Three Fiber with ACES Filmic tone mapping, bloom and vignette

---

## 🗺 Controls Reference

| Action | How |
|---|---|
| Rotate | Left-click drag |
| Pan | Right-click drag, or switch on pan mode (bottom right) |
| Zoom | Scroll wheel, or + / − buttons |
| Open repository panel | Click a building |
| Open City Hall panel | Click the Town Hall |
| Enter / exit street view | Toolbar → Street / Exit Street (Esc also exits) |
| Walk in street view | WASD or arrow keys |
| Look around in street view | Mouse drag |
| Move to a spot in street view | Click on the ground |
| Toolbar | Home, Fullscreen, Reset, Search, Day/Night, Street, Weather, Screenshot, Hide UI |

---

## 📜 License

[MIT](./LICENSE) © 2026 [ratishjp18](https://github.com/ratishjp18)

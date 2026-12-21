<div align="center">

# 🏙 Gitropolis

**Every commit builds a city.**

Transform any GitHub profile into an immersive, interactive 3D city.  
Repositories become skyscrapers. Activity shapes the skyline. Languages define the architecture.

[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)
[![Built with React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-0.168-black?logo=three.js)](https://threejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite)](https://vitejs.dev)

</div>

---

## ✨ Features

- **3D City Generation** — Every GitHub repository becomes a unique building. Building height is driven by stars, footprint by repository size, and window brightness by recent activity.
- **Language Architecture** — 20+ programming languages each produce a distinct architectural style, color palette, and roof type.
- **8 Visual Themes** — Midnight, Neon Tokyo, Matrix, Orbit, Sakura, Voxel, After Hours, Solaris.
- **Living City** — Animated vehicles, streetlights, trees, and atmospheric fog make the city feel alive.
- **Interactive Exploration** — Orbit, zoom, and pan freely. Click any building to see full repository details.
- **Deterministic Layout** — The same GitHub profile always generates the same city. Seeded RNG ensures consistency.
- **Share & Screenshot** — Copy a shareable link or download a PNG of your city directly from the toolbar.
- **Post-Processing** — Bloom and vignette effects per theme for a cinematic look.
- **No Backend** — Fully client-side. Fetches directly from the GitHub REST API with localStorage caching.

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
npm install

# Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Environment Variables (optional)

By default the app uses GitHub's unauthenticated API (60 requests/hour). To increase that to 5,000 requests/hour, add a personal access token:

```bash
cp .env.example .env
```

Edit `.env`:

```env
VITE_GITHUB_TOKEN=ghp_your_token_here
```

No scopes are needed — the token only reads public data.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript 5.5 |
| 3D Engine | Three.js 0.168 |
| React 3D | React Three Fiber + @react-three/drei |
| Post-processing | @react-three/postprocessing (Bloom, Vignette) |
| State | Zustand 5 |
| Styling | Tailwind CSS 3.4 |
| Build | Vite 5.4 |
| Data | GitHub REST API v3 |

---

## 🏗 Project Structure

```
src/
├── components/
│   ├── city/
│   │   ├── Building.tsx        # 3D building with window textures and roofs
│   │   ├── CityEnvironment.tsx # Lighting, fog, and starfield
│   │   ├── Ground.tsx          # Ground plane with road texture
│   │   ├── Streetlights.tsx    # Lamp posts with point lights
│   │   ├── Trees.tsx           # Procedural trees (3 variants)
│   │   └── Vehicles.tsx        # Animated cars with headlights
│   ├── ui/
│   │   ├── BuildingModal.tsx   # Repository detail panel
│   │   ├── HoverTooltip.tsx    # Quick repo name on hover
│   │   ├── LoadingScreen.tsx   # Animated city-rise loader
│   │   ├── StatsPanel.tsx      # Profile stats + language breakdown
│   │   └── Toolbar.tsx         # Theme switcher, search, screenshot, share
│   ├── CityScene.tsx           # Main Three.js canvas
│   └── LandingPage.tsx         # Animated landing with demo city
├── lib/
│   ├── cityGenerator.ts        # Core procedural layout algorithm
│   ├── github.ts               # API client with caching
│   ├── seededRandom.ts         # Mulberry32 deterministic RNG
│   └── themes.ts               # 8 theme definitions
├── store/
│   └── store.ts                # Zustand global state
└── types/
    └── index.ts                # Shared TypeScript types
```

---

## 🎨 Themes

| Theme | Description |
|---|---|
| 🌃 **Midnight** | Dark futuristic city with emerald-green illumination *(default)* |
| 🏮 **Neon Tokyo** | Cyberpunk metropolis with pink, purple and blue neon |
| 💚 **Matrix** | Digital wireframe with cascading green code |
| 🛸 **Orbit** | Futuristic space colony in the cosmos |
| 🌸 **Sakura** | Peaceful pastel city with cherry blossom trees |
| 🎮 **Voxel** | Retro block-based game world |
| 🌙 **After Hours** | Realistic nighttime with warm illuminated windows |
| ☀️ **Solaris** | Golden futuristic metropolis under warm sunlight |

---

## 📖 How City Generation Works

1. **Fetch** — Pulls public profile and up to 400 repositories from the GitHub API.
2. **Score** — Each repo gets a prominence score based on `stars × 3 + forks × 2 + recency`.
3. **Group** — Repos are grouped by primary language to form city districts.
4. **Place** — Buildings are arranged in a deterministic spiral starting from the most prominent repo at the city centre.
5. **Shape** — Height ∝ stars, footprint ∝ repository size, window brightness ∝ days since last push.
6. **Render** — React Three Fiber renders the scene with per-theme lighting, fog, and post-processing.

---

## 📜 License

[MIT](./LICENSE) © 2026 [ratishjp18](https://github.com/ratishjp18)

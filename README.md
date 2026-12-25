<div align="center">

# 🏙 Gitropolis

**Every commit builds a city.**

Transform any GitHub profile into an immersive, interactive 3D city.  
Repositories become skyscrapers. Codebase size shapes the skyline. Languages define the architecture.

[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)
[![Built with React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-0.168-black?logo=three.js)](https://threejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite)](https://vitejs.dev)

</div>

---

## 🧠 What is Gitropolis?

Gitropolis turns your GitHub profile into a **living, explorable 3D city** — no bar charts, no tables, no dashboards. Instead of reading numbers, you *experience* your developer history as an immersive miniature metropolis.

- Every repository you've created becomes a **building**
- The bigger your codebase, the **taller and wider** that building is
- Activity level (forks, issues, age) adds further height to show commit volume
- Window brightness reflects **how recently** you pushed — bright for active, dark for dormant
- Programming languages create **distinct neighbourhoods** with their own architectural styles and GitHub colour palettes
- Your largest repository stands at the **city centre** as the landmark building

Whether you're a recruiter scanning a portfolio, a developer showing off a career timeline, or just curious what your GitHub history looks like from above — Gitropolis makes it visual and memorable.

---

## ✨ Features

### 🏗 City Generation
- Up to 60 buildings generated from real GitHub data — no fabricated numbers
- **Building height** driven by repo size + commit activity proxies (age, forks, open issues, recency)
- **Building footprint** driven purely by repository size in KB
- **Window brightness** based on days since last push — recently active repos glow, dormant ones sit dark
- **Largest repo** placed at city centre with a floating animated crown
- Deterministic layout — same profile always generates the same city (seeded RNG)
- Dynamic city size — small profiles get a compact city, large profiles get a sprawling metropolis

### 🏛 Architecture
- **7 architectural archetypes** per language (glass tower, podium, art deco, brutalist, standard, residential, industrial)
- **22+ language styles** using GitHub's official language colours
- Mixed roof types across all buildings (flat, stepped, pointed, dome, modern, industrial)
- Each building has a door, lobby, and rooftop detail
- Warm amber window interiors — offices, monitors, and residential lighting

### 🌃 Environment
- **2 themes** — Dark (emerald night city) and Light (warm daytime city) with one-click toggle
- Night sky with animated **crescent moon**, **shooting stars**, and **meteors**
- Day sky with a **glowing sun** and corona
- Dynamic fog that scales to city size
- Animated stars, hemisphere lighting, and IBL reflections

### 🚗 Living City
- **Cars, bikes, and buses** travelling on actual roads — not through buildings
- Vehicles follow real road positions aligned to the building grid
- **Traffic signals** at intersections with animated red/yellow/green cycles
- Vehicles slow down and stop at red lights
- **Streetlights** with warm amber sodium glow at night
- **Trees** (round oak, pine, branching) placed alongside roads
- **Zebra crossings** at intersections

### 🌦 Weather
- **Rain** — 2200 animated streak particles + wet ground reflection
- **Snow** — 1400 drifting snowflakes with realistic wind drift
- **Fog** — heavy rolling fog that pulses in and out
- Cycle through weather with one click

### 🗺 Navigation
- **Orbital view** — orbit, zoom and pan around the full city
- **Street-level view** — click the Street button to drop to eye-level and explore on foot
  - WASD / Arrow keys to walk
  - Mouse drag to look around
  - Click on the street to teleport-walk to that spot
  - Click Exit Street to fly back to your previous position
- **Cinematic flyover** — 28-second auto-pilot drone shot sweeping across the city
- **Mini-map** — live 2D overhead map showing building positions and your camera location

### 🔍 Interaction
- Click any building to open its **repository detail panel** (description, stars, forks, issues, language, size, last push)
- Hover for a quick name tooltip
- Search repos by name — matching buildings highlight in the city
- Full repository link opens directly on GitHub

### 📤 Sharing
- **Screenshot** — download a PNG of your city
- **Share link** — copy a URL that loads any public GitHub profile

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

Open [http://localhost:5173](http://localhost:5173) and enter any public GitHub username.

### Optional: Higher API rate limit

By default the app uses GitHub's unauthenticated API (60 requests/hour per IP). For higher limits (5,000/hour), add a personal access token:

```bash
cp .env.example .env
```

```env
# .env
VITE_GITHUB_TOKEN=ghp_your_token_here
```

No scopes required — the token only reads public data.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript 5.5 |
| 3D Engine | Three.js 0.168 |
| React 3D | React Three Fiber 8 + @react-three/drei |
| Post-processing | @react-three/postprocessing — Bloom, Vignette |
| State | Zustand 5 |
| Styling | Tailwind CSS 3.4 |
| Build | Vite 5.4 |
| Data | GitHub REST API v3 (no backend, fully client-side) |
| Caching | localStorage with 5-minute TTL |

---

## 🏗 Project Structure

```
src/
├── components/
│   ├── city/
│   │   ├── Building.tsx        # 7 architectural archetypes, static window textures
│   │   ├── CityEnvironment.tsx # IBL, lighting, moon, shooting stars, sun
│   │   ├── Ground.tsx          # Road network aligned to building grid
│   │   ├── Streetlights.tsx    # Cobra-head lamp posts with amber glow
│   │   ├── TrafficSignals.tsx  # Animated R/Y/G signals at intersections
│   │   ├── Trees.tsx           # Round oak, pine, branching tree variants
│   │   ├── Vehicles.tsx        # Cars, bikes, buses with traffic signal stopping
│   │   └── Weather.tsx         # Rain, snow, fog particle systems
│   ├── ui/
│   │   ├── BuildingModal.tsx   # Repository detail panel
│   │   ├── HoverTooltip.tsx    # Quick repo name on hover
│   │   ├── LoadingScreen.tsx   # Animated city-rise loader
│   │   ├── MiniMap.tsx         # Live 2D overhead map
│   │   ├── StatsPanel.tsx      # Profile stats + language breakdown
│   │   └── Toolbar.tsx         # Controls: theme, street, flyover, weather, share
│   ├── CityScene.tsx           # R3F canvas, street walker, flyover, camera
│   └── LandingPage.tsx         # Animated landing with live demo city
├── lib/
│   ├── cityGenerator.ts        # Procedural layout, spiral placement, vehicles, signals
│   ├── github.ts               # API client with localStorage caching
│   ├── seededRandom.ts         # Mulberry32 deterministic PRNG
│   ├── themes.ts               # Dark and Light theme definitions
│   └── trafficSystem.ts        # Signal timing and vehicle speed multiplier
├── store/
│   └── store.ts                # Zustand global state
└── types/
    └── index.ts                # Shared TypeScript interfaces
```

---

## 📖 How City Generation Works

1. **Fetch** — Pulls public profile and up to 400 repositories from the GitHub REST API
2. **Sort & Group** — Repos grouped by primary language, sorted by activity score within each group
3. **Landmark** — Largest repo (by size in KB) is moved to position 0 and placed at the city centre
4. **Spiral placement** — Buildings placed in a clockwise spiral outward from the centre, same-language repos naturally cluster into neighbourhoods
5. **Sizing** — `height = 1.5 + log(size) × 2.6 + activity_bonus`, `footprint = log(size) × 0.6–0.72`
6. **Roads** — Generated only between cells that have adjacent buildings — dynamic, no empty roads
7. **Vehicles & Signals** — Spawned on actual road positions, signals placed at every other intersection
8. **Render** — React Three Fiber with ACESFilmic tone mapping, bloom, and vignette

---

## 🗺 Controls Reference

| Action | How |
|---|---|
| Orbit / rotate | Left-click drag |
| Zoom | Scroll wheel |
| Pan | Right-click drag |
| Select building | Click any building |
| Enter street view | Toolbar → Street |
| Walk in street view | WASD or Arrow keys |
| Look around | Mouse drag |
| Click-to-walk | Click on a street in street mode |
| Exit street view | Toolbar → Exit Street |
| Cinematic flyover | Toolbar → Flyover |
| Toggle theme | Toolbar → Dark / Light |
| Weather | Toolbar → Weather (cycles rain → snow → fog → off) |
| Search repos | Toolbar → Search |
| Screenshot | Toolbar → Screenshot |
| Share | Toolbar → Share (copies URL) |

---

## 📜 License

[MIT](./LICENSE) © 2026 [ratishjp18](https://github.com/ratishjp18)

# 3D Website (React + Vite + R3F)

A starter 3D website using React, Vite, Three.js via react-three-fiber, and helpers from @react-three/drei.

## Features
- Orbit controls, lighting, and a rotating cube
- Scene switching (Default vs Model Viewer)
- Ready to load GLTF/GLB models from `public/models`
- ESLint + Prettier configs
- UI panel: pause rotation, theme, quality, model path input
- Drag-and-drop: drop a `.glb`/`.gltf` anywhere to load it
- Adjustable brightness: control overall lighting via the panel

## Setup

```bash
npm install
```

## Run Dev Server

```bash
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Build and Preview

```bash
npm run build
npm run preview
```

## Project Structure
- [index.html](index.html)
- [src/main.tsx](src/main.tsx)
- [src/App.tsx](src/App.tsx)
- [src/Scene.tsx](src/Scene.tsx)
- [src/components/Model.tsx](src/components/Model.tsx)
- [src/styles.css](src/styles.css)
- [public/models](public/models)

## Notes
- Replace placeholder assets in [public/models](public/models).
- Switch scenes using the panel on the left. In "Model Viewer", set a valid model path like `/models/your-model.glb`.
- Use the panel to pause rotation, switch dark/light theme, and adjust rendering quality (DPR).
 - You can also drag-and-drop a `.glb`/`.gltf` file onto the app to view it directly.

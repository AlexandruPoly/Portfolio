import React from 'react';

export type SceneKey = 'default' | 'viewer' | 'world';

export type UIPanelProps = {
  paused: boolean;
  setPaused: (v: boolean) => void;
  quality: 'low' | 'high';
  setQuality: (q: 'low' | 'high') => void;
  theme: 'dark' | 'light';
  setTheme: (t: 'dark' | 'light') => void;
  scene: SceneKey;
  setScene: (s: SceneKey) => void;
  modelPath: string;
  setModelPath: (p: string) => void;
  brightness: number;
  setBrightness: (b: number) => void;
  availableModels: string[];
};

export function UIPanel({
  paused,
  setPaused,
  quality,
  setQuality,
  theme,
  setTheme,
  scene,
  setScene,
  modelPath,
  setModelPath,
  brightness,
  setBrightness,
  availableModels,
}: UIPanelProps) {
  return (
    <div className="panel">
      <div className="panel-row">
        <label>
          Scene
          <select
            value={scene}
            onChange={(e) => setScene(e.target.value as SceneKey)}
            onKeyDown={(e) => {
              const k = e.key.toLowerCase();
              if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === ' ') {
                // Prevent movement keys from changing the select while focused.
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            <option value="default">Default Scene</option>
            <option value="world">World</option>
            <option value="viewer">Model Viewer</option>
          </select>
        </label>
      </div>

      {scene === 'viewer' && (
        <div className="panel-row">
          <label>
            Models
            <select
              value={availableModels.includes(modelPath) ? modelPath : ''}
              onChange={(e) => setModelPath(e.target.value)}
              disabled={availableModels.length === 0}
            >
              {availableModels.length === 0 ? (
                <option value="">(no models found in public/models)</option>
              ) : (
                availableModels.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>
      )}

      <div className="panel-row">
        <button onClick={() => setPaused(!paused)}>{paused ? 'Resume Rotation' : 'Pause Rotation'}</button>
      </div>

      <div className="panel-row">
        <label>
          Quality
          <select value={quality} onChange={(e) => setQuality(e.target.value as 'low' | 'high')}>
            <option value="high">High</option>
            <option value="low">Low</option>
          </select>
        </label>
      </div>

      <div className="panel-row">
        <label>
          Theme
          <select value={theme} onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
      </div>

      <div className="panel-row">
        <label>
          Brightness
          <input
            type="range"
            min={0.2}
            max={2}
            step={0.1}
            value={brightness}
            onChange={(e) => setBrightness(parseFloat(e.target.value))}
          />
          <small>{brightness.toFixed(1)}×</small>
        </label>
      </div>
    </div>
  );
}

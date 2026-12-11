import React, { useState, useEffect } from 'react';
import { predictPower } from '../services/solarApi';
import { useTheme } from '../context/ThemeContext';
import SolarVisualTwin from '../components/SolarVisualTwin';

const PRESETS = [
  {
    name: 'Clear Noon',
    values: {
      irradiation: 0.95,
      ambientTemperature: 32,
      moduleTemperature: 54,
      relativeHumidity: 30,
      cloudCover: 10,
      windSpeed: 12,
      hour: 12,
    },
  },
  {
    name: 'Hot Afternoon',
    values: {
      irradiation: 0.78,
      ambientTemperature: 38,
      moduleTemperature: 63,
      relativeHumidity: 24,
      cloudCover: 15,
      windSpeed: 6,
      hour: 14,
    },
  },
  {
    name: 'Cloudy',
    values: {
      irradiation: 0.45,
      ambientTemperature: 28,
      moduleTemperature: 39,
      relativeHumidity: 62,
      cloudCover: 70,
      windSpeed: 15,
      hour: 11,
    },
  },
  {
    name: 'Morning',
    values: {
      irradiation: 0.28,
      ambientTemperature: 23,
      moduleTemperature: 29,
      relativeHumidity: 74,
      cloudCover: 25,
      windSpeed: 8,
      hour: 8,
    },
  },
];

const ALGORITHMS = [
  { id: 'gradient-boosting', name: 'Gradient Boosting' },
  { id: 'xgboost', name: 'XGBoost' },
  { id: 'random-forest', name: 'Random Forest' },
  { id: 'linear-regression', name: 'Linear Regression' },
];

export default function SimulatorPage() {
  const { colors } = useTheme();

  const [features, setFeatures] = useState(PRESETS[0].values);
  const [activePreset, setActivePreset] = useState(PRESETS[0].name);
  const [algorithm, setAlgorithm] = useState('gradient-boosting');
  const [inverterCount, setInverterCount] = useState(22);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    predictPower(features, algorithm, inverterCount)
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [features, algorithm, inverterCount]);

  const cardStyle = {
    backgroundColor: colors.bgCard,
    border: `1px solid ${colors.border}`,
    borderRadius: '16px',
    padding: '22px',
    boxShadow: colors.shadowCard,
  };

  const sliders = [
    { key: 'irradiation', label: 'Irradiation', min: 0, max: 1.25, step: 0.01, unit: ' kW/m²' },
    { key: 'ambientTemperature', label: 'Air Temp', min: 15, max: 45, step: 0.5, unit: '°C' },
    { key: 'moduleTemperature', label: 'Panel Temp', min: 15, max: 75, step: 0.5, unit: '°C' },
    { key: 'cloudCover', label: 'Cloud Cover', min: 0, max: 100, step: 1, unit: '%' },
    { key: 'relativeHumidity', label: 'Humidity', min: 10, max: 100, step: 1, unit: '%' },
    { key: 'windSpeed', label: 'Wind Speed', min: 0, max: 35, step: 0.5, unit: ' km/h' },
    { key: 'hour', label: 'Hour', min: 5, max: 19, step: 1, unit: ':00' },
  ];

  const models = result?.models || [];
  const maxAlgoVal = Math.max(100, ...models.map((m) => m.perInverterKw));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Clean Single Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800 }}>Power Simulator</h2>
          <p style={{ margin: '3px 0 0 0', fontSize: '13.5px', color: colors.textSecondary }}>
            Adjust weather conditions to estimate expected solar output.
          </p>
        </div>

        {/* Clean Preset Pills */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {PRESETS.map((p) => {
            const active = activePreset === p.name;
            return (
              <button
                key={p.name}
                onClick={() => {
                  setActivePreset(p.name);
                  setFeatures(p.values);
                }}
                className="sx-btn"
                style={{
                  padding: '6px 13px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  border: `1px solid ${active ? colors.sky : colors.border}`,
                  backgroundColor: active ? colors.bgCard : 'transparent',
                  color: active ? colors.sky : colors.textSecondary,
                }}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div style={{ color: colors.rose, fontSize: '13px', fontWeight: 600 }}>{error}</div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '20px',
          alignItems: 'start',
        }}
      >
        {/* Left: Compact Sliders */}
        <div style={cardStyle}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {sliders.map((s) => (
              <div key={s.key}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '13px',
                    fontWeight: 600,
                    marginBottom: '6px',
                  }}
                >
                  <span style={{ color: colors.textSecondary }}>{s.label}</span>
                  <span className="font-mono" style={{ fontWeight: 700, color: colors.textPrimary }}>
                    {features[s.key]}
                    {s.unit}
                  </span>
                </div>
                <input
                  type="range"
                  className="sx-slider"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={features[s.key]}
                  onChange={(e) => {
                    setActivePreset('Custom');
                    setFeatures({ ...features, [s.key]: Number(e.target.value) });
                  }}
                />
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
              marginTop: '18px',
              paddingTop: '16px',
              borderTop: `1px solid ${colors.borderSubtle}`,
            }}
          >
            <div>
              <label style={{ fontSize: '11.5px', fontWeight: 600, color: colors.textSecondary }}>
                Inverters
              </label>
              <input
                type="number"
                min="1"
                max="500"
                className="sx-input"
                value={inverterCount}
                onChange={(e) => setInverterCount(Math.max(1, Number(e.target.value)))}
                style={{
                  marginTop: '4px',
                  border: `1px solid ${colors.border}`,
                  backgroundColor: colors.bgInput,
                  color: colors.textPrimary,
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '11.5px', fontWeight: 600, color: colors.textSecondary }}>
                Model
              </label>
              <select
                className="sx-input"
                value={algorithm}
                onChange={(e) => setAlgorithm(e.target.value)}
                style={{
                  marginTop: '4px',
                  border: `1px solid ${colors.border}`,
                  backgroundColor: colors.bgInput,
                  color: colors.textPrimary,
                }}
              >
                {ALGORITHMS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Right: Visual Twin + Clean Numbers + Model Bars */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <SolarVisualTwin
            features={features}
            powerKw={result ? result.perInverterKw : 0}
            totalKw={result ? result.stationTotalKw : 0}
            inverterCount={inverterCount}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div style={cardStyle}>
              <div style={{ fontSize: '12px', color: colors.textSecondary, fontWeight: 600 }}>
                Per Inverter
              </div>
              <div
                className="font-mono"
                style={{ fontSize: '28px', fontWeight: 800, color: colors.amber, marginTop: '6px' }}
              >
                {result ? result.perInverterKw.toLocaleString() : '—'}{' '}
                <span style={{ fontSize: '14px', fontWeight: 600 }}>kW</span>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: '12px', color: colors.textSecondary, fontWeight: 600 }}>
                Plant Total ({inverterCount}x)
              </div>
              <div
                className="font-mono"
                style={{ fontSize: '28px', fontWeight: 800, color: colors.sky, marginTop: '6px' }}
              >
                {result ? result.stationTotalKw.toLocaleString() : '—'}{' '}
                <span style={{ fontSize: '14px', fontWeight: 600 }}>kW</span>
              </div>
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '12px' }}>
              Model Comparison
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {models.map((model) => {
                const val = model.perInverterKw ?? 0;
                const widthPct = Math.min(100, (val / maxAlgoVal) * 100);
                const selected = model.algorithm === algorithm;
                return (
                  <div
                    key={model.algorithm}
                    onClick={() => setAlgorithm(model.algorithm)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '12.5px',
                        fontWeight: selected ? 700 : 500,
                        color: selected ? colors.textPrimary : colors.textSecondary,
                        marginBottom: '4px',
                      }}
                    >
                      <span>{model.name}</span>
                      <span className="font-mono">{val} kW</span>
                    </div>
                    <div
                      style={{
                        height: '7px',
                        borderRadius: '999px',
                        backgroundColor: colors.bgElevated,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${widthPct}%`,
                          height: '100%',
                          background: selected ? colors.gradSolar : colors.gradSky,
                          transition: 'width 0.2s ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

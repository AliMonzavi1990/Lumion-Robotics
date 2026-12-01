// Stand-in for the AI module. It reads recent battery samples from the
// database and writes into the predictions table:
//   - a simple battery forecast every 2 seconds (while the robot is online)
//   - component health and days to maintenance every 30 seconds
// The real AI/DA model would replace this script. Run: npm run ai
const { query } = require("../src/db");
const { computeHealth, saveHealth } = require("../src/insights");
const { predictAreaRemaining } = require("../src/areaPrediction");

const ROBOT_ID = Number(process.env.ROBOT_ID || 1);
const HEALTH_EVERY_TICKS = 15; // 15 x 2 s = 30 s
const STALE_AFTER_MS = 15000;

let ticks = 0;

async function forecastBattery() {
  const { rows } = await query(
    "SELECT ts, battery_pct FROM telemetry_samples WHERE robot_id = $1 ORDER BY ts DESC LIMIT 10",
    [ROBOT_ID],
  );
  if (rows.length < 3) return;

  // No new data (robot offline): do not keep writing forecasts
  if (Date.now() - new Date(rows[0].ts).getTime() > STALE_AFTER_MS) return;

  // Straight line through the last samples, projected 5 steps ahead
  const y = rows.map((r) => r.battery_pct).reverse();
  const n = y.length;
  const xMean = (n - 1) / 2;
  const yMean = y.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  y.forEach((v, i) => {
    num += (i - xMean) * (v - yMean);
    den += (i - xMean) ** 2;
  });
  const slope = den === 0 ? 0 : num / den;
  const forecast = Math.max(0, Math.min(100, y[n - 1] + slope * 5));

  await query(
    "INSERT INTO predictions(robot_id, kind, value) VALUES ($1, 'battery_forecast', $2)",
    [ROBOT_ID, forecast],
  );
}

async function predictAreaRemainingFromLatest() {
  const { rows } = await query(
    `SELECT
      battery_pct,
      battery_health_percent,
      temperature_c,
      grass_moisture,
      terrain_slope_percent,
      runtime_minutes,
      grass_height_cm,
      charge_cycle,
      area_cut_m2,
      grass_density,
      ts
    FROM telemetry_samples
    WHERE robot_id = $1
    ORDER BY ts DESC
    LIMIT 1`,
    [ROBOT_ID],
  );

  if (rows.length === 0) return;

  const row = rows[0];

  // Wait until the simulator has sent all required model features
  const required = [
    row.battery_health_percent,
    row.temperature_c,
    row.grass_moisture,
    row.terrain_slope_percent,
    row.runtime_minutes,
    row.grass_height_cm,
    row.charge_cycle,
    row.area_cut_m2,
    row.grass_density,
  ];

  if (required.some((value) => value == null)) return;

  // Ignore stale telemetry
  if (Date.now() - new Date(row.ts).getTime() > STALE_AFTER_MS) return;

  const features = {
    battery_level_percent: row.battery_pct,
    battery_health_percent: row.battery_health_percent,
    temperature_c: Math.round(row.temperature_c),
    grass_moisture: row.grass_moisture,
    terrain_slope_percent: row.terrain_slope_percent,
    runtime_minutes: Math.floor(row.runtime_minutes),
    grass_height_cm: row.grass_height_cm,
    charge_cycle: Math.floor(row.charge_cycle),
    area_cut_m2: Math.floor(row.area_cut_m2),
    grass_density: row.grass_density,
  };

  const prediction = await predictAreaRemaining(features);

  await query(
    "INSERT INTO predictions(robot_id, kind, value) VALUES ($1, 'area_remaining', $2)",
    [ROBOT_ID, prediction],
  );
}

async function tick() {
  await forecastBattery();
  await predictAreaRemainingFromLatest();
  if (ticks % HEALTH_EVERY_TICKS === 0) {
    await saveHealth(ROBOT_ID, await computeHealth(ROBOT_ID));
  }
  ticks++;
}

async function loop() {
  try {
    await tick();
  } catch (err) {
    console.log("AI tick failed:", err.message);
  }
  setTimeout(loop, 2000);
}

console.log("Mock AI writing battery forecasts and component health");
loop();

const ort = require("onnxruntime-node");
const path = require("path");

const modelPath = path.join(
  __dirname,
  "../models/lumion_area_prediction_model.onnx",
);

let sessionPromise;

async function getSession() {
  if (!sessionPromise) {
    sessionPromise = ort.InferenceSession.create(modelPath);
  }

  return sessionPromise;
}

function tensor(type, value) {
  return new ort.Tensor(type, [value], [1, 1]);
}

async function predictAreaRemaining(features) {
  const session = await getSession();

  const inputs = {
    battery_level_percent: tensor("float64", features.battery_level_percent),
    battery_health_percent: tensor("float64", features.battery_health_percent),
    temperature_c: tensor("int64", BigInt(features.temperature_c)),
    grass_moisture: tensor("float64", features.grass_moisture),
    terrain_slope_percent: tensor("float64", features.terrain_slope_percent),
    runtime_minutes: tensor("int64", BigInt(features.runtime_minutes)),
    grass_height_cm: tensor("float64", features.grass_height_cm),
    charge_cycle: tensor("int64", BigInt(features.charge_cycle)),
    area_cut_m2: tensor("int64", BigInt(features.area_cut_m2)),
    grass_density: new ort.Tensor("string", [features.grass_density], [1, 1]),
  };

  const result = await session.run(inputs);

  return Number(result[session.outputNames[0]].data[0]);
}

module.exports = { predictAreaRemaining };

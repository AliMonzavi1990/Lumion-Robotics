const { z } = require("zod");

// Data contract for one telemetry message from the mower
const Telemetry = z.object({
  battery_pct: z.number().min(0).max(100),
  state: z.enum(["mowing", "paused", "returning", "docked"]),
  area_m2: z.number().min(0).max(100000),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  battery_health_percent: z.number().min(0).max(100).optional(),
  temperature_c: z.number().optional(),
  grass_moisture: z.number().optional(),
  terrain_slope_percent: z.number().optional(),
  runtime_minutes: z.number().optional(),
  grass_height_cm: z.number().optional(),
  charge_cycle: z.number().optional(),
  area_cut_m2: z.number().min(0).optional(),
  grass_density: z.enum(["Low", "Medium", "High"]).optional(),
  obstacle_detected: z.boolean().optional(),
});

// Commands an operator can send
const Command = z.object({
  type: z.enum(["start", "pause", "dock"]),
});

module.exports = { Telemetry, Command };

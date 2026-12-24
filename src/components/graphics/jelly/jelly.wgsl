import { sdfOperatorsSphere, sdfOperatorsSmoothUnion } from "./sdf-operators.wgsl";

struct Params {
  time: f32,
  aspect: f32,
  poke: vec2f,
  body: vec3f,
  deep: vec3f,
};

@group(0) @binding(0) var<uniform> params: Params;

fn blob(p: vec3f) -> f32 {
  let t = params.time;
  // Three lumps that never quite settle, plus one that chases the pointer.
  let a = sdfOperatorsSphere(p - vec3f(-0.42 + 0.07 * sin(t * 1.3), 0.10 * sin(t * 1.7), 0.0), 0.50);
  let b = sdfOperatorsSphere(p - vec3f(0.40 + 0.06 * sin(t * 1.1 + 2.0), 0.16 + 0.09 * cos(t * 1.5), 0.05), 0.44);
  let c = sdfOperatorsSphere(p - vec3f(0.06 * cos(t * 1.2), -0.34 + 0.05 * sin(t * 2.0), 0.08), 0.46);
  let d = sdfOperatorsSphere(p - vec3f(params.poke, 0.22), 0.24);
  let body = sdfOperatorsSmoothUnion(sdfOperatorsSmoothUnion(a, b, 0.5), c, 0.5);
  let ripple = 0.012 * sin(9.0 * p.x + t * 3.0) * sin(8.0 * p.y - t * 2.4);
  return sdfOperatorsSmoothUnion(body, d, 0.45) + ripple;
}

fn normal_at(p: vec3f) -> vec3f {
  let e = vec2f(0.004, -0.004);
  return normalize(
    e.xyy * blob(p + e.xyy) + e.yyx * blob(p + e.yyx) + e.yxy * blob(p + e.yxy) + e.xxx * blob(p + e.xxx)
  );
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  // Fit a 2.6 unit square inside the canvas, whichever way round it is.
  let fit = vec2f(max(params.aspect, 1.0), max(1.0 / params.aspect, 1.0));
  let xy = (uv - 0.5) * vec2f(2.6, -2.6) * fit;
  let px = max(fwidth(xy.x), fwidth(xy.y));

  var z = 1.4;
  var nearest = 1e3;
  var hit = false;
  for (var i = 0; i < 40; i++) {
    let d = blob(vec3f(xy, z));
    nearest = min(nearest, d);
    if (d < 0.002) { hit = true; break; }
    z -= d * 0.9;
    if (z < -1.2) { break; }
  }

  // Printed ink outline hugging the silhouette.
  let ink = vec3f(0.129, 0.067, 0.067);
  if (!hit) {
    let line = 1.0 - smoothstep(0.035, 0.035 + px * 1.5, nearest);
    return vec4f(ink * line, line);
  }

  let n = normal_at(vec3f(xy, z));
  let light = normalize(vec3f(-0.5, 0.75, 0.6));
  let lit = dot(n, light);
  let w = px * 3.0;

  // Flat poster tones: shadow, body, and light leaking through the thin far edge.
  var color = mix(params.deep, params.body, smoothstep(-0.12 - w, -0.12 + w, lit));
  let leak = smoothstep(0.55, 0.95, dot(n, -light) + 0.45 * (1.0 - n.z));
  color = mix(color, mix(params.body, vec3f(1.0), 0.45), leak * 0.8);
  let gloss = smoothstep(0.955 - w, 0.955 + w, dot(n, normalize(light + vec3f(0.0, 0.0, 1.0))));
  color = mix(color, vec3f(1.0), gloss * 0.95);
  return vec4f(color, 1.0);
}

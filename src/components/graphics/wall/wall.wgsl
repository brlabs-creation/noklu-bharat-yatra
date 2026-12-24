struct Params {
  time: f32,
  // Seconds since the last tap. Large when nobody has tapped yet.
  tapped: f32,
  // 0 to 1: how far the pointer has sunk in.
  press: f32,
  // The canvas in CSS pixels. Every position below uses the same measure.
  size: vec2f,
  pointer: vec2f,
  tap: vec2f,
};

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var art: texture_2d<f32>;
@group(0) @binding(2) var bilinear: sampler;

// How far the surface stands out at a place. The picture bends with its slope.
fn surface_at(at: vec2f) -> f32 {
  let t = params.time;
  // The jelly is never quite still.
  var h = 260.0 * sin(at.x * 0.011 + t * 1.5) * sin(at.y * 0.013 - t * 1.2);
  // It bulges under the pointer.
  let near = (at - params.pointer) / 130.0;
  h += 1900.0 * params.press * exp(-dot(near, near));
  // A tap runs through all of it and dies away.
  let front = length(at - params.tap) - params.tapped * 950.0;
  h += 1500.0 * exp(-params.tapped * 1.7) * sin(front * 0.036) * exp(-front * front / 32000.0);
  return h;
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let at = uv * params.size;
  let h = surface_at(at);
  let slope = vec2f(surface_at(at + vec2f(1.0, 0.0)) - h, surface_at(at + vec2f(0.0, 1.0)) - h);

  // Lay the artwork the way CSS `center / cover` does, then look at it through the bent surface.
  let picture = vec2f(textureDimensions(art));
  let scale = max(params.size.x / picture.x, params.size.y / picture.y);
  let seen = (at + slope - params.size * 0.5) / (picture * scale) + 0.5;
  let color = textureSample(art, bilinear, seen).rgb;

  // A wet shine on slopes that face the light. White only, so every colour stays its own.
  let shine = smoothstep(7.0, 30.0, dot(slope, vec2f(0.6, 0.8)));
  return vec4f(mix(color, vec3f(1.0), shine * 0.45), 1.0);
}

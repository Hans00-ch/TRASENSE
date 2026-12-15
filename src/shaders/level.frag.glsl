uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;

varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float m = max(abs(p.x), abs(p.y));

  float edge = 1.0 - smoothstep(0.62, 1.0, m);

  float n1 = sin(p.x * 17.0 + uTime * 0.5) * sin(p.y * 14.0 - uTime * 0.37);
  float n2 = sin(p.x * 41.0 - uTime * 0.9) * sin(p.y * 37.0 + uTime * 0.6);
  float n = 0.5 + 0.5 * (n1 * 0.65 + n2 * 0.35);

  vec3 col = uColor * (0.62 + n * 0.42);

  float rim = smoothstep(0.70, 0.92, m) * (1.0 - smoothstep(0.92, 1.0, m));
  col += vec3(0.85, 0.78, 0.66) * rim * 0.16;

  float a = edge * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}

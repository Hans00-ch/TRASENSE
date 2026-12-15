uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;

varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(vV);

  float fres = pow(1.0 - abs(dot(N, V)), 2.2);

  float scan = fract(vUv.y * 3.5 - uTime * 0.42);
  float band = smoothstep(0.0, 0.045, scan) * (1.0 - smoothstep(0.045, 0.14, scan));

  float grad = smoothstep(0.0, 0.10, vUv.y) * (1.0 - smoothstep(0.80, 1.0, vUv.y));

  float a = (fres * 0.32 + band * 0.22 + 0.014) * grad * uOpacity;

  vec3 col = uColor * (0.55 + fres * 0.9 + band * 2.2);
  gl_FragColor = vec4(col, a);
}

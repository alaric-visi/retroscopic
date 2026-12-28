in vec2 vPatch;
in vec3 vSeen;
in vec2 vSwell;
out vec4 fragColor;
uniform sampler2DArray uRipples;
uniform sampler2D uHeavens;

const float CELL = 4.0;            // the original grid
const float CONTOURS = 6.0;        // the original's lines of equal height, to a unit
const float SMOOTHEST = 0.0016;    // slope left over at the finest scale, squared

/** A line of a given half width, never thinner than a pixel but fainter instead. */
float line(float away, float halfWidth, float pixel){
  float drawn = max(halfWidth, pixel*0.75);
  return smoothstep(drawn + pixel*0.75, drawn - pixel*0.75, away)*halfWidth/drawn;
}

/** Distance to the nearest line, for lines one apart. */
vec2 toLine(vec2 p){ return abs(fract(p + 0.5) - 0.5); }
float toLine(float p){ return abs(fract(p + 0.5) - 0.5); }

struct Water {
  vec2 slope;
  float rough;   // spread of the slopes too small to see, squared
  float foam;
};

Water waterHere(){
  Water water = Water(vSwell, SMOOTHEST, 0.0);
  for (int i = 0; i < TABLES; i++){
    vec4 r = texture(uRipples, vec3(vPatch/PATCH[i], i));
    water.slope += r.xy;
    water.rough += max(r.w - dot(r.xy, r.xy), 0.0);   // ripples too small to see from here make the water rougher
    water.foam += r.z;
  }
  return water;
}

/** The moon's image, scattered by the ripples into a path of glints. */
float glitter(vec3 normal, vec3 toEye, float rough){
  vec3 halfway = normalize(MOON + toEye);
  float up = max(dot(normal, halfway), 1e-3), c2 = up*up;
  float spread = max(rough*2.0, 0.003);
  return exp((c2 - 1.0)/(c2*spread))/(spread*c2*c2)*0.13;
}

/** Bright sparks that run along the wires, each wire keeping its own time. */
float sparks(vec2 place, vec2 near, vec2 pixel){
  vec2 wire = floor(place/CELL + 0.5);
  vec2 run = fract(place.yx/vec2(38.0, 47.0) + uTime*vec2(0.16, -0.13) + vec2(hash(vec2(wire.x, 3.0)), hash(vec2(wire.y, 8.0))));
  vec2 lead = exp(-run*26.0)*smoothstep(0.0, 0.006, run);
  return max(lead.x*line(near.x, 0.03, pixel.x), lead.y*line(near.y, 0.03, pixel.y));
}

/** The wire grid: a sharp thread on the surface, and its light spreading through the water beneath. */
vec2 grid(vec2 place, vec2 slope, float away){
  vec2 pixel = max(fwidth(place), 1e-4);
  vec2 near = toLine(place/CELL)*CELL;
  float thread = max(line(near.x, 0.022, pixel.x), line(near.y, 0.022, pixel.y));
  float sheath = exp(-near.x*near.x/(0.0035 + pixel.x*pixel.x)) + exp(-near.y*near.y/(0.0035 + pixel.y*pixel.y));

  vec2 bent = toLine((place + slope*0.55)/CELL)*CELL;   // seen through the moving surface
  float below = min(bent.x, bent.y), under = exp(-below*3.2) + 0.35*exp(-below*0.9);

  vec2 fine = toLine(place);
  float ticks = max(line(fine.x, 0.010, pixel.x), line(fine.y, 0.010, pixel.y))*smoothstep(38.0, 6.0, away);
  float knot = smoothstep(0.20 + pixel.y, 0.05, length(near));

  float pulse = 0.6 + 0.4*sin(uTime*4.0 + place.x*0.5 + place.y*0.3);   // as in the original

  float light = thread*1.15 + sheath*0.30 + under*0.20 + ticks*0.10 + knot*0.7;
  return vec2(light*pulse, thread*pulse*0.35 + sparks(place, near, pixel)*1.8 + knot*pulse*0.35);
}

/** Threads a pixel and a half wide, gone where they would crowd together. */
float contours(float height){
  float level = height*CONTOURS, pixel = max(fwidth(level), 1e-4);
  float every = smoothstep(1.4, 0.3, toLine(level)/pixel);
  float fourth = smoothstep(1.8, 0.4, toLine(level/4.0)*4.0/pixel);
  return (every*0.5 + fourth)*smoothstep(0.30, 0.06, pixel);
}

/** A lacy net that closes up where there is most of it. Gives how much it covers, and its shading. */
vec2 foam(float amount, vec2 slope, float away){
  if (amount < 0.02) return vec2(0.0);
  vec2 p = vPatch + slope*0.12;
  p += 0.22*vec2(noise(p*1.7), noise(p*1.7 + 40.0));
  float net = 1.0 - min(abs(noise(p*2.6)), abs(noise(p*2.6 + 23.0))*1.2);
  float fine = 1.0 - min(abs(noise(p*8.5)), abs(noise(p*8.5 + 51.0)));
  float bubbles = 0.5 + 0.5*noise(p*31.0);
  float lace = mix(net*0.55 + fine*0.33 + bubbles*0.12, 0.72, smoothstep(12.0, 60.0, away));
  float edge = 1.03 - amount*0.45;
  return vec2(smoothstep(edge, edge + 0.14, lace)*0.85, 0.30 + 0.70*fine*fine*(0.5 + 0.5*bubbles));
}

void main(){
  Water water = waterHere();
  vec3 toEye = -normalize(vSeen);
  float away = length(vSeen), height = vSeen.y + uEye.y;
  vec2 place = vSeen.xz + uEye.xz;
  vec3 normal = normalize(vec3(-water.slope.x, 1.0, -water.slope.y));
  float facing = max(dot(normal, toEye), 0.02), sigma = sqrt(water.rough);

  // Sky, blurred by how rough the water is.
  vec3 bounced = reflect(-toEye, normal);
  bounced.y = abs(bounced.y) + sigma*0.15;
  float sky = textureLod(uHeavens, heavensAt(normalize(bounced)), clamp(log2(sigma*260.0), 0.0, 6.0)).r;
  float mirror = 0.02 + 0.98*pow(1.0 - facing, 5.0*exp(-2.69*sigma))/(1.0 + 22.7*pow(sigma, 1.5));

  // The water's own light: the original's soft green fill, brighter through thin crests.
  float fill = clamp(dot(normal, normalize(vec3(0.0, 1.0, 0.8)))*0.5 + 0.5, 0.0, 1.0);
  float crest = smoothstep(0.35, 1.75, height);
  float thin = pow(crest, 1.6)*pow(max(dot(-toEye, normalize(vec3(MOON.x, 0.0, MOON.z))), 0.0), 3.0);
  float lit = smoothstep(0.55, 1.0, fill);
  float body = 0.010 + 0.10*lit*lit*lit + 0.07*crest*lit + 0.30*thin*(0.3 + facing);

  vec2 light = vec2(mix(body, sky, mirror), 0.0);
  float moonlight = glitter(normal, toEye, water.rough)*mirror*smoothstep(0.0, 0.05, dot(normal, MOON));
  light += moonlight*vec2(1.0, 0.7);
  light.r += contours(height)*(0.05 + 0.17*lit);

  vec2 froth = foam(water.foam*(0.35 + 0.75*crest), water.slope, away);
  light = mix(light, vec2(0.30 + 0.90*lit, 0.05 + 0.55*lit)*froth.y, froth.x);

  light += grid(place, water.slope, away);

  float haze = 1.0 - exp(-max(away - 20.0, 0.0)*0.0042);
  float horizon = textureLod(uHeavens, heavensAt(normalize(vec3(vSeen.x, 0.0, vSeen.z))), 2.0).r;
  light = mix(light, vec2(horizon*0.8, 0.0), haze*0.92);
  fragColor = vec4(light, 0.0, 1.0);
}

// elvideo solid: matter with light on it. A scene writes what a thing is; the room, its window and its shadows are here.
// stage.js loads this file when the page has a <canvas data-solid>. How to use it: references/matter.md.

// Names every shader writer already knows. One that the scene defines itself is left out.
const KIT = {
	rot: 'mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }',
	hex: 'vec3 hex(int c) { return el_light(vec3(c >> 16 & 255, c >> 8 & 255, c & 255) / 255.); }',
	hash: 'float hash(vec3 p) { return el_hash(p); } float hash(vec2 p) { return el_hash(vec3(p, 1.7)); } float hash(float p) { return el_hash(vec3(p, 2.3, 7.1)); }',
	noise: 'float noise(vec3 p) { return el_noise(p); } float noise(vec2 p) { return el_noise(vec3(p, 0)); }',
	fbm: 'float fbm(vec3 p) { return el_noise(p) * .53 + el_noise(p * 2.03 + 7.) * .27 + el_noise(p * 4.1 + 3.) * .13 + el_noise(p * 8.2) * .07; }',
	sdSphere: 'float sdSphere(vec3 p, float r) { return length(p) - r; }',
	sdBox: 'float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }',
	sdRoundBox: 'float sdRoundBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }',
	sdEllipsoid: 'float sdEllipsoid(vec3 p, vec3 r) { float k = length(p / r); return k < 1e-4 ? -min(r.x, min(r.y, r.z)) : k * (k - 1.) / length(p / (r * r)); }',
	sdTorus: 'float sdTorus(vec3 p, vec2 r) { return length(vec2(length(p.xz) - r.x, p.y)) - r.y; }',
	sdCapsule: 'float sdCapsule(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }',
	sdCylinder: 'float sdCylinder(vec3 p, float r, float h) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }',
	sdCone: 'float sdCone(vec3 p, float low, float high, float h) { vec2 q = vec2(length(p.xz), p.y), a = vec2(high, h), b = vec2(high - low, 2. * h); vec2 c = vec2(q.x - min(q.x, q.y < 0. ? low : high), abs(q.y) - h), d = q - a + b * clamp(dot(a - q, b) / dot(b, b), 0., 1.); return (d.x < 0. && c.y < 0. ? -1. : 1.) * sqrt(min(dot(c, c), dot(d, d))); }',
	smin: 'float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }',
	smax: 'float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }',
	opU: 'vec2 opU(vec2 a, vec2 b) { return a.x < b.x ? a : b; }',
	word: 'float word(vec2 p) { return el_word(p); }',
	sdText: 'float sdText(vec3 p, float depth, float r) { vec2 w = vec2(el_word(p.xy) + r, abs(p.z) - depth + r); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - r; }',
	// The second channel is the square of how high a balloon of this outline rises, so its slope is smooth up to the edge.
	sdPuff: 'float sdPuff(vec3 p, float fat) { float d = el_word(p.xy), z = abs(p.z), top = fat * el_top, away = smoothstep(top, 3. * top, z); if (d > 0.) return (length(vec2(d, z)) - top * away) * .9; vec2 e = vec2(.003, 0); float k = fat * fat; vec2 g = k * vec2(el_letters(p.xy + e).g - el_letters(p.xy - e).g, el_letters(p.xy + e.yx).g - el_letters(p.xy - e.yx).g) / (2. * e.x); float near = (z * z - k * el_letters(p.xy).g) / max(length(vec3(g, 2. * z)), .03) * .8; return z > top ? max(near, (z - top) * away * .9) : near; }',
	// What is inside the canvas, as a label that wide with its middle at 0. Its texels are picked as large as the pixels.
	print: 'vec4 print(vec2 p, float wide) { vec2 q = p / vec2(wide, -wide * el_page.y) + .5; if (el_page.y == 0. || any(greaterThan(abs(q - .5), vec2(.5)))) return vec4(0); vec4 c = textureLod(el_print, q, max(0., log2(2. * el_page.x / (wide * size.y)))); return vec4(el_light(c.rgb / max(c.a, 1e-4)), c.a); }',
	matte: 'Matter matte(vec3 c) { return Matter(c, .95, 0., 0., 0., vec3(0)); }',
	satin: 'Matter satin(vec3 c) { return Matter(c, .5, 0., .3, 0., vec3(0)); }',
	gloss: 'Matter gloss(vec3 c) { return Matter(c, .4, 0., 1., 0., vec3(0)); }',
	metal: 'Matter metal(vec3 c) { return Matter(c, .16, 1., 0., 0., vec3(0)); }',
	jelly: 'Matter jelly(vec3 c) { return Matter(c, .4, 0., 1., .85, vec3(0)); }',
	lit: 'Matter lit(vec3 c) { return Matter(c, 1., 0., 0., 0., c); }',
}

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 size, el_nudge, el_sheet, el_pass_size, el_page;
uniform float t, el_side, el_high, el_soft, el_wall, el_ground, el_lens, el_rays, el_look, el_fine, el_pass, el_top;
uniform vec3 world, tint, el_lamp;
uniform sampler2D el_ink, el_dim, el_print;
out vec4 el_color;
struct Matter { vec3 color; float rough, metal, coat, clear; vec3 glow; };
vec3 el_light(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 el_code(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float el_hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float el_noise(vec3 p) {
	vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
	return mix(mix(mix(el_hash(i), el_hash(i + vec3(1, 0, 0)), f.x), mix(el_hash(i + vec3(0, 1, 0)), el_hash(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(el_hash(i + vec3(0, 0, 1)), el_hash(i + vec3(1, 0, 1)), f.x), mix(el_hash(i + vec3(0, 1, 1)), el_hash(i + 1.), f.x), f.y), f.z);
}
vec2 el_letters(vec2 p) { return texture(el_ink, clamp(p / el_sheet * .5 + .5, 0., 1.)).rg; }
/** Distance to the outline of the letters. Off their sheet it never says more than there is. */
float el_word(vec2 p) { vec2 q = max(abs(p) - el_sheet, 0.); float d = el_letters(p).r; return q == vec2(0) ? d : length(vec2(max(d, 0.), length(q))); }
`

const ROOM = `
vec3 el_key;
float el_shadow(vec3 o, vec3 l, float wide, int steps) {
	float free = 1., s = .01 + .02 * el_hash(vec3(gl_FragCoord.xy, el_look));
	for (int i = 0; i < steps; i++) {
		float h = el_map(o + l * s).x;
		free = min(free, h / (wide * s));
		if (free < -1. || s > 4.) break;
		s += clamp(h, .01, .5);
	}
	free = max(free, -1.);
	return .25 * (1. + free) * (1. + free) * (2. - free);
}
float el_corner(vec3 p, vec3 n) {
	float dark = 0., share = 1.;
	float turn = fract(el_look * .618 + el_hash(vec3(gl_FragCoord.xy, 3)));
	for (int i = 0; i < 3; i++) { float h = .05 * (float(i) + .35 + turn); dark += (h - el_map(p + n * h).x) * share; share *= .6; }
	return clamp(1. - 1.9 * dark, 0., 1.);
}
/** Light from a lamp with a size: three rays to different parts of it, others in each pixel and each look. */
float el_sun(vec3 p, vec3 n) {
	vec3 x = normalize(cross(vec3(0, 1, .001), el_key)), y = cross(el_key, x);
	float turn = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.0671106, .0058372)))) + el_look * .61803, sum = 0.;
	// The looks of one frame add up, and what stands still is drawn once: it can afford more.
	int rays = el_pass > 1.5 ? el_rays > 1. ? 6 : 1 : 7;
	for (int i = 0; i < rays; i++) {
		float a = 6.2832 * (turn + float(i) / float(rays)), r = el_soft * 1.3 * sqrt(fract(turn * 7.13 + float(i) * .3819));
		sum += el_shadow(p + n * .012, normalize(el_key * 3.4 + (x * cos(a) + y * sin(a)) * r - p), mix(.03, .3, el_soft), el_pass > 1.5 ? 26 : 44);
	}
	return sum / float(rays);
}
/** How far it is to the other side of a clear thing. */
float el_inside(vec3 o, vec3 d) {
	float s = .02;
	for (int i = 0; i < 12; i++) { float h = -el_map(o + d * s).x; if (h < .002) { s += h; break; } s += max(h, .03); } // the last step comes back to the skin
	return s;
}
/** What a surface reflects: the color of the page all around, a window on the side of the light and a strip behind. */
vec3 el_room(vec3 d, float rough) {
	vec3 c = world * mix(.05, .6, smoothstep(-.5, .9, d.y)) + .03;
	vec3 x = normalize(cross(vec3(0, 1, .001), el_key)), y = cross(el_key, x);
	float front = dot(d, el_key), blur = .025 + rough * .9;
	vec2 pane = abs(vec2(dot(d, x), dot(d, y))) / max(front, .04), half_ = vec2(.2, .72) * (.5 + 1.2 * el_soft);
	if (front > 0.) c += el_lamp * smoothstep(half_.x + blur, half_.x - blur, pane.x) * smoothstep(half_.y + blur, half_.y - blur, pane.y) * 26. / (1. + 60. * rough * rough);
	vec3 back = normalize(vec3(-el_key.x * 1.4, .3, -.5));
	return c + mix(el_lamp, world, .35) * smoothstep(.8 - rough * .5, .97, dot(d, back)) * 3. / (1. + 5. * rough);
}
vec3 el_shade(vec3 p, vec3 v, vec3 n, Matter m) {
	vec3 way = el_key * 3.4 - p;
	float far = length(way), fall = 11.56 / (far * far);
	vec3 l = way / far;
	float open = el_corner(p, n), facing = dot(n, l);
	float direct = facing > -.15 ? clamp((facing + .15) / 1.15, 0., 1.) * el_sun(p, n) * fall : 0.;
	float behind = clamp(dot(n, normalize(vec3(-el_key.x * 1.4, .2, -.8))), 0., 1.);
	vec3 got = el_lamp * direct * 1.3 + (world * (.24 + .16 * n.y) + .2 + .08 * n.y) * open + mix(el_lamp, world, .5) * behind * .55 * open;
	// Light that bounces inside a surface takes its color twice, so shade gets richer and not gray.
	float lit_ = clamp(dot(got, vec3(.333)), 0., 1.);
	vec3 c = pow(max(m.color, 1e-4), vec3(1. + .5 * (1. - lit_))) * got * (1. - m.metal);
	if (m.clear > 0.) {
		vec3 d = refract(-v, n, .77);
		float thick = el_inside(p - n * .012, d), deep = el_inside(p - n * .012, l);
		vec3 through = pow(max(m.color, .004), vec3(.35 + thick * 2.6));
		c = mix(c, through * (world * .2 + .3 + el_lamp * (2.4 * exp(-2.6 * deep) + .9 * pow(clamp(dot(d, l) * .5 + .5, 0., 1.), 4.))), m.clear);
	}
	vec3 r = reflect(-v, n);
	float edge = pow(1. - clamp(dot(n, v), 0., 1.), 5.), clean = mix(.12, 1., el_shadow(p + n * .02, r, .12, 12)) * mix(.4, 1., open);
	vec3 own = mix(vec3(.025), m.color, m.metal);
	c += el_room(r, m.rough) * (own + (max(vec3(1. - m.rough), own) - own) * edge) * clean;
	if (m.coat > 0.) c += el_room(r, .02) * (.04 + .8 * edge) * clean * m.coat;
	return c + m.glow;
}
vec4 el_ray(vec2 dot_) {
	vec2 uv = (2. * dot_ - size) / size.y;
	float away = 1. / tan(radians(el_lens) * .5), wide = 2. / size.y / away;
	vec3 eye = vec3(0, 0, away), d = normalize(vec3(uv, -away));
	float end = away + 5., stop = end;
	if (el_wall > 0.) stop = min(stop, (away + el_wall) / -d.z);
	if (el_ground > -50. && d.y < 0.) stop = min(stop, el_ground / d.y);
	float s = max(away - 3., .05), graze = 1., at = s;
	bool hit = false;
	for (int i = 0; i < 150 && s < stop; i++) {
		float h = el_map(eye + d * s).x, pixel = wide * s;
		if (h < pixel * .3) { hit = true; break; }
		if (h / pixel < graze) { graze = h / pixel; at = s; }
		s += h * .88;
	}
	vec4 c = vec4(0);
	// A shadow is the same color, deeper: orange under yellow, never gray.
	if (!hit && stop < end) c = vec4(max(pow(world, vec3(1.55)) * .53 - world * .38, 0.), .62) * texture(el_dim, dot_ / size).r;
	if (hit || graze < 1.) {
		vec3 q = eye + d * (hit ? s : at), n = vec3(0);
		float e = max(el_fine, wide * s * .5);
		for (int i = 0; i < 4; i++) { vec3 k = .5773 * (2. * vec3((i + 3 >> 1) & 1, (i >> 1) & 1, i & 1) - 1.); n += k * el_map(q + k * e).x; }
		n = normalize(n);
		vec3 paint = el_shade(q, -d, n, matter(el_map(q).y, q, n));
		c = mix(c, vec4(min(paint, .8) + .2 * (1. - exp(-max(paint - .8, 0.) * 2.5)), 1), hit ? 1. : 1. - graze);
	}
	return c;
}
void main() {
	float a = radians(el_side), b = radians(el_high);
	el_key = vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b));
	if (el_pass < 1.5) { // how dark the wall or the ground is, for every pixel, on a smaller sheet
		vec2 uv = (2. * gl_FragCoord.xy * el_pass_size - size) / size.y;
		float away = 1. / tan(radians(el_lens) * .5), stop = 1e3;
		vec3 eye = vec3(0, 0, away), d = normalize(vec3(uv, -away));
		if (el_wall > 0.) stop = (away + el_wall) / -d.z;
		if (el_ground > -50. && d.y < 0.) stop = min(stop, el_ground / d.y);
		vec3 q = eye + d * stop;
		el_color = vec4(stop < away + 5. ? 1. - el_sun(q, vec3(0)) * mix(.5, 1., clamp(el_map(q).x / .4, 0., 1.)) : 0.);
		return;
	}
	vec4 c = vec4(0);
	if (el_rays < 2.) c = el_ray(gl_FragCoord.xy + el_nudge);
	else for (int i = 0; i < 4; i++) c += el_ray(gl_FragCoord.xy + vec2(i % 2, i / 2) * .5 - .25) * .25;
	float grain = (el_hash(vec3(gl_FragCoord.xy, 1)) - .5) / 255.;
	el_color = vec4((el_code(c.rgb / max(c.a, 1e-4)) + grain) * c.a, c.a);
}`

export const NUMBERS = { 'light-side': -38, 'light-high': 48, 'light-soft': 0.35, wall: 0, ground: -99, lens: 30 }
const INNER = { 'light-side': 'el_side', 'light-high': 'el_high', 'light-soft': 'el_soft', wall: 'el_wall', ground: 'el_ground', lens: 'el_lens' }
const NUDGES = Array.from({ length: 48 }, (_, index) => [2, 3].map((base) => {
	let [value, share] = [0, 1]
	for (let place = index + 1; place; place = Math.floor(place / base)) value += (share /= base) * (place % base)
	return value - 0.5
}))

/** Signed distance to the outline of a drawing, in its own pixels: under 0 inside. Felzenszwalb and Huttenlocher, seeded with the soft edge. */
function outline({ data, width, height }) {
	const sweep = (grid) => {
		const most = Math.max(width, height)
		const [line, edge, place] = [new Float64Array(most), new Float64Array(most + 1), new Uint32Array(most)]
		const pass = (start, stride, length) => {
			for (let index = 0; index < length; index++) line[index] = grid[start + index * stride]
			let last = 0
			place[0] = 0
			edge[0] = -Infinity
			edge[1] = Infinity
			for (let index = 1; index < length; index++) {
				let cross
				do cross = (line[index] - line[place[last]] + index * index - place[last] ** 2) / (2 * (index - place[last]))
				while (cross <= edge[last] && --last > -1)
				place[++last] = index
				edge[last] = cross
				edge[last + 1] = Infinity
			}
			for (let index = 0, near = 0; index < length; index++) {
				while (edge[near + 1] < index) near++
				grid[start + index * stride] = line[place[near]] + (index - place[near]) ** 2
			}
		}
		for (let x = 0; x < width; x++) pass(x, width, height)
		for (let y = 0; y < height; y++) pass(y * width, 1, width)
		return grid
	}
	const FAR = 1e12
	const cover = Float64Array.from({ length: width * height }, (_, index) => data[index * 4 + 3] / 255)
	const outside = sweep(cover.map((value) => (value >= 1 ? 0 : value <= 0 ? FAR : Math.max(0, 0.5 - value) ** 2)))
	const inside = sweep(cover.map((value) => (value <= 0 ? 0 : value >= 1 ? FAR : Math.max(0, value - 0.5) ** 2)))
	// Two light passes take away the steps of the pixels, which a slanted light would show on the sides of the letters.
	let field = Float32Array.from(outside, (value, index) => Math.sqrt(value) - Math.sqrt(inside[index]))
	for (const stride of [1, width, 1, width]) field = field.map((value, index) => (value * 2 + (field[index - stride] ?? value) + (field[index + stride] ?? value)) / 4)
	return field
}

/** The square of how high a balloon with this outline rises: a strip becomes a round tube. Solves its membrane by over-relaxation. */
function inflate(field, width, height) {
	const rise = new Float32Array(field.length)
	const cells = []
	let deep = 1
	for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
		const index = y * width + x
		if (field[index] >= 0) continue
		cells.push(index)
		deep = Math.max(deep, -field[index])
	}
	const push = 2 / (1 + 2 / deep)
	for (let round = 0; round < Math.min(400, 40 + deep * 4); round++) {
		for (const index of cells) rise[index] += push * ((rise[index - 1] + rise[index + 1] + rise[index - width] + rise[index + width] + 2) / 4 - rise[index])
	}
	return rise
}

/** The photo, drawing or canvas inside a solid, as a page to print on it. */
async function printed(canvas) {
	const found = canvas.querySelector('img, svg, canvas')
	if (!found || found.localName === 'canvas') return found // a canvas is read at every moment
	let picture = found
	if (found.localName === 'svg') {
		const { width, height } = found.viewBox.baseVal ?? {}
		if (!width) throw new Error('give the svg inside a viewBox')
		const copy = found.cloneNode(true)
		for (const [name, value] of Object.entries({ xmlns: 'http://www.w3.org/2000/svg', width: (2048 * width) / Math.max(width, height), height: (2048 * height) / Math.max(width, height) })) copy.setAttribute(name, value)
		picture = Object.assign(new Image(), { src: 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)) })
	}
	await picture.decode?.()
	const [width, height] = [picture.naturalWidth ?? picture.width, picture.naturalHeight ?? picture.height]
	const scale = Math.min(1, 2048 / Math.max(width, height))
	const page = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale))
	page.getContext('2d').drawImage(picture, 0, 0, page.width, page.height)
	return page
}

const OWN = ['t', 'size', 'world', 'tint'] // what the room itself tells a shader
const TAKEN = ['x', 'y', 'scale', 'rotate', 'opacity'] // what stage.move does to the canvas

/** What the author wrote, inside the whole program that draws it, and what it asks from the page. */
function translate(source) {
	if (!source) throw new Error('data-solid needs a <script type="x-shader/solid"> inside')
	const bare = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
	const defines = (name) => new RegExp('\\b(?:float|int|bool|vec[234]|mat[234]|Matter)\\s+' + name + '\\s*\\(').test(bare)
	if (!defines('map')) throw new Error('the solid needs vec2 map(vec3 p), the distance to the thing and which matter is there')
	const code = [HEAD, ...Object.entries(KIT).filter(([name]) => !defines(name)).map(([, piece]) => piece),
		'#line 1', source.replace(new RegExp('\\buniform\\s+\\w+\\s+(?:' + OWN.join('|') + ')\\s*;', 'g'), ''),
		/\bfloat\s+map\s*\(/.test(bare) ? 'vec2 el_map(vec3 p) { return vec2(map(p), 0); }' : 'vec2 el_map(vec3 p) { return map(p); }',
		defines('matter') ? '' : 'Matter matter(float id, vec3 p, vec3 n) { return gloss(tint); }', ROOM].join('\n')
	const asks = [...bare.matchAll(/\buniform\s+(\w+)\s+([^;]+);/g)].flatMap(([, type, names]) => names.split(',').map((name) => [name.trim(), type])).filter(([name]) => !OWN.includes(name))
	return { code, asks, prints: /\bprint\s*\(/.test(bare) && !defines('print'), ticks: /\bt\b/.test(bare) }
}

/** A program that covers the whole canvas and a way to hand it numbers. The camera of the stage uses it too. */
export function compile(gl, code, who = '') {
	const program = gl.createProgram()
	for (const [kind, text] of [[gl.VERTEX_SHADER, '#version 300 es\nout vec2 uv; void main() { uv = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.; gl_Position = vec4(uv * 2. - 1., 0, 1); }'], [gl.FRAGMENT_SHADER, code]]) {
		const shader = gl.createShader(kind)
		gl.shaderSource(shader, text)
		gl.compileShader(shader)
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(who + gl.getShaderInfoLog(shader).trim())
		gl.attachShader(program, shader)
	}
	gl.linkProgram(program)
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(who + gl.getProgramInfoLog(program).trim())
	const places = new Map()
	const set = (name, value) => {
		if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
		Array.isArray(value) ? gl['uniform' + value.length + 'f'](places.get(name), ...value) : gl.uniform1f(places.get(name), value)
	}
	return { program, set }
}

/** The letters of a canvas as distances, as large as its own CSS font and with their ink in the middle. */
function engrave(canvas) {
	const { fontStyle, fontWeight, fontSize, fontFamily, letterSpacing } = getComputedStyle(canvas)
	const pen = new OffscreenCanvas(1, 1).getContext('2d')
	const measure = (scale) => {
		pen.font = fontStyle + ' ' + fontWeight + ' ' + parseFloat(fontSize) * scale + 'px ' + fontFamily
		pen.letterSpacing = (parseFloat(letterSpacing) || 0) * scale + 'px'
		const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right, actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = pen.measureText(canvas.dataset.text)
		return { left, up, across: left + right, tall: up + down }
	}
	const full = measure(1)
	const scale = Math.min(2, 1000 / Math.max(full.across, full.tall))
	const { left, up, across, tall } = measure(scale)
	const pad = Math.ceil(parseFloat(fontSize) * scale * 0.6) + 2
	const [width, height] = [Math.ceil(across) + pad * 2, Math.ceil(tall) + pad * 2]
	const page = new OffscreenCanvas(width, height).getContext('2d')
	page.font = pen.font
	page.letterSpacing = pen.letterSpacing
	// The first row of a texture is its bottom.
	page.translate(0, height)
	page.scale(1, -1)
	page.fillText(canvas.dataset.text, pad + left, pad + up)
	const unit = 2 / canvas.height / scale
	const field = outline(page.getImageData(0, 0, width, height))
	const rise = inflate(field, width, height)
	const both = new Float32Array(field.length * 2)
	field.forEach((value, index) => both.set([value * unit, rise[index] * unit * unit], index * 2))
	const top = Math.sqrt(rise.reduce((most, value) => Math.max(most, value), 0)) * unit
	return { width, height, both, sheet: [(width * unit) / 2, (height * unit) / 2], fine: unit * 1.6, top }
}

/** The color of the page around a thing: --room, or the closest painted background. */
function around(canvas, style) {
	const own = style.getPropertyValue('--room').trim()
	if (own) return own
	for (let holder = canvas.parentElement; holder; holder = holder.parentElement) {
		const { backgroundColor } = getComputedStyle(holder)
		if (!/^rgba\(.*, 0\)$|^transparent$/.test(backgroundColor)) return backgroundColor
		if (holder.tagName === 'MAIN') break
	}
	return '#8a8a8a'
}

/** Any CSS color as light, 0 to 1. */
const colors = new Map()
function light(text) {
	if (!colors.has(text)) {
		const pen = new OffscreenCanvas(1, 1).getContext('2d')
		pen.fillStyle = text
		pen.fillRect(0, 0, 1, 1)
		colors.set(text, [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((value) => (value <= 10 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4)))
	}
	return colors.get(text)
}

/** Makes --name a number that CSS can animate. A color with that name would vanish without a word, so it is told. */
export function register(name, initialValue, complain) {
	for (const { cssRules } of document.styleSheets) for (const { style, selectorText } of cssRules) {
		const said = style?.getPropertyValue('--' + name).trim()
		if (said && !/^[-+.\d]|^(var|calc|sin|cos|min|max|clamp)\(/.test(said)) complain(selectorText + ': --' + name + ' is a number here. Give ' + said + ' another name')
	}
	try {
		CSS.registerProperty({ name: '--' + name, syntax: '<number>', inherits: true, initialValue: String(initialValue) })
	} catch (error) {
		if (error.name !== 'InvalidModificationError') throw error // this one says that somebody registered it before
	}
}

/** Prepares every solid of the page. draw(time, look, looks) paints them at one moment; looks share the smoothing of the edges. */
export async function build(canvases, { complain, named, home }) {
	const glass = new OffscreenCanvas(4, 4)
	const gl = glass.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false })
	if (!gl) throw new Error('data-solid needs WebGL 2')
	const [INK, DIM, LABEL] = [gl.TEXTURE0, gl.TEXTURE1, gl.TEXTURE2]
	const texture = (small = gl.LINEAR) => {
		const made = gl.createTexture()
		gl.bindTexture(gl.TEXTURE_2D, made)
		for (const [name, value] of [['MIN_FILTER', small], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + name], value)
		return made
	}
	const press = (page) => {
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, page)
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
		gl.generateMipmap(gl.TEXTURE_2D)
	}
	for (const [name, value] of Object.entries(NUMBERS)) register(name, value, complain)

	const called = (canvas) => named(canvas).replace(/ ".*/s, '')
	const pages = await Promise.all(canvases.map((canvas) => printed(canvas).catch((error) => void complain(called(canvas) + ': what is inside cannot be printed. ' + error.message))))

	/** One solid ready to be drawn. */
	const furnish = (canvas, page) => {
		const { code, asks, prints, ticks } = translate(canvas.querySelector('script[type="x-shader/solid"]')?.textContent)
		for (const [name, type] of asks) {
			if (TAKEN.includes(name)) complain(called(canvas) + ': stage.move uses ' + name + ' for the canvas itself. Give uniform ' + name + ' another name')
			else if (type === 'float') register(name, 0, complain)
			else if (type !== 'vec3') complain(called(canvas) + ': uniform ' + type + ' ' + name + ' cannot come from the page. Use float for a number and vec3 for a color')
			else if (!getComputedStyle(canvas).getPropertyValue('--' + name)) complain(called(canvas) + ': give --' + name + ' a color')
		}
		if (prints && !canvas.querySelector('img, svg, canvas')) complain(called(canvas) + ': print() needs an img, svg or canvas inside this canvas')
		const { program, set } = compile(gl, code)
		gl.useProgram(program)
		gl.uniform1i(gl.getUniformLocation(program, 'el_dim'), 1)
		gl.uniform1i(gl.getUniformLocation(program, 'el_print'), 2)

		Object.assign(canvas, { width: canvas.offsetWidth, height: canvas.offsetHeight })
		if (!canvas.width || !canvas.height) throw new Error('the canvas has no size')
		const letters = canvas.dataset.text ? engrave(canvas) : { width: 1, height: 1, both: new Float32Array([1, 0]), sheet: [1, 1], fine: 0.0008, top: 0 }
		const ink = texture()
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, letters.width, letters.height, 0, gl.RG, gl.FLOAT, letters.both)
		const label = page ? texture(gl.LINEAR_MIPMAP_LINEAR) : null
		if (page) press(page)
		set('el_sheet', letters.sheet)
		set('el_fine', letters.fine)
		set('el_top', letters.top)
		set('el_page', page ? [page.width, page.height / page.width] : [1, 0])
		const live = page instanceof HTMLCanvasElement ? page : null
		return { canvas, item: home(canvas), context: canvas.getContext('2d'), program, set, asks, ink, label, live, ticks: ticks || Boolean(live), far: 0, rests: false }
	}
	const rooms = canvases.flatMap((canvas, index) => {
		try {
			return [furnish(canvas, pages[index])]
		} catch (error) {
			complain(called(canvas) + ': ' + error.message.split('\n')[0].replace(/^ERROR: \d+:(\d+): /, 'shader line $1: '))
			return []
		}
	})

	/** Everything a solid is told about one moment, or null while nobody can see it. */
	const read = ({ canvas, item, asks, ticks }, time) => {
		if (!canvas.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null
		const style = getComputedStyle(canvas)
		const said = (name) => style.getPropertyValue('--' + name)
		const values = { world: light(around(canvas, style)), tint: light(style.color), el_lamp: light(said('light').trim() || '#fff3e2') }
		for (const [name, inner] of Object.entries(INNER)) values[inner] = parseFloat(said(name))
		for (const [name, type] of asks) values[name] = type === 'float' ? parseFloat(said(name)) || 0 : light(said(name).trim() || '#000')
		if (ticks) values.t = time - item.at
		return values
	}

	const dim = { target: gl.createFramebuffer() }
	/** How dark the wall and the ground are, on a sheet of their own. */
	const darken = (room, soft, width, height) => {
		// Soft shadows change slowly from pixel to pixel. A hard light needs them all.
		const less = soft < 0.12 ? 1 : 3
		const [across, down] = [Math.ceil(width / less), Math.ceil(height / less)]
		gl.activeTexture(DIM)
		if (dim.across !== across || dim.down !== down) {
			gl.deleteTexture(dim.texture)
			Object.assign(dim, { across, down, texture: texture() })
			gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, across, down)
		}
		gl.bindTexture(gl.TEXTURE_2D, null) // nobody reads the sheet while it is written
		gl.bindFramebuffer(gl.FRAMEBUFFER, dim.target)
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dim.texture, 0)
		gl.viewport(0, 0, across, down)
		room.set('el_pass', 1)
		room.set('el_pass_size', [width / across, height / down])
		gl.drawArrays(gl.TRIANGLES, 0, 3)
		gl.bindFramebuffer(gl.FRAMEBUFFER, null)
		gl.bindTexture(gl.TEXTURE_2D, dim.texture)
	}

	return {
		read: (time) => rooms.map((room) => read(room, time)),
		/** Prepares a frame from the readings at both ends of its shutter: what rests, and how far the rest goes, in pixels, if its numbers are places and angles. */
		expose(opens, closes) {
			for (const [index, room] of rooms.entries()) {
				const [one, two] = [opens[index], closes[index]]
				room.rests = Boolean(one && two) && JSON.stringify(one) === JSON.stringify(two)
				const most = one && two ? Math.max(0, ...room.asks.map(([name, type]) => (type === 'float' ? Math.abs(two[name] - one[name]) : 0))) : 0
				room.far = Math.max(one && room.ticks ? 9 : 0, most * room.canvas.height * 0.4)
			}
			return Math.min(48, Math.max(0, ...rooms.map(({ far }) => far)))
		},
		draw(time, look = 0, looks = 1) {
			for (const room of rooms) {
				const values = read(room, time)
				if (!values) continue
				// What rests through the whole frame is drawn once, with four rays for each pixel, and stays.
				const still = looks > 1 && room.rests
				const key = still + JSON.stringify(values)
				if (key === room.key) continue
				room.key = key
				// A long blur does not need every pixel.
				const coarse = looks > 1 && room.far > 24 ? 2 : 1
				const [width, height] = [room.canvas.width, room.canvas.height].map((side) => Math.ceil(side / coarse))
				if (glass.width !== width || glass.height !== height) Object.assign(glass, { width, height })
				gl.useProgram(room.program)
				for (const [name, value] of Object.entries({ ...values, size: [width, height], el_look: look, el_nudge: looks > 1 && !still ? NUDGES[look % 48] : [0, 0], el_rays: still ? 4 : 1 })) room.set(name, value)
				gl.activeTexture(LABEL)
				gl.bindTexture(gl.TEXTURE_2D, room.label)
				if (room.live) press(room.live)
				gl.activeTexture(INK)
				gl.bindTexture(gl.TEXTURE_2D, room.ink)
				if (values.el_wall > 0 || values.el_ground > -50) darken(room, values.el_soft, width, height)
				gl.viewport(0, 0, width, height)
				room.set('el_pass', 2)
				gl.drawArrays(gl.TRIANGLES, 0, 3)
				room.context.globalCompositeOperation = 'copy'
				room.context.drawImage(glass, 0, 0, width, height, 0, 0, width * coarse, height * coarse)
			}
		},
	}
}

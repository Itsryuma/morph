/* MORPH — Gallery presets: patterns, drawing templates, motions. */
'use strict';

/* =====================================================================
 * 3. PRESETS
 * ===================================================================== */
const PATTERN_PRESETS = [
  { name: 'Silk Ripples', sub: 'radial waves with a twist', palette: 'Ocean Glass', style: 'field',
    f: 'sin(r*freq - t*2.5 + sin(a*3 + t)*twist)', params: { freq: 14, twist: 0.8 } },
  { name: 'Plasma Bloom', sub: 'four waves interfering', palette: 'Ember', style: 'field',
    f: '(sin(x*3 + t) + sin(y*4 - t*1.3) + sin((x + y)*3 + t*0.7) + sin(r*6 - t*2)) / 2.5' },
  { name: 'Gold Filaments', sub: 'contour lines of a moving field', palette: 'Gold Leaf', style: 'contour',
    f: 'sin(x*2.2 + t*0.5)*cos(y*2.6 - t*0.4) + 0.6*sin(r*3 - t*0.8)' },
  { name: 'Ink Marble', sub: 'noise folded into stripes', palette: 'Ink', style: 'liquid',
    f: 'sin(x*4 + noise(x*1.5, y*1.5 + t*0.15)*swirl)', params: { swirl: 5 } },
  { name: 'Sakura Mandala', sub: 'six-fold petals breathing', palette: 'Sakura', style: 'field',
    f: 'cos(a*petals + sin(r*5 - t*2)*2) * cos(r*8 - t)', params: { petals: 6 } },
  { name: 'Aurora Curtains', sub: 'light folding over the sky', palette: 'Aurora', style: 'liquid',
    f: 'sin(x*2.5 + sin(y*1.7 + t*0.8)*1.8 + t*0.4) * (y*0.6 + 0.4)' },
  { name: 'Hypno Tunnel', sub: 'falling into the centre', palette: 'Violet Dusk', style: 'field',
    f: 'sin(5/(r + 0.2) - t*3 + a*3) * smoothstep(0, 0.5, r)' },
  { name: 'Interference', sub: 'two stones in a pond', palette: 'Violet Dusk', style: 'field',
    f: '(sin(sqrt((x - 0.7)^2 + y^2)*freq - t*4) + sin(sqrt((x + 0.7)^2 + y^2)*freq - t*4)) / 2', params: { freq: 18 } },
  { name: 'Lava Lamp', sub: 'slow molten noise', palette: 'Ember', style: 'liquid',
    f: 'noise(x*1.5 + t*0.2, y*1.5 - t*0.3) * 1.6' },
  { name: 'Moss Terrain', sub: 'contour map of a living hill', palette: 'Moss', style: 'contour',
    f: 'noise(x*1.2, y*1.2 + t*0.1) + 0.5*noise(x*3 - t*0.2, y*3)' },
];

const DRAW_PRESETS = [
  { name: 'Cherry Blossom', sub: 'branches + petal clusters', motion: 'Breeze', code:
`// Cherry blossom tree. Cursor starts facing RIGHT.
COLOR #5a3826
BRUSH 4
GOTO 60 78
FACE UP
PAINT 20
SAVE
  TURN -35
  BRUSH 3
  PAINT 16
  SAVE
    TURN -30
    BRUSH 2
    PAINT 11
    COLOR #f4a6c1
    SCATTER 70 7
    COLOR #ffd9e6
    SCATTER 25 5
  RESTORE
  TURN 25
  BRUSH 2
  PAINT 12
  COLOR #f4a6c1
  SCATTER 80 8
  COLOR #ffd9e6
  SCATTER 30 6
RESTORE
SAVE
  TURN 38
  BRUSH 3
  PAINT 15
  SAVE
    TURN 28
    BRUSH 2
    PAINT 10
    COLOR #f4a6c1
    SCATTER 70 7
    COLOR #e77fa5
    SCATTER 20 5
  RESTORE
  TURN -20
  BRUSH 2
  PAINT 12
  COLOR #f4a6c1
  SCATTER 80 8
  COLOR #ffd9e6
  SCATTER 30 6
RESTORE
BRUSH 3
PAINT 14
COLOR #f4a6c1
SCATTER 110 10
COLOR #ffd9e6
SCATTER 40 7
COLOR #e77fa5
SCATTER 30 8
// ground
COLOR #3d2a20
BRUSH 2
GOTO 25 79
FACE RIGHT
PAINT 70` },
  { name: 'Starburst', sub: 'REPEAT + SAVE/RESTORE rays', motion: 'Ripple', code:
`// Starburst mandala
GOTO 60 40
COLOR #ffcf70
REPEAT 36 {
  SAVE
  MOVE 6
  PAINT 30
  RESTORE
  TURN 10
}
TURN 5
COLOR #ff7a59
REPEAT 36 {
  SAVE
  MOVE 10
  PAINT 16
  RESTORE
  TURN 10
}
COLOR #fff3d6
CIRCLE 4` },
  { name: 'Sunset Sea', sub: 'sun, sea and reflections', motion: 'Waves', code:
`// Sunset over the sea
COLOR #ff8f5a
GOTO 60 34
CIRCLE 13
COLOR #ffc58a
CIRCLE 9
COLOR #173a5e
GOTO 0 46
REPEAT 17 {
  FACE RIGHT
  PAINT 121
  FACE DOWN
  MOVE 1
  FACE LEFT
  PAINT 121
  FACE DOWN
  MOVE 1
}
COLOR #ffb27a
FACE RIGHT
GOTO 47 50
PAINT 26
GOTO 51 55
PAINT 18
GOTO 55 60
PAINT 10
GOTO 57 66
PAINT 6` },
];

const MOTION_PRESETS = [
  { name: 'Breeze', sub: 'sway grows with height',
    dx: 'amp*0.06*sin(t*1.6 + y*2.5) * (y + 1)/2', dy: 'amp*0.015*sin(t*2.3 + x*4) * (y + 1)/2', params: { amp: 1 } },
  { name: 'Waves', sub: 'only the sea moves',
    dx: '0.02*sin(y*20 + t*3) * step(y, -0.1)', dy: '0.035*sin(x*5 + t*2 + y*8) * step(y, -0.1)' },
  { name: 'Ripple', sub: 'pulses out from the centre',
    dx: '0.05*sin(r*14 - t*4) * x/(r + 0.01)', dy: '0.05*sin(r*14 - t*4) * y/(r + 0.01)' },
  { name: 'Dissolve', sub: 'explodes and reassembles',
    dx: '0.7*(0.5 - 0.5*cos(t*0.8)) * sin(n*91 + t*0.6)', dy: '0.7*(0.5 - 0.5*cos(t*0.8)) * cos(n*57 + t*0.5)' },
  { name: 'Petal Rain', sub: 'a quarter of pixels fall',
    dx: 'step(0.75, n)*0.08*sin(t*2 + n*40)', dy: '-step(0.75, n)*fract(t*0.15 + n*9)*1.8' },
  { name: 'Twist', sub: 'the centre spins harder',
    dx: 'x*(cos(sin(t*0.7)*(1.6 - r)*0.8) - 1) - y*sin(sin(t*0.7)*(1.6 - r)*0.8)',
    dy: 'x*sin(sin(t*0.7)*(1.6 - r)*0.8) + y*(cos(sin(t*0.7)*(1.6 - r)*0.8) - 1)' },
  { name: 'Still', sub: 'no motion', dx: '0', dy: '0' },
];

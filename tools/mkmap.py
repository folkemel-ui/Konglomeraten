import json, sys, math
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src, encoding='utf-8'))

MARKETS = {'norge': 'NOR', 'sverige': 'SWE', 'danmark': 'DNK', 'tyskland': 'DEU', 'uk': 'GBR', 'usa': 'USA', 'japan': 'JPN',
           'brasil': 'BRA', 'australia': 'AUS', 'emiratene': 'ARE', 'nigeria': 'NGA', 'sorafrika': 'ZAF', 'argentina': 'ARG'}
TOL = 0.12      # grader, Douglas-Peucker
MIN_AREA = 0.25 # små øyer (kvadratgrader) tas bort, unntatt landets største flate

def dp(pts, tol):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy)
    best, idx = -1, 0
    for i in range(1, len(pts) - 1):
        p = pts[i]
        dist = abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / L if L else math.hypot(p[0] - a[0], p[1] - a[1])
        if dist > best: best, idx = dist, i
    if best <= tol: return [a, b]
    return dp(pts[:idx + 1], tol)[:-1] + dp(pts[idx:], tol)

def simplify_ring(ring):
    ring = ring[:-1] if ring[0] == ring[-1] else ring
    # del ringen i to halvdeler så DP får to ankerpunkter
    h = len(ring) // 2
    s = dp(ring[:h + 1], TOL)[:-1] + dp(ring[h:] + [ring[0]], TOL)[:-1]
    out = []
    for p in s:
        q = [round(p[0], 1), round(p[1], 1)]
        if not out or q != out[-1]: out.append(q)
    return out

def area(r):
    return abs(sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r)))) / 2

world, labels, total = [], {}, 0
for f in d['features']:
    p = f['properties']; code = p['ADM0_A3']
    if code == 'ATA': continue
    g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    rings = []
    for poly in polys:
        for j, ring in enumerate(poly):
            r = simplify_ring(ring)
            if len(r) >= 3: rings.append((area(r), j == 0, r))
    if not rings: continue
    biggest = max(rings, key=lambda x: x[0])
    keep = [r for (a, outer, r) in rings if a >= MIN_AREA or r is biggest[2]]
    total += sum(len(r) for r in keep)
    world.append([code, keep])
    labels[code] = [round(p['LABEL_X'], 1), round(p['LABEL_Y'], 1)]

def js(o): return json.dumps(o, separators=(',', ':'))
lines = ['// Landegrenser fra Natural Earth (1:110 mill., fri til all bruk), forenklet med mkmap.py.',
         '// Lengdegrad og breddegrad med én desimal. Brukes av World og verdenskartet.',
         'var MapData = {',
         '  // [landkode, flater]; en flate er en liste med [lengdegrad, breddegrad]. Hull (f.eks. Lesotho i Sør-Afrika) er egne flater.',
         '  world: [']
lines += ['    ' + js(w) + ',' for w in world]
lines[-1] = lines[-1][:-1]
lines += ['  ],',
          '  // Landkoden for markedene i Config.markets.',
          '  codes: ' + js(MARKETS) + ',',
          '  // Midtpunktet i landet (der prikken står).',
          '  labels: ' + js({k: labels[v] for k, v in MARKETS.items()}) + ',',
          '  views: {',
          '    verden: { w: -180, e: 180, n: 85, s: -60 },',
          '    europa: { w: -11, e: 42, n: 71, s: 36 }',
          '  }',
          '};',
          '// Flatene for markedene, slått opp fra landkoden.',
          'MapData.countries = {};',
          'MapData.world.forEach(function (c) {',
          '  Object.keys(MapData.codes).forEach(function (id) { if (MapData.codes[id] === c[0]) MapData.countries[id] = c[1]; });',
          '});',
          '']
open(out, 'w', encoding='utf-8', newline='\r\n').write('\n'.join(lines))
print(len(world), 'land', total, 'punkter')

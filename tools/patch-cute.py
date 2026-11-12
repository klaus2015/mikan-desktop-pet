import io

p = r"src/art-cute.js"
s = io.open(p, encoding="utf-8").read()

subs = [
    # ears: narrower base, closer in, smaller pink inset
    ("const half = 5.2 - inset * 2.2;", "const half = 4.3 - inset * 2.6;"),
    ("const bx = HEAD.x + side * 11.4;", "const bx = HEAD.x + side * 11.0;"),
    ("    EAR_PIVOT: { dx: 11.4, y: HEAD.y - 9 },", "    EAR_PIVOT: { dx: 11.0, y: HEAD.y - 9 },"),
    # forehead stripes: keep them in the middle band instead of fanning wide
    ("      [0, 10.2, 8.8],\n      [-4.6, 9.4, -6.2],\n      [4.6, 9.4, 6.2],\n      [-9.0, 7.2, -11.0],\n      [9.0, 7.2, 11.0],",
     "      [0, 10.4, 8.4],\n      [-4.2, 9.6, -5.4],\n      [4.2, 9.6, 5.4],\n      [-8.0, 7.0, -8.6],\n      [8.0, 7.0, 8.6],"),
    # mouth a touch larger
    ("Q${n(nx - 1.1)} ${n(ny + 3.4)} ${n(nx - 2.4)} ${n(ny + 2.3)}",
     "Q${n(nx - 1.4)} ${n(ny + 4.0)} ${n(nx - 3.0)} ${n(ny + 2.6)}"),
    ("Q${n(nx + 1.1)} ${n(ny + 3.4)} ${n(nx + 2.4)} ${n(ny + 2.3)}",
     "Q${n(nx + 1.4)} ${n(ny + 4.0)} ${n(nx + 3.0)} ${n(ny + 2.6)}"),
]

missed = []
for a, b in subs:
    if a in s:
        s = s.replace(a, b)
    else:
        missed.append(a[:56])
io.open(p, "w", encoding="utf-8").write(s)
print("replaced", len(subs) - len(missed), "/", len(subs))
for m in missed:
    print("  MISSED:", m)

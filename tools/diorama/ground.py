"""Rasterise a tile's ground art with cairo and add a little paper grain."""
import cairocffi as cairo
import numpy as np

def ground(paint, px=1024, seed=0):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, px, px)
    g = cairo.Context(s)
    g.scale(px / 64, -px / 64); g.translate(0, -64)
    paint(g)
    s.flush()
    a = np.frombuffer(s.get_data(), np.uint8).reshape(px, px, 4)[:, :, :3][:, :, ::-1].astype(np.float32)
    r = np.random.default_rng(seed)
    def noise(n):
        z = r.random((n + 1, n + 1), dtype=np.float32)
        x = np.linspace(0, n, px, endpoint=False); i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f)
        zx = z[:, i] * (1 - f) + z[:, i + 1] * f
        return zx[i, :] * (1 - f)[:, None] + zx[i + 1, :] * f[:, None]
    n = .55 * noise(9) + .3 * noise(31) + .15 * noise(120) - .5
    a *= (1 + .11 * n)[:, :, None]
    return np.clip(a, 0, 255).astype(np.uint8)

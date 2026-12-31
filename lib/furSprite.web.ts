/** Fur pompom sprites, drawn once per colour and size and then reused. */

/** Sprite canvas size relative to the pompom radius — leaves room for stray fur. */
export const SPRITE_SCALE = 2.7;

const cache = new Map<string, HTMLCanvasElement>();

function shadeOf(hex: string, amount: number): string {
  const to = amount > 0 ? 255 : 0;
  const k = Math.abs(amount);
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${rgb.map((v) => Math.round(v + (to - v) * k)).join(',')})`;
}

function sprite(key: string, r: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(r * SPRITE_SCALE);
    const g = c.getContext('2d')!;
    g.translate(c.width / 2, c.height / 2);
    paint(g);
    cache.set(key, c);
  }
  return c;
}

export function furSprite(color: string, r: number, strands: number): HTMLCanvasElement {
  return sprite(`${color}/${r}`, r, (g) => {
    g.fillStyle = shadeOf(color, -0.22);
    g.beginPath();
    g.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    g.fill();
    g.lineCap = 'round';
    g.lineWidth = Math.max(1, r * 0.028);
    // Outermost strands first, so the middle ones lie on top.
    for (let i = 0; i < strands; i++) {
      const u = Math.sqrt(1 - i / strands);
      const a = Math.random() * Math.PI * 2;
      const lean = a + (Math.random() - 0.5) * 0.5;
      const from = u * r * 0.86;
      const len = r * (0.1 + 0.16 * u + Math.random() * 0.07);
      const x = Math.cos(a) * from, y = Math.sin(a) * from;
      g.strokeStyle = shadeOf(color, (Math.random() - 0.42) * 0.55);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(lean) * len, y + Math.sin(lean) * len);
      g.stroke();
    }
  });
}

/** Light from the top left. Drawn unrotated over the fur, so rolling looks right. */
export function shadeSprite(r: number): HTMLCanvasElement {
  return sprite(`shade/${r}`, r, (g) => {
    const light = g.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.1, 0, 0, r * 1.12);
    light.addColorStop(0, 'rgba(255,255,255,.34)');
    light.addColorStop(0.45, 'rgba(255,255,255,0)');
    light.addColorStop(0.86, 'rgba(30,5,50,.27)');
    light.addColorStop(1, 'rgba(30,5,50,0)');
    g.fillStyle = light;
    g.beginPath();
    g.arc(0, 0, r * 1.12, 0, Math.PI * 2);
    g.fill();
  });
}

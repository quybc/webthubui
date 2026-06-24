export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  hex = hex.replace(/^#/, "");
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  let r = parseInt(hex.substring(0, 2), 16) / 255;
  let g = parseInt(hex.substring(2, 4), 16) / 255;
  let b = parseInt(hex.substring(4, 6), 16) / 255;

  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    let d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  let c = (1 - Math.abs(2 * l - 1)) * s;
  let x = c * (1 - Math.abs((h / 60) % 2 - 1));
  let m = l - c / 2;
  let r = 0, g = 0, b = 0;

  if (0 <= h && h < 60) { r = c; g = x; b = 0; }
  else if (60 <= h && h < 120) { r = x; g = c; b = 0; }
  else if (120 <= h && h < 180) { r = 0; g = c; b = x; }
  else if (180 <= h && h < 240) { r = 0; g = x; b = c; }
  else if (240 <= h && h < 300) { r = x; g = 0; b = c; }
  else if (300 <= h && h < 360) { r = c; g = 0; b = x; }

  const toHex = (v: number) => {
    const val = Math.round((v + m) * 255);
    const hex = Math.max(0, Math.min(255, val)).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function generateThemePalette(primaryHex: string) {
  try {
    const { h, s } = hexToHsl(primaryHex);
    
    // Derived values matching Thu Bui Shop design aesthetic
    const foreground = hslToHex(h, Math.max(10, s - 10), 15);  // Deep dark variant
    const background = hslToHex(h, 15, 96);                    // Soft background tint
    const accent = hslToHex(h, 20, 94);                        // Pastel accent container background
    const border = hslToHex(h, 15, 88);                        // Soft border lines
    const muted = hslToHex(h, 10, 98);                         // Muted background cells

    return {
      primary: primaryHex,
      foreground,
      background,
      accent,
      border,
      muted
    };
  } catch {
    // Fallback default green palette
    return {
      primary: "#1f6a52",
      foreground: "#12372d",
      background: "#f2f7f4",
      accent: "#eaf5f0",
      border: "#dbe7e4",
      muted: "#f8fbfa"
    };
  }
}

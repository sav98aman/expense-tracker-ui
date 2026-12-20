import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

/**
 * Pure-JS QR Code encoder (ISO/IEC 18004 Byte Mode, Error Correction Level L, Versions 1..8)
 * rendered cleanly via react-native-svg with zero external network calls or npm dependencies.
 */

const QR_VERSIONS = [
  null,
  { size: 21, dataCw: 19, ecPerBlock: 7, blocks: [19], align: [] },
  { size: 25, dataCw: 34, ecPerBlock: 10, blocks: [34], align: [6, 18] },
  { size: 29, dataCw: 55, ecPerBlock: 15, blocks: [55], align: [6, 22] },
  { size: 33, dataCw: 80, ecPerBlock: 20, blocks: [80], align: [6, 26] },
  { size: 37, dataCw: 108, ecPerBlock: 26, blocks: [108], align: [6, 30] },
  { size: 41, dataCw: 136, ecPerBlock: 18, blocks: [68, 68], align: [6, 34] },
  { size: 45, dataCw: 156, ecPerBlock: 20, blocks: [78, 78], align: [6, 22, 38] },
  { size: 49, dataCw: 194, ecPerBlock: 24, blocks: [97, 97], align: [6, 24, 42] },
];

// GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data, 0);
  for (let i = 0; i < data.length; i += 1) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return Array.from(res.slice(data.length));
}

function encodeUtf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(String(str || '')));
  }
  const s = unescape(encodeURIComponent(String(str || '')));
  const out = [];
  for (let i = 0; i < s.length; i += 1) out.push(s.charCodeAt(i));
  return out;
}

function pushBits(bits, val, len) {
  for (let i = len - 1; i >= 0; i -= 1) {
    bits.push((val >>> i) & 1);
  }
}

function buildCodewords(text) {
  const bytes = encodeUtf8Bytes(text);
  let verIdx = 1;
  for (; verIdx < QR_VERSIONS.length; verIdx += 1) {
    const maxBytes = QR_VERSIONS[verIdx].dataCw - 2; // 4-bit mode + 8-bit len + 4-bit terminator = 2 bytes
    if (bytes.length <= maxBytes) break;
  }
  if (verIdx >= QR_VERSIONS.length) {
    verIdx = QR_VERSIONS.length - 1;
  }
  const spec = QR_VERSIONS[verIdx];
  const maxBytes = spec.dataCw - 2;
  const payload = bytes.slice(0, maxBytes);

  const bits = [];
  pushBits(bits, 0b0100, 4); // Byte mode
  pushBits(bits, payload.length, 8); // Count (8 bits for V1..V9)
  for (let i = 0; i < payload.length; i += 1) {
    pushBits(bits, payload[i], 8);
  }
  const totalDataBits = spec.dataCw * 8;
  const rem = totalDataBits - bits.length;
  pushBits(bits, 0, Math.min(4, Math.max(0, rem)));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
    dataBytes.push(b);
  }
  let padIdx = 0;
  while (dataBytes.length < spec.dataCw) {
    dataBytes.push(padIdx % 2 === 0 ? 0xec : 0x11);
    padIdx += 1;
  }

  // Split into RS blocks & interleave
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks.length; b += 1) {
    const len = spec.blocks[b];
    const slice = dataBytes.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
  }

  const finalBytes = [];
  const maxDataLen = Math.max(...spec.blocks);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (let b = 0; b < dataBlocks.length; b += 1) {
      if (i < dataBlocks[b].length) finalBytes.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (let b = 0; b < ecBlocks.length; b += 1) {
      finalBytes.push(ecBlocks[b][i]);
    }
  }

  const finalBits = [];
  for (let i = 0; i < finalBytes.length; i += 1) {
    pushBits(finalBits, finalBytes[i], 8);
  }
  return { version: verIdx, spec, bits: finalBits };
}

function bchFormatInfo(eccBits2, maskPattern3) {
  const data5 = (eccBits2 << 3) | maskPattern3;
  let d = data5 << 10;
  const poly = 0x537;
  for (let i = 14; i >= 10; i -= 1) {
    if ((d >>> i) & 1) d ^= poly << (i - 10);
  }
  return ((data5 << 10) | d) ^ 0x5412;
}

function bchVersionInfo(version) {
  let d = version << 12;
  const poly = 0x1f25;
  for (let i = 17; i >= 12; i -= 1) {
    if ((d >>> i) & 1) d ^= poly << (i - 12);
  }
  return (version << 12) | d;
}

export function generateQrMatrix(text) {
  const { version, spec, bits } = buildCodewords(text);
  const size = spec.size;
  const modules = Array.from({ length: size }, () => new Int8Array(size)); // 0/1
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setFixed = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = val ? 1 : 0;
      reserved[r][c] = 1;
    }
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inOuter &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFixed(r, c, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const centers = spec.align;
  for (let i = 0; i < centers.length; i += 1) {
    for (let j = 0; j < centers.length; j += 1) {
      const cr = centers[i];
      const cc = centers[j];
      if (reserved[cr][cc]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark =
            Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
          setFixed(cr + dr, cc + dc, dark);
        }
      }
    }
  }

  // Dark module + reserve format info areas
  setFixed(size - 8, 8, true);
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }

  // Version info (V7+)
  if (version >= 7) {
    const vBits = bchVersionInfo(version);
    for (let i = 0; i < 18; i += 1) {
      const dark = ((vBits >>> i) & 1) === 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFixed(r, c, dark);
      setFixed(c, r, dark);
    }
  }

  // Place data bits in zig-zag columns
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < bits.length ? bits[bitIdx] : 0;
          bitIdx += 1;
          modules[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }

  // Evaluate all 8 mask patterns & pick lowest penalty (ISO/IEC 18004)
  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = null;

  for (let m = 0; m < 8; m += 1) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (reserved[r][c] ? val : maskFns[m](r, c) ? val ^ 1 : val))
    );
    const fmt = bchFormatInfo(0b01, m); // ECC Level L = 01
    for (let i = 0; i < 6; i += 1) {
      const dark = ((fmt >>> (14 - i)) & 1) === 1 ? 1 : 0;
      candidate[8][i] = dark;
      candidate[size - 1 - i][8] = dark;
    }
    candidate[8][7] = ((fmt >>> 8) & 1) === 1 ? 1 : 0;
    candidate[size - 7][8] = ((fmt >>> 8) & 1) === 1 ? 1 : 0;
    candidate[8][8] = ((fmt >>> 7) & 1) === 1 ? 1 : 0;
    candidate[7][8] = ((fmt >>> 6) & 1) === 1 ? 1 : 0;
    for (let i = 0; i < 6; i += 1) {
      const dark = ((fmt >>> i) & 1) === 1 ? 1 : 0;
      candidate[i][8] = dark;
      candidate[8][size - 1 - i] = dark;
    }

    // Score rule 1 (runs) + rule 3 (dark ratio) for fast reliable selection
    let score = 0;
    let darkCount = 0;
    for (let r = 0; r < size; r += 1) {
      let runRow = 1;
      let runCol = 1;
      for (let c = 0; c < size; c += 1) {
        if (candidate[r][c]) darkCount += 1;
        if (c > 0) {
          if (candidate[r][c] === candidate[r][c - 1]) {
            runRow += 1;
          } else {
            if (runRow >= 5) score += 3 + (runRow - 5);
            runRow = 1;
          }
          if (candidate[c][r] === candidate[c - 1][r]) {
            runCol += 1;
          } else {
            if (runCol >= 5) score += 3 + (runCol - 5);
            runCol = 1;
          }
        }
      }
      if (runRow >= 5) score += 3 + (runRow - 5);
      if (runCol >= 5) score += 3 + (runCol - 5);
    }
    for (let r = 0; r < size - 1; r += 1) {
      for (let c = 0; c < size - 1; c += 1) {
        const s =
          candidate[r][c] +
          candidate[r][c + 1] +
          candidate[r + 1][c] +
          candidate[r + 1][c + 1];
        if (s === 0 || s === 4) score += 3;
      }
    }
    const pct = (darkCount * 100) / (size * size);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;

    if (score < bestScore) {
      bestScore = score;
      bestMask = m;
      bestGrid = candidate;
    }
  }

  return { size, grid: bestGrid, mask: bestMask, version };
}

export function QrCodeSvg({
  value = '',
  size = 132,
  color = '#0F172A',
  backgroundColor = '#FFFFFF',
  quietZone = 3,
}) {
  const { viewBoxSize, pathData } = useMemo(() => {
    const text = String(value || '').trim();
    if (!text) return { viewBoxSize: 21, pathData: '' };
    const { size: dim, grid } = generateQrMatrix(text);
    const total = dim + quietZone * 2;
    const cmds = [];
    for (let r = 0; r < dim; r += 1) {
      for (let c = 0; c < dim; c += 1) {
        if (grid[r][c]) {
          const x = c + quietZone;
          const y = r + quietZone;
          cmds.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }
    return { viewBoxSize: total, pathData: cmds.join('') };
  }, [value, quietZone]);

  return (
    <View
      style={{
        width: size,
        height: size,
        backgroundColor,
        borderRadius: 10,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}>
        <Rect x={0} y={0} width={viewBoxSize} height={viewBoxSize} fill={backgroundColor} />
        {pathData ? <Path d={pathData} fill={color} /> : null}
      </Svg>
    </View>
  );
}

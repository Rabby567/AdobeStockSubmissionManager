"use strict";

/**
 * Reads size/pages/colorspace directly from a template main file
 * where that is reliable:
 *  - .psdt/.psd: PSD header holds canvas width/height + color mode.
 *  - .ait/.indt: not guessed here (artboard data is compressed /
 *    binary); Muse reads those from the exported main file instead.
 */

const fs = require("fs");

const PSD_COLOR_MODES = {
  1: "Grayscale",
  2: "Indexed",
  3: "RGB",
  4: "CMYK",
  7: "Multichannel",
  8: "Duotone",
  9: "Lab",
};

function detectPsdInfo(buffer) {
  if (!buffer || buffer.length < 26) return null;
  if (buffer.toString("ascii", 0, 4) !== "8BPS") return null;

  const height = buffer.readUInt32BE(14);
  const width = buffer.readUInt32BE(18);
  const colorMode = buffer.readUInt16BE(24);
  if (!width || !height) return null;

  return {
    templateSize: `${width} x ${height} px`,
    pages: "01 Pages",
    colorspace: PSD_COLOR_MODES[colorMode] || "",
  };
}

function detectTemplateInfo(filePath) {
  try {
    const lower = String(filePath || "").toLowerCase();
    if (lower.endsWith(".psdt") || lower.endsWith(".psd")) {
      const fd = fs.openSync(filePath, "r");
      try {
        const buffer = Buffer.alloc(26);
        fs.readSync(fd, buffer, 0, 26, 0);
        return detectPsdInfo(buffer);
      } finally {
        fs.closeSync(fd);
      }
    }
  } catch {
    return null;
  }
  return null;
}

module.exports = { detectPsdInfo, detectTemplateInfo };

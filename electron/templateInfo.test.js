"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { detectPsdInfo } = require("./templateInfo");

test("psd header gives canvas size and colorspace", () => {
  const buffer = Buffer.alloc(26);
  buffer.write("8BPS", 0, "ascii");
  buffer.writeUInt32BE(2000, 14); // height
  buffer.writeUInt32BE(3000, 18); // width
  buffer.writeUInt16BE(3, 24); // RGB
  assert.deepEqual(detectPsdInfo(buffer), {
    templateSize: "3000 x 2000 px",
    pages: "01 Pages",
    colorspace: "RGB",
  });
  assert.equal(detectPsdInfo(Buffer.alloc(26)), null);
});

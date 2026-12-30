// Ensamblaje modular 2D de p5.js v2 (excluye WebGL, strands/acorn y friendlyErrors/zod)
import P5 from 'p5/core';
import color from 'p5/color';
import shape from 'p5/shape';
import math from 'p5/math';
import events from 'p5/events';
import utilities from 'p5/utilities';
import type from 'p5/type';

if (!P5.__jmModularReady) {
  color(P5);
  shape(P5);
  math(P5);
  events(P5);
  utilities(P5);
  type(P5);
  // p5 v2.4.0 llama a `this._addAccsOutput()` sin optional chaining en `resizeCanvas`
  P5.registerAddon((_p5, fn) => {
    if (typeof fn._addAccsOutput !== 'function') fn._addAccsOutput = () => false;
    if (typeof fn._updateAccsOutput !== 'function') fn._updateAccsOutput = () => {};
  });
  P5.__jmModularReady = true;
}

export default P5;

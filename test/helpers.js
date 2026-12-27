// จำลอง DOM เท่าที่จำเป็นให้โค้ดเกมรันใน Node ได้ (ไม่วาดจริง)
const noop = () => {};
const fakeCtx = new Proxy({}, {
  get: (o, k) => (k in o ? o[k] : /Gradient$/.test(String(k)) ? () => ({ addColorStop: noop }) : noop),
  set: (o, k, v) => ((o[k] = v), true),
});
const fakeCanvas = () => ({ width: 0, height: 0, getContext: () => fakeCtx });

globalThis.window ??= new EventTarget();
globalThis.document ??= Object.assign(new EventTarget(), { createElement: fakeCanvas });

export const fakeScreen = () => ({
  ctx: fakeCtx,
  canvas: new EventTarget(),
  beginFrame: noop,
  toLogical: (x, y) => ({ x, y }),
  toLogicalDelta: (x, y) => ({ x, y }),
});

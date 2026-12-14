import { describe, expect, test } from 'vitest';
import { Viewport } from '../src/graph/explorer/viewport';

describe('Viewport', () => {
  test('panBy returns a new viewport and leaves the original untouched', () => {
    const start = new Viewport(10, 20, 1);
    const moved = start.panBy(5, -5);
    expect([moved.x, moved.y, moved.k]).toEqual([15, 15, 1]);
    expect([start.x, start.y]).toEqual([10, 20]);
  });

  test('zoomAt keeps the anchor point fixed on screen', () => {
    const zoomed = new Viewport(0, 0, 1).zoomAt(2, { x: 100, y: 50 });
    expect(zoomed.k).toBe(2);
    expect([zoomed.x, zoomed.y]).toEqual([-100, -50]);
  });

  test('zoomAt never goes beyond the zoom limits', () => {
    expect(new Viewport(0, 0, 1).zoomAt(100, { x: 0, y: 0 }).k).toBe(2.5);
    expect(new Viewport(0, 0, 1).zoomAt(0.0001, { x: 0, y: 0 }).k).toBe(0.12);
  });

  test('fitTo centers the content and never zooms in past 1', () => {
    const fit = Viewport.fitTo({ w: 1000, h: 800 }, { w: 100, h: 100 });
    expect(fit.k).toBe(1);
    expect(fit.x).toBe(450);
    expect(fit.y).toBe(350);
  });

  test('initial view on a phone starts at the first planned column', () => {
    const view = Viewport.initial({ w: 390, h: 400 }, { w: 3000, h: 800 }, 500);
    expect(view.k).toBe(0.78);
    expect(view.x).toBe(Math.round(16 - 500 * 0.78));
  });

  test('showsNode is false when the node is partly outside', () => {
    const view = new Viewport(0, 0, 1);
    expect(view.showsNode({ x: 10, y: 10 }, { w: 50, h: 20 }, { w: 100, h: 100 })).toBe(true);
    expect(view.showsNode({ x: 80, y: 10 }, { w: 50, h: 20 }, { w: 100, h: 100 })).toBe(false);
  });
});

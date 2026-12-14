export interface Size {
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

const MIN_ZOOM = 0.12;
const MAX_ZOOM = 2.5;
const FIT_MAX_ZOOM = 1;
const FIT_MARGIN = { w: 30, h: 28 };
const MOBILE_MAX_WIDTH = 650;
const MOBILE_ZOOM = 0.78;
const DESKTOP_MIN_ZOOM = 0.85;
const CENTER_MIN_ZOOM = 0.85;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export class Viewport {
  constructor(
    readonly x: number,
    readonly y: number,
    readonly k: number,
  ) {}

  static readonly start = new Viewport(12, 12, 0.9);

  static fitTo(view: Size, content: Size): Viewport {
    const k = clamp(
      Math.min((view.w - FIT_MARGIN.w) / content.w, (view.h - FIT_MARGIN.h) / content.h),
      MIN_ZOOM,
      FIT_MAX_ZOOM,
    );
    return new Viewport((view.w - content.w * k) / 2, (view.h - content.h * k) / 2, k);
  }

  static initial(view: Size, content: Size, firstPlannedColumnX: number | undefined): Viewport {
    if (view.w <= MOBILE_MAX_WIDTH) {
      const x = firstPlannedColumnX === undefined ? 12 : Math.round(16 - firstPlannedColumnX * MOBILE_ZOOM);
      return new Viewport(x, 12, MOBILE_ZOOM);
    }
    const fit = Viewport.fitTo(view, content);
    return fit.k < DESKTOP_MIN_ZOOM ? new Viewport(12, 12, DESKTOP_MIN_ZOOM) : fit;
  }

  panBy(dx: number, dy: number): Viewport {
    return new Viewport(this.x + dx, this.y + dy, this.k);
  }

  zoomAt(factor: number, anchor: Point): Viewport {
    const k = clamp(this.k * factor, MIN_ZOOM, MAX_ZOOM);
    return new Viewport(
      anchor.x - ((anchor.x - this.x) * k) / this.k,
      anchor.y - ((anchor.y - this.y) * k) / this.k,
      k,
    );
  }

  resizedBy(dw: number, dh: number): Viewport {
    return this.panBy(dw / 2, dh / 2);
  }

  centeredOn(world: Point, node: Size, view: Size): Viewport {
    const k = Math.max(this.k, CENTER_MIN_ZOOM);
    return new Viewport(view.w / 2 - (world.x + node.w / 2) * k, view.h / 2 - (world.y + node.h / 2) * k, k);
  }

  withWorldPointAtCenter(world: Point, view: Size): Viewport {
    return new Viewport(view.w / 2 - world.x * this.k, view.h / 2 - world.y * this.k, this.k);
  }

  showsNode(world: Point, node: Size, view: Size): boolean {
    const x = world.x * this.k + this.x;
    const y = world.y * this.k + this.y;
    return x >= 0 && y >= 0 && x + node.w * this.k <= view.w && y + node.h * this.k <= view.h;
  }
}

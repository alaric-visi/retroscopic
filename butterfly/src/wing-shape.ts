import { CubicBezierCurve, CurvePath, QuadraticBezierCurve, Vector2, Vector3, type Curve } from 'three';
import type { Outline, WingPlan } from './wings';

const ARCH_SPAN = 2.2;       // both wings arch over the forewing's span
const FIELD_HEIGHT = 0.012;

/** A sheet of wing: its edge, and how high it stands above the flat pattern. */
export interface Panel {
  readonly outline: Outline;
  readonly heightAt: (x: number) => number;
}

/** The arched wing itself, then the flat field beside it if that shows. */
export function wingPanels(plan: WingPlan): Panel[] {
  const arch = (x: number): number => plan.bow * 0.5 * Math.sin(Math.PI * Math.min(Math.max(x / ARCH_SPAN, 0), 1));
  const wing: Panel = { outline: plan.outline, heightAt: arch };
  return plan.fieldShows ? [wing, { outline: plan.field, heightAt: () => FIELD_HEIGHT }] : [wing];
}

export function onPlan(plan: WingPlan, x: number, y: number): Vector2 {
  return new Vector2(x * plan.width, y * plan.height);
}

/** Lifts a pattern point onto its panel. */
export function onPanel({ heightAt }: Panel, { x, y }: Vector2): Vector3 {
  return new Vector3(x, heightAt(x), -y);
}

export function panelNormal({ heightAt }: Panel, { x }: Vector2): Vector3 {
  const step = 0.01;
  const slope = (heightAt(x + step) - heightAt(x - step)) / (2 * step);
  return new Vector3(-slope, 1, 0).normalize();
}

export function outlineCurve(plan: WingPlan, { start, curves }: Outline): Curve<Vector2> {
  const path = new CurvePath<Vector2>();
  let from = onPlan(plan, start[0], start[1]);
  for (const [ax, ay, bx, by, x, y] of curves) {
    const to = onPlan(plan, x, y);
    path.add(new CubicBezierCurve(from, onPlan(plan, ax, ay), onPlan(plan, bx, by), to));
    from = to;
  }
  return path;
}

/** An outline cut into its leading and trailing sides, both running from root to tip. */
export function outlineSides(plan: WingPlan, { start, curves }: Outline, points: number): [leading: Vector2[], trailing: Vector2[]] {
  const middle = curves.length / 2;
  const [, , , , tipX, tipY] = curves[middle - 1];
  const leading = outlineCurve(plan, { start, curves: curves.slice(0, middle) });
  const trailing = outlineCurve(plan, { start: [tipX, tipY], curves: curves.slice(middle) });
  return [leading.getSpacedPoints(points), trailing.getSpacedPoints(points).reverse()];
}

export function veinCurves(plan: WingPlan, veins: WingPlan['veins']): Curve<Vector2>[] {
  return veins.map(points => {
    const [from, bend, to] = points.map(([x, y]) => onPlan(plan, x, y));
    return new QuadraticBezierCurve(from, bend, to);
  });
}

/** The longest stretch of a curve that lies within an outline, as fractions of the curve. */
export function spanInside(plan: WingPlan, outline: Outline, curve: Curve<Vector2>): [start: number, end: number] {
  const steps = 120;
  const edge = outlineCurve(plan, outline).getSpacedPoints(200);
  let best: [number, number] = [0, 0], start = 0;
  for (let i = 0; i <= steps; i++) {
    if (!isInside(edge, curve.getPoint(i / steps))) start = i + 1;
    else if (i - start > best[1] - best[0]) best = [start, i];
  }
  return [best[0] / steps, best[1] / steps];
}

function isInside(edge: readonly Vector2[], { x, y }: Vector2): boolean {
  let inside = false;
  edge.forEach((b, i) => {
    const a = edge.at(i - 1)!;
    if ((a.y > y) !== (b.y > y) && x < a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)) inside = !inside;
  });
  return inside;
}

/** The rectangle of the pattern that the baked textures cover, with a small margin. */
export function wingBounds(plan: WingPlan): { min: Vector2; size: Vector2 } {
  const margin = 0.03;
  const min = new Vector2(Infinity, Infinity), max = new Vector2(-Infinity, -Infinity);
  for (const { outline } of wingPanels(plan)) {
    for (const point of outlineCurve(plan, outline).getSpacedPoints(200)) {
      min.min(point);
      max.max(point);
    }
  }
  min.subScalar(margin);
  return { min, size: max.addScalar(margin).sub(min) };
}

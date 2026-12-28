import { addShape } from "../page";
import type { Spot, VehicleId } from "./booking-rules";

type Point = [x: number, y: number, z: number];
type Box = [x: number, y: number, z: number, length: number, width: number, height: number];
type Place = [x: number, y: number];
type Wheel = [x: number, y: number, radius: number];
type Tone = "house" | "taken" | "yours";
type ParkedVehicleId = Exclude<VehicleId, "foot">;

interface FerryState {
  lanes: string[];
  vehicleId: VehicleId;
  peopleCount: number;
  spot: Spot | null;
}

// Every drawing uses the same isometric projection.
// x runs along the ferry, y runs across it and z goes up. One unit is one car space.
const ISO_X = Math.cos(Math.PI / 6);
const ISO_Y = Math.sin(Math.PI / 6);
const DRAWING_SCALE = 60;
const LANE_COUNT = 3;
const SLOTS_PER_LANE = 8;
const LANE_WIDTH = 0.92;
const DECK_LENGTH = SLOTS_PER_LANE + 0.6;
const DECK_WIDTH = LANE_COUNT * LANE_WIDTH + 0.3;
const WALKWAY = 0.95;
const HULL_DEPTH = 0.75;
const WHEEL_POINTS = 20;
const MARKER_OFFSET = { motorcycle: 0.6, car: 0.44, truck: 0.7 };
const MARKER_HEIGHT = { motorcycle: 0.5, car: 0.44, truck: 1.2 };

const HULL_OUTLINE: [x: number, y: number][] = [
  [-0.9, -WALKWAY + 0.7],
  [-0.2, -WALKWAY],
  [DECK_LENGTH, -WALKWAY],
  [DECK_LENGTH + 0.6, -WALKWAY + 0.6],
  [DECK_LENGTH + 0.6, DECK_WIDTH - 0.6],
  [DECK_LENGTH, DECK_WIDTH],
  [-0.2, DECK_WIDTH],
  [-0.9, DECK_WIDTH - 0.7],
];

function project(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * ISO_X * DRAWING_SCALE, ((x + y) * ISO_Y - z) * DRAWING_SCALE];
}

function addFace(parent: SVGElement, corners: Point[], className: string): void {
  const points = corners
    .map((corner) =>
      project(...corner)
        .map((value) => value.toFixed(1))
        .join(","),
    )
    .join(" ");
  addShape(parent, "polygon", { points, class: className });
}

// The top can be smaller than the base, as in the cabin of a car.
function addBox(
  parent: SVGElement,
  [x, y, z, length, width, height]: Box,
  tone: Tone,
  inset = 0,
): void {
  const right = x + length;
  const front = y + width;
  const top = z + height;
  const sideInset = inset / 3;
  const topBack: Point = [x + inset, y + sideInset, top];
  const topBackRight: Point = [right - inset, y + sideInset, top];
  const topFrontRight: Point = [right - inset, front - sideInset, top];
  const topFront: Point = [x + inset, front - sideInset, top];

  addFace(parent, [[x, front, z], [right, front, z], topFrontRight, topFront], `${tone}-left`);
  addFace(parent, [[right, y, z], [right, front, z], topFrontRight, topBackRight], `${tone}-right`);
  addFace(parent, [topBack, topBackRight, topFrontRight, topFront], `${tone}-top`);
}

function addWheel(parent: SVGElement, [x, y, radius]: Wheel, tone: Tone): void {
  const circle = (size: number) =>
    Array.from({ length: WHEEL_POINTS }, (_, index): Point => {
      const angle = (index / WHEEL_POINTS) * Math.PI * 2;

      return [x + Math.cos(angle) * size, y, radius + Math.sin(angle) * size];
    });

  addFace(parent, circle(radius), `${tone}-wheel`);
  addFace(parent, circle(radius * 0.4), `${tone}-hub`);
}

function drawCar(parent: SVGElement, x: number, y: number, tone: Tone): void {
  addBox(parent, [x + 0.05, y + 0.18, 0.08, 0.86, 0.5, 0.17], tone);
  addBox(parent, [x + 0.16, y + 0.21, 0.25, 0.56, 0.44, 0.19], tone, 0.11);
  addFace(
    parent,
    [
      [x + 0.26, y + 0.64, 0.28],
      [x + 0.62, y + 0.64, 0.28],
      [x + 0.57, y + 0.62, 0.4],
      [x + 0.31, y + 0.62, 0.4],
    ],
    `${tone}-glass`,
  );
  addFace(
    parent,
    [
      [x + 0.71, y + 0.27, 0.28],
      [x + 0.71, y + 0.59, 0.28],
      [x + 0.64, y + 0.57, 0.4],
      [x + 0.64, y + 0.29, 0.4],
    ],
    `${tone}-glass`,
  );
  addWheel(parent, [x + 0.23, y + 0.69, 0.1], tone);
  addWheel(parent, [x + 0.72, y + 0.69, 0.1], tone);
}

function drawTruck(parent: SVGElement, x: number, y: number, tone: Tone): void {
  addBox(parent, [x + 0.04, y + 0.14, 0.14, 1.3, 0.58, 0.74], tone);
  addBox(parent, [x + 1.38, y + 0.16, 0.14, 0.44, 0.54, 0.52], tone);
  addFace(
    parent,
    [
      [x + 1.46, y + 0.7, 0.4],
      [x + 1.72, y + 0.7, 0.4],
      [x + 1.72, y + 0.7, 0.58],
      [x + 1.46, y + 0.7, 0.58],
    ],
    `${tone}-glass`,
  );
  addFace(
    parent,
    [
      [x + 1.82, y + 0.22, 0.4],
      [x + 1.82, y + 0.64, 0.4],
      [x + 1.82, y + 0.64, 0.6],
      [x + 1.82, y + 0.22, 0.6],
    ],
    `${tone}-glass`,
  );

  for (const wheel of [0.26, 0.54, 1.6]) {
    addWheel(parent, [x + wheel, y + 0.73, 0.13], tone);
  }
}

function drawMotorcycle(parent: SVGElement, x: number, y: number, tone: Tone): void {
  const middle = y + 0.48;
  addWheel(parent, [x + 0.2, middle, 0.17], tone);
  addWheel(parent, [x + 0.8, middle, 0.17], tone);
  addPolyline(
    parent,
    [
      [x + 0.8, middle, 0.17],
      [x + 0.66, middle, 0.52],
    ],
    `${tone}-line`,
  );
  addBox(parent, [x + 0.34, middle - 0.06, 0.16, 0.32, 0.12, 0.16], tone);
  addBox(parent, [x + 0.12, middle - 0.07, 0.35, 0.34, 0.14, 0.05], tone);
  addBox(parent, [x + 0.46, middle - 0.07, 0.33, 0.2, 0.14, 0.12], tone, 0.03);
  addPolyline(
    parent,
    [
      [x + 0.66, middle - 0.2, 0.53],
      [x + 0.66, middle + 0.2, 0.53],
    ],
    `${tone}-line`,
  );
}

const VEHICLE_DRAWINGS = { car: drawCar, truck: drawTruck, motorcycle: drawMotorcycle };

function addVehicle(
  parent: SVGElement,
  vehicleId: ParkedVehicleId,
  [x, y]: Place,
  tone: Tone,
): SVGGElement {
  const group = addShape(parent, "g", {});
  VEHICLE_DRAWINGS[vehicleId](group, x, y, tone);

  return group;
}

function addPerson(parent: SVGElement, x: number, y: number, tone: Tone): void {
  addBox(parent, [x, y, 0, 0.18, 0.2, 0.42], tone, 0.02);
  const [cx, cy] = project(x + 0.09, y + 0.1, 0.55);
  addShape(parent, "circle", { cx, cy, r: 6.5, class: `${tone}-top` });
}

function addPolyline(parent: SVGElement, corners: Point[], className: string): void {
  const path = corners
    .map((corner) =>
      project(...corner)
        .map((value) => value.toFixed(1))
        .join(" "),
    )
    .join("L");
  addShape(parent, "path", { d: `M${path}`, class: className });
}

function drawWater(svg: SVGSVGElement): void {
  for (let x = -8; x <= 20; x += 1) {
    addPolyline(
      svg,
      [
        [x, -12, -HULL_DEPTH],
        [x, 14, -HULL_DEPTH],
      ],
      "water",
    );
  }

  for (let y = -12; y <= 14; y += 1) {
    addPolyline(
      svg,
      [
        [-8, y, -HULL_DEPTH],
        [20, y, -HULL_DEPTH],
      ],
      "water",
    );
  }
}

function drawHull(svg: SVGSVGElement): void {
  HULL_OUTLINE.forEach(([x, y], index) => {
    const [nextX, nextY] = HULL_OUTLINE[(index + 1) % HULL_OUTLINE.length] ?? [x, y];
    const facesViewer = nextY - y - (nextX - x) > 0;

    if (!facesViewer) {
      return;
    }

    const className = nextX < x ? "hull-left" : "hull-right";
    addFace(
      svg,
      [
        [x, y, -HULL_DEPTH],
        [nextX, nextY, -HULL_DEPTH],
        [nextX, nextY, 0],
        [x, y, 0],
      ],
      className,
    );
    addPolyline(
      svg,
      [
        [x, y, -0.28],
        [nextX, nextY, -0.28],
      ],
      "hull-line",
    );
  });

  addFace(
    svg,
    HULL_OUTLINE.map(([x, y]) => [x, y, 0]),
    "hull-top",
  );
  addPolyline(
    svg,
    [
      [-0.2, 0, 0],
      [DECK_LENGTH, 0, 0],
    ],
    "hull-line",
  );
}

function drawRamp(svg: SVGSVGElement): void {
  const start = DECK_LENGTH + 0.6;
  addFace(
    svg,
    [
      [start, 0.5, 0],
      [start + 1.3, 0.5, -0.5],
      [start + 1.3, DECK_WIDTH - 0.6, -0.5],
      [start, DECK_WIDTH - 0.6, 0],
    ],
    "hull-top",
  );

  for (const step of [0.35, 0.7, 1.05]) {
    const height = -0.5 * (step / 1.3);
    addPolyline(
      svg,
      [
        [start + step, 0.5, height],
        [start + step, DECK_WIDTH - 0.6, height],
      ],
      "hull-line",
    );
  }
}

function drawBridge(svg: SVGSVGElement): void {
  addBox(svg, [5.3, -0.88, 0, 2.6, 0.72, 0.95], "house");
  addBox(svg, [5.9, -0.88, 0.95, 1.3, 0.72, 0.6], "house");

  for (let x = 5.5; x < 7.7; x += 0.4) {
    addFace(
      svg,
      [
        [x, -0.16, 0.48],
        [x + 0.22, -0.16, 0.48],
        [x + 0.22, -0.16, 0.72],
        [x, -0.16, 0.72],
      ],
      "window",
    );
  }

  addFace(
    svg,
    [
      [6, -0.16, 1.2],
      [7.1, -0.16, 1.2],
      [7.1, -0.16, 1.42],
      [6, -0.16, 1.42],
    ],
    "window",
  );
  addPolyline(
    svg,
    [
      [6.5, -0.5, 1.55],
      [6.5, -0.5, 2.3],
    ],
    "mast",
  );
  addPolyline(
    svg,
    [
      [6.2, -0.5, 2.05],
      [6.8, -0.5, 2.05],
    ],
    "mast",
  );
}

function slotCorner({ laneIndex, slotIndex }: Spot): [number, number] {
  return [slotIndex + 0.1, laneIndex * LANE_WIDTH + 0.12];
}

function drawFreeSlots(svg: SVGSVGElement, lanes: string[]): void {
  lanes.forEach((lane, laneIndex) => {
    Array.from(lane).forEach((slot, slotIndex) => {
      if (slot === "x") {
        return;
      }

      const [x, y] = slotCorner({ laneIndex, slotIndex });
      addFace(
        svg,
        [
          [x + 0.08, y + 0.14, 0],
          [x + 0.88, y + 0.14, 0],
          [x + 0.88, y + 0.76, 0],
          [x + 0.08, y + 0.76, 0],
        ],
        "slot",
      );
    });
  });
}

// Goes from the farthest space to the nearest one, so nearer vehicles cover the others.
function drawVehicles(svg: SVGSVGElement, { lanes, vehicleId, spot }: FerryState): void {
  lanes.forEach((lane, laneIndex) => {
    Array.from(lane).forEach((slot, slotIndex) => {
      const [x, y] = slotCorner({ laneIndex, slotIndex });

      if (slot === "x") {
        addVehicle(svg, "car", [x, y], "taken");

        return;
      }

      if (vehicleId === "foot" || spot?.laneIndex !== laneIndex || spot.slotIndex !== slotIndex) {
        return;
      }

      const vehicle = addVehicle(svg, vehicleId, [x, y], "yours");
      const [fromX, fromY] = project(DECK_LENGTH + 0.4 - x, 0);
      vehicle.style.setProperty("--from-x", `${fromX}px`);
      vehicle.style.setProperty("--from-y", `${fromY}px`);
      vehicle.classList.add("arriving");
    });
  });
}

// Returns the point above the traveler, in percent of the drawing, or null when there is no space.
export function drawFerry(
  svg: SVGSVGElement,
  state: FerryState,
): { left: number; top: number } | null {
  const { lanes, vehicleId, peopleCount, spot } = state;
  const box = { left: -185, top: -95, width: 720, height: 525 };
  const toPercent = ([x, y]: [number, number]) => ({
    left: ((x - box.left) / box.width) * 100,
    top: ((y - box.top) / box.height) * 100,
  });

  svg.setAttribute("viewBox", `${box.left} ${box.top} ${box.width} ${box.height}`);
  svg.replaceChildren();
  drawWater(svg);
  drawHull(svg);
  drawRamp(svg);
  drawBridge(svg);

  if (vehicleId === "foot") {
    for (let person = 0; person < peopleCount; person += 1) {
      addPerson(svg, 0.2 + person * 0.46, -0.55, "yours");
    }
  }

  drawFreeSlots(svg, lanes);
  drawVehicles(svg, state);

  if (vehicleId === "foot") {
    return toPercent(project(0.29, -0.45, 0.68));
  }

  if (spot === null) {
    return null;
  }

  const [x, y] = slotCorner(spot);

  return toPercent(project(x + MARKER_OFFSET[vehicleId], y + 0.44, MARKER_HEIGHT[vehicleId]));
}

// Every icon has the same scale, so the sizes can be compared. The left edge follows the text below.
export function drawVehicleIcon(svg: SVGSVGElement, vehicleId: VehicleId): void {
  if (vehicleId === "foot") {
    addPerson(svg, 0.3, 0.2, "taken");
    addPerson(svg, 0.72, 0.2, "taken");
  }

  if (vehicleId !== "foot") {
    addVehicle(svg, vehicleId, [0, 0], "taken");
  }

  const { x, y, height } = svg.getBBox();
  svg.setAttribute("viewBox", `${x - 1} ${y + height - 117} 130 118`);
}

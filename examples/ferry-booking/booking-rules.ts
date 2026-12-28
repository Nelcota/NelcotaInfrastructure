export const PERSON_PRICE_CENTS = 600;
export const MIN_PEOPLE = 1;
const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 80;
const MIN_PHONE_DIGITS = 10;
const MAX_PHONE_DIGITS = 11;
const PLATE_PATTERN = /^[A-Z]{3}\d[A-Z\d]\d{2}$/;

export type VehicleId = "foot" | "motorcycle" | "car" | "truck";

export interface Vehicle {
  name: string;
  slots: number;
  priceCents: number;
  maxPeople: number;
}

export interface Departure {
  id: string;
  time: string;
  arriveBy: string;
  lanes: string[];
}

export interface Spot {
  laneIndex: number;
  slotIndex: number;
}

export const VEHICLES: Record<VehicleId, Vehicle> = {
  foot: { name: "A pé", slots: 0, priceCents: 0, maxPeople: 10 },
  motorcycle: { name: "Moto", slots: 1, priceCents: 1400, maxPeople: 2 },
  car: { name: "Carro", slots: 1, priceCents: 3200, maxPeople: 5 },
  truck: { name: "Caminhão", slots: 2, priceCents: 7800, maxPeople: 3 },
};

// Each lane goes from front to back: "x" is a taken space and "." is a free one.
export const DEPARTURES: Departure[] = [
  { id: "0730", time: "7h30", arriveBy: "7h10", lanes: ["xxxxxxxx", "xxxxxxxx", "xxxxxxxx"] },
  { id: "0830", time: "8h30", arriveBy: "8h10", lanes: ["xxxxxx..", "xxxxx...", "xxxxxx.."] },
  { id: "1000", time: "10h", arriveBy: "9h40", lanes: ["xxxxxxx.", "xxxxxxxx", "xxxxxxxx"] },
  { id: "1130", time: "11h30", arriveBy: "11h10", lanes: ["xx......", "xxx.....", "xx......"] },
];

export function isVehicleId(value: string): value is VehicleId {
  return Object.hasOwn(VEHICLES, value);
}

export function countFreeSlots(lanes: string[]): number {
  return lanes.join("").replaceAll("x", "").length;
}

// A long vehicle needs its spaces together in the same lane.
export function findSpot(lanes: string[], slotsNeeded: number): Spot | null {
  if (slotsNeeded < 1) {
    return null;
  }

  const candidates = lanes
    .map((lane, laneIndex) => ({ laneIndex, slotIndex: lane.indexOf(".".repeat(slotsNeeded)) }))
    .filter((candidate) => candidate.slotIndex >= 0)
    .sort((first, second) => first.slotIndex - second.slotIndex);

  return candidates[0] ?? null;
}

export function canBoard(departure: Departure, vehicle: Vehicle): boolean {
  if (vehicle.slots === 0) {
    return true;
  }

  return findSpot(departure.lanes, vehicle.slots) !== null;
}

export function limitPeople(count: number, vehicle: Vehicle): number {
  if (!Number.isInteger(count)) {
    return MIN_PEOPLE;
  }

  return Math.min(Math.max(count, MIN_PEOPLE), vehicle.maxPeople);
}

export function totalCents(vehicle: Vehicle, peopleCount: number): number {
  return vehicle.priceCents + PERSON_PRICE_CENTS * limitPeople(peopleCount, vehicle);
}

export function formatCents(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function normalizePlate(text: string): string {
  return text.toUpperCase().replace(/[\s-]/g, "");
}

// Each check returns the message to show, or null when the value is fine.

export function checkName(text: string): string | null {
  const length = text.trim().length;

  if (length < MIN_NAME_LENGTH) {
    return "Escreva seu nome completo, como no documento.";
  }

  if (length > MAX_NAME_LENGTH) {
    return `O nome pode ter até ${MAX_NAME_LENGTH} letras.`;
  }

  return null;
}

export function checkPhone(text: string): string | null {
  const digitCount = text.replace(/\D/g, "").length;

  if (digitCount < MIN_PHONE_DIGITS) {
    return "Faltam números. Escreva o DDD e o celular, como em (48) 99999-0000.";
  }

  if (digitCount > MAX_PHONE_DIGITS) {
    return "Tem números demais. Escreva só o DDD e o celular, sem o +55.";
  }

  return null;
}

export function checkPlate(text: string): string | null {
  if (!PLATE_PATTERN.test(normalizePlate(text))) {
    return "Confira a placa. Ela tem 7 letras e números, como ABC1D23 ou ABC1234.";
  }

  return null;
}

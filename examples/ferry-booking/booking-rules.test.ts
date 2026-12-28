import { describe, expect, test } from "bun:test";

import {
  canBoard,
  checkName,
  checkPhone,
  checkPlate,
  DEPARTURES,
  findSpot,
  limitPeople,
  totalCents,
  VEHICLES,
} from "./booking-rules";

describe("departures", () => {
  test.each([
    ["foot", [true, true, true, true]],
    ["car", [false, true, true, true]],
    ["truck", [false, true, false, true]],
  ] as const)("says which departures have room for: %s", (vehicleId, expected) => {
    const boarding = DEPARTURES.map((departure) => canBoard(departure, VEHICLES[vehicleId]));

    expect(boarding).toEqual([...expected]);
  });

  test("puts a truck only where two spaces are together", () => {
    expect(findSpot(["x.x.", "xx.."], 2)).toEqual({ laneIndex: 1, slotIndex: 2 });
  });

  test("returns no spot when the free spaces are apart", () => {
    expect(findSpot(["x.x."], 2)).toBeNull();
  });
});

describe("people and price", () => {
  test.each([
    [0, 1],
    [1, 1],
    [5, 5],
    [6, 5],
    [-3, 1],
    [Number.NaN, 1],
  ])("keeps %p people inside the limit of a car", (count, expected) => {
    expect(limitPeople(count, VEHICLES.car)).toBe(expected);
  });

  test("adds the vehicle and one ticket per person", () => {
    expect(totalCents(VEHICLES.car, 2)).toBe(4400);
  });
});

describe("personal data", () => {
  test.each(["Ana", "D'Ávila José", "a".repeat(80)])("accepts the name %p", (name) => {
    expect(checkName(name)).toBeNull();
  });

  test.each(["", "  ab ", "a".repeat(81)])("rejects the name %p", (name) => {
    expect(checkName(name)).toBeString();
  });

  test.each(["(48) 3333-0000", "(48) 99999-0000"])("accepts the phone %p", (phone) => {
    expect(checkPhone(phone)).toBeNull();
  });

  test.each(["", "489999000", "+55 48 99999-0000"])("rejects the phone %p", (phone) => {
    expect(checkPhone(phone)).toBeString();
  });

  test.each(["abc1d23", "ABC-1234"])("accepts the plate %p", (plate) => {
    expect(checkPlate(plate)).toBeNull();
  });

  test.each(["", "AB1234", "ABC12345"])("rejects the plate %p", (plate) => {
    expect(checkPlate(plate)).toBeString();
  });
});

import { describe, expect, it } from "vitest";
import { closeTraverse, courseIssue, type Course } from "./traverse";

const course = (
  ns: "N" | "S",
  degrees: number,
  minutes: number,
  ew: "E" | "W",
  distance: number,
): Course => ({ ns, degrees, minutes, ew, distance });

const SQUARE = [
  course("N", 45, 0, "E", 50),
  course("S", 45, 0, "E", 50),
  course("S", 45, 0, "W", 50),
  course("N", 45, 0, "W", 50),
];

describe("closed traverse", () => {
  it("closes a 50 m square exactly", () => {
    const r = closeTraverse(SQUARE)!;
    expect(r.perimeter).toBe(200);
    expect(r.sumLatitude).toBeCloseTo(0, 12);
    expect(r.sumDeparture).toBeCloseTo(0, 12);
    expect(r.closureError).toBeCloseTo(0, 12);
    expect(r.precision).toBe(Infinity);
    expect(r.area).toBeCloseTo(2500, 9);
    expect(r.hectares).toBeCloseTo(0.25, 12);
  });

  it("resolves latitudes and departures with north and east positive", () => {
    const r = closeTraverse(SQUARE)!;
    const side = 50 * Math.SQRT1_2;
    expect(r.courses[0].latitude).toBeCloseTo(side, 9);
    expect(r.courses[0].departure).toBeCloseTo(side, 9);
    expect(r.courses[1].latitude).toBeCloseTo(-side, 9);
    expect(r.courses[1].departure).toBeCloseTo(side, 9);
    expect(r.courses[2].latitude).toBeCloseTo(-side, 9);
    expect(r.courses[2].departure).toBeCloseTo(-side, 9);
    expect(r.courses[3].latitude).toBeCloseTo(side, 9);
    expect(r.courses[3].departure).toBeCloseTo(-side, 9);
  });

  it("builds the double meridian distances", () => {
    const r = closeTraverse(SQUARE)!;
    const side = 50 * Math.SQRT1_2;
    // First DMD is the first departure; each next adds the previous and its own departure.
    expect(r.courses.map((line) => line.dmd / side)).toEqual([
      expect.closeTo(1, 9),
      expect.closeTo(3, 9),
      expect.closeTo(3, 9),
      expect.closeTo(1, 9),
    ]);
  });

  it("finds the area of a 30-40-50 right triangle", () => {
    // Due north 30 m, due east 40 m, then back along the hypotenuse.
    const closing = (Math.atan2(40, 30) * 180) / Math.PI;
    const degrees = Math.floor(closing);
    const r = closeTraverse([
      course("N", 0, 0, "E", 30),
      course("N", 90, 0, "E", 40),
      course("S", degrees, (closing - degrees) * 60, "W", 50),
    ])!;
    expect(r.perimeter).toBe(120);
    expect(r.closureError).toBeCloseTo(0, 9);
    expect(r.precision).toBe(Infinity);
    expect(r.area).toBeCloseTo(600, 6);
  });

  it("gives the same area for either direction around the lot", () => {
    const reversed = [
      course("S", 45, 0, "E", 50),
      course("N", 45, 0, "E", 50),
      course("N", 45, 0, "W", 50),
      course("S", 45, 0, "W", 50),
    ];
    expect(closeTraverse(reversed)!.area).toBeCloseTo(2500, 9);
  });

  it("measures a misclosure and removes it with the compass rule", () => {
    // The last side is taped 20 mm long, so the figure overshoots along N 45 W.
    const r = closeTraverse([...SQUARE.slice(0, 3), course("N", 45, 0, "W", 50.02)])!;
    expect(r.perimeter).toBeCloseTo(200.02, 9);
    expect(r.sumLatitude).toBeCloseTo(0.02 * Math.SQRT1_2, 9);
    expect(r.sumDeparture).toBeCloseTo(-0.02 * Math.SQRT1_2, 9);
    expect(r.closureError).toBeCloseTo(0.02, 9);
    expect(r.precision).toBeCloseTo(10001, 6);

    const sum = (pick: (line: (typeof r.courses)[number]) => number) =>
      r.courses.reduce((total, line) => total + pick(line), 0);
    expect(sum((line) => line.adjustedLatitude)).toBeCloseTo(0, 9);
    expect(sum((line) => line.adjustedDeparture)).toBeCloseTo(0, 9);

    // Each correction is the misclosure shared by course length.
    const first = r.courses[0];
    expect(first.adjustedLatitude - first.latitude).toBeCloseTo(
      (-r.sumLatitude * 50) / r.perimeter,
      12,
    );
    expect(r.courses[3].adjustedDeparture - r.courses[3].departure).toBeCloseTo(
      (-r.sumDeparture * 50.02) / r.perimeter,
      12,
    );
    expect(Math.abs(r.area - 2500)).toBeLessThan(1);
  });

  it("reads decimal minutes", () => {
    const r = closeTraverse([
      course("N", 30, 30, "E", 100),
      course("S", 30, 30, "E", 100),
      course("S", 90, 0, "W", 2 * 100 * Math.sin((30.5 * Math.PI) / 180)),
    ])!;
    expect(r.courses[0].latitude).toBeCloseTo(100 * Math.cos((30.5 * Math.PI) / 180), 9);
    expect(r.closureError).toBeCloseTo(0, 9);
  });

  it("flags a course that cannot be used", () => {
    expect(courseIssue(course("N", 45, 0, "E", 50))).toBeNull();
    expect(courseIssue(course("N", 90, 0, "E", 50))).toBeNull();
    expect(courseIssue(course("N", 91, 0, "E", 50))).toBe("degrees");
    expect(courseIssue(course("N", NaN, 0, "E", 50))).toBe("degrees");
    expect(courseIssue(course("N", 45, 60, "E", 50))).toBe("minutes");
    expect(courseIssue(course("N", 45, 59.99, "E", 50))).toBeNull();
    expect(courseIssue(course("N", 90, 30, "E", 50))).toBe("bearing");
    expect(courseIssue(course("N", 45, 0, "E", 0))).toBe("distance");
    expect(courseIssue(course("N", 45, 0, "E", NaN))).toBe("distance");
  });

  it("rejects a traverse with a bad course or too few courses", () => {
    expect(closeTraverse(SQUARE.slice(0, 2))).toBeNull();
    expect(closeTraverse([...SQUARE.slice(0, 3), course("N", 95, 0, "W", 50)])).toBeNull();
    expect(closeTraverse([...SQUARE.slice(0, 3), course("N", 45, 60, "W", 50)])).toBeNull();
    expect(closeTraverse([...SQUARE.slice(0, 3), course("N", 45, 0, "W", 0)])).toBeNull();
  });
});

/**
 * Closed traverse from quadrant bearings and distances: latitudes and departures,
 * closure, compass (Bowditch) adjustment and area by double meridian distance.
 * Units: metres, degrees and minutes.
 */
import { isNonNeg, isPos } from "./guards";

export interface Course {
  /** Meridian end the bearing is read from */
  ns: "N" | "S";
  /** Degrees of the bearing, 0 to 90 */
  degrees: number;
  /** Minutes, 0 up to but not including 60; decimals carry the seconds */
  minutes: number;
  /** Side the bearing turns toward */
  ew: "E" | "W";
  /** Horizontal distance, m */
  distance: number;
}

export type CourseIssue = "degrees" | "minutes" | "bearing" | "distance";

/** A closed figure needs at least a triangle. */
export const MIN_COURSES = 3;

/** Common minimum relative precision for lot surveys: 1 in 5,000. */
export const LOT_SURVEY_PRECISION = 5000;

/** A misclosure under one part per million of the perimeter counts as exact. */
const EXACT_CLOSURE = 1e-6;

/** First problem with a course, or null when it can be used. */
export function courseIssue(course: Course): CourseIssue | null {
  if (!isNonNeg(course.degrees) || course.degrees > 90) return "degrees";
  if (!isNonNeg(course.minutes) || course.minutes >= 60) return "minutes";
  if (course.degrees + course.minutes / 60 > 90) return "bearing";
  if (!isPos(course.distance)) return "distance";
  return null;
}

export interface CourseResult {
  /** North-south component as measured, m; north positive */
  latitude: number;
  /** East-west component as measured, m; east positive */
  departure: number;
  /** Latitude after the compass rule, m */
  adjustedLatitude: number;
  /** Departure after the compass rule, m */
  adjustedDeparture: number;
  /** Double meridian distance of the adjusted course, m */
  dmd: number;
}

export interface TraverseResult {
  courses: CourseResult[];
  /** Sum of the measured latitudes, m; zero for a perfect closure */
  sumLatitude: number;
  /** Sum of the measured departures, m */
  sumDeparture: number;
  /** m */
  perimeter: number;
  /** Linear error of closure, m */
  closureError: number;
  /** The n in 1 : n. Infinity when the traverse closes exactly. */
  precision: number;
  /** Area inside the adjusted traverse, m² */
  area: number;
  hectares: number;
}

export function closeTraverse(courses: Course[]): TraverseResult | null {
  if (courses.length < MIN_COURSES) return null;
  if (courses.some((course) => courseIssue(course) != null)) return null;

  const measured = courses.map((course) => {
    const bearing = ((course.degrees + course.minutes / 60) * Math.PI) / 180;
    return {
      latitude: (course.ns === "N" ? 1 : -1) * course.distance * Math.cos(bearing),
      departure: (course.ew === "E" ? 1 : -1) * course.distance * Math.sin(bearing),
    };
  });

  let sumLatitude = 0;
  let sumDeparture = 0;
  let perimeter = 0;
  measured.forEach((line, index) => {
    sumLatitude += line.latitude;
    sumDeparture += line.departure;
    perimeter += courses[index].distance;
  });

  const closureError = Math.hypot(sumLatitude, sumDeparture);
  const precision =
    closureError <= perimeter * EXACT_CLOSURE ? Infinity : perimeter / closureError;

  // Compass rule: share the misclosure in proportion to each course length.
  let dmd = 0;
  let previousDeparture = 0;
  let doubleArea = 0;
  const results = measured.map((line, index): CourseResult => {
    const share = courses[index].distance / perimeter;
    const adjustedLatitude = line.latitude - sumLatitude * share;
    const adjustedDeparture = line.departure - sumDeparture * share;

    dmd = index === 0 ? adjustedDeparture : dmd + previousDeparture + adjustedDeparture;
    previousDeparture = adjustedDeparture;
    doubleArea += dmd * adjustedLatitude;

    return { ...line, adjustedLatitude, adjustedDeparture, dmd };
  });

  const area = Math.abs(doubleArea) / 2;

  return {
    courses: results,
    sumLatitude,
    sumDeparture,
    perimeter,
    closureError,
    precision,
    area,
    hectares: area / 10000,
  };
}

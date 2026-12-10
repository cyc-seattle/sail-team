import { getTimes } from "suncalc";

/** CSC's docks, at Shilshole Bay Marina. A few miles either way moves these times by seconds. */
const CSC = { lat: 47.6845, lng: -122.4045 };
const ZONE = "America/Los_Angeles";

/**
 * A day's light at CSC, in minutes from its midnight: nautical dawn (the sun 12° below the horizon), civil dawn (6°
 * below), sunrise, sunset, civil dusk and nautical dusk.
 */
export interface Daylight {
  nauticalDawn: number;
  dawn: number;
  sunrise: number;
  sunset: number;
  dusk: number;
  nauticalDusk: number;
}

const clock = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: ZONE,
});
const minutesOf = (d: Date) => {
  const parts = clock.formatToParts(d);
  const part = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return part("hour") * 60 + part("minute");
};

/** The zone's offset from UTC on the day, in minutes, so suncalc reads the day as Seattle's, with DST. */
function offsetOn(date: string): number {
  const noon = new Date(`${date}T12:00:00Z`);
  return minutesOf(noon) - 12 * 60;
}

/** The day's light at CSC. Even at midsummer the sun goes 18° below Seattle's horizon, so none of them is missing. */
export function daylightOn(date: string): Daylight {
  const times = getTimes(new Date(`${date}T12:00:00Z`), CSC.lat, CSC.lng, 0, offsetOn(date));
  return {
    nauticalDawn: minutesOf(times.nauticalDawn!),
    dawn: minutesOf(times.dawn!),
    sunrise: minutesOf(times.sunrise!),
    sunset: minutesOf(times.sunset!),
    dusk: minutesOf(times.dusk!),
    nauticalDusk: minutesOf(times.nauticalDusk!),
  };
}

const shown = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
/** Minutes from midnight as a time of day: "9:10 PM". */
export const formatMinutes = (m: number) => shown.format(new Date(Date.UTC(1970, 0, 1, 0, m)));

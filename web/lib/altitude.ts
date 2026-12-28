import { progress } from "./animation";

// Dari orbit Sentinel-2 sampai ketinggian foto udara.
const ORBIT_KM = 786;
const GROUND_KM = 0.3;
const whole = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** Bagian guliran pembuka yang dipakai kamera untuk turun. */
export const diveAt = (p: number): number => progress(p, 0.04, 0.52);

/** Ketinggian kamera dalam km. dive 0 berarti di orbit, 1 berarti 300 meter. */
export const altitudeKm = (dive: number): number => ORBIT_KM * Math.pow(GROUND_KM / ORBIT_KM, dive);

export function formatAltitude(km: number): string {
  return km < 1 ? `${whole.format(Math.round(km * 100) * 10)} m` : `${whole.format(km)} km`;
}

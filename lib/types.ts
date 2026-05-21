export type RoutePoint = {
  lat: number;
  lng: number;
  eleM?: number;
  /** ISO 8601 from GPX if present */
  time?: string;
};

export type ParsedRoute = {
  name?: string;
  points: RoutePoint[];
};

export type RouteSample = {
  distanceKm: number;
  passageTime: Date;
  lat: number;
  lng: number;
  eleM: number;
  /** Forward bearing along the route at this sample (degrees, 0 = N, clockwise). */
  bearingDeg: number;
};

export type HourlyWeatherSlice = {
  temperatureC: number;
  apparentTemperatureC: number;
  precipitationProbability: number;
  precipitationMm: number;
  windSpeedKmh: number;
  windFromDeg: number;
};

export type SegmentForecast = RouteSample &
  HourlyWeatherSlice & {
    windRelative: "tailwind" | "headwind" | "crosswind";
    segmentStartKm: number;
    segmentEndKm: number;
  };

export type ChartRow = {
  distanceKm: number;
  elevationM: number;
  temperatureC: number;
  precipProb: number;
  windSpeedKmh: number;
};

export type BestDepartureRecommendation = {
  departure: Date;
  score: number;
  averageTemperatureC: number;
  averageRainProbability: number;
  averageWindSpeedKmh: number;
  headwindShare: number;
  tailwindShare: number;
  crosswindShare: number;
};

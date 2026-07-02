import type { LngLatLike } from "maplibre-gl";

const EARTH_RADIUS = 6371008.8;
const WORLD_CIRCUMFERENCE = 40075016.686;
const TILE_SIZE = 512;

const toRadians = (deg: number) => (deg * Math.PI) / 180;
const toDegrees = (rad: number) => (rad * 180) / Math.PI;

const toLngLat = (p: LngLatLike): [number, number] => (Array.isArray(p) ? [p[0], p[1]] : [p.lng, p.lat]);

/**
 * Meters per screen pixel at a latitude and zoom (Web Mercator).
 */
const metersPerPixel = (lat: number, zoom: number) =>
	(Math.cos(toRadians(lat)) * WORLD_CIRCUMFERENCE) / (TILE_SIZE * 2 ** zoom);

/**
 * Initial bearing from one lng/lat to another, in degrees clockwise from north.
 */
const bearing = (from: LngLatLike, to: LngLatLike) => {
	const [lng1, lat1] = toLngLat(from).map(toRadians);
	const [lng2, lat2] = toLngLat(to).map(toRadians);
	const dLng = lng2 - lng1;
	const y = Math.sin(dLng) * Math.cos(lat2);
	const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
	return (toDegrees(Math.atan2(y, x)) + 360) % 360;
};

/**
 * Destination point given distance in meters and bearing in degrees.
 */
const destination = (lngLat: LngLatLike, distanceMeters: number, bearingDeg: number): [number, number] => {
	const [lng1, lat1] = toLngLat(lngLat).map(toRadians);
	const brng = toRadians(bearingDeg);
	const angDist = distanceMeters / EARTH_RADIUS;

	const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angDist) + Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng));
	const lng2 =
		lng1 +
		Math.atan2(Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1), Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2));

	return [toDegrees(lng2), toDegrees(lat2)];
};

/**
 * Returns the euclidian distance between two points
 */
const distance = (a: LngLatLike, b: LngLatLike) => {
	return Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
};

/**
 * Given a sorted array arr and a value, returns the index i of arr
 * such that arr[i] < value && arr[i + 1] > value using binary search
 */
const getSortedIndex = (arr: number[], v: number) => {
	let low = 0;
	let high = arr.length;
	while (low < high) {
		let mid = (low + high) >>> 1; // === Math.abs((low + high) * .5) but faster
		if (arr[mid] < v) low = mid + 1;
		else high = mid;
	}
	return low;
};

/**
 * Given a polyline, returns n evenly-spaced points on the polyline,
 * always including the first and last points
 */
const interpolatePolyline = (points: LngLatLike[], n: number) => {
	let res: LngLatLike[] = [];
	let totalLength: number = 0;
	let segments: number[] = [0];

	for (let i = 0; i < points.length - 1; i++) {
		totalLength += distance(points[i], points[i + 1]);
		segments.push(totalLength);
	}

	for (let i = 0; i < n - 1; i++) {
		const d: number = (totalLength / (n - 1)) * i;
		const si: number = Math.min(getSortedIndex(segments, d), points.length - 2);

		const p0 = points[si];
		const p1 = points[si + 1];
		const sn = [p1[0] - p0[0], p1[1] - p0[1]];
		const segmentFraction = (d - segments[si]) / distance(p0, p1);

		res.push([p0[0] + sn[0] * segmentFraction, p0[1] + sn[1] * segmentFraction]);
	}

	res.push(points[points.length - 1]);

	return res;
};

/**
 * Given a quadratic Bezier defined by points a, b and c
 * returns a series of evenly-spaced points on the curve
 *
 * Sources:
 * - https://en.wikipedia.org/wiki/B%C3%A9zier_curve#Quadratic_B%C3%A9zier_curves
 * - https://bit-101.com/blog/posts/2024-09-29/evenly-placed-points-on-bezier-curves
 */

const quadraticToPoints = (points: LngLatLike[], n = 48) => {
	const [a, b, c] = points;
	let res: LngLatLike[] = [];

	// 1. Interpolate the quadratic bezier function to obtain an uneven polyline
	for (let i = 0; i < n; i++) {
		const t = i / n;
		res.push([(1 - t) * ((1 - t) * a[0] + t * c[0]) + t * ((1 - t) * c[0] + t * b[0]), (1 - t) * ((1 - t) * a[1] + t * c[1]) + t * ((1 - t) * c[1] + t * b[1])]);
	}

	// 2. Interpolate the polyline from (1) to get evenly-spaced points
	res = interpolatePolyline([...res, b], n);

	return res;
};

export {
	quadraticToPoints,
	distance,
	getSortedIndex,
	interpolatePolyline,
	bearing,
	destination,
	metersPerPixel,
	toLngLat
};

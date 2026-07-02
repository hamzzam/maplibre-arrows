import { type Map } from "maplibre-gl";
import { type JsonArrow } from "./types.ts";
import { bearing, destination, metersPerPixel, toLngLat } from "./utils.ts";

const makeGeoJSON = (ars: JsonArrow[] = [], map: Map) => {
	if (!map) return { type: "FeatureCollection", features: [] } as GeoJSON.GeoJSON;

	const zoom = map.getZoom();
	const mppAt = (lat: number) => metersPerPixel(lat, zoom);

	const tails = ars.map((arrow, i) => {
		return {
			type: "Feature",
			geometry: { type: "LineString", coordinates: arrow.points },
			properties: { width: arrow.width, kind: "arrow-tail", id: i, color: arrow.color }
		};
	});

	const heads = ars.map((arrow, i) => {
		const tip = toLngLat(arrow.points[arrow.points.length - 1]);
		const prev = toLngLat(arrow.points[arrow.points.length - 2]);
		const dir = bearing(prev, tip);
		const mpp = mppAt(tip[1]);
		const halfWidth = (arrow.width * arrow.headScale[0] * mpp) / 2;
		const length = arrow.width * arrow.headScale[1] * mpp;

		const coordinates = [
			tip,
			destination(tip, halfWidth, dir + 90),
			destination(tip, length, dir),
			destination(tip, halfWidth, dir - 90)
		];

		return {
			type: "Feature",
			geometry: { type: "Polygon", coordinates: [coordinates] },
			properties: { kind: "arrow-head", id: ars.length + i, color: arrow.color }
		};
	});

	return {
		type: "FeatureCollection",
		features: [...tails, ...heads]
	} as GeoJSON.GeoJSON;
};

export { makeGeoJSON };

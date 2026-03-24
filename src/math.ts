import { MAX_RADIUS, MIN_ANGLE_GAP, SORTED_EVENTS, TICK_COUNT } from "./const";
import { EVENTS, type TimelineEvent } from "./data/events";

export function computeBaseRadius(w: number, h: number) {
	return Math.round(Math.min(Math.min(w - 100, h - 100) * 0.38, MAX_RADIUS));
}

export function degToRad(deg: number) {
	return (deg * Math.PI) / 180;
}

export function pointOnCircle(
	centerX: number,
	centerY: number,
	radius: number,
	angleDeg: number,
) {
	const a = degToRad(angleDeg - 90);
	return {
		x: centerX + radius * Math.cos(a),
		y: centerY + radius * Math.sin(a),
	};
}

export function radialDirection(angleDeg: number) {
	const a = degToRad(angleDeg - 90);
	return { x: Math.cos(a), y: Math.sin(a) };
}

export function computeEventAngles(): Map<string, number> {
	const N = SORTED_EVENTS.length;
	const years = SORTED_EVENTS.map((e) => e.year);

	const yearGaps = years.slice(1).map((y, i) => y - years[i]);
	const avgYearGap = yearGaps.reduce((s, g) => s + g, 0) / yearGaps.length;
	yearGaps.push(avgYearGap);

	const totalYearGaps = yearGaps.reduce((s, g) => s + g, 0);
	const available = 360 - N * MIN_ANGLE_GAP;
	const angularGaps = yearGaps.map(
		(g) => MIN_ANGLE_GAP + (g / totalYearGaps) * available,
	);

	const angles = [0];
	for (let i = 0; i < N - 1; i++) angles.push(angles[i] + angularGaps[i]);

	return new Map(SORTED_EVENTS.map((e, i) => [e.id, angles[i]]));
}

export const EVENT_ANGLE_MAP = computeEventAngles();

export const TICK_SLOTS: Array<{ angle: number; event: TimelineEvent | null }> =
	Array.from({ length: TICK_COUNT }, (_, i) => {
		const angle = (i / TICK_COUNT) * 360;
		const halfSlot = 360 / TICK_COUNT / 2 + 0.01;

		const event = EVENTS.find((e) => {
			const eventAngle = EVENT_ANGLE_MAP.get(e.id) ?? 0;
			const diff = Math.abs(((angle - eventAngle + 540) % 360) - 180);
			return diff < halfSlot;
		});

		return { angle, event: event ?? null };
	});

export function createComputedEventAngleGetter() {
	const EVENT_SLOT_ANGLE = new Map<string, number>(
		TICK_SLOTS.reduce<Array<[string, number]>>((acc, { angle, event }) => {
			if (event) acc.push([event.id, angle]);
			return acc;
		}, []),
	);

	function getEventAngle(event: TimelineEvent): number {
		return EVENT_SLOT_ANGLE.get(event.id) ?? EVENT_ANGLE_MAP.get(event.id) ?? 0;
	}

	return getEventAngle;
}

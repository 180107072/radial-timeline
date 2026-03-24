import { EVENTS } from "./data/events";

const MAX_RADIUS = 300;
const ARC_RADIUS = 1400;
const ARC_CENTER_Y_OFFSET = 1150;
const TICK_COUNT = 120;
const TICK_LENGTH_MINOR = 40;
const TICK_LENGTH_MAJOR = 80;
const LABEL_GAP = 10;
const DURATION = 0.85;
const EASE = [0.4, 0, 0.2, 1] as [number, number, number, number];
const CSS_EASE = `cubic-bezier(${EASE.join(",")})`;
const CSS_TRANSITION = `${DURATION}s ${CSS_EASE}`;
const TRANSITION_BUFFER_MS = 100;

const COLOR_INK = "#1a1612";
const COLOR_ACTIVE = "#e05c00";

const CIRCLE_IDS = new Set(EVENTS.map((event) => event.id));
const SORTED_EVENTS = [...EVENTS].sort((a, b) => a.year - b.year);

const MIN_ANGLE_GAP = 15;
const SCROLL_PX_PER_REVOLUTION = 4000; // px of scroll for one full 360° rotation

const SNAP_THRESHOLD_DEG = 20;
const TOTAL_REVOLUTIONS = 3;
const LOOP_JUMP_BUFFER = SCROLL_PX_PER_REVOLUTION * 0.5;

export {
	ARC_CENTER_Y_OFFSET,
	ARC_RADIUS,
	CIRCLE_IDS,
	COLOR_ACTIVE,
	COLOR_INK,
	CSS_EASE,
	CSS_TRANSITION,
	DURATION,
	EASE,
	LABEL_GAP,
	LOOP_JUMP_BUFFER,
	MAX_RADIUS,
	MIN_ANGLE_GAP,
	SCROLL_PX_PER_REVOLUTION,
	SNAP_THRESHOLD_DEG,
	SORTED_EVENTS,
	TICK_COUNT,
	TICK_LENGTH_MAJOR,
	TICK_LENGTH_MINOR,
	TOTAL_REVOLUTIONS,
	TRANSITION_BUFFER_MS,
};

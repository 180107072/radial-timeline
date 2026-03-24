import {
	AnimatePresence,
	animate,
	type MotionValue,
	motion,
	useMotionValue,
	useScroll,
	useTransform,
} from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	ARC_CENTER_Y_OFFSET,
	ARC_RADIUS,
	DURATION,
	EASE,
	LABEL_GAP,
	LOOP_JUMP_BUFFER,
	MAX_RADIUS,
	SCROLL_PX_PER_REVOLUTION,
	SNAP_THRESHOLD_DEG,
	TICK_LENGTH_MAJOR,
	TICK_LENGTH_MINOR,
	TOTAL_REVOLUTIONS,
} from "../const";
import { EVENTS, type TimelineEvent } from "../data/events";
import { useViewport } from "../hooks/useViewport";
import {
	computeBaseRadius,
	createComputedEventAngleGetter,
	EVENT_ANGLE_MAP,
	pointOnCircle,
	radialDirection,
	TICK_SLOTS,
} from "../math";

const getEventAngle = createComputedEventAngleGetter();

interface AnimationMotionValues {
	radiusMotionValue: MotionValue<number>;
	centerYOffsetMotionValue: MotionValue<number>;
	rotationMotionValue: MotionValue<number>;
	viewportCenterX: number;
	viewportCenterY: number;
}

interface TickLineProps extends AnimationMotionValues {
	slotAngle: number;
	tickLength: number;
	isEvent: boolean;
}

function TickLine({
	slotAngle,
	tickLength,
	isEvent,
	radiusMotionValue,
	centerYOffsetMotionValue,
	rotationMotionValue,
	viewportCenterX,
	viewportCenterY,
}: TickLineProps) {
	const coordsmv = useTransform(
		[radiusMotionValue, centerYOffsetMotionValue, rotationMotionValue] as const,
		([r, cyOff, rot]) => {
			const effAngle = slotAngle + (rot as number);
			const circleCenterY = viewportCenterY + (cyOff as number);
			const inner = pointOnCircle(
				viewportCenterX,
				circleCenterY,
				r as number,
				effAngle,
			);
			const dir = radialDirection(effAngle);
			return {
				x1: inner.x,
				y1: inner.y,
				x2: inner.x + dir.x * tickLength,
				y2: inner.y + dir.y * tickLength,
			};
		},
	);

	const x1 = useTransform(coordsmv, (c) => c.x1);
	const y1 = useTransform(coordsmv, (c) => c.y1);
	const x2 = useTransform(coordsmv, (c) => c.x2);
	const y2 = useTransform(coordsmv, (c) => c.y2);

	return (
		<motion.line
			x1={x1}
			y1={y1}
			x2={x2}
			y2={y2}
			strokeWidth={isEvent ? 1.25 : 1}
			opacity={isEvent ? 1 : 0.25}
			className="stroke-black"
		/>
	);
}

interface EventLabelProps extends AnimationMotionValues {
	event: TimelineEvent;
	scaledTickMajor: number;
	onSelect: (event: TimelineEvent) => void;
}

function EventLabel({
	event,
	radiusMotionValue,
	centerYOffsetMotionValue,
	rotationMotionValue,
	viewportCenterX,
	viewportCenterY,
	scaledTickMajor,
	onSelect,
}: EventLabelProps) {
	const baseAngle = getEventAngle(event);

	const positionStateMotionValue = useTransform(
		[radiusMotionValue, centerYOffsetMotionValue, rotationMotionValue] as const,
		([r, cyOff, rot]) => {
			const effAngle = baseAngle + (rot as number);
			const labelRadius = (r as number) + scaledTickMajor + LABEL_GAP;
			const lCy = viewportCenterY + (cyOff as number);
			const position = pointOnCircle(
				viewportCenterX,
				lCy,
				labelRadius,
				effAngle,
			);
			const { x, y } = radialDirection(effAngle);
			return {
				left: position.x,
				top: position.y,
				transform: `translate(${-50 + 50 * x}%, ${-50 + 50 * y}%)`,
			};
		},
	);

	const left = useTransform(positionStateMotionValue, (s) => s.left);
	const top = useTransform(positionStateMotionValue, (s) => s.top);
	const transform = useTransform(positionStateMotionValue, (s) => s.transform);

	return (
		<motion.button
			onClick={() => onSelect(event)}
			className="absolute text-nowrap cursor-pointer md:text-xs text-[8px] text-center select-none"
			style={{
				left,
				top,
				transform,
			}}
		>
			<p className="font-serif italic">{event.title}</p>
			<p className="font-serif italic">{event.year}</p>
		</motion.button>
	);
}

export default function RadialTimeline() {
	const [selected, setSelected] = useState<TimelineEvent | null>(null);

	const viewport = useViewport();

	const { scrollY } = useScroll();

	const initialRadius = computeBaseRadius(
		window.innerWidth,
		window.innerHeight,
	);

	const radiusMotionValue = useMotionValue(initialRadius);
	const centerYOffsetMotionValue = useMotionValue(0);
	const rotationMotionValue = useMotionValue(0);

	const snapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const isSnappingRef = useRef(false);
	const isLoopingRef = useRef(false);

	useEffect(() => {
		window.scrollTo(0, SCROLL_PX_PER_REVOLUTION);
	}, []);

	useEffect(() => {
		if (selected) return;
		return scrollY.on("change", (v) => {
			if (isLoopingRef.current) return;

			rotationMotionValue.set(
				-((v % SCROLL_PX_PER_REVOLUTION) / SCROLL_PX_PER_REVOLUTION) * 360,
			);

			if (!isSnappingRef.current) {
				if (v < LOOP_JUMP_BUFFER) {
					if (snapTimeoutRef.current) clearTimeout(snapTimeoutRef.current);
					isLoopingRef.current = true;
					window.scrollTo(0, v + SCROLL_PX_PER_REVOLUTION);
					requestAnimationFrame(() => {
						isLoopingRef.current = false;
					});
					return;
				}
				if (v > SCROLL_PX_PER_REVOLUTION * 2 + LOOP_JUMP_BUFFER) {
					if (snapTimeoutRef.current) clearTimeout(snapTimeoutRef.current);
					isLoopingRef.current = true;
					window.scrollTo(0, v - SCROLL_PX_PER_REVOLUTION);
					requestAnimationFrame(() => {
						isLoopingRef.current = false;
					});
					return;
				}
			}

			if (!isSnappingRef.current) {
				if (snapTimeoutRef.current) clearTimeout(snapTimeoutRef.current);
				snapTimeoutRef.current = setTimeout(() => {
					const currentRot = rotationMotionValue.get();

					let bestDelta = Infinity;
					for (const [, eventAngle] of EVENT_ANGLE_MAP) {
						const visual = (((eventAngle + currentRot) % 360) + 360) % 360;
						const delta = visual <= 180 ? visual : visual - 360;
						if (Math.abs(delta) < Math.abs(bestDelta)) bestDelta = delta;
					}

					if (Math.abs(bestDelta) < SNAP_THRESHOLD_DEG) {
						// Snap by scrolling the delta distance (relative, works across revolutions)
						const snapScroll = v + (bestDelta / 360) * SCROLL_PX_PER_REVOLUTION;
						isSnappingRef.current = true;
						animate(v, snapScroll, {
							duration: 0.4,
							ease: EASE,
							onUpdate: (s) => window.scrollTo(0, s),
							onComplete: () => {
								isSnappingRef.current = false;
							},
						});
					}
				}, 150);
			}
		});
	}, [selected, scrollY, rotationMotionValue]);

	useEffect(() => {
		document.body.style.overflow = selected ? "hidden" : "";
		return () => {
			document.body.style.overflow = "";
		};
	}, [selected]);

	const viewportCenterX = viewport.width / 2;
	const viewportCenterY = viewport.height / 2;

	const baseRadius = computeBaseRadius(viewport.width, viewport.height);
	const radiusScale = baseRadius / MAX_RADIUS;

	const handleSelect = useCallback(
		(event: TimelineEvent) => {
			const eventAngle = getEventAngle(event);
			const currentRotation = rotationMotionValue.get();
			const visualAngle = (((eventAngle + currentRotation) % 360) + 360) % 360;
			const rotationDelta =
				visualAngle <= 180 ? -visualAngle : 360 - visualAngle;
			const newRotation = currentRotation + rotationDelta;

			setSelected(event);

			if (!selected) {
				animate(radiusMotionValue, ARC_RADIUS, {
					duration: DURATION,
					ease: EASE,
					type: "tween",
				});
				animate(centerYOffsetMotionValue, ARC_CENTER_Y_OFFSET, {
					duration: DURATION,
					ease: EASE,
					type: "tween",
				});
			}

			animate(rotationMotionValue, newRotation, {
				duration: DURATION + 0.5,
				ease: EASE,
				type: "tween",
			});
		},
		[
			selected,
			rotationMotionValue,
			radiusMotionValue,
			centerYOffsetMotionValue,
		],
	);

	const handleBack = useCallback(() => {
		animate(radiusMotionValue, baseRadius, { duration: DURATION, ease: EASE });
		animate(centerYOffsetMotionValue, 0, { duration: DURATION, ease: EASE });
		setSelected(null);
		const currentRotation = rotationMotionValue.get();
		const rotMod = ((-currentRotation % 360) + 360) % 360;
		const syncedScroll =
			SCROLL_PX_PER_REVOLUTION + (rotMod / 360) * SCROLL_PX_PER_REVOLUTION;
		window.scrollTo(0, syncedScroll);
	}, [
		baseRadius,
		radiusMotionValue,
		centerYOffsetMotionValue,
		rotationMotionValue,
	]);

	const scaledTickMajor = Math.round(TICK_LENGTH_MAJOR * radiusScale);
	const scaledTickMinor = Math.round(TICK_LENGTH_MINOR * radiusScale);

	const width = Math.min(500, viewport.width);
	const top = Math.round(
		viewportCenterY + ARC_CENTER_Y_OFFSET - ARC_RADIUS + scaledTickMajor,
	);
	const left = Math.round(viewportCenterX - width / 2);

	const animationMotionValues: AnimationMotionValues = {
		radiusMotionValue,
		centerYOffsetMotionValue,
		rotationMotionValue,
		viewportCenterX,
		viewportCenterY,
	};

	return (
		<div
			className="relative"
			style={{
				height: TOTAL_REVOLUTIONS * SCROLL_PX_PER_REVOLUTION + viewport.height,
			}}
		>
			<svg className="fixed inset-0 overflow-visible z-1">
				<title>Ticks</title>
				{TICK_SLOTS.map(({ angle, event }, i) => (
					<TickLine
						// biome-ignore lint/suspicious/noArrayIndexKey: no reodering/insert/remove there
						key={i}
						slotAngle={angle}
						tickLength={event ? scaledTickMajor : scaledTickMinor}
						isEvent={event !== null}
						{...animationMotionValues}
					/>
				))}
			</svg>

			<div className="fixed inset-0 z-2 overflow-hidden">
				{EVENTS.map((event) => (
					<EventLabel
						key={event.id}
						event={event}
						scaledTickMajor={scaledTickMajor}
						onSelect={handleSelect}
						{...animationMotionValues}
					/>
				))}
			</div>

			<AnimatePresence>
				{selected ? (
					<motion.div
						key={selected.id}
						initial={{ opacity: 0, filter: "blur(20px)" }}
						animate={{
							opacity: 1,
							filter: "blur(0)",
							transition: { delay: DURATION },
						}}
						exit={{ opacity: 0, filter: "blur(20px)" }}
						transition={{ duration: 0.5 }}
						className="fixed z-3 p-4"
						style={{ top, left, width }}
					>
						<div className="flex w-full items-center mb-10 justify-between">
							<h2 className="font-serif italic font-normal text-lg">
								{selected.subtitle}
							</h2>
							<button
								onClick={handleBack}
								type="button"
								className="border-0 font-serif italic text-sm cursor-pointer"
							>
								back
							</button>
						</div>
						{selected.body.map((paragraph, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: no reodering/insert/remove there
							<p key={i} className="font-sans font-thin">
								{paragraph}
							</p>
						))}
					</motion.div>
				) : null}
			</AnimatePresence>
		</div>
	);
}

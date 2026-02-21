import { extract, type MaybeGetter } from "runed";

type Equals<T> = (v1: T, v2: T) => boolean;
type OnChange<T> = (before: T, after: T) => void;

function isEqual<T>(obj1: T, obj2: T): boolean {
	// Compare primitive types and null/undefined
	if (obj1 === obj2) return true;

	// Compare each array element
	if (Array.isArray(obj1) && Array.isArray(obj2)) {
		if (obj1.length !== obj2.length) return false;

		return obj1.every((elem, index) => {
			return isEqual(elem, obj2[index]);
		});
	}

	// Compare complex objects
	if (typeof obj1 === "object" && typeof obj2 === "object" && obj1 !== null && obj2 !== null) {
		if (Array.isArray(obj1) || Array.isArray(obj2)) return false;

		const keys1 = Object.keys(obj1);
		const keys2 = Object.keys(obj2);

		if (keys1.length !== keys2.length || !keys1.every((key) => keys2.includes(key))) return false;

		for (const key in obj1) {
			if (!isEqual(obj1[key], obj2[key])) {
				return false;
			}
		}

		return true;
	}

	return false;
}

export class DistinctState<T> {
	#value = $state<T>();
	#equals: Equals<T>;
	#onChange: OnChange<T> | undefined;

	constructor(
		initial: MaybeGetter<T>,
		opts?: {
			equals?: Equals<T>;
			onChange?: OnChange<T>;
		},
	) {
		this.#value = extract(initial);
		this.#equals = opts?.equals || isEqual;
		this.#onChange = opts?.onChange;
	}

	get current() {
		return this.#value as T;
	}

	set current(next: T) {
		const before = this.#value as T;
		if (this.#equals(this.#value as T, next)) {
			return;
		}
		console.log("new state");
		this.#value = next;
		this.#onChange?.(before, next);
	}
}

export function distinct<T>(
	initial: MaybeGetter<T>,
	opts?: {
		equals?: Equals<T>;
		onChange?: OnChange<T>;
	},
) {
	const { equals, onChange } = {
		equals: isEqual,
		...opts,
	};
	let state = $state(extract(initial));

	return {
		get current() {
			return state;
		},
		set current(next) {
			const before = state;
			if (equals(state, next)) return;
			state = next;
			onChange?.(before, next);
		},
	};
}

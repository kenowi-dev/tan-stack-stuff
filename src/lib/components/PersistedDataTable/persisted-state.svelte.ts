import { extract, type MaybeGetter, PersistedState } from "runed";
import { type ReturnUseSearchParams, useSearchParams } from "runed/kit";
import type { SomeType } from "zod/v4/core";
import { type ZodMiniDefault, type ZodMiniObject, z } from "zod/v4-mini";
import { DistinctState } from "../DataTable/distinct.svelte";

type PersistenceType = "urlParam" | "localStorage" | "sessionStorage";

export class PersistedDataTableState<T> {
	#enabled: boolean;
	#persistenceType: PersistenceType;
	#urlParam: ReturnUseSearchParams<ZodMiniObject<{ [x: string]: ZodMiniDefault<SomeType> }>> | undefined;
	#persistedState: PersistedState<T> | undefined;
	#key: string;
	#value: DistinctState<T>;

	constructor(
		enabled: MaybeGetter<boolean>,
		key: MaybeGetter<string>,
		storage: MaybeGetter<PersistenceType>,
		schema: SomeType,
		value: MaybeGetter<T>,
	) {
		this.#enabled = extract(enabled);
		this.#persistenceType = extract(storage);
		this.#key = extract(key);

		if (this.#enabled && this.#persistenceType === "urlParam") {
			const urlSchema = z.object({
				[this.#key]: z._default(schema, extract(value)),
			});

			this.#urlParam = useSearchParams(urlSchema, {
				noScroll: false,
				pushHistory: false,
				// This may reduce state changes but increases user input delay
				debounce: 100,
			});
			this.#value = new DistinctState(() => this.#urlParam?.[this.#key] as T);
		} else if (
			this.#enabled
			&& (this.#persistenceType === "localStorage" || this.#persistenceType === "sessionStorage")
		) {
			this.#persistedState = new PersistedState<T>(this.#key, extract(value), {
				connected: this.#enabled,
				storage: this.#persistenceType === "sessionStorage" ? "session" : "local",
			});
			this.#value = new DistinctState(() => this.#persistedState?.current as T);
		} else {
			this.#value = new DistinctState(extract(value));
		}
	}

	get current(): T {
		[this.#urlParam?.[this.#key], this.#persistedState?.current];
		return this.#value.current;
	}

	set current(val: T) {
		this.#value.current = val;

		if (this.#enabled && this.#persistenceType === "urlParam" && this.#urlParam) {
			this.#urlParam[this.#key] = val;
			return;
		}
		if (
			this.#enabled
			&& (this.#persistenceType === "localStorage" || this.#persistenceType === "sessionStorage")
			&& this.#persistedState
		) {
			this.#persistedState.current = val;
		}
	}
}

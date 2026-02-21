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

	constructor(enabled: boolean, key: string, storage: PersistenceType, schema: SomeType, value: MaybeGetter<T>) {
		this.#enabled = enabled;
		this.#persistenceType = storage;
		this.#key = key;
		this.#value = new DistinctState(extract(value));

		if (enabled && storage === "urlParam") {
			const urlSchema = z.object({
				[key]: z._default(schema, extract(value)),
			});

			this.#urlParam = useSearchParams(urlSchema, {
				noScroll: false,
				pushHistory: false,
				// This may reduce state changes but increases user input delay
				debounce: 100,
			});
		}

		if (enabled && (storage === "localStorage" || storage === "sessionStorage")) {
			this.#persistedState = new PersistedState<T>(key, extract(value), {
				connected: enabled,
				storage: storage === "sessionStorage" ? "session" : "local",
			});
		}
	}

	get current(): T {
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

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
	#defaultValue: T;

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
		this.#defaultValue = extract(value);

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
		}
		if (this.#enabled && (this.#persistenceType === "localStorage" || this.#persistenceType === "sessionStorage")) {
			this.#persistedState = new PersistedState<T>(this.#key, extract(value), {
				connected: this.#enabled,
				storage: this.#persistenceType === "sessionStorage" ? "session" : "local",
			});
		}
	}

	get current(): T {
		if (this.#enabled && this.#persistenceType === "urlParam" && this.#urlParam) {
			return this.#urlParam[this.#key] as T;
		}
		if (
			this.#enabled
			&& (this.#persistenceType === "localStorage" || this.#persistenceType === "sessionStorage")
			&& this.#persistedState
		) {
			return this.#persistedState.current;
		}
		return this.#defaultValue;
	}

	set current(val: T) {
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

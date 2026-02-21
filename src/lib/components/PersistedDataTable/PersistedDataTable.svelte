<script module lang="ts">
	type DeepPartial<T> = T extends object
		? {
				[P in keyof T]?: DeepPartial<T[P]>;
			}
		: T;

	export interface PersistenceSetting {
		enabled: boolean;
		key: string;
		storage: "urlParam" | "sessionStorage" | "localStorage";
	}

	export interface PersistedDataTableProps {
		prefix: string;
		filter: PersistenceSetting;
		sort: PersistenceSetting;
		order: PersistenceSetting;
		visibility: PersistenceSetting;
		pageIndex: PersistenceSetting;
		pageSize: PersistenceSetting;
	}
</script>

<script lang="ts" generics="TData, TValue">
	import Search from "@lucide/svelte/icons/search";
	import type {
		ColumnFiltersState,
		ColumnOrderState,
		PaginationState,
		SortingState,
		VisibilityState,
	} from "@tanstack/table-core";
	import { PersistedState, resource, watch, watchOnce } from "runed";
	import { type SearchParamsOptions, useSearchParams } from "runed/kit";
	import { z } from "zod/v4-mini";
	import DataTable, { type DataTableProps } from "../DataTable/DataTable.svelte";
	import { PersistedDataTableState } from "./persisted-state.svelte";

	let {
		table = $bindable(),
		pagination = $bindable({ pageIndex: 0, pageSize: 10 }),
		sorting = $bindable([]),
		columnFilters = $bindable([]),
		columnVisibility = $bindable({}),
		rowSelection = $bindable({}),
		columnOrder = $bindable([]),
		columnSizing = $bindable({}),
		persistence: persistenceSettingssss,
		searchParamOptions: urlSearhParamOptions,
		...restProps
	}: DataTableProps<TData, TValue> & {
		persistence?: DeepPartial<PersistedDataTableProps>;
		searchParamOptions?: SearchParamsOptions;
	} = $props();

	/*
	 	The Idea behind this component is to allow any state from the datatable to be automatically persisted.
		The persistence can either be in the local storage, session storage or an url Parameter.

		This component leverages "runed" features a lot.

		If a state is a "urlParam" state, it will be parsed into the "useSearchParams()" schema that is responsible to sync the url param state.
		If a state is a "localStorage" or "sessionStorage" state, it will be an "PersistedState".
		If the persistence for a state is disable (or it is set to "urlParam") a "PersistedState" is still created, but set to "connected=false" to disable the syncing (This behaves like a simple in-memory state).

		Every state is sync in two directions:
		1. The DataTable callbacks are used to sync DataTable changes into the persistence state (Either the url param or the PersistedState).
		2. Changes on the persistence backend (url, local or session) are parsed as default values / props into the DataTable.
  		   Changing data in the persistence backend is not something that should be happening ofter. Changes may result in bigger rerenders.
	*/

	/**
	 * Merged user options with default options.
	 */
	let persistence = $derived<NonNullable<PersistedDataTableProps>>({
		prefix: persistenceSettingssss?.prefix || "",
		filter: {
			enabled: true,
			key: "filter",
			storage: "urlParam",
			...persistenceSettingssss?.filter,
		},
		sort: {
			enabled: true,
			key: "sortBy",
			storage: "urlParam",
			...persistenceSettingssss?.sort,
		},
		order: {
			enabled: true,
			key: "column-order",
			storage: "localStorage",
			...persistenceSettingssss?.order,
		},
		visibility: {
			enabled: true,
			key: "column-visibility",
			storage: "urlParam",
			...persistenceSettingssss?.visibility,
		},
		pageIndex: {
			enabled: true,
			key: "pageIndex",
			storage: "urlParam",
			...persistenceSettingssss?.pageIndex,
		},
		pageSize: {
			enabled: true,
			key: "pageSize",
			storage: "urlParam",
			...persistenceSettingssss?.pageSize,
		},
	});

	/*
	 * Create the state keys used for the url, local storage or session storage
	 */
	let filterKey = $derived(persistence.prefix + persistence.filter.key);
	let sortKey = $derived(persistence.prefix + persistence.sort.key);
	let orderKey = $derived(persistence.prefix + persistence.order.key);
	let visibilityKey = $derived(persistence.prefix + persistence.visibility.key);
	let pageIndexKey = $derived(persistence.prefix + persistence.pageIndex.key);
	let pageSizeKey = $derived(persistence.prefix + persistence.pageSize.key);

	/**
	 * The sortCodec is responsible for encoding and decoding the sortingState. Normaly it would be encoded as an JSON Object, but this makes it look a lot nicer in the url.
	 */
	let sortCodec = z.codec(
		z.array(z.string()), // Input: string from URL
		z.array(z.object({ id: z.string(), desc: z.boolean() })), // Output: Date object in your app
		{
			decode: (strs) =>
				strs.map((str) => {
					const [id, dir] = (str || "").split(".");
					return { desc: dir === "desc", id: id || "" };
				}),
			encode: (sort) => sort.map((s) => `${s.id}.${s.desc ? "desc" : "asc"}`),
		},
	);

	/**
	 * The url schema for the states.
	 * Only includes the sates that are configured as "urlParam" states.
	 *
	 * The properties cannot be hard-coded since they depend on the "state keys" (which may have a dynamic prefix).
	 */
	let urlSchema = $derived(
		z.object({
			...(persistence.filter.enabled
				&& persistence.filter.storage === "urlParam" && {
					[filterKey]: z._default(z.array(z.object({ id: z.string(), value: z.unknown() })), columnFilters),
				}),

			...(persistence.sort.enabled
				&& persistence.sort.storage === "urlParam" && {
					[sortKey]: z._default(sortCodec, sorting),
				}),

			...(persistence.order.enabled
				&& persistence.order.storage === "urlParam" && {
					[orderKey]: z._default(z.array(z.string()), columnOrder),
				}),

			...(persistence.visibility.enabled
				&& persistence.visibility.storage === "urlParam" && {
					[visibilityKey]: z._default(z.record(z.string(), z.boolean()), columnVisibility),
				}),

			...(persistence.pageIndex.enabled
				&& persistence.pageIndex.storage === "urlParam" && {
					[pageIndexKey]: z._default(z.int(), pagination.pageIndex),
				}),

			...(persistence.pageSize.enabled
				&& persistence.pageSize.storage === "urlParam" && {
					[pageSizeKey]: z._default(z.int(), pagination.pageSize),
				}),
		}),
	);

	/**
	 * Creates the synced url param states.
	 */
	let urlParams = $derived(
		useSearchParams(urlSchema, {
			noScroll: false,
			pushHistory: false,
			// This may reduce state changes but increases user input delay
			debounce: 100,
			...urlSearhParamOptions,
		}),
	);

	/*
	 * This section creates a persisted state for every potential state.
	 * If the state is a "urlParam" or is disabled, a "PersistedState" is still created but set to "connected=false".
	 * If the state is not "connected" it will behave like a simple svelte in-memory state.
	 *
	 * Since urlParam states are prioritized, this esentially ignores the "PersistedState".
	 */

	let filterPersistedState = $derived(
		new PersistedState<ColumnFiltersState>(filterKey, columnFilters, {
			connected: persistence.filter.enabled && persistence.filter.storage !== "urlParam",
			storage: persistence.filter.storage === "sessionStorage" ? "session" : "local",
		}),
	);
	let sortPersistedState = $derived(
		new PersistedState<SortingState>(sortKey, sorting, {
			connected: persistence.sort.enabled && persistence.sort.storage !== "urlParam",
			storage: persistence.sort.storage === "sessionStorage" ? "session" : "local",
		}),
	);

	let orderPersistedState = $derived(
		new PersistedState<ColumnOrderState>(orderKey, columnOrder, {
			connected: persistence.order.enabled && persistence.order.storage !== "urlParam",
			storage: persistence.order.storage === "sessionStorage" ? "session" : "local",
		}),
	);
	let visibilityPersistedState = $derived(
		new PersistedState<VisibilityState>(visibilityKey, columnVisibility, {
			connected: persistence.visibility.enabled && persistence.visibility.storage !== "urlParam",
			storage: persistence.visibility.storage === "sessionStorage" ? "session" : "local",
		}),
	);
	let pageIndexPersistedState = $derived(
		new PersistedState<PaginationState["pageIndex"]>(pageIndexKey, pagination.pageIndex, {
			connected: persistence.pageIndex.enabled && persistence.pageIndex.storage !== "urlParam",
			storage: persistence.pageIndex.storage === "sessionStorage" ? "session" : "local",
		}),
	);

	let pageSizePersistedState = $derived(
		new PersistedState<PaginationState["pageSize"]>(pageSizeKey, pagination.pageSize, {
			connected: persistence.pageIndex.enabled && persistence.pageIndex.storage !== "urlParam",
			storage: persistence.pageIndex.storage === "sessionStorage" ? "session" : "local",
		}),
	);

	/*
	 * This section syncs DataTable changes to the persisted state backends (url, local or session).
	 *
	 * Uses the DataTable callbacks and forwards to the user provided callbacks afterwards.
	 */

	function persistFilterState(after: ColumnFiltersState) {
		if (persistence.filter.enabled && persistence.filter.storage === "urlParam") {
			urlParams[filterKey] = after;
		}
		if (persistence.filter.enabled && persistence.filter.storage !== "urlParam") {
			filterPersistedState.current = after;
		}
	}

	function persistPaginationState(after: PaginationState) {
		if (persistence.pageIndex.enabled && persistence.pageIndex.storage === "urlParam") {
			urlParams[pageIndexKey] = after.pageIndex;
		}
		if (persistence.pageIndex.enabled && persistence.pageIndex.storage !== "urlParam") {
			pageIndexPersistedState.current = after.pageIndex;
		}

		if (persistence.pageSize.enabled && persistence.pageSize.storage === "urlParam") {
			urlParams[pageSizeKey] = after.pageSize;
		}
		if (persistence.pageSize.enabled && persistence.pageSize.storage !== "urlParam") {
			pageSizePersistedState.current = after.pageSize;
		}
	}

	function persistSortState(after: SortingState) {
		if (persistence.sort.enabled && persistence.sort.storage === "urlParam") {
			urlParams[sortKey] = after;
		}
		if (persistence.sort.enabled && persistence.sort.storage !== "urlParam") {
			sortPersistedState.current = after;
		}
	}

	function persistOrderState(after: ColumnOrderState) {
		if (persistence.order.enabled && persistence.order.storage === "urlParam") {
			urlParams[orderKey] = after;
		}
		if (persistence.order.enabled && persistence.order.storage !== "urlParam") {
			orderPersistedState.current = after;
		}
	}

	function persistVisibilityState(after: VisibilityState) {
		if (persistence.visibility.enabled && persistence.visibility.storage === "urlParam") {
			urlParams[visibilityKey] = after;
		}
		if (persistence.visibility.enabled && persistence.visibility.storage !== "urlParam") {
			visibilityPersistedState.current = after;
		}
	}
	$inspect("Sort State", table?.getState().sorting);

	const columnFilters = new PersistedDataTableState(
		persistence.c.enabled,
		persistence.prefix + persistence.sort.key,
		persistence.sort.storage,
		sortCodec,
		() => sorting,
	);
	
	const so = new PersistedDataTableState(
		persistence.sort.enabled,
		persistence.prefix + persistence.sort.key,
		persistence.sort.storage,
		sortCodec,
		() => sorting,
	);
	
	const so = new PersistedDataTableState(
		persistence.sort.enabled,
		persistence.prefix + persistence.sort.key,
		persistence.sort.storage,
		sortCodec,
		() => sorting,
	);
</script>

<DataTable
	{...restProps}
	bind:table
	manuallyControlled
	bind:columnFilters={() => urlParams[filterKey] as ColumnFiltersState || filterPersistedState.current, (s) => persistFilterState(s)}
	bind:pagination={() => ({
		pageIndex: urlParams[pageIndexKey] as number || pageIndexPersistedState.current,
		pageSize: urlParams[pageSizeKey] as number || pageSizePersistedState.current
	}), (s) => persistPaginationState(s)}
	bind:sorting={so.current}
	bind:columnOrder={() => urlParams[orderKey] as ColumnOrderState || orderPersistedState.current, (s) => persistOrderState(s)}
	bind:columnVisibility={() => urlParams[visibilityKey] as VisibilityState || visibilityPersistedState.current, (s) => persistVisibilityState(s)} />

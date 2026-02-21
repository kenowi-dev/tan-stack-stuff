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

	const cf = new PersistedDataTableState(
		() => persistence.filter.enabled,
		() => persistence.prefix + persistence.filter.key,
		() => persistence.filter.storage,
		z.array(z.object({ id: z.string(), value: z.unknown() })),
		() => columnFilters,
	);

	const o = new PersistedDataTableState(
		() => persistence.order.enabled,
		() => persistence.prefix + persistence.order.key,
		() => persistence.order.storage,
		z.array(z.string()),
		() => columnOrder,
	);

	const v = new PersistedDataTableState(
		() => persistence.visibility.enabled,
		() => persistence.prefix + persistence.visibility.key,
		() => persistence.visibility.storage,
		z.record(z.string(), z.boolean()),
		() => columnVisibility,
	);

	const so = new PersistedDataTableState(
		persistence.sort.enabled,
		persistence.prefix + persistence.sort.key,
		persistence.sort.storage,
		sortCodec,
		() => sorting,
	);

	const pi = new PersistedDataTableState(
		() => persistence.pageIndex.enabled,
		() => persistence.prefix + persistence.pageIndex.key,
		() => persistence.pageIndex.storage,
		sortCodec,
		() => pagination.pageIndex,
	);

	const ps = new PersistedDataTableState(
		() => persistence.pageSize.enabled,
		() => persistence.prefix + persistence.pageSize.key,
		() => persistence.pageSize.storage,
		sortCodec,
		() => pagination.pageSize,
	);
</script>

<DataTable
	{...restProps}
	bind:table
	manuallyControlled
	bind:columnFilters={cf.current}
	bind:pagination={() => ({
		pageIndex: pi.current,
		pageSize: ps.current
	}), (s) => {
		pi.current = s.pageIndex;
		ps.current = s.pageSize;
	}}
	bind:sorting={so.current}
	bind:columnOrder={o.current}
	bind:columnVisibility={v.current} />

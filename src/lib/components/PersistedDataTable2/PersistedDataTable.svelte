<script module lang="ts">
	type DeepPartial<T> = T extends object
		? {
				[P in keyof T]?: DeepPartial<T[P]>;
			}
		: T;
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
	import { DistinctState, distinct } from "../DataTable/distinct.svelte";
	import { PersistedDataTableState } from "./persisted-state.svelte";

	let {
		table = $bindable(),
		pagination: paginationProp = { pageIndex: 0, pageSize: 10 },
		sorting: sortingProp = [],
		columnFilters: columnFiltersProp = [],
		columnVisibility: columnVisibilityProp = {},
		columnOrder: columnOrderProp = [],
		columnSizing: columnSizingProp = {},
		prefix = "",
		...restProps
	}: DataTableProps<TData, TValue> & {
		prefix?: string;
	} = $props();

	const pageIndexKey = "pageIndex";
	const pageSizeKey = "pageSize";
	const sortingKey = "sortBy";
	const filtersKey = "filters";
	const visibilityKey = "visible-columns";
	const columnOrderKey = "column-order";
	const columnSizingKey = "column-sizing";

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

	const urlSchema = $derived(
		z.object({
			[prefix + sortingKey]: z._default(sortCodec, sortingProp),
			[prefix + filtersKey]: z._default(z.array(z.object({ id: z.string(), value: z.unknown() })), columnFiltersProp),
			[prefix + pageIndexKey]: z._default(z.int(), paginationProp.pageIndex),
			[prefix + pageSizeKey]: z._default(z.int(), paginationProp.pageSize),
		}),
	);

	const urlParams = $derived(
		useSearchParams(urlSchema, {
			noScroll: false,
			pushHistory: false,
			// This may reduce state changes but increases user input delay
			debounce: 200,
		}),
	);

	/*
	 The following "distinct States"
	*/
	const sorting = new DistinctState(() => urlParams[prefix + sortingKey] as SortingState, {
		onChange: (value) => (urlParams[prefix + sortingKey] = value),
	});

	const pagination = new DistinctState<PaginationState>(
		() => ({
			pageIndex: urlParams[prefix + pageIndexKey] as number,
			pageSize: urlParams[prefix + pageSizeKey] as number,
		}),
		{
			onChange: (value) => {
				urlParams[prefix + pageIndexKey] = value.pageIndex;
				urlParams[prefix + pageSizeKey] = value.pageSize;
			},
		},
	);

	const columnFilters = new DistinctState(() => urlParams[prefix + filtersKey] as ColumnFiltersState, {
		onChange: (value) => (urlParams[prefix + filtersKey] = value),
	});

	const columnVisibility = new PersistedState(prefix + visibilityKey, columnVisibilityProp, { storage: "local" });
	const columnOrder = new PersistedState(prefix + columnOrderKey, columnOrderProp, { storage: "local" });
	const columnSizing = new PersistedState(prefix + columnSizingKey, columnSizingProp, { storage: "local" });
</script>

<DataTable
	{...restProps}
	bind:table
	manuallyControlled
	bind:sorting={sorting.current}
	bind:columnFilters={columnFilters.current}
	bind:pagination={pagination.current}
	bind:columnSizing={columnSizing.current}
	bind:columnOrder={columnOrder.current}
	bind:columnVisibility={columnVisibility.current} />

<script module lang="ts">
	type Prettify<T> = {
		[K in keyof T]: T[K];
	} & {};

	export type DataTableProps<TData, TValue> = {
		data: TData[];
		columns: ColumnDef<TData, TValue>[];
		/**
		 * Defined weather or not the Data Table is manually controlled or not. If it is not manually controlled, the DataTable handles all sorting, filtering and  pagination internally.
		 * If it is manually controlled a "rowCount" is also required and the incomming data is expected to be already sorted, filtered, paginated.
		 * This prop is NOT reactive. Meaning you cannot update this prop dynamically.
		 */
		manuallyControlled?: boolean;
		rowCount?: number;
		/**
		 * Weather or not to enable Debug logs and guides. This prop is NOT reactive. Default: false
		 */
		debug?: boolean;
		table?: TanStackTable<TData>;

		/**
		 * Pagination
		 * @default { pageIndex: 0, pageSize: 10 }
		 */
		pagination?: PaginationState;
		/**
		 *
		 * @default []
		 */
		sorting?: SortingState;
		columnFilters?: ColumnFiltersState;
		columnOrder?: ColumnOrderState;
		columnVisibility?: VisibilityState;
		rowSelection?: RowSelectionState;
		columnSizing?: ColumnSizingState;
	};
</script>

<script lang="ts" generics="TData, TValue">
	import {
		type ColumnDef,
		type ColumnFiltersState,
		type ColumnOrderState,
		type ColumnSizingInfoState,
		type ColumnSizingState,
		getCoreRowModel,
		getFilteredRowModel,
		getPaginationRowModel,
		getSortedRowModel,
		type PaginationState,
		type RowSelectionState,
		type SortingState,
		type Table as TanStackTable,
		type Updater,
		type VisibilityState,
	} from "@tanstack/table-core";
	import { extract, type MaybeGetter, PersistedState, resource } from "runed";
	import { createSvelteTable, FlexRender } from "$lib/components/ui/data-table/index.js";
	import * as Table from "$lib/components/ui/table/index.js";
	import Separator from "../ui/separator/separator.svelte";
	import { DistinctState, distinct } from "./distinct.svelte";

	let {
		columns,
		data,
		manuallyControlled = false,
		rowCount,
		debug = false,
		table = $bindable(),
		pagination = $bindable({ pageIndex: 0, pageSize: 10 }),
		sorting = $bindable([]),
		columnFilters = $bindable([]),
		columnVisibility = $bindable({}),
		rowSelection = $bindable({}),
		columnOrder = $bindable([]),
		columnSizing = $bindable({}),
	}: DataTableProps<TData, TValue> = $props();

	let stateDefaults = $derived({});

	// These "distinct" functions make sure that incomming state changes only get passed through to the data table when the actul data changes
	// Since some external state changes may trigger multiple times (state change -> sync url -> url change -> sync -> state change), this stops the duplicate propagation
	//
	// This also prevents cyclic state changes, if the called uses the table.getState() and passes it back into the data table.
	//
	// TODO: maybe it is better to put this into the "PersistedDataTable" and ensure that url changes do not trigger duplicate state changes.

	let sorting2 = distinct(() => stateDefaults.sorting, {
		// equals: arrayEquals((v1, v2) => v1?.id === v2?.id && v1?.desc === v2?.desc),
		// onChange: (b, a) => callbacks.onSortingChange?.(b, a),
	});

	let pagination2 = distinct(() => stateDefaults.pagination, {
		// equals: (v1, v2) => v1.pageIndex === v2.pageIndex && v1.pageSize === v2.pageSize,
		// onChange: (b, a) => callbacks.onPaginationChange?.(b, a),
	});

	let columnFilters2 = distinct(() => stateDefaults.columnFilters, {
		// equals: arrayEquals((v1, v2) => v1?.id === v2?.id && v1?.value === v2?.value),
		// onChange: (b, a) => callbacks.onColumnFiltersChange?.(b, a),
	});

	let columnVisibility2 = distinct(() => stateDefaults.columnVisibility, {
		// equals: (v1, v2) => Object.entries(v1).every((v) => v2[v[0]] === v[1]),
		// onChange: (b, a) => callbacks.onColumnVisibilityChange?.(b, a),
	});

	let rowSelection2 = distinct(() => stateDefaults.rowSelection, {
		// equals: (v1, v2) => Object.keys(v1).length === Object.keys(v2).length && Object.entries(v1).every((v) => v2[v[0]] === v[1]),
		// onChange: (b, a) => callbacks.onRowSelectionChange?.(b, a),
	});

	let columnOrder2 = distinct(() => stateDefaults.columnOrder, {
		// equals: arrayEquals((v1, v2) => v1 === v2),
		// onChange: (b, a) => callbacks.onColumnOrderChange?.(b, a),
	});

	let columnSizing2 = distinct(() => stateDefaults.columnSizing, {
		// equals: (v1, v2) => Object.entries(v1).every((v) => v2[v[0]] === v[1]),
		// onChange: (b, a) => callbacks.onColumnSizingChange?.(b, a),
	});

	/**
	 * ColumnSizingInfoState does not need to be exposed to the caller, since it is only needed to controll active resizing.
	 * ColumnSizingState is exposed and provides all nessasery information
	 * Since this state is not exposed, we can avoid the "distinct" wrapping and save some calculations.
	 */
	let columnSizingInfo: ColumnSizingInfoState = $state({
		columnSizingStart: [],
		deltaOffset: null,
		deltaPercentage: null,
		isResizingColumn: false,
		startOffset: null,
		startSize: null,
	});

	table = createSvelteTable({
		get data() {
			return data;
		},
		get columns() {
			return columns;
		},
		defaultColumn: {
			size: 300, //starting column size
			minSize: 50, //enforced during column resizing
		},
		columnResizeDirection: "ltr",
		columnResizeMode: "onChange",

		get rowCount() {
			return rowCount;
		},
		enableRowSelection: true,

		// svelte-ignore state_referenced_locally
		debugAll: debug,

		getCoreRowModel: getCoreRowModel(),

		// If the manual handling is enabled, the internal model is not used
		// This is true for the following items
		// svelte-ignore state_referenced_locally
		manualPagination: manuallyControlled,
		getPaginationRowModel: getPaginationRowModel(),

		// svelte-ignore state_referenced_locally
		manualSorting: manuallyControlled,
		getSortedRowModel: getSortedRowModel(),

		// svelte-ignore state_referenced_locally
		manualFiltering: manuallyControlled,
		getFilteredRowModel: getFilteredRowModel(),

		onPaginationChange: (updater) => {
			if (typeof updater === "function") {
				pagination = updater(pagination);
			} else {
				pagination = updater;
			}
		},
		onSortingChange: (updater) => {
			if (typeof updater === "function") {
				sorting = updater(sorting);
			} else {
				sorting = updater;
			}
		},
		onColumnFiltersChange: (updater) => {
			if (typeof updater === "function") {
				columnFilters = updater(columnFilters);
			} else {
				columnFilters = updater;
			}
		},
		onColumnVisibilityChange: (updater) => {
			if (typeof updater === "function") {
				columnVisibility = updater(columnVisibility);
			} else {
				columnVisibility = updater;
			}
		},
		onColumnOrderChange: (updater) => {
			if (typeof updater === "function") {
				columnOrder = updater(columnOrder);
			} else {
				columnOrder = updater;
			}
		},
		onRowSelectionChange: (updater) => {
			if (typeof updater === "function") {
				rowSelection = updater(rowSelection);
			} else {
				rowSelection = updater;
			}
		},
		onColumnSizingChange: (updater) => {
			if (typeof updater === "function") {
				columnSizing = updater(columnSizing);
			} else {
				columnSizing = updater;
			}
		},
		onColumnSizingInfoChange: (updater) => {
			if (typeof updater === "function") {
				columnSizingInfo = updater(columnSizingInfo);
			} else {
				columnSizingInfo = updater;
			}
		},

		state: {
			get pagination() {
				return pagination;
			},
			get sorting() {
				return sorting;
			},
			get columnFilters() {
				return columnFilters;
			},
			get columnVisibility() {
				return columnVisibility;
			},
			get rowSelection() {
				return rowSelection;
			},
			get columnSizing() {
				return columnSizing;
			},
			get columnSizingInfo() {
				return columnSizingInfo;
			},
		},
	});

	/**
	 * This can be useful if permorfance issues arise while resizing.
	 * The Idea is to calculate the sizes of each column once and use css variables to set the styles.
	 * Since the css-variables stay the same, no class or style tag has to update on resizing.
	 */
	let columnSizeVars = resource(
		() => columnSizing,
		async () => {
			const headers = table.getFlatHeaders();
			const colSizes: { [key: string]: number } = {};

			headers.forEach((header) => {
				colSizes[`--header-${header.id}-size`] = header.getSize();
				colSizes[`--col-${header.column.id}-size`] = header.column.getSize();
			});

			return Object.entries(colSizes)
				.map(([k, v]) => `${k}: ${v}`)
				.join("; ");
		},
	);

</script>

<div class="rounded-md border block overflow-x-scroll overflow-y-hidden w-fit">
	<!-- This allows for setting css variables that can be used to save pre-calculated cell widths -->
	<!-- <Table.Root class="w-full" style={columnSizeVars.current}> -->
	<Table.Root class="table-fixed" style="width: {table.getCenterTotalSize()}px;">
		<Table.Header>
			{#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
				<Table.Row>
					{#each headerGroup.headers as header, idx (header.id)}
						<!-- Set pre-calculated widths -->
						<!-- <Table.Head ... style="width: calc(var(--header-{header?.id}-size) * 1px)"> -->
						<Table.Head colspan={header.colSpan} class="relative group/header" style="width: {header.getSize()}px">
							{#if !header.isPlaceholder}
								<FlexRender content={header.column.columnDef.header} context={header.getContext()} />
							{/if}

							{#if header.column.getCanResize()}
								<div
									role="button"
									tabindex="-1"
									ondblclick={() => header.column.resetSize()}
									onmousedown={header.getResizeHandler()}
									ontouchstart={header.getResizeHandler()}
									class="absolute top-0 w-2 right-0 h-full resizer cursor-col-resize select-none touch-none
										{columnSizingInfo.isResizingColumn === header.column.id
										? 'bg-accent-foreground'
										: 'group-hover/header:bg-border'}"></div>
							{/if}
						</Table.Head>
					{/each}
				</Table.Row>
			{/each}
		</Table.Header>
		<Table.Body>
			{#each table.getRowModel().rows as row (row.id)}
				<Table.Row data-state={row.getIsSelected() && "selected"}>
					{#each row.getVisibleCells() as cell (cell.id)}
						<!-- It may be useful to precalculate the cell widths -->
						<!-- <Table.Cell style="width: calc(var(--col-{cell.column.id}-size) * 1px)"> -->
						<Table.Cell class="overflow-clip text-ellipsis" style="width: {cell.column.getSize()}px">
							<FlexRender content={cell.column.columnDef.cell} context={cell.getContext()} />
						</Table.Cell>
					{/each}
				</Table.Row>
			{:else}
				<Table.Row>
					<Table.Cell colspan={columns.length} class="h-24 text-center">No results.</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
	{#if debug}
		<Separator />
		<pre>{JSON.stringify(columnSizingInfo, null, 2)}</pre>
	{/if}
</div>

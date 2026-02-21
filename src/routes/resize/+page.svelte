<script lang="ts">
	import {
		type ColumnDef,
		type ColumnResizeDirection,
		//createSvelteTable,
		type ColumnResizeMode,
		type ColumnSizingInfoState,
		type ColumnSizingState,
		type ColumnSizingTableState,
		getCoreRowModel,
		getSortedRowModel,
		type SortingState,
	} from "@tanstack/table-core";
	import { createRawSnippet } from "svelte";
	import { createSvelteTable, FlexRender, renderSnippet } from "$lib/components/ui/data-table/index.js";

	type Person = {
		firstName: string;
		lastName: string;
		age: number;
		visits: number;
		status: string;
		progress: number;
	};

	const defaultData: Person[] = [
		{
			firstName: "tanner",
			lastName: "linsley",
			age: 24,
			visits: 100,
			status: "In Relationship",
			progress: 50,
		},
		{
			firstName: "tandy",
			lastName: "miller",
			age: 40,
			visits: 40,
			status: "Single",
			progress: 80,
		},
		{
			firstName: "joe",
			lastName: "dirte",
			age: 45,
			visits: 20,
			status: "Complicated",
			progress: 10,
		},
		{
			firstName: "joe",
			lastName: "dirte",
			age: 45,
			visits: 20,
			status: "Complicated",
			progress: 10,
		},
		{
			firstName: "joe",
			lastName: "dirte",
			age: 45,
			visits: 20,
			status: "Complicated",
			progress: 10,
		},
		{
			firstName: "joe",
			lastName: "dirte",
			age: 45,
			visits: 20,
			status: "Complicated",
			progress: 10,
		},
		{
			firstName: "joe",
			lastName: "dirte",
			age: 45,
			visits: 20,
			status: "Complicated",
			progress: 10,
		},
		{
			firstName: "joe",
			lastName: "dirte",
			age: 45,
			visits: 20,
			status: "Complicated",
			progress: 10,
		},
		{
			firstName: "joe",
			lastName: "dirte",
			age: 45,
			visits: 20,
			status: "Complicated",
			progress: 10,
		},
	];

	const defaultColumns: ColumnDef<Person>[] = [
		{
			header: "Name",
			footer: (props) => props.column.id,
			columns: [
				{
					accessorKey: "firstName",
					cell: (info) => info.getValue(),
					footer: (props) => props.column.id,
				},
				{
					accessorFn: (row) => row.lastName,
					id: "lastName",
					cell: (info) => info.getValue(),
					header: () => {
						const amountHeaderSnippet = createRawSnippet(() => ({
							render: () => `<span>Last Name</span>`,
						}));
						return renderSnippet(amountHeaderSnippet);
					},
					footer: (props) => props.column.id,
				},
			],
		},
		{
			header: "Info",
			footer: (props) => props.column.id,
			columns: [
				{
					accessorKey: "age",
					header: () => "Age",
					footer: (props) => props.column.id,
				},
				{
					header: "More Info",
					columns: [
						{
							accessorKey: "visits",
							header: () => {
								const amountHeaderSnippet = createRawSnippet(() => ({
									render: () => `<span>Visits</span>`,
								}));
								return renderSnippet(amountHeaderSnippet);
							},
							footer: (props) => props.column.id,
						},
						{
							accessorKey: "status",
							header: "Status",
							footer: (props) => props.column.id,
						},
						{
							accessorKey: "progress",
							header: "Profile Progress",
							footer: (props) => props.column.id,
						},
					],
				},
			],
		},
	];

	let data = $state(defaultData);
	let columns = $state(defaultColumns);

	let sortingState = $state<SortingState>([]);
	let columnSizing = $state<ColumnSizingState>({});

	const rerender = () => {};

	let columnResizeMode = $state<ColumnResizeMode>("onChange");

	const table = createSvelteTable({
		get data() {
			return data;
		},
		columns,
		get columnResizeMode() {
			return columnResizeMode;
		},
		columnResizeDirection: "ltr",
		enableColumnResizing: true,
		defaultColumn: {
			size: 200,
		},
		state: {
			get columnSizing() {
				return columnSizing;
			},
			get sorting() {
				return sortingState;
			},
		},
		getCoreRowModel: getCoreRowModel(),
		getSortedRowModel: getSortedRowModel(),
		//debugTable: true,
		//debugHeaders: true,
		//debugColumns: true,
		onSortingChange: (updater) => {
			if (typeof updater === "function") {
				sortingState = updater(sortingState);
			} else {
				sortingState = updater;
			}
		},
		onColumnSizingChange: (updater) => {
			if (typeof updater === "function") {
				columnSizing = updater(columnSizing);
			} else {
				columnSizing = updater;
			}
		},
	});
</script>

<button onclick={table.getColumn("status")?.getToggleSortingHandler()} class="bg-red-400">Test Table state</button>
<button onclick={() => sortingState = [{ id: "status", desc: true }]} class="bg-blue-300">Test Svelte state</button>
<button onclick={() => columnResizeMode = columnResizeMode == "onChange" ? "onEnd" : "onChange"} class="bg-blue-300">
	Test table property
</button>
<div class="p-2 block max-w-full overflow-x-scroll overflow-y-hidden">
	<table class="w-full">
		<!-- style="width: {table.getCenterTotalSize()}px"-->
		<thead>
			{#each table.getHeaderGroups() as headerGroup}
				<tr>
					{#each headerGroup.headers as header}
						<th colspan={header.colSpan} class="relative" style="width: {header.getSize()}px">
							{#if !header.isPlaceholder}
								<FlexRender content={header.column.columnDef.header} context={header.getContext()} />
							{/if}
							<div
								role="button"
								tabindex="-1"
								ondblclick={() => table.resetColumnSizing()}
								onmousedown={header.getResizeHandler()}
								ontouchstart={header.getResizeHandler()}
								class="resizer {header.column.getIsResizing()
                  ? 'isResizing'
                  : ''}"></div>
						</th>
					{/each}
				</tr>
			{/each}
		</thead>
		<tbody>
			{#each table.getRowModel().rows as row}
				<tr>
					{#each row.getVisibleCells() as cell}
						<td style="width: {cell.column.getSize()}px">
							<FlexRender content={cell.column.columnDef.cell} context={cell.getContext()} />
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
	<div class="h-4"></div>
	<button onclick={() => rerender()} class="border p-2">Rerender </button>
	<pre>
        {JSON.stringify(
      {
        columnSizing: table.getState().columnSizing,
        columnSizingInfo: table.getState().columnSizingInfo,
      },
      null,
      2,
    )}

    {JSON.stringify(
      {
        columnSizing: table.options,
      },
      null,
      2,
    )}
      </pre>
</div>

<style>
	.resizer {
		position: absolute;
		top: 0;
		right: 0;
		height: 100%;
		width: 5px;
		background: rgba(0, 0, 0, 0.5);
		cursor: col-resize;
		user-select: none;
		touch-action: none;
	}
	.resizer.isResizing {
		background: blue;
		opacity: 1;
	}

	@media (hover: hover) {
		.resizer {
			opacity: 0;
		}

		*:hover > .resizer {
			opacity: 1;
		}
	}
</style>

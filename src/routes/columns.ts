import type { ColumnDef } from "@tanstack/table-core";
import { type ComponentProps, createRawSnippet } from "svelte";
import { Checkbox } from "$lib/components/ui/checkbox/index.js";
import { renderComponent, renderSnippet } from "$lib/components/ui/data-table/index.js";
import DataTableEmailButton from "./DataTableEmailButton.svelte";

// This type is used to define the shape of our data.
// You can use a Zod schema here if you want.
export type Payment = {
	id: string;
	amount: number;
	status: "pending" | "processing" | "success" | "failed";
	email: string;
};

export const columns: ColumnDef<Payment>[] = [
	{
		id: "select",
		header: ({ table }) =>
			renderComponent(Checkbox, {
				checked: table.getIsAllPageRowsSelected(),
				indeterminate: table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected(),
				onCheckedChange: (value: boolean) => table.toggleAllPageRowsSelected(!!value),
				"aria-label": "Select all",
			}),
		cell: ({ row }) =>
			renderComponent<typeof Checkbox, ComponentProps<typeof Checkbox>>(Checkbox, {
				checked: row.getIsSelected(),
				onCheckedChange: (value: boolean) => {
					row.toggleSelected(!!value);
				},
				"aria-label": "Select row",
			}),
		enableSorting: false,
		enableResizing: false,
		enableHiding: false,
		size: 30,
		minSize: 0,
	},
	{
		accessorKey: "status",
		header: "Status",
	},
	{
		accessorKey: "email",
		header: ({ column }) =>
			renderComponent(DataTableEmailButton, {
				onclick: column.getToggleSortingHandler(),
			}),
		size: 200,
	},
	{
		accessorKey: "amount",
		header: () => {
			const amountHeaderSnippet = createRawSnippet(() => ({
				render: () => `<div class="text-end">Amount</div>`,
			}));
			return renderSnippet(amountHeaderSnippet);
		},
		cell: ({ row }) => {
			const formatter = new Intl.NumberFormat("en-US", {
				style: "currency",
				currency: "USD",
			});

			const amountCellSnippet = createRawSnippet<[{ amount: number }]>((getAmount) => {
				const { amount } = getAmount();
				const formatted = formatter.format(amount);
				return {
					render: () => `<div class="text-end font-medium">${formatted}</div>`,
				};
			});

			return renderSnippet(amountCellSnippet, {
				amount: row.original.amount,
			});
		},
	},
];

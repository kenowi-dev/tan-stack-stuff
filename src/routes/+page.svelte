<script lang="ts">
	import { faker, simpleFaker } from "@faker-js/faker";
	import { type SortingState, type Table } from "@tanstack/table-core";
	import { type ResourceReturn, resource } from "runed";
	import { useSearchParams } from "runed/kit";
	import { z } from "zod/v4-mini";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import PersistedDataTable from "$lib/components/PersistedDataTable2/PersistedDataTable.svelte";
	import Button from "$lib/components/ui/button/button.svelte";
	import * as Select from "$lib/components/ui/select";
	import { columns, type Payment } from "./columns";

	let table = $state<Table<Payment>>();

	let data: ResourceReturn<Payment[]> = resource(
		//page.url.searchParams,
		[() => table?.getState().pagination, () => table?.getState().sorting, () => table?.getState().columnFilters],
		async ([pb, sb, fb], [pa, sa, fa], { data, signal }) => {
			let result: Payment[] = [];
			for (let i = 0; i < (table?.getState().pagination.pageSize || 10); i++) {
				result.push({
					id: simpleFaker.string.alpha(),
					amount: simpleFaker.number.int(),
					status: simpleFaker.helpers.arrayElement(["pending", "processing", "success", "failed"]),
					email: faker.internet.email(),
				});
			}
			if (sb?.length && sb?.length > 0) {
				result = result.sort((a, b) => a.email.localeCompare(b.email));
				if (sb[0]?.desc) {
					result = result.reverse();
				}
			}
			if (signal.aborted) {
				return data;
			}
			return result;
		},
		{
			initialValue: [],
		},
	);
	let sorting: SortingState = $state([]);
	let prefix = $state("");
</script>

<Button onclick={() => prefix = "abc-"}>Set prefix</Button>
<Button onclick={() => sorting = [{id: "email", desc: true}]}>Set parent sort state</Button>
<Button onclick={table?.getColumn("email")?.getToggleSortingHandler()}>Sort by Email</Button>
<Button
	onclick={() => {
	goto('?sortBy=["email.asc"]')
}}>
	Goto Sort
</Button>
<Select.Root
	allowDeselect={false}
	type="single"
	value={`${table?.getState().pagination.pageSize}`}
	onValueChange={(value) => {
		table?.setPageSize(Number(value));
	}}>
	<Select.Trigger class="h-8 w-17.5">{String(table?.getState().pagination.pageSize)}</Select.Trigger>
	<Select.Content side="top">
		{#each [10, 20, 30, 40, 50] as pageSize (pageSize)}
			<Select.Item value={`${pageSize}`}>{pageSize}</Select.Item>
		{/each}
	</Select.Content>
</Select.Root>

<div class="h-screen bg-accent">
	<div class="p-5 overflow-scroll bg-background">
		<PersistedDataTable
			bind:table
			data={data.current || []}
			{columns}
			debug={false}
			manuallyControlled
			sorting={sorting} />
	</div>
</div>

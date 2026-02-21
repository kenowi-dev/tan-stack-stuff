import { z } from "zod/v4";
import { labels } from "./data";

// We're keeping a simple non-relational schema here.
// IRL, you will have a schema for your data models.
export const taskSchema = z.object({
	id: z.string(),
	title: z.string(),
	status: z.string(),
	label: z.enum(labels.map((l) => l.value)),
	priority: z.string(),
});

export type Task = z.output<typeof taskSchema>;

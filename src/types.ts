import { z } from 'zod';

export const JournalEntrySchema = z.object({
  project: z.string().optional().describe("The name of the project this entry relates to, e.g., TrackShift"),
  technologies: z.array(z.string()).describe("List of technologies, frameworks, or tools mentioned"),
  completed: z.string().describe("Summary of what was completed or done"),
  learned: z.string().describe("Summary of what was learned"),
  blocker: z.string().describe("Any problems, bugs, or blockers encountered"),
  nextAction: z.string().describe("Recommended next logical step or action to take"),
  skills: z.array(z.string()).describe("List of overarching skills practiced, e.g., Data Analysis, Python, Machine Learning"),
  portfolioAchievement: z.string().optional().describe("A potential portfolio-worthy achievement, if this entry represents a significant milestone")
});

export type JournalEntryExtraction = z.infer<typeof JournalEntrySchema>;

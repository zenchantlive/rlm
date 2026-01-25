import { z } from 'zod';

/**
 * Zod schemas for File System tools.
 * Using Zod ensures type-safety and provides documentation for the LLM.
 */

export const ListFilesSchema = z.object({
  path: z.string().optional().describe('The relative path to list files from. Defaults to root (".").'),
});

export type ListFilesArgs = z.infer<typeof ListFilesSchema>;

export const ReadFileSchema = z.object({
  path: z.string().describe('The relative path of the file to read.'),
});

export type ReadFileArgs = z.infer<typeof ReadFileSchema>;

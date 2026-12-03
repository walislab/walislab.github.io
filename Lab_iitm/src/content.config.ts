import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const research = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/research' }),
  schema: z.object({
    code: z.string(),
    title: z.string(),
    subtitle: z.string(),
    summary: z.string(),
    order: z.number(),
    status: z.string(),
    tags: z.array(z.string()),
    relatedModels: z.array(z.string()).default([]),
    figureCaption: z.string(),
    diagramType: z.enum(['filamentary', 'diffusive', '2d-fet']),
  }),
});

const models = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/models' }),
  schema: z.object({
    modelId: z.string(),
    title: z.string(),
    deviceType: z.string(),
    deviceClass: z.enum(['Filamentary RRAM', 'Diffusive Memristor', '2D Material']),
    simulator: z.array(z.enum(['Verilog-A', 'NGSPICE', 'Keysight ADS', 'Python'])),
    version: z.string(),
    license: z.string(),
    repoUrl: z.string(),
    researchArea: z.string(),
    summary: z.string(),
    featured: z.boolean().default(true),
    ivPreset: z.object({
      vSweep: z.number(),
      rRatio: z.number(),
      vSet: z.number(),
      vReset: z.number(),
      label: z.string(),
    }),
    parameters: z.array(
      z.object({
        symbol: z.string(),
        name: z.string(),
        defaultValue: z.string(),
        units: z.string(),
        description: z.string().optional(),
      })
    ),
    codeSnippets: z.array(
      z.object({
        language: z.string(),
        label: z.string(),
        filename: z.string(),
        code: z.string(),
      })
    ),
    bibtex: z.string(),
  }),
});

const resources = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/resources' }),
  schema: z.object({
    code: z.string(),
    title: z.string(),
    category: z.string(),
    updated: z.string(),
    summary: z.string(),
    order: z.number(),
  }),
});

const publications = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/publications' }),
  schema: z.object({
    title: z.string(),
    authors: z.array(z.string()),
    venue: z.string(),
    year: z.number(),
    type: z.enum(['Journal', 'Conference', 'Preprint', 'Workshop']),
    doi: z.string().optional(),
    codeUrl: z.string().optional(),
    researchArea: z.string().optional(),
    modelId: z.string().optional(),
    featured: z.boolean().default(false),
    bibtex: z.string(),
  }),
});

const people = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/people' }),
  schema: z.object({
    name: z.string(),
    role: z.enum(['Principal Investigator', 'PhD & Pre-Doc Researchers', 'Alumni']),
    title: z.string(),
    initials: z.string(),
    focus: z.array(z.string()),
    email: z.string().optional(),
    scholar: z.string().optional(),
    github: z.string().optional(),
    orcid: z.string().optional(),
    order: z.number(),
    bio: z.string(),
  }),
});

export const collections = {
  research,
  models,
  resources,
  publications,
  people,
};

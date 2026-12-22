import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import {mediaPath,blockSchema,timelineSchema} from './lib/content-schema';

const media = mediaPath;
const common = {
  title: z.string().min(1),
  seoTitle: z.string().optional(),
  description: z.string().min(1),
  historical: z.boolean().default(false),
  published: z.boolean().default(false),
  image: media.optional(),
  imageAlt: z.string().default(''),
  blocks: z.array(blockSchema).default([]),
  gallery: z.array(z.object({ image: media, alt: z.string().min(1) })).default([]),
};
export const collections = {
  dogs: defineCollection({
    loader: glob({ pattern: '*.md', base: './src/content/dogs' }),
    schema: z.object({
      ...common,
      order: z.number().int().default(0),
      meta: z.string().optional(),
      role: z.enum(['charakterkopf', 'deckruede']).default('charakterkopf'),
      studImage: media.optional(),
      studAvailable: z.boolean().default(false),
      angekoert: z.boolean().default(false),
      facts: z.array(z.object({ label: z.string().min(1), value: z.string().min(1) })).default([]),
      health: z.string().min(1).optional(),
      results: z.array(z.object({
        event: z.string().min(1),
        discipline: z.string().min(1),
        date: z.string().min(1),
        location: z.string().min(1),
        handler: z.string().min(1).optional(),
        a: z.number().int().min(0).max(100),
        b: z.number().int().min(0).max(100),
        c: z.number().int().min(0).max(100),
        total: z.number().int().min(0).max(300),
        grade: z.string().min(1),
        place: z.number().int().min(1),
        featured: z.boolean().default(false),
        image: media.optional(),
        imageAlt: z.string().optional(),
        images: z.array(z.object({ image: media, alt: z.string().min(1) })).optional(),
        postSlug: z.string().optional(),
      })).default([]),
    }),
  }),
  offspring: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/offspring' }), schema: z.object({ ...common, litter: z.enum(['shades-of', 'the-gods']), dog: z.string().optional() }) }),
  litters: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/litters' }), schema: z.object({ ...common, timeline: timelineSchema.default([]), period: z.string().min(1), mother: z.string().optional(), father: z.string().optional(), status: z.enum(['Geplant', 'Welpen geboren', 'Abgeschlossen']), order: z.number().int().default(0) }) }),
  posts: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/posts' }), schema: z.object({ ...common, date: z.coerce.date(), category: z.string().default('Einblicke') }) }),
  pages: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/pages' }), schema: z.object({ title: z.string(), description: z.string() }) }),
};

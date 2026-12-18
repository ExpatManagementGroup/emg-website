import { apiPlugin, storyblokInit } from '@storyblok/react/rsc';
import { draftMode } from 'next/headers';
import { notFound } from 'next/navigation';
import components from "../components/storyblokComponents";

const accessToken = process.env.NEXT_PUBLIC_STORYBLOK_PREVIEW_TOKEN || process.env.STORYBLOK_PREVIEW_TOKEN || process.env.STORYBLOK_API_TOKEN  || process.env.NEXT_PUBLIC_STORYBLOK_API_TOKEN;

export const getStoryblokApi = storyblokInit({
  accessToken: accessToken,
  apiOptions: {
    region: 'eu'
  },
  use: [apiPlugin],
  components: {...components}
});

// How long published Storyblok content is cached before it is revalidated.
// Draft (preview) content is never cached.
export const REVALIDATE_SECONDS = 300;

// Cache tags so the Storyblok publish webhook (src/app/api/revalidate/route.ts)
// can revalidate published content on demand, without waiting for the TTL.
// Every published fetch also carries STORYBLOK_TAG, which the webhook uses as
// a broad fallback when the payload does not identify the story.
export const STORYBLOK_TAG = 'storyblok';
export const GLOBAL_SETTINGS_TAG = 'storyblok:global-settings';

// Tag carried by the sitemap route's fetches. The publish webhook purges it
// on every hit, so new/removed pages appear in the sitemap within seconds
// instead of waiting for the TTL.
export const SITEMAP_TAG = 'storyblok:sitemap';

// Tag for a single story fetch (slug is the story's full_slug).
export function storyTag(slug: string) {
  return `storyblok:story:${slug.replace(/^\/+|\/+$/g, '')}`;
}

// Tag for list fetches of the stories inside a folder (e.g. "insights/").
export function listTag(folder: string) {
  return `storyblok:list:${folder.replace(/\/+$/g, '')}`;
}

// Tag for datasource_entries fetches (e.g. topics, countries).
export function datasourceTag(name: string) {
  return `storyblok:datasource:${name}`;
}

// Fetch options for Storyblok API calls:
// - draft content: never cached
// - published content: cached in the Next.js data cache, revalidated every
//   REVALIDATE_SECONDS or on demand through the given cache tags
export function storyblokFetchOptions(isDraft: boolean, tags: string[] = []) {
  return isDraft
    ? { cache: 'no-store' as const }
    : { next: { revalidate: REVALIDATE_SECONDS, tags: [STORYBLOK_TAG, ...tags] } };
}

// ---------------------------------------------------------------------------
// Typed fetch helpers
//
// Every Storyblok read in the app goes through these helpers, so draft mode,
// cache options, cache tags and error handling live in exactly one place.
// Pages should never call getStoryblokApi().get() directly.
//
// Error model (storyblok-js-client rejections):
// - HTTP errors reject with { message, status, response }; 429s are retried
//   internally by the client before it rejects
// - network/timeout failures reject with { message } (no status)
// ---------------------------------------------------------------------------

export type StoryblokResponse = {
  data: any;
  // Plain object at runtime (lowercased header names), despite the client
  // typing it as Headers.
  headers: any;
  perPage?: number;
  total?: number;
};

export type StoryblokList = {
  stories: any[];
  total: number;
  perPage: number;
};

// 'required' (default): failures throw to the route's error boundary.
// 'optional': failures log and return an empty result, so non-critical
// sections (job feeds, testimonials, search) degrade instead of 500ing.
type FetchPolicy = 'required' | 'optional';

type StoryFetchOptions = {
  draftFallback?: boolean;
  params?: Record<string, any>;
  tags?: string[];
};

type ListFetchOptions = {
  policy?: FetchPolicy;
  draftFallback?: boolean;
  tags?: string[];
};

type DatasourceFetchOptions = {
  perPage?: number;
  policy?: FetchPolicy;
  tags?: string[];
};

// The content version to fetch: an explicit params.version wins, otherwise
// draft mode decides. Callers that run outside a request context (build-time
// generateStaticParams, the sitemap) pin version: 'published' so draftMode()
// is never called there.
async function resolveVersion(params: Record<string, any>): Promise<'draft' | 'published'> {
  if (params.version) return params.version;
  return (await draftMode()).isEnabled ? 'draft' : 'published';
}

// Low-level GET: fills in the content version and the matching cache options.
async function sbGet(path: string, params: Record<string, any> = {}, tags: string[] = []): Promise<StoryblokResponse> {
  const version = await resolveVersion(params);
  return getStoryblokApi().get(path, { ...params, version }, storyblokFetchOptions(version === 'draft', tags));
}

// A 404 rejection means the story does not exist (or is not published) in the
// requested version.
function isNotFoundError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { status?: number }).status === 404;
}

function logFetchError(what: string, error: unknown) {
  console.error(`Storyblok fetch failed (${what}):`, error);
}

function toList(res: StoryblokResponse): StoryblokList {
  const stories = res.data?.stories ?? [];
  return {
    stories,
    total: (res.total ?? Number(res.headers?.total)) || stories.length,
    perPage: (res.perPage ?? Number(res.headers?.['per-page'])) || stories.length || 1,
  };
}

const EMPTY_LIST: StoryblokList = { stories: [], total: 0, perPage: 1 };

// Fetch a single story. A missing/unpublished story renders the 404 page;
// any other failure throws to the route's error boundary. With
// `draftFallback`, a failed published fetch is retried as uncached draft
// (for content that may legitimately exist only as a draft, e.g. global
// settings). Extra query params (e.g. resolve_relations) go in `params`.
export async function fetchStory(slug: string, options: StoryFetchOptions = {}): Promise<StoryblokResponse> {
  const { draftFallback = false, params = {}, tags = [] } = options;
  const allTags = [storyTag(slug), ...tags];
  const version = await resolveVersion(params);
  try {
    return await sbGet(`cdn/stories/${slug}`, { ...params, version }, allTags);
  } catch (error) {
    if (draftFallback && version === 'published') {
      console.warn(`Published story "${slug}" unavailable, falling back to draft:`, error);
      return sbGet(`cdn/stories/${slug}`, { ...params, version: 'draft' }, allTags);
    }
    if (isNotFoundError(error)) notFound();
    logFetchError(`story "${slug}"`, error);
    throw error;
  }
}

// Same as fetchStory, but a missing/unpublished story resolves to null
// instead of rendering the 404 page. For routes that show their own
// "unpublished" notice. Other failures still throw.
export async function fetchStoryOrNull(slug: string, options: StoryFetchOptions = {}): Promise<StoryblokResponse | null> {
  const { params = {}, tags = [] } = options;
  try {
    return await sbGet(`cdn/stories/${slug}`, params, [storyTag(slug), ...tags]);
  } catch (error) {
    if (isNotFoundError(error)) return null;
    logFetchError(`story "${slug}"`, error);
    throw error;
  }
}

// Fetch a list of stories, normalized to { stories, total, perPage } so call
// sites never touch response.data.stories or pagination headers directly.
// The list cache tag is derived from starts_with (first path segment), which
// is exactly what the publish webhook purges for the folder.
export async function fetchStoryList(params: Record<string, any>, options: ListFetchOptions = {}): Promise<StoryblokList> {
  const { policy = 'required', draftFallback = false, tags = [] } = options;
  const allTags = [...tags];
  if (typeof params.starts_with === 'string' && params.starts_with) {
    allTags.push(listTag(params.starts_with.replace(/\/+$/, '').split('/')[0]));
  }
  const version = await resolveVersion(params);
  const attempt = (v: 'draft' | 'published') =>
    sbGet('cdn/stories', { ...params, version: v }, allTags).then(toList);
  try {
    return await attempt(version);
  } catch (error) {
    if (draftFallback && version === 'published') {
      console.warn('Published story list unavailable, falling back to draft:', error);
      try {
        return await attempt('draft');
      } catch (draftError) {
        logFetchError('story list (draft fallback)', draftError);
        if (policy === 'optional') return EMPTY_LIST;
        throw draftError;
      }
    }
    logFetchError('story list', error);
    if (policy === 'optional') return EMPTY_LIST;
    throw error;
  }
}

// Fetch datasource entries (e.g. topics, countries), normalized to a plain
// array. Datasources are not versioned, so these are always cached like
// published content.
export async function fetchDatasource(name: string, options: DatasourceFetchOptions = {}): Promise<any[]> {
  const { perPage, policy = 'required', tags = [] } = options;
  const params: Record<string, any> = { datasource: name };
  if (perPage) params.per_page = perPage;
  try {
    const res = await getStoryblokApi().get(
      'cdn/datasource_entries',
      params,
      storyblokFetchOptions(false, [datasourceTag(name), ...tags])
    );
    return res.data?.datasource_entries ?? [];
  } catch (error) {
    logFetchError(`datasource "${name}"`, error);
    if (policy === 'optional') return [];
    throw error;
  }
}

// Fetch every insight (blog post), newest first. Pages that render blog
// sliders share this list; the slider itself limits how many it displays.
// Returns the raw response; use fetchStoryList for new list fetches.
export async function fetchBlogPosts(): Promise<StoryblokResponse> {
  return sbGet('cdn/stories', {
    starts_with: 'insights/',
    is_startpage: false,
    sort_by: 'content.date:desc',
    per_page: 100,
  }, [listTag('insights')]);
}

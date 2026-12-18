import { storyblokEditable } from "@storyblok/react";
import { fetchStoryOrNull, fetchDatasource, fetchBlogPosts } from "@/lib/storyblok";
import { StoryblokStory } from '@storyblok/react/rsc';
import styles from "../page.module.css";
import { draftMode } from 'next/headers';
import { Metadata, ResolvingMetadata } from 'next';
import { notFound } from 'next/navigation';

// This route renders per request so draft-only and preview-parameter pages
// work; published content it fetches is cached in the Next.js data cache.
export const dynamic = 'force-dynamic';

// Location stories are served at the root by this route without their
// folder prefix (mirrors LOCATION_SLUGS in src/app/sitemap.ts).
const LOCATION_SLUGS = ['netherlands', 'belgium', 'germany', 'luxembourg', 'global'];

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export async function generateStaticParams() {
  // Return empty array to allow all dynamic routes (including draft-only)
  // This prevents 404s for unpublished pages during live editing
  return []
}

export async function generateMetadata(props: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const params = await props.params;
  const searchParams = await props.searchParams;
  // read route params
  const id = params.slug

  // Preview requests enable draft mode here as well: generateMetadata runs
  // before the page component, so without this the metadata fetch would see
  // published-only content and title draft previews "Page Not Found".
  if ('_storyblok' in searchParams || '_storyblok_tk' in searchParams) {
    const draftModeObj = await draftMode();
    await draftModeObj.enable();
  }

  // Metadata is non-critical: on fetch errors fall back to defaults
  // instead of failing the whole route.
  const pagedata = await fetchSlugData(id).catch((error) => {
    console.error('Error fetching metadata, using defaults:', error);
    return null;
  });

  // Check if we got valid data
  if (!pagedata?.data?.story?.content) {
    return {
      title: 'Page Not Found',
      description: 'This page could not be found',
    };
  }

  const metadata = {
    title: pagedata.data.story.content.meta_title,
    description: pagedata.data.story.content.meta_description,
    ogimage: pagedata.data.story.content.og_image?.filename ? `${pagedata.data.story.content.og_image.filename}/m/1200x630/smart/filters:format(jpg)` : '',
    meta_nofollow: pagedata.data.story.content.meta_nofollow,
  }

  // optionally access and extend (rather than replace) parent metadata
  const previousImages = (await parent).openGraph?.images || []
  const openGraphImages = [...previousImages]

  if (metadata.ogimage) {
    const ogimg = { url: metadata.ogimage, width: 1200, height: 630 }
    openGraphImages.splice(0, openGraphImages.length, ogimg)
  }

  const metaObj: any = {
    title: metadata.title || (await parent).title,
    description: metadata.description || (await parent).description,
    openGraph: {
      images: openGraphImages,
    },
  };
  if (metadata.meta_nofollow === true) {
    metaObj.robots = 'noindex, nofollow';
  }
  return metaObj;
}

export default async function Slug(props: { params: Promise<{ slug: string }>, searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const thisSlug = params.slug;

  // Check for Storyblok preview parameters to enable draft mode
  const hasStoryblokParams = '_storyblok' in searchParams || '_storyblok_tk' in searchParams;

  if (hasStoryblokParams) {
    // Enable draft mode for this request
    const draftModeObj = await draftMode();
    await draftModeObj.enable();
  }

  const [slugData, blogPosts, topics] = await Promise.all([
    fetchSlugData(params.slug),
    fetchBlogPosts(),
    fetchDatasource('topics')
  ]);

  // Check if the story exists and has valid content
  if (!slugData || !slugData.data?.story?.content) {
    return notFound();
  }

  const story = {
    ...slugData.data.story,
    content: {
      ...slugData.data.story.content,
      blogPosts: blogPosts.data.stories,
      topics: topics,
    }
  };

  return (
    <>
    <main className={`${styles.main} ${thisSlug}`} {...storyblokEditable}>
      <StoryblokStory story={story} />
    </main>
    </>
  );
}

// Fetches the story for this route, mapping root-level location slugs to
// their locations/ folder. In draft mode the draft version is tried first
// with a fallback to published (visual editor preview); otherwise only the
// published version is fetched. Returns null when the story exists in
// neither version; other errors throw.
async function fetchSlugData(slug: string) {
  const storyPath = LOCATION_SLUGS.includes(slug) ? `locations/${slug}` : slug;
  const { isEnabled } = await draftMode();

  if (isEnabled) {
    const draft = await fetchStoryOrNull(storyPath, { params: { version: 'draft' } });
    if (draft) return draft;
  }

  return fetchStoryOrNull(storyPath, { params: { version: 'published' } });
}

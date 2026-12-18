import { fetchStory, fetchStoryList, fetchDatasource, fetchBlogPosts } from "@/lib/storyblok";
import { StoryblokStory } from '@storyblok/react/rsc';
import styles from "./page.module.css";
import { Metadata, ResolvingMetadata } from 'next'

// Published pages are cached (ISR) and revalidated periodically;
// draft mode still renders dynamically for the visual editor.
export const revalidate = 300;

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export async function generateMetadata(
  props: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const params = await props.params;

  // fetch data
  const pagedata = await fetchStory('home', { params: { resolve_relations: 'blogPosts.posts' } })
  const metadata = {
    title: pagedata.data.story.content.meta_title,
    description: pagedata.data.story.content.meta_description,
    ogimage: pagedata.data.story.content.og_image?.filename ? `${pagedata.data.story.content.og_image.filename}/m/1200x630/smart/filters:format(jpg)` : '',
  }

  // optionally access and extend (rather than replace) parent metadata
  const previousImages = (await parent).openGraph?.images || []
  const openGraphImages = [...previousImages]

  if (metadata.ogimage) {
    const ogimg = { url: metadata.ogimage, width: 1200, height: 630 }
    openGraphImages.splice(0, openGraphImages.length, ogimg)
  }

  return {
    title: metadata.title || (await parent).title,
    description: metadata.description || (await parent).description,
    openGraph: {
      images: openGraphImages,
    },
  }
}

export default async function Home() {
  const homeData = await fetchStory('home', { params: { resolve_relations: 'blogPosts.posts' } });
  const blogPosts = await fetchBlogPosts();
  // These lists were always published-only; keep that explicit.
  const talentTestimonials = await fetchStoryList({
    "starts_with": "testimonials-clients/",
    "per_page": 5,
    "version": "published"
  });
  const clientCaseStories = await fetchStoryList({
    "starts_with": "our-clients/",
    "is_startpage": false,
    "version": "published"
  });
  const topics = await fetchDatasource('topics');
  homeData.data.story = {
    ...homeData.data.story,
    content: {
      ...homeData.data.story.content,
      blogPosts: blogPosts.data.stories,
      talentTestimonials: talentTestimonials.stories,
      clientCaseStories: clientCaseStories.stories,
      topics: topics
    }
  }
  return (
    <>
    <main className={`${styles.main} home`}>
      {/* { JSON.stringify(homeData) } */}
      <StoryblokStory story={homeData.data.story} />
    </main>
    </>
  );
}

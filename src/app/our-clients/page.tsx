import { fetchStory, fetchStoryList } from "@/lib/storyblok";
import { StoryblokStory } from "@storyblok/react/rsc";
import { storyblokEditable } from "@storyblok/react";
import styles from "../page.module.css";
import { Metadata, ResolvingMetadata } from 'next'

// Revalidate the published page periodically; draft mode still renders dynamically.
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
  const pagedata = await fetchStory('our-clients')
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

export default async function Slug(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;

  const [slugData, clientCaseStories, talentData] = await Promise.all([
    fetchStory('our-clients'),
    fetchStoryList({
      "starts_with": "our-clients/",
      "is_startpage": false,
    }),
    fetchStoryList({
      "starts_with": "testimonials-clients/",
      "per_page": 5,
    })
  ]);

  slugData.data.story = {
    ...slugData.data.story,
    content: {
      ...slugData.data.story.content,
      clientCaseStories: clientCaseStories.stories,
      talentTestimonials: talentData.stories
    }
  }
  return (
    <>
    <main className={`${styles.main} our_clients`} {...storyblokEditable}>
      <StoryblokStory story={slugData.data.story} />
    </main>
    </>
  );
}

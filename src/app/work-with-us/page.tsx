import { storyblokEditable } from "@storyblok/react";
import { StoryblokStory } from "@storyblok/react/rsc";
import { fetchStory, fetchStoryList, fetchDatasource, fetchBlogPosts } from "@/lib/storyblok";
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
  const pagedata = await fetchStory('work-with-us')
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

export default async function OurPeople() {
  const [ourPeopleData, countries, jobs, testimonials, blogPosts, topics] = await Promise.all([
    fetchStory('work-with-us'),
    fetchDatasource('countries', { perPage: 1000 }),
    fetchStoryList(
      { starts_with: 'work-with-us/', content_type: 'job' },
      // A failing jobs list should not take down the whole page; the feed
      // renders its "no openings" message instead.
      { policy: 'optional' }
    ),
    fetchStoryList(
      { starts_with: 'testimonials-employees/', content_type: 'testimonial_employee' },
      // These testimonials may exist only as drafts; fall back to draft and
      // degrade to an empty list rather than failing the page.
      { policy: 'optional', draftFallback: true }
    ),
    fetchBlogPosts(),
    fetchDatasource('topics')
  ]);
  ourPeopleData.data.story = {
    ...ourPeopleData.data.story,
    content: {
      ...ourPeopleData.data.story.content,
      jobs: jobs.stories,
      countries: countries,
      testimonials: testimonials.stories,
      blogPosts: blogPosts.data.stories,
      topics: topics
    }
  }
  return (
    <>
    <main className={`${styles.main} work_with_us`} {...storyblokEditable}>
      <StoryblokStory story={ourPeopleData.data.story} />
    </main>
    </>
  );
}

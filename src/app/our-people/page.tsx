import { fetchStory, fetchStoryList, fetchDatasource } from "@/lib/storyblok";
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
  const pagedata = await fetchStory('our-people')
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
  const [ourPeopleData, countries, employees] = await Promise.all([
    fetchStory('our-people'),
    fetchDatasource('countries', { perPage: 1000 }),
    fetchStoryList({
      "starts_with": "our-people/",
      "content_type": "employee",
      "per_page": 100,
    })
  ]);
  ourPeopleData.data.story = {
    ...ourPeopleData.data.story,
    content: {
      ...ourPeopleData.data.story.content,
      employees: employees.stories,
      countries: countries,
    }
  }
  return (
    <>
    <main className={`${styles.main} home`} {...storyblokEditable}>
      <StoryblokStory story={ourPeopleData.data.story} />
    </main>
    </>
  );
}

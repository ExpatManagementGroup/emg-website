import { fetchStory, fetchStoryList } from "@/lib/storyblok";
import { StoryblokStory } from "@storyblok/react/rsc";
import { storyblokEditable } from "@storyblok/react";
import styles from "../../page.module.css";
import { Metadata, ResolvingMetadata } from 'next'

// Revalidate published pages periodically so new/updated stories appear
// without a redeploy; draft mode still renders dynamically.
export const revalidate = 300;

export async function generateStaticParams() {
  // Build-time: pin the published version so draftMode() is never called here.
  const { stories } = await fetchStoryList({
    "starts_with": "our-clients/",
    "is_startpage": false,
    "version": "published"
  })

  return stories.map((post: any) => ({
    slug: post.slug,
  }))
}

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export async function generateMetadata(props: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const params = await props.params;
  // read route params
  const id = params.slug

  // fetch data
  const pagedata = await fetchStory(`our-clients/${id}`)
  const metadata = {
    title: pagedata.data.story.content.seo_title,
    description: pagedata.data.story.content.seo_description,
    ogimage: pagedata.data.story.content.seo_image?.filename ? `${pagedata.data.story.content.seo_image.filename}/m/1200x630/smart/filters:format(jpg)` : '',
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

  const page = await fetchStory(`our-clients/${params.slug}`);
  const testimonials = await fetchStoryList({
    "starts_with": "testimonials-clients/",
    "per_page": 5,
  });
  page.data.story = {
    ...page.data.story,
    content: {
      ...page.data.story.content,
      allTestimonials: testimonials.stories
    }
  }
  return (
    <>
    <main className={styles.main} {...storyblokEditable}>
      <StoryblokStory story={page.data.story} />
    </main>
    </>
  );
}

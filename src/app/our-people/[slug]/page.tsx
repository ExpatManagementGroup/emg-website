import { fetchStoryList, fetchStoryOrNull } from "@/lib/storyblok";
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
    "starts_with": "our-people/",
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
  const pagedata = await fetchStoryOrNull(`our-people/${id}`)
  if (!pagedata) {
    return {
      title: 'Page not found',
      description: 'This post is unpublished or it was deleted.',
    }
  }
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

  const employee = await fetchStoryOrNull(`our-people/${params.slug}`);
  return (
    <>
    <main className={styles.main} {...storyblokEditable}>
      { employee &&
        <StoryblokStory story={employee.data.story} />
      }
      { !employee &&
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          width: '100vw',
          textAlign: 'center'

        }}>
          <h2 style={{ marginBottom: '1rem' }}>This post is unpublished or it was deleted.</h2>
          <p>Try viewing it in <strong>Draft Mode</strong> maybe? If you publish it it will start showing up in live.</p>
        </div>
      }
    </main>
    </>
  );
}

import { fetchStoryList, fetchDatasource } from "@/lib/storyblok";
import { storyblokEditable} from "@storyblok/react";
import styles from "../../page.module.css";
import PostCard from "@/components/PostCard";
import Events from "@/components/Events";
import Pagination from "@/components/blog/Pagination";
import { notFound } from "next/navigation";

export default async function Archive(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const archivepage = Number(params.slug.slice(5));
  if (isNaN(archivepage) || !archivepage) {
    notFound();
  }
  // This route is published-only (no draft mode), as before.
  const { stories, total, perPage } = await fetchStoryList({
    'starts_with': 'insights/',
    'is_startpage': false,
    'version': 'published',
    'sort_by': 'content.date:desc',
    'per_page': 17,
    'page': archivepage
  });

  if (!stories.length) {
    notFound();
  }

  const allTopicsOnce = [...new Set(stories.map((story: any) => story.content.topic))];
  const featuredStory = stories[0];
  const eventsData = await fetchStoryList({
    'starts_with': 'events/',
    'is_startpage': false,
    'version': 'published',
  });
  const events = eventsData.stories;
  const allTopics = await fetchDatasource('topics');
  const totalAmountOfPages = Math.ceil(total / perPage);
  const totalPages = Array.from({ length: totalAmountOfPages }, (_, i) => i + 1);
  const nextPage = totalAmountOfPages > archivepage ? archivepage + 1 : null;
  const prevPage = archivepage > 1 ? archivepage - 1 : null;

  return (
    <main className={styles.blogroll} {...storyblokEditable}>
      <h1 className={styles.archive_header}>Older Posts</h1>
      <div key={featuredStory.id} className={styles.blogroll_hero}>
        <PostCard
          featured_image_url={featuredStory.content.featured_image?.filename}
          featured_image_alt={featuredStory.content.featured_image?.alt}
          title={featuredStory.content.title}
          country={featuredStory.content.country}
          topicSlug={featuredStory.content.topic}
          topicName={allTopics.find((entry: any) => entry.value === featuredStory.content.topic)?.name}
          date={featuredStory.content.date}
          slug={featuredStory.slug}
          isFeature={true}
          description={featuredStory.content.description}
          reading_time={featuredStory.content.reading_time}
        />
        { events && events.length > 0 && (
          <div className={styles.blogroll_hero_events}>
            <Events data={events} />
          </div>
        )}
      </div>
      <div className={styles.post_list}>
        { stories.map((story: any, index: number) => {
          if (index !== 0) {
            return (
              <PostCard
                key={story.id}
                featured_image_url={story.content.featured_image.filename}
                featured_image_alt={story.content.featured_image.alt}
                title={story.content.title}
                country={story.content.country}
                topicSlug={story.content.topic}
                topicName={allTopics.find((entry: any) => entry.value === story.content.topic)?.name}
                date={story.content.date}
                slug={story.slug}
                reading_time={story.content.reading_time}
              />
            )
          }
        })}
      </div>
      <Pagination pages={totalPages} prevPage={prevPage} nextPage={nextPage} />
    </main>
  );
}

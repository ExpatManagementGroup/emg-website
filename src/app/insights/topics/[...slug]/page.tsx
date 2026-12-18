import { fetchStoryList, fetchDatasource } from "@/lib/storyblok";
import { storyblokEditable } from "@storyblok/react";
import styles from "./page.module.css";
import PostCard from "@/components/PostCard";
import Events from "@/components/Events";
import { notFound } from "next/navigation";

export async function generateStaticParams() {
  const topics = await fetchDatasource('topics');
  return topics.map((entry: any) => ({
    params: {
      slug: entry.value,
    },
  }));
}


export default async function TopicsPosts(props: { params: Promise<{ slug: string }> }) {
  const { stories } = await fetchStoryList({
    'starts_with': 'insights/',
    'is_startpage': false,
  });
  const slug = (await props.params).slug[0];

  const filteredStories = stories.filter((story: any) => story.content.topic === slug);

  const featuredStory = filteredStories[0];

  if (!featuredStory) {
    notFound();
  }

  const eventsData = await fetchStoryList({
    'starts_with': 'events/',
    'is_startpage': false,
  });
  const events = eventsData.stories;

  const allTopics = await fetchDatasource('topics');

  return (
    <>
    <main className={styles.blogroll} {...storyblokEditable}>

      <div className={styles.topics}>
        <h1>{allTopics.find((entry: any) => entry.value === slug)?.name}</h1>
      </div>
      { featuredStory &&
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
          />
          { events && events.length > 0 && (
            <div className={styles.blogroll_hero_events}>
              <Events data={events} />
            </div>
          )}
        </div>
      }
      <div className={styles.post_list}>
        { filteredStories.map((story: any, index: number) => {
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
              />
          )
          }
        })}
      </div>


       {/* <pre style={{ 'paddingTop': '100px' }}>{JSON.stringify(filteredStories, null, 2)}</pre> */}
    </main>
    </>
  );
}

import { storyblokEditable } from "@storyblok/react";
import { StoryblokServerComponent } from "@storyblok/react/rsc";
 
const Page = ({ blok }: { blok: any }) => (
  <div className="blocks" {...storyblokEditable(blok)}>
    { blok.body?.map((nestedBlok: any) => {
      // Pass a new object with the injected fields instead of mutating
      // nestedBlok: StoryblokStory has already serialized the story prop for
      // the client, so mutations to these shared objects never reach client
      // components (React flight reuses the first serialization).
      if (nestedBlok.component === "blog_slider") {
        return <StoryblokServerComponent blok={{ ...nestedBlok, blogPosts: blok.blogPosts, alltopics: blok.topics }} key={nestedBlok._uid} />
      }
      else if (nestedBlok.component === "home_testimonials") {
        return <StoryblokServerComponent blok={{ ...nestedBlok, talentTestimonials: blok.talentTestimonials, clientCaseStories: blok.clientCaseStories }} key={nestedBlok._uid} />
      }
      else if (nestedBlok.component === "home_client_logos") {
        return <StoryblokServerComponent blok={{ ...nestedBlok, clientCaseStories: blok.clientCaseStories }} key={nestedBlok._uid} />
      }
      else if (nestedBlok.component === "our_clients_feed") {
        return <StoryblokServerComponent blok={{ ...nestedBlok, clientCaseStories: blok.clientCaseStories }} key={nestedBlok._uid} />
      }
      else if (nestedBlok.component === "our_people_list") {
        return <StoryblokServerComponent blok={{ ...nestedBlok, employees: blok.employees, countries: blok.countries }} key={nestedBlok._uid} />
      }
      else if (nestedBlok.component === "work_with_us_jobfeed") {
        return <StoryblokServerComponent blok={{ ...nestedBlok, jobs: blok.jobs, countries: blok.countries }} key={nestedBlok._uid} />
      }
      else if (nestedBlok.component === "work_with_us_testimonials") {
        return <StoryblokServerComponent blok={{ ...nestedBlok, testimonials: blok.testimonials }} key={nestedBlok._uid} />
      }
      else { 
        return <StoryblokServerComponent blok={nestedBlok} key={nestedBlok._uid} /> 
      }
    })} 
    {/* <pre>{JSON.stringify(blok.blogPosts, null, 1)}</pre> */}
  </div>
);
 
export default Page;
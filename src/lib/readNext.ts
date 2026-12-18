// Picks the posts shown in the "Read next" section of a blog post.
// Posts are matched by topic and country, falling back step by step to
// broader matches until `count` unique posts (excluding the current one)
// are found.

type AnyStory = {
  full_slug?: string
  slug?: string
  content?: {
    topic?: string
    country?: string
    date?: string
    [key: string]: any
  }
  [key: string]: any
}

export function selectReadNextPosts(allPosts: AnyStory[], currentPost: AnyStory, count = 2): AnyStory[] {
  const currentSlug = currentPost?.full_slug
  const currentTopic = currentPost?.content?.topic
  const currentCountry = currentPost?.content?.country

  const byDateDesc = (a: AnyStory, b: AnyStory) =>
    (new Date(b.content?.date || 0).getTime() || 0) - (new Date(a.content?.date || 0).getTime() || 0)

  const candidates = [...(allPosts || [])]
    .filter((post) => post?.full_slug !== currentSlug)
    .sort(byDateDesc)

  // A post only matches when the current post actually has that field.
  const sameTopic = (post: AnyStory) => !!currentTopic && post?.content?.topic === currentTopic
  const sameCountry = (post: AnyStory) => !!currentCountry && post?.content?.country === currentCountry

  const selected: AnyStory[] = []
  const isSelected = (post: AnyStory) => selected.includes(post)

  const add = (post: AnyStory) => {
    if (selected.length < count && !isSelected(post)) selected.push(post)
  }

  // Add the latest matching posts until `count` is reached.
  const fillFrom = (matches: (post: AnyStory) => boolean) => {
    for (const post of candidates) {
      if (selected.length >= count) return
      if (!isSelected(post) && matches(post)) add(post)
    }
  }

  // Add at most one latest matching post.
  const fillOne = (matches: (post: AnyStory) => boolean) => {
    if (selected.length >= count) return
    const post = candidates.find((candidate) => !isSelected(candidate) && matches(candidate))
    if (post) add(post)
  }

  // 1. Latest posts sharing both topic and country.
  fillFrom((post) => sameTopic(post) && sameCountry(post))

  // 2. One latest topic match, then one latest country match.
  fillOne(sameTopic)
  fillOne(sameCountry)

  // 3. Latest posts sharing either topic or country.
  fillFrom((post) => sameTopic(post) || sameCountry(post))

  // 4. Latest posts overall.
  fillFrom(() => true)

  return selected
}

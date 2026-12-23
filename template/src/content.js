import site from 'virtual:portfolio-content'

export const {i18n,profile,projects,publications,posts}=site
export const works=[...projects,...publications]
export const featured={
  projects:site.selected.projects.map(id=>works.find(p=>p.id===id)),
  blogs:site.selected.blogs.map(id=>posts.find(p=>p.id===id))
}

// Keep the original indices for posts previously saved in this browser.
export const topics=['research','notes','life'].map(k=>i18n.ui['topics.'+k])
export function topicIndex(category) {
  const existing=topics.findIndex(pair=>pair.includes(category[0]))
  if(existing!==-1)return existing
  return topics.push(category)-1
}
for(const post of posts) post.topic=topicIndex(post.category)

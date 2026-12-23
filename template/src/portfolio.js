import {createElement, Maximize2, Plus, Minus, ArrowRight, ArrowUpRight, ArrowLeft, ArrowUp, Languages, Sun, Moon, Monitor, Menu, X,
  Pause, Play, Mail, GraduationCap, Layers, Feather, Search, PenLine,
  Download, BookOpen, Trash2} from 'lucide'
import MarkdownIt from 'markdown-it'
import {i18n, profile, projects, publications, topics, posts, works, featured, topicIndex} from './content.js'
import {createLandscape, isLandscape} from './landscape.js'

const $ = s => document.querySelector(s)
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon = (node, size=20) => createElement(node, {width:size,height:size,'stroke-width':1.8,'aria-hidden':true}).outerHTML
const button = (cmd, glyph, name, css='icon', size=20) =>
  `<button class="${css}" data-action="${cmd}" title="${name}" aria-label="${name}">${icon(glyph,size)}</button>`
const read = (key, def) => {
  try {return JSON.parse(localStorage.getItem('yun-'+key)) ?? def} catch {return def}
}
function save(key,value) {
  try {localStorage.setItem('yun-'+key,JSON.stringify(value)); return true}
  catch {toast(t('common.storage')); return false}
}
const {languages,fallback,ui}=i18n
const requested=new URLSearchParams(location.search).get('lang')
const savedLanguage=read('lang',fallback)
let lang=languages.indexOf([requested,savedLanguage,fallback].find(code=>languages.includes(code)))
const loc=value=>value[lang]??value[0]
const message=key=>loc(ui[key])
const t=key=>esc(message(key))
const locale=()=>languages[lang]==='zh'?'zh-CN':languages[lang]
const languageName=code=>new Intl.DisplayNames([code],{type:'language'}).of(code)
function languageButton(){
  if(languages.length===1)return ''
  const next=languages[(lang+1)%languages.length]
  return button('language',Languages,t('nav.language')+' · '+esc(languageName(next)))
}
const md=new MarkdownIt({html:false})
const label = value => esc(loc(value))
const href = (section,p) => '#'+section+'/'+encodeURIComponent(p.id)
const paragraphs = text => text.split(/\n\s*\n/).map(s=>`<p>${esc(s)}</p>`).join('')
const markdown = p => p.markdown ? loc(p.markdown) : p.body.map(loc).join('\n\n')
const date = iso => new Date(iso+'T12:00:00').toLocaleDateString(locale(),{year:'numeric',month:'short',day:'numeric'})
const list = () => [...localPosts,...posts]
let localPosts = profile.blogEnabled ? read('posts',[]) : []
for(const p of localPosts) if(p.category) p.topic=topicIndex(p.category)
let section, slug, topic=-1, query='', timer
const modal = $('#modal')
function toast(text) {
  clearTimeout(timer)
  $('#toast').textContent=text
  $('#toast').classList.add('visible')
  timer=setTimeout(()=>$('#toast').classList.remove('visible'),2400)
}
function openModal(title,html,kind='') {
  modal.className=kind
  modal.innerHTML = `<div class="modal-head"><h2 id="modalTitle">${title}</h2>${button('close',X,t('common.close'))}</div>${html}`
  if (!modal.open) modal.showModal()
}
modal.addEventListener('click', e => {
  if(e.target!==modal) return
  const bounds=modal.getBoundingClientRect()
  if(e.clientX<bounds.left || e.clientX>bounds.right || e.clientY<bounds.top || e.clientY>bounds.bottom) modal.close()
})

// Appearance and motion
const systemDark=matchMedia('(prefers-color-scheme: dark)')
const themes=[['light',Sun,ui['theme.light']],['dark',Moon,ui['theme.dark']],['auto',Monitor,ui['theme.auto']]]
let mode=read('theme',profile.theme)
if(!themes.some(([id])=>id===mode)) mode=profile.theme
const look={color:profile.accent,bg:profile.background,rain:profile.rain,
  get dark(){return mode==='auto'?systemDark.matches:mode==='dark'}}
systemDark.addEventListener('change',()=>{if(mode==='auto') applyLook()})
let expanded=false
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let paused=motion.matches, scene, staticScene=false, heroVisible=true
const backgrounds = {canal:ui['cover.canal'],towpath:ui['cover.towpath'],hills:ui['cover.hills'],sea:ui['cover.sea'],lilac:ui['cover.lilac']}
function syncPlayback() {
  const active=section==='home' && isLandscape(look.bg)
  scene?.pause(paused || !active || !heroVisible)
  const buttons=$('.playback')
  const previous=document.activeElement?.dataset.action
  buttons.innerHTML=active ? (
    (staticScene?'':button('play',paused?Play:Pause,paused?t('scene.play'):t('scene.pause'),'glass',17))+
    (expanded?'':button('expand',Maximize2,t('scene.explore'),'glass',17))
  ) : ''
  buttons.hidden=!active
  if(previous) buttons.querySelector('[data-action="'+previous+'"]')?.focus({preventScroll:true})
}
function applyLook() {
  document.documentElement.dataset.theme=look.dark?'dark':'light'
  document.documentElement.style.setProperty('--primary',profile.primary)
  document.documentElement.style.setProperty('--secondary',look.color)
  // Keep pale custom colours usable for small links on the light surface.
  const rgb=look.color.slice(1).match(/../g).map(v=>parseInt(v,16))
  const lightness=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722
  const amount=look.dark?47:Math.min(84, Math.round(8400 / Math.max(lightness,1)))
  document.documentElement.style.setProperty('--strength',amount+'%')
  $('#wallpaper').className='art '+look.bg
  $('#wallpaper').style.backgroundImage=profile.wallpaper ? 'url('+profile.wallpaper+')':''
  $('#scenery').hidden=!isLandscape(look.bg)
  $('#wallpaper').hidden=isLandscape(look.bg)
  if(isLandscape(look.bg)) {
    if(!scene) {
      scene=createLandscape($('#scenery'),$('#poster'),paused,look.rain,look.dark)
      staticScene=scene.static
    }
    scene.select(look.bg)
  }
  scene?.theme(look.dark)
  scene?.rain(look.rain)
  syncPlayback()
}
function explore(open) {
  if(expanded===open || !scene) return
  expanded=open
  const hero=$('#hero'), controls=$('.viewer')
  document.documentElement.classList.toggle('viewing',open)
  for (const selector of ['#header','#content','footer','.intro']) $(selector).inert=open
  if(open){
    const name=loc(backgrounds[look.bg])
    hero.setAttribute('role','dialog')
    hero.setAttribute('aria-modal','true')
    hero.setAttribute('aria-label',name)
    controls.innerHTML=`<div class="scene-label">${esc(name)}</div>
      ${button('collapse',X,t('scene.exit'),'glass close-view',22)}
      <div class="zoom-bar">
      ${button('out',Minus,t('scene.out'))}
      <button data-action="reset-view" data-zoom title="${t('scene.reset')}">100%</button>
      ${button('in',Plus,t('scene.in'))}
      </div><span class="view-tip">${matchMedia('(pointer: coarse)').matches?t('scene.touch'):t('scene.mouse')}</span>`
  } else {
    for (const attr of ['role','aria-modal','aria-label']) hero.removeAttribute(attr)
    controls.replaceChildren()
  }
  scene.view.enable(open)
  syncPlayback()
  $(open?'.close-view':'[data-action="expand"]')?.focus({preventScroll:true})
}
new IntersectionObserver(([entry])=>{
  heroVisible=entry.isIntersecting
  syncPlayback()
}).observe($('#hero'))
motion.addEventListener('change',e=>{paused=e.matches;syncPlayback()})
function header() {
  const nav=[['home',t('nav.home')],['work',projects.length?t('nav.projects'):t('nav.publications')]]
  if(profile.blogEnabled) nav.push(['blog',t('nav.blog')])
  $('#header').innerHTML=`<div class="wrap navbar">${button('menu',Menu,t('nav.menu'),'menu icon')}
    <nav id="nav">${nav.map(([id,title])=>`<a href="#${id}" ${section===id?'aria-current="page"':''}>${title}</a>`).join('')}</nav>
    <div class="tools">
      <div class="theme-options" role="group" aria-label="${t('nav.theme')}">
        ${themes.map(([id,glyph,name])=>`<button data-action="theme" data-mode="${id}" aria-pressed="${mode===id}" title="${label(name)}" aria-label="${label(name)}">${icon(glyph,17)}</button>`).join('')}
      </div>
      ${languageButton()}
    </div></div>`
}
const brandPaths={
  github:'M12 .3a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.27c-3.34.73-4.04-1.41-4.04-1.41-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.62-5.49 5.92.43.38.82 1.11.82 2.24v3.32c0 .32.22.69.83.57A12 12 0 0 0 12 .3Z',
  linkedin:'M2 2h20v20H2z M5 9h3v10H5z M6.5 4a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6 M10 9h2.9v1.4c.6-1 1.6-1.7 3.1-1.7 3 0 3.6 2 3.6 4.7V19h-3v-5c0-1.2 0-2.6-1.7-2.6s-1.9 1.3-1.9 2.6v5h-3z',
  x:'M2 2h6.2l5.2 7 6.1-7h2.1l-7.2 8.3L23 22h-6.2l-5.7-7.7L4.4 22H2.2l7.9-9L2 2Zm3.2 1.6 12.4 16.8h2.2L7.4 3.6Z'
}
function socialLinks(){
  const links=[]
  if(profile.scholar)links.push(`<a class="contact" href="${esc(profile.scholar)}">${icon(GraduationCap,21)}Google Scholar${icon(ArrowUpRight,16)}</a>`)
  for(const [key,name] of [['github','GitHub'],['linkedin','LinkedIn'],['x','X'],['email',t('home.email')]]){
    if(!profile[key])continue
    const email=key==='email'
    const url=email?'mailto:'+profile.email:profile[key]
    const mark=email?icon(Mail,21):`<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><path d="${brandPaths[key]}"/></svg>`
    links.push(`<a class="round" href="${esc(url)}" title="${name}" aria-label="${name}">${mark}</a>`)
  }
  return links.length?`<div class="social">${links.join('')}</div>`:''
}
function intro() {
  const portrait=profile.photoLayout==='portrait'
  const photo=profile.photo?`<img class="profile-photo" src="${esc(profile.photo)}" alt="">`:''
  $('.intro').innerHTML=`<div>
    ${portrait&&photo?`<div class="portrait-frame" style="--photo-zoom:${profile.photoZoom}">${photo}</div>`:''}
    <h1>${portrait?'':photo}${label(profile.name)}</h1>
    ${loc(profile.institute)?`<div class="affiliation">${label(profile.institute)}</div>`:''}
    <p>${label(profile.bio)}</p>
    ${socialLinks()}</div>`
  $('.profile-photo')?.addEventListener('error',event=>{
    (event.target.closest('.portrait-frame')||event.target).remove()
  },{once:true})
}
const art = cover=>{
  if(['towpath','fiber','hills','arch','sea','canal','lilac'].includes(cover))return `<span class="art ${cover}" aria-hidden="true"></span>`
  return `<img class="art" alt="" src="${esc(cover)}">`
}
function projectCard(p) {
  const lead=loc(p.summary).split(/\n\s*\n/)[0]
  return `<a class="project" href="${href('work',p)}"><div class="picture">${art(p.cover)}</div>
    <div class="project-copy"><h3>${label(p.title)}${icon(ArrowUpRight,21)}</h3>
    ${lead?`<p>${esc(lead)}</p>`:''}</div></a>`
}
function postInfo(p) {
  const source=p.sources?.[lang]
  const badge=source&&source!==languages[lang] ? '<b></b><span lang="'+source+'">'+esc(languageName(source))+'</span>' : ''
  return `${p.date?`<time>${date(p.date)}</time><b></b>`:''}${label(topics[p.topic])}${badge}`
}
function postCard(p) {
  return `<a class="post" href="${href('blog',p)}"><div class="picture">${art(p.cover)}</div>
    <div><div class="meta">${postInfo(p)}</div>
    <h3>${label(p.title)}</h3></div>${icon(ArrowUpRight,19)}</a>`
}
function heading(symbol,title,href) {
  return `<div class="section-heading"><h2>${icon(symbol,25)}${title}</h2><a class="link" href="#${href}">${t('home.viewAll')}${icon(ArrowRight,16)}</a></div>`
}
function experienceList() {
  return `<ol class="experience">${profile.experience.map(item=>`
    <li><div class="meta">${esc(item.period)}</div><h3>${label(item.organization)}</h3>
      <p>${label(item.role)}</p>${loc(item.advisor)?`<p>${t('home.advisor')}${label(item.advisor)}${t('home.advisorSuffix')}</p>`:''}</li>`).join('')}</ol>`
}
const tagLink=tag=> '#work/publications'+(tag?'/'+encodeURIComponent(tag):'')
function paperTags(p) {
  return p.tags.length?`<div class="paper-tags">${p.tags.map(tag=>`<a href="${tagLink(tag)}">${esc(tag)}</a>`).join('')}</div>`:''
}
$('#content').addEventListener('error',event=>{
  if(event.target.matches('.paper-preview > button.picture > img'))event.target.parentElement.remove()
},true)
function paperImage(p){
  if(!p.thumbnail)return ''
  return `<button type="button" class="picture" data-action="paper-image" data-id="${esc(p.id)}"
    aria-haspopup="dialog" title="${t('work.enlarge')}" aria-label="${t('work.enlarge')} · ${esc(p.title)}">
    <img src="${esc(p.thumbnail)}" alt="" loading="lazy">
    ${p.illustration?`<span>${t('work.illustration')}</span>`:''}
    ${icon(Maximize2,15)}</button>`
}
function showPaperImage(p){
  openModal(esc(p.title),`<div class="figure-scroll">
    <button type="button" data-action="figure-zoom" aria-label="${t('scene.in')}" aria-pressed="false">
      <img src="${esc(p.thumbnail)}" alt="${esc(p.figure||p.title)}">
    </button></div>`,'paper-viewer')
}
function selectedPaper(p,compact=true) {
  const url=esc(p.link||href('work',p))
  const authors=p.authors.split(', ').map(name=>profile.name.includes(name)?`<strong>${esc(name)}</strong>`:esc(name)).join(', ')
  const venue=compact&&p.shortVenue
    ? [p.shortVenue,p.year].filter(Boolean).join(' ')
    : [p.venue,p.venue.includes(p.year)?'':p.year].filter(Boolean).join(' · ')
  return `<div class="paper-preview">
    <div><div class="meta">${esc(venue)}</div>
    <h3><a href="${url}">${esc(p.title)} ${icon(ArrowUpRight,15)}</a></h3>
    ${compact?'':`<p class="byline">${authors}</p>${paperTags(p)}`}
    </div>
    ${paperImage(p)}
  </div>`
}
function publicationList(){
  const tags=[...new Set(publications.flatMap(p=>p.tags))].sort()
  const visible=paperTag?publications.filter(p=>p.tags.includes(paperTag)):publications
  const choices=tags.length?`<div class="paper-tags tag-picker">${['',...tags].map(tag=>`<a href="${tagLink(tag)}" aria-current="${paperTag===tag}">${tag?esc(tag):t('common.all')} · ${tag?publications.filter(p=>p.tags.includes(tag)).length:publications.length}</a>`).join('')}</div>`:''
  return choices+`<div class="pub-list">${visible.map(p=>selectedPaper(p,false)).join('')||t('work.noPapers')}</div>`
}
function home() {
  const papersOnly=featured.projects.every(item=>item.paper)
  return `<div class="columns">
    ${featured.projects.length?`<section>${papersOnly?heading(BookOpen,t('home.selected'),'work/publications'):heading(Layers,t('home.featured'),'work')}${featured.projects.map(item=>item.paper?selectedPaper(item):projectCard(item)).join('')}</section>`:''}
    ${profile.experience.length?`<section><div class="section-heading"><h2>${icon(GraduationCap,25)}${t('home.experience')}</h2></div>${experienceList()}</section>`:''}
    ${featured.blogs.length?`<section>${heading(Feather,t('home.posts'),'blog')}<div class="post-list">${featured.blogs.map(postCard).join('')}</div></section>`:''}
  </div>`
}
function workLink(p) {
  return p.link?`<a class="link" href="${esc(p.link)}">${p.paper?t('work.record'):t('work.open')}${icon(ArrowUpRight,18)}</a>`:''
}
let paperTag=''
function work() {
  if(slug==='publications'||!slug) {
    if (!projects.length) return `<div class="page-top"><h1>${t('nav.publications')}</h1></div>${publicationList()}`
    const pubs=!!slug
    return `<div class="page-top"><h1>${t('work.title')}</h1></div>
      <div class="filters"><a href="#work" aria-current="${!pubs}">${t('work.projects')}</a><a href="#work/publications" aria-current="${pubs}">${t('nav.publications')}</a></div>
      ${pubs?publicationList()
       :`<div class="grid">${projects.map(projectCard).join('')||t('work.empty')}</div>`}`
  }
  const item=works.find(p=>p.id===slug)
  return item?article(item):missing()
}
function blog() {
  if(slug) {
    const post=list().find(p=>p.id===slug)
    return post?article(post):missing()
  }
  return `<div class="blog"><div class="page-top"><h1>${t('nav.blog')}</h1><button data-action="write" class="primary">${icon(PenLine,17)}${t('blog.write')}</button></div>
    <div class="toolbar"><div class="filters">${[ui['common.all'],...topics].map((name,i)=>`<button data-action="topic" data-topic="${i-1}" aria-pressed="${topic===i-1}">${label(name)}</button>`).join('')}</div>
      <label class="search">${icon(Search,18)}<input type="search" aria-label="${t('blog.search')}" placeholder="${t('blog.placeholder')}" value="${esc(query)}"></label></div>
    <div class="post-list" id="results"></div></div>`
}
function results() {
  const filtered=list().filter(p=>(topic<0||topic===p.topic)&&
    [p.title,...(p.markdown??p.body)].flat().join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  $('#results').innerHTML=filtered.map(postCard).join('')||`<div class="empty">${t('blog.empty')} <button class="link" data-action="clear">${t('blog.clear')}</button></div>`
}
document.addEventListener('input',e=>{if(e.target.type==='search'){query=e.target.value;results()}})
function back() {
  if(section==='work' && works.find(item=>item.id===slug)?.paper) return `<a href="#work/publications" class="link back">${icon(ArrowLeft,17)}${t('work.allPapers')}</a>`
  return `<a href="#${section}" class="link back">${icon(ArrowLeft,17)}${section==='work'?t('work.projects'):t('blog.all')}</a>`
}
const missing=()=>`<div class="page-top">${back()}</div><p>${t('common.missing')}</p>`
function article(p) {
  const isPost=section==='blog'
  const title=p.paper?esc(p.title):label(p.title)
  const body=isPost?`<div class="markdown" lang="${p.sources?.[lang]||locale()}">${md.render(markdown(p))}</div>`
    :p.paper?workLink(p):paragraphs(loc(p.summary))+workLink(p)
  const next=isPost && list().length>1?list()[(list().indexOf(p)+1)%list().length]:null
  const meta=isPost?postInfo(p):[p.year,p.venue,p.authors].filter(Boolean).map(esc).join('<b></b>')
  return `<article>
    <div class="page-top">${back()}${p.local?`<div>${button('export',Download,t('blog.download'))}${button('edit',PenLine,t('blog.edit'))}${button('delete',Trash2,t('blog.delete'))}</div>`:''}</div>
    ${meta?`<div class="meta">${meta}</div>`:''}
    <h1>${p.paper&&p.link?`<a href="${esc(p.link)}">${title}</a>`:title}</h1>
    ${p.paper?paperTags(p):`<div class="picture">${art(p.cover)}</div>`}
    ${body}
    ${next?`<a class="next" href="${href('blog',next)}">${t('blog.next')}${icon(ArrowRight,17)}${label(next.title)}</a>`:''}</article>`
}
function render() {
  document.documentElement.lang=locale()
  document.title=loc(profile.name)+' — '+message({home:'nav.home',work:'work.title',blog:'nav.blog'}[section])
  header()
  $('.menu').setAttribute('aria-controls','nav')
  $('#hero').hidden=section!=='home'
  intro()
  $('#content').innerHTML=section==='home'?home():section==='work'?work():blog()
  if($('#results')) results()
  $('footer').innerHTML=`<span>© 2026 ${label(profile.name)}</span><button data-action="top" class="link">${t('common.top')}${icon(ArrowUp,16)}</button>`
  syncPlayback()
}
function route() {
  explore(false)
  modal.close()
  const parts=location.hash.slice(1).split('/')
  section=(parts[0]==='work' || (profile.blogEnabled && parts[0]==='blog'))?parts[0]:'home'
  try {slug=decodeURIComponent(parts[1]||'')} catch {slug=parts[1]}
  try {paperTag=slug==='publications'?decodeURIComponent(parts[2]||''):''} catch {paperTag=''}
  if(section!=='blog'){topic=-1;query=''}
  render()
  window.scrollTo(0,0)
}

function editor(post) {
  openModal(post?t('editor.edit'):t('editor.new'),`<form id="editor">
    <label>${t('editor.title')}<input name="title" maxlength="140" required value="${post?esc(loc(post.title)):''}"></label>
    <div class="fields"><label>${t('editor.category')}<select name="topic">${topics.map((label,i)=>`<option value="${i}" ${post?.topic===i?'selected':''}>${esc(loc(label))}</option>`).join('')}</select></label>
    <label>${t('editor.cover')}<select name="cover">${Object.entries({...backgrounds,arch:ui['cover.arch'],fiber:ui['cover.fiber']}).map(([key,label])=>`<option value="${key}" ${post?.cover===key?'selected':''}>${esc(loc(label))}</option>`).join('')}</select></label></div>
    <label>${t('editor.body')}<textarea name="body" required rows="8" maxlength="100000">${post?esc(markdown(post)):''}</textarea></label>
    <small>${t('editor.notice')}</small>
    <div class="modal-bottom"><button type="button" class="link" data-action="close">${t('editor.cancel')}</button><button class="primary">${t('editor.save')}</button></div>
    <output></output></form>`,'editor')
  $('#editor').onsubmit=e=>{
    e.preventDefault()
    const data = new FormData(e.target)
    const title=data.get('title').trim(), body=data.get('body').trim()
    if(!title || !body) {$('#editor output').textContent=t('editor.required');return}
    const item={local:true,id:post?.id||'local-'+Date.now(),date:post?.date||new Date().toLocaleDateString('sv-SE'),
      title:languages.map(()=>title),topic:Number(data.get('topic')),category:topics[Number(data.get('topic'))],cover:data.get('cover'),markdown:languages.map(()=>body)}
    const updated=post?localPosts.map(p=>p.id===post.id?item:p):[item,...localPosts]
    if(!save('posts',updated)) {$('#editor output').textContent=t('editor.error');return}
    localPosts=updated; query='';topic=-1
    modal.close()
    if(post) render()
    else location.hash='blog/'+item.id
  }
}
function downloadPost(p) {
  const meta={title:loc(p.title),date:p.date,category:loc(topics[p.topic]),cover:p.cover}
  const front=Object.entries(meta).map(([key,value])=>key+': '+JSON.stringify(value)).join('\n')
  const url=URL.createObjectURL(new Blob(['---\n'+front+'\n---\n\n'+markdown(p)+'\n'],{type:'text/markdown'}))
  const anchor=document.createElement('a')
  anchor.href=url
  anchor.download=p.id.replace(/^local-/,'post-')+'.md'
  anchor.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-action]')
  if(!target?.classList.contains('menu')) { $('#nav').classList.remove('open'); $('.menu').ariaExpanded='false' }
  if(!target) return
  const current=localPosts.find(p=>p.id===slug)
  switch(target.dataset.action) {
    case 'menu': target.ariaExpanded=String($('#nav').classList.toggle('open'));break
    case 'theme':
      mode=target.dataset.mode
      save('theme',mode)
      for(const item of document.querySelectorAll('[data-mode]')) item.setAttribute('aria-pressed',String(item.dataset.mode===mode))
      applyLook()
      break
    case 'language': {
      lang=(lang+1)%languages.length
      save('lang',languages[lang])
      const url=new URL(location.href)
      url.searchParams.set('lang',languages[lang])
      history.replaceState(null,'',url)
      render()
      break
    }
    case 'close': modal.close();break
    case 'paper-image': showPaperImage(publications.find(p=>p.id===target.dataset.id));break
    case 'figure-zoom': {
      const box=target.getBoundingClientRect()
      const x=e.detail?(e.clientX-box.left)/box.width:.5
      const y=e.detail?(e.clientY-box.top)/box.height:.5
      const zoom=target.ariaPressed!=='true'
      target.ariaPressed=String(zoom)
      const frame=target.parentElement
      frame.scrollTo(x*target.offsetWidth-frame.clientWidth/2,y*target.offsetHeight-frame.clientHeight/2)
      break
    }
    case 'expand': explore(true);break
    case 'collapse': explore(false);break
    case 'in': scene.view.zoom(1.25);break
    case 'out': scene.view.zoom(.8);break
    case 'reset-view': scene.view.reset();break
    case 'play': paused=!paused;syncPlayback();break
    case 'top':window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'});break
    case 'topic':
      topic=Number(target.dataset.topic)
      document.querySelectorAll('[data-topic]').forEach(btn=>btn.ariaPressed=String(btn===target))
      results();break
    case 'clear':query='';topic=-1;render();break
    case 'write':editor();break
    case 'export':if(current)downloadPost(current);break
    case 'edit':if(current)editor(current);break
    case 'delete':
      if(current && confirm(t('blog.confirm'))){
        const updated=localPosts.filter(p=>p!==current)
        if(save('posts',updated)){localPosts=updated;location.hash='blog'}
      }
      break
  }
})
window.addEventListener('hashchange',route)
window.addEventListener('keydown',e=>{if(e.key==='Escape'){explore(false);$('#nav').classList.remove('open');$('.menu').ariaExpanded='false'}})
route()
applyLook()

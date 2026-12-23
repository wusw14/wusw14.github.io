import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {readSite,localImage} from './content.mjs'

function setup(t) {
  const root=mkdtempSync(join(tmpdir(),'portfolio-test-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const write=(name,source)=>writeFileSync(join(root,name),source)
  for(const directory of ['about','work','journal']) mkdirSync(join(root,directory))
  write('config.yaml','index: about\nprojects: work\nblogs: journal')
  write('about/personal.yaml','name: 小林')
  return {root,write}
}

test('custom folders, optional papers, minimal single-language content', t=>{
  const {root,write}=setup(t)
  assert.deepEqual(readSite(root).selected,{projects:[],blogs:[]})
  write('work/one.yml','title: One')
  write('journal/你好.md','# Hello\n\n**World**')
  const data=readSite(root)
  assert.deepEqual(data.profile.name,['小林','小林'])
  assert.deepEqual(data.selected,{projects:['one'],blogs:['你好']})
  assert.deepEqual(data.posts[0].title,['Hello','Hello'])
  assert.equal(data.posts[0].markdown[0],'**World**')
  assert.equal(data.publications.length,0)
})

test('selection follows filenames, independent of date and file order',t=>{
  const {root,write}=setup(t)
  mkdirSync(join(root,'work/papers'))
  write('work/papers/a.yaml','title: Paper')
  write('work/a.yaml','title: Project')
  write('journal/a.md','---\ndate: 2026-05-05\n---\n# First\n\nNote\n\n<!-- zh -->\n\n# 第一篇\n\n笔记')
  write('journal/b.md','newer draft')
  write('about/personal.yaml','name: Alice\nselected:\n  projects: [papers/a.yaml, a.yaml]\n  blogs: [b.md, gone.md, a.md]')
  const warnings=[]
  const data=readSite(root,message=>warnings.push(message))
  assert.deepEqual(data.selected,{projects:['papers/a','a'],blogs:['b','a']})
  assert.deepEqual(data.posts[0].title,['First','第一篇'])
  assert.equal(data.posts[1].title[0],'b')
  assert.match(warnings[0],/gone.md/)
})

test('invalid inputs identify the file or field',t=>{
  const {root,write}=setup(t)
  write('work/a.yaml','year: 2025')
  assert.throws(()=>readSite(root),/a.yaml.*title/)
  write('work/a.yaml','title: testing\nlink: javascript:alert(0)')
  assert.throws(()=>readSite(root),/a.yaml.*链接/)
  write('work/a.yaml','title: testing')
  write('journal/test.md','---\ndate: 2026-02-29\n---\nExample')
  assert.throws(()=>readSite(root),/test.md.*date/)
})

test('the homepage selects one scene with a backwards compatible default',t=>{
  const {root,write}=setup(t)
  assert.equal(readSite(root).profile.background,'canal')
  write('about/personal.yaml','name: Alice\nbackground: towpath')
  assert.equal(readSite(root).profile.background,'towpath')
  write('about/personal.yaml','name: Alice\nbackground: [towpath, canal]')
  assert.throws(()=>readSite(root),/background/)
})

test('profile photo is optional and paper tags and thumbnails are read from YAML',t=>{
  const {root,write}=setup(t)
  assert.equal(readSite(root).profile.photo,'')
  assert.equal(readSite(root).profile.photoLayout,'avatar')
  assert.equal(readSite(root).profile.photoZoom,1)
  write('about/personal.yaml','name: Alice\nphoto: ./images/portrait.jpg\nphotoLayout: portrait\nphotoZoom: 1.5')
  mkdirSync(join(root,'work/papers'))
  write('work/papers/a.yaml','title: Test\ntags: [AI, SQL, AI]\nthumbnail: ./images/fig.png\nfigure: Fig. 1(a)\nfigureSource: https://example.org/paper.pdf#page=2\nvenue: PVLDB 17(3), 292–304\nshortVenue: PVLDB')
  const site=readSite(root)
  assert.equal(site.profile.photo,'./images/portrait.jpg')
  assert.equal(site.profile.photoLayout,'portrait')
  assert.equal(site.profile.photoZoom,1.5)
  assert.deepEqual(site.publications[0].tags,['AI','SQL'])
  assert.equal(site.publications[0].thumbnail,'./images/fig.png')
  assert.equal(site.publications[0].figure,'Fig. 1(a)')
  assert.ok(!('figureSource' in site.publications[0]))
  assert.equal(site.publications[0].illustration,false)
  assert.equal(site.publications[0].venue,'PVLDB 17(3), 292–304')
  assert.equal(site.publications[0].shortVenue,'PVLDB')
  write('work/papers/a.yaml','title: Test\ntags: SQL')
  assert.throws(()=>readSite(root),/tags/)
})

test('omitting the blog folder turns off posts and featured blog entries',t=>{
  const {root,write}=setup(t)
  write('journal/file.md','# Note')
  assert.equal(readSite(root).profile.blogEnabled,true)
  write('about/personal.yaml','name: Alice\nselected:\n  blogs: [file.md]')
  for (const extra of ['', '\nblogs:', '\nblogs: ""']) {
    write('config.yaml','index: about\nprojects: work'+extra)
    const data=readSite(root)
    assert.equal(data.profile.blogEnabled,false)
    assert.deepEqual(data.posts,[])
    assert.deepEqual(data.selected.blogs,[])
  }
})

test('images follow configured folders, including nested papers', t=>{
  const {root,write}=setup(t)
  mkdirSync(join(root,'work/papers'))
  write('about/personal.yaml','name: 林\nphoto: ./photo.jpg')
  write('about/photo.jpg','portrait')
  write('work/papers/test.yaml','title: Paper\nthumbnail: ./figure.svg')
  write('work/figure.svg','figure')
  write('journal/post.md','---\ncover: ./cover.webp\n---\n# Post')
  write('journal/cover.webp','blog')
  const {profile,publications,posts}=readSite(root,assert.fail,()=>{},localImage)
  assert.equal(profile.photo,'data:image/jpeg;base64,'+Buffer.from('portrait').toString('base64'))
  assert.equal(publications[0].thumbnail,'data:image/svg+xml;base64,'+Buffer.from('figure').toString('base64'))
  assert.equal(posts[0].cover,'data:image/webp;base64,'+Buffer.from('blog').toString('base64'))
  assert.throws(()=>localImage('./../work/figure.svg',join(root,'about')),/当前内容目录/)
})

test('site appearance overrides legacy settings and validates values',t=>{
  const {root,write}=setup(t)
  const configure=value=>write('config.yaml','index: about\nprojects: work\nappearance: '+value)
  write('about/personal.yaml','name: Lin\nbackground: canal')
  configure('{theme: dark, accent: "#336699", background: towpath, rain: false}')
  const {theme,accent,background,rain}=readSite(root).profile
  assert.deepEqual([theme,accent,background,rain],['dark','#336699','towpath',false])
  configure('{background: ./wall.png}')
  write('about/wall.png','custom')
  assert.match(readSite(root,assert.fail,()=>{},localImage).profile.wallpaper,/^data:image\/png/)
  for(const invalid of ['theme: dusk','accent: red','rain: 0']){
    configure('{'+invalid+'}')
    assert.throws(()=>readSite(root),new RegExp(invalid.split(':')[0]))
  }
})

test('language order, profile IDs and project translation fallback',t=>{
  const {root,write}=setup(t)
  write('config.yaml','index: about\nprojects: work\ni18n: {default: en, languages: [zh, en, ja]}')
  write('about/personal.yaml','experience: [{id: two, period: "2024"}, {id: one, period: "2020"}]')
  write('about/en.yaml','name: Lin\nexperience:\n  one: {organization: A, role: Student}\n  two: {organization: B, role: Researcher}')
  write('about/zh.yaml','name: 林\nexperience:\n  two: {role: 研究员}')
  for(const dir of ['en','zh'])mkdirSync(join(root,'work',dir))
  write('work/x.yaml','title: Project\nyear: 2025')
  write('work/en/x.yaml','summary: Description')
  write('work/zh/x.yaml','title: 项目\nyear: 1999')
  const {profile,projects,i18n}=readSite(root)
  assert.deepEqual(profile.name,['林','Lin','Lin'])
  assert.deepEqual(profile.experience[0].role,['研究员','Researcher','Researcher'])
  assert.deepEqual(profile.experience[1].organization,['A','A','A'])
  assert.deepEqual(projects[0].title,['项目','Project','Project'])
  assert.deepEqual(projects[0].summary,['Description','Description','Description'])
  assert.equal(projects[0].year,'2025')
  assert.deepEqual(i18n.ui['nav.home'],['主页','Home','Home'])
})

test('papers require one title and ignore summaries and translation files',t=>{
  const {root,write}=setup(t)
  for(const dir of ['papers','en/papers','zh/papers'])mkdirSync(join(root,'work',dir),{recursive:true})
  write('work/papers/x.yaml','title: Paper\nyear: 2025\nsummary: Old abstract')
  write('work/en/papers/x.yaml','invalid: [')
  write('work/zh/papers/x.yaml','title: 论文\nyear: 1999')
  const {publications,i18n}=readSite(root)
  assert.equal(publications[0].title,'Paper')
  assert.equal(publications[0].year,'2025')
  assert.ok(!('summary' in publications[0]))
  assert.ok(!('work.summary' in i18n.ui))
  for(const source of ['year: 2025','title: [Paper, 论文]','title: " "']){
    write('work/papers/x.yaml',source)
    assert.throws(()=>readSite(root),/x.yaml.*title/)
  }
})

test('same blog filename across languages is one post and fallback records its language', t=>{
  const {root,write}=setup(t)
  for(const lang of ['en','zh'])mkdirSync(join(root,'journal',lang))
  write('journal/en/test.md','# Hello\n\nText')
  write('journal/zh/test.md','# 你好\n\n正文')
  write('journal/zh/only.md','# 文章\n\n中文')
  const {posts}=readSite(root)
  assert.equal(posts.length,2)
  assert.deepEqual(posts.find(p=>p.id==='test').markdown,['Text','正文'])
  assert.deepEqual(posts.find(p=>p.id==='only').sources,['zh','zh'])
  write('config.yaml','index: about\nprojects: work\nblogs: journal\ni18n: {languages: [zh]}')
  assert.deepEqual(readSite(root).i18n.languages,['zh'])
  write('config.yaml','index: about\nprojects: work\ni18n: {default: en, languages: [zh]}')
  assert.throws(()=>readSite(root),/i18n.default/)
})

test('optional institute hides empty or untranslated affiliations',t=>{
  const {root,write}=setup(t)
  const institutes=()=>readSite(root).profile.institute
  assert.deepEqual(institutes(),['',''])
  write('about/en.yaml','institute: University')
  assert.deepEqual(institutes(),['University',''])
  write('about/zh.yaml','institute: 示例大学')
  assert.deepEqual(institutes(),['University','示例大学'])
  write('about/personal.yaml','name: Lin\ninstitute: Shared')
  write('about/zh.yaml','institute: "   "')
  write('about/en.yaml','institute:')
  assert.deepEqual(institutes(),['',''])
})

test('profile social links are optional and use validated URLs',t=>{
  const {root,write}=setup(t)
  const fields=['github','linkedin','x','email']
  const values=()=>{const {profile}=readSite(root);return fields.map(k=>profile[k])}
  assert.deepEqual(values(),['','','',''])
  const links=['https://github.com/demo','https://www.linkedin.com/in/demo','https://x.com/demo','demo@example.org']
  write('about/personal.yaml','name: Lin\n'+fields.map((k,i)=>k+': '+links[i]).join('\n'))
  assert.deepEqual(values(),links)
  write('about/personal.yaml','name: Lin\ngithub: demo')
  assert.equal(readSite(root).profile.github,'https://github.com/demo')
  write('about/personal.yaml','name: Lin\nx: javascript:alert(0)')
  assert.throws(values,/链接/)
})

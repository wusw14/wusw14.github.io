import { existsSync, realpathSync, readdirSync, readFileSync } from 'node:fs'
import { basename, extname, join, resolve, sep } from 'node:path'
import {fileURLToPath} from 'node:url'
import { parse } from 'yaml'

function check(ok, file, message) {
  if (!ok) throw new Error(file + ': ' + message)
}
function yaml(file, source = readFileSync(file,'utf8')) {
  let result
  try { result = parse(source) }
  catch (error) { throw new Error(file + ': ' + error.message) }
  check(result && typeof result === 'object' && !Array.isArray(result), file, '需要 YAML 键值对')
  return result
}
function files(dir, pattern) {
  return readdirSync(dir, {withFileTypes:true})
    .filter(entry=>entry.isFile() && !entry.name.startsWith('.') && pattern.test(entry.name))
    .map(entry=>entry.name).sort()
}
const localeDir=fileURLToPath(new URL('../locales',import.meta.url))
function optional(file) {
  return existsSync(file)?yaml(file):{}
}
function localization(config,file,watch) {
  check(config==null || (typeof config==='object'&&!Array.isArray(config)),file,'i18n 应为键值对')
  const languages=config?.languages??['en','zh']
  check(Array.isArray(languages)&&languages.length>0&&new Set(languages).size===languages.length&&
    languages.every(l=>typeof l==='string'&&/^[a-z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(l)),file,'i18n.languages 需要不重复的语言代码')
  for(const l of languages) check(Intl.DateTimeFormat.supportedLocalesOf(l).length,file,'不支持的语言 '+l)
  const fallback=config?.default??languages[0]
  check(languages.includes(fallback),file,'i18n.default 必须包含在 languages 中')
  watch(localeDir)
  const messages={}
  function flatten(obj,prefix,out){
    for(const [k,v] of Object.entries(obj)){
      const key=prefix+k
      if(v && typeof v==='object') flatten(v,key+'.',out)
      else { check(typeof v==='string',localeDir,key+' 应为文本'); out[key]=v }
    }
  }
  for(const l of new Set(['en',...languages])){
    messages[l]={}
    flatten(optional(join(localeDir,l+'.yaml')),'',messages[l])
  }
  check(Object.keys(messages.en).length,localeDir,'缺少 en.yaml 界面词典')
  const ui=Object.fromEntries(Object.keys(messages.en).map(key=>[key,languages.map(l=>
    messages[l][key]??messages[fallback][key]??messages.en[key])]))
  return {languages,fallback,ui}
}

function link(value,file) {
  if (!value) return ''
  check(typeof value==='string' && /^(?:https?:\/\/|\.\/|\/[^/])/i.test(value.trim()) && !/[\s\\]/.test(value),
    file,'链接应以 https://、http://、./ 或 / 开头')
  return value
}

const imageTypes = new Map(Object.entries({
  '.jpg':'jpeg', '.jpeg':'jpeg', '.png':'png', '.svg':'svg+xml',
  '.gif':'gif', '.webp':'webp', '.avif':'avif'
}))

// Embed only explicitly referenced images from the active content directories.
export function localImage(value, dir, watch, warn) {
  if (typeof value !== 'string' || !value.startsWith('./')) return value
  const file=resolve(dir,value)
  const type=imageTypes.get(extname(file).toLowerCase())
  check(type && file.startsWith(dir+sep),file,'请使用当前内容目录内的图片')
  watch(file)
  if (!existsSync(file)) {
    warn(file+' 图片不存在，已跳过')
    return ''
  }
  check(realpathSync(file).startsWith(realpathSync(dir)+sep),file,'图片不能指向内容目录之外')
  return 'data:image/'+type+';base64,'+readFileSync(file).toString('base64')
}

export function readSite(root, warn=console.warn, watch=()=>{}, image=value=>value) {
  const configFile=resolve(root,'config.yaml')
  watch(configFile)
  const paths=yaml(configFile)
  const i18n=localization(paths.i18n,configFile,watch)
  const {languages,fallback,ui}=i18n
  const base=languages.indexOf(fallback)
  // Preserve legacy bilingual fields, even if the configured language order changes.
  function legacy(value,l){
    return Array.isArray(value)?value[l==='zh'?1:0]??value[0]:value
  }
  function localized(common,translations,file){
    return (key,required=false)=>languages.map((l,i)=>{
      const value=translations[i]?.[key] || translations[base]?.[key] || legacy(common[key],l) || ''
      check(typeof value==='string'&&(!required||value.trim()),file,key+' 需要文本 ('+l+')')
      return value
    })
  }
  function folder(key) {
    check(typeof paths[key]==='string' && paths[key].trim(),configFile,'缺少目录 '+key)
    const dir=resolve(root,paths[key])
    watch(dir)
    return dir
  }
  const index=folder('index'), work=folder('projects'), blogs=paths.blogs?folder('blogs'):null
  const papers=join(work,'papers')
  const personal=join(index,'personal.yaml')
  const data=yaml(personal)
  check(!data.email || typeof data.email==='string',personal,'email 应为文本')
  const defaults=data.appearance??{}
  check(typeof defaults==='object' && !Array.isArray(defaults),personal,'appearance 应为键值对')
  const appearance=paths.appearance??{}
  check(typeof appearance==='object' && !Array.isArray(appearance),configFile,'appearance 应为键值对')
  const {theme='auto',primary='#7753bd',accent='#be3042',rain=true}={...defaults,...appearance}
  check(typeof primary==='string' && /^#[a-f0-9]{6}$/i.test(primary),configFile,'primary 应为带 # 的六位十六进制颜色')
  const background=appearance.background??defaults.background??data.background??'canal'
  check(['auto','light','dark'].includes(theme),configFile,'theme 应为 auto、light 或 dark')
  check(typeof accent==='string' && /^#[a-f0-9]{6}$/i.test(accent),configFile,'accent 应为带 # 的六位十六进制颜色')
  check(typeof rain==='boolean',configFile,'rain 应为 true 或 false')
  const custom=typeof background==='string' && background.startsWith('./')
  check(custom || ['canal','towpath','lilac','hills','sea'].includes(background),configFile,'background 应为预设名或 ./ 开头的图片路径')
  const wallpaper=custom?image(background,index,watch,warn):''
  const translations=languages.map(l=>optional(join(index,l+'.yaml')))
  const field=localized(data,translations,personal)
  const experience=data.experience??[]
  const ids=new Set()
  const interests=languages.map((l,i)=>{
    const list=translations[i].interests??translations[base].interests??data.interests??[]
    check(Array.isArray(list),personal,'interests 应为列表')
    return list.map(item=>{
      const v=legacy(item,l)
      check(typeof v==='string'&&v.trim(),personal,'interests 应为非空文本')
      return v
    })
  })
  const photoLayout=data.photoLayout??'avatar'
  check(['avatar','portrait'].includes(photoLayout),personal,'photoLayout 应为 avatar 或 portrait')
  const photoZoom=data.photoZoom??1
  check(Number.isFinite(photoZoom)&&photoZoom>=1,personal,'photoZoom 应为不小于 1 的数字')
  check(Array.isArray(experience) && Array.isArray(interests),personal,'experience 和 interests 应为列表')
  const profile={
    theme,primary,accent,rain,wallpaper,
    background:custom?(wallpaper?'custom':'canal'):background,
    photo:image(link(data.photo,personal),index,watch,warn),
    photoLayout,photoZoom,
    blogEnabled:Boolean(blogs),
    scholar:link(data.scholar,personal),
    interests,
    experience:experience.map((entry,i)=>{
      check(entry && typeof entry.period==='string',personal,'experience['+i+'].period 应为文本')
      const id=entry.id
      if(id!=null){
        check(typeof id==='string'&&id.trim()&&!ids.has(id),personal,'经历 ID 为空或重复 '+id)
        ids.add(id)
      }
      const get=localized(entry,translations.map(tr=>tr.experience?.[id]),personal)
      return {period:entry.period,organization:get('organization',true),role:get('role',true),advisor:get('advisor')}
    }),
    name:field('name',true),
    email:data.email?.trim() || '', github:typeof data.github==='string' && /^[a-z0-9][a-z0-9-]*$/i.test(data.github)
      ? 'https://github.com/'+data.github : link(data.github,personal),
    linkedin:link(data.linkedin,personal), x:link(data.x,personal),
    bio:field('bio'),location:field('location'),institute:languages.map((l,i)=>{
      const tr=translations[i]
      const source='institute' in tr?tr:data
      const value=legacy(source.institute,l)??''
      check(typeof value==='string',personal,'institute 应为文本 ('+l+')')
      return value.trim()
    })
  }

  function loadWork(dir, paper=false) {
    return files(dir,/\.ya?ml$/i).map(filename=>{
      const file=join(dir,filename)
      const p=yaml(file)
      const stem=basename(file,extname(file))
      const id=paper?'papers/'+stem:stem==='publications'?filename:stem
      check(p.year==null || /^\d{4}$/.test(String(p.year)),file,'year 应为四位年份')
      const common={
        id, file:paper?'papers/'+filename:filename, paper,
        year:String(p.year??''), cover:image(p.cover,work,watch,warn) || 'lilac', link:link(p.link,file)
      }
      if(!paper){
        const get=localized(p,languages.map(l=>optional(join(work,l,filename))),file)
        return {...common,title:get('title',true),summary:get('summary')}
      }
      check(typeof p.title==='string'&&p.title.trim(),file,'论文 title 应为单个非空字符串')
      const tags=p.tags??[]
      check(Array.isArray(tags)&&tags.every(tag=>typeof tag==='string'&&tag.trim()),file,'tags 应为非空文本组成的列表')
      return {
        ...common,title:p.title,
        tags:[...new Set(tags.map(tag=>tag.trim()))],
        thumbnail:image(link(p.thumbnail,file),work,watch,warn),
        figure:String(p.figure??'').trim(),
        illustration:p.illustration===true,
        authors:String(p.authors??''), venue:String(p.venue??''),
        shortVenue:String(p.shortVenue??'').trim()
      }
    }).sort((a,b)=>b.year.localeCompare(a.year))
  }
  const projects=loadWork(work)
  const publications=existsSync(papers)?loadWork(papers,true):[]
  const entries=new Map()
  function scan(dir,language){
    if(!existsSync(dir)) return
    for(const name of files(dir,/\.md$/i)){
      if(!entries.has(name)) entries.set(name,new Map())
      entries.get(name).set(language,readPost(join(dir,name),language))
    }
  }
  function readPost(file,language){
    const raw=readFileSync(file,'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
    const front=raw.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/)
    const meta=front && front[1].trim()?yaml(file,front[1]):{}
    const body=raw.slice(front?.[0].length??0).trim()
    const parts=language?[body]:body.split(/^<!-- zh -->[ \t]*$/m)
    const versions=parts.map((part,i)=>{
      const l=language || (i?'zh':'en')
      const heading=part.trim().match(/^#\s+([^\n]+)(?:\n|$)/)
      const title=legacy(meta.title,l) || heading?.[1] || basename(file,extname(file))
      const category=legacy(meta.category,l)
      check(typeof title==='string' && (!category || typeof category==='string'),file,'标题和分类应为文本')
      return {title,category,markdown:heading&&!meta.title?part.trim().slice(heading[0].length).trim():part.trim()}
    })
    const date=String(meta.date??'')
    if(date) check(/^\d{4}-\d\d-\d\d$/.test(date) && !isNaN(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date),file,'date 应为 YYYY-MM-DD')
    return {versions,date,cover:meta.cover}
  }
  if(blogs){
    scan(blogs,null)
    for(const l of languages)scan(join(blogs,l),l)
  }
  const posts=Array.from(entries,([filename,variants])=>{
    const first=variants.get(fallback)??variants.values().next().value
    const sources=languages.map(l=>variants.has(l)?l:variants.has(fallback)?fallback:
      variants.has(null)?null:variants.keys().next().value)
    const rows=sources.map((source,i)=>{
      const versions=variants.get(source).versions
      return versions[languages[i]==='zh'?1:0]??versions[0]
    })
    return {id:basename(filename,extname(filename)),file:filename,sources,
      date:first.date||Array.from(variants.values()).find(v=>v.date)?.date||'',
      title:rows.map(r=>r.title),category:rows.map((r,i)=>r.category||ui['topics.notes'][i]),
      markdown:rows.map(r=>r.markdown),cover:image(first.cover,blogs,watch,warn)||'lilac'}
  }).sort((a,b)=>b.date.localeCompare(a.date))

  for (const group of [[...projects,...publications], posts]) {
    const ids=new Set()
    for (const item of group) {
      check(!ids.has(item.id),item.file,'文件名去掉后缀后重复')
      ids.add(item.id)
    }
  }
  function selected(key, items, fallback) {
    const names=data.selected?.[key]
    if(names==null) return fallback.map(item=>item.id)
    check(Array.isArray(names) && names.every(name=>typeof name==='string'),personal,'selected.'+key+' 应为文件名列表')
    const byFile=new Map(items.map(item=>[item.file,item.id]))
    return [...new Set(names)].flatMap(name=>{
      if(byFile.has(name)) return [byFile.get(name)]
      warn(personal+': selected.'+key+' 找不到 '+name+'，已跳过')
      return []
    })
  }
  return {i18n,profile,projects,publications,posts,selected:{
    projects:selected('projects',[...projects,...publications],projects.slice(0,1)),
    blogs:blogs?selected('blogs',posts,posts.slice(0,3)):[]
  }}
}

// Discover content on the filesystem in Node. The browser receives just the public
// fields, with no directory listing or runtime server required.
export function contentPlugin(siteRoot) {
  const id='virtual:portfolio-content'
  let server, root, timer
  const paths=new Set()
  return {
    name:'portfolio-content',
    configResolved(config) { root=siteRoot??config.root },
    resolveId(source) { if(source===id) return '\0'+id },
    load(source) {
      if(source!=='\0'+id) return
      paths.clear()
      const data=readSite(root, message=>this.warn(message), path=>{
        paths.add(path)
        server?.watcher.add(path)
        if(!server) this.addWatchFile(path)
      },localImage)
      return 'export default '+JSON.stringify(data).replaceAll('<','\\u003c')
    },
    configureServer(dev) {
      server=dev
      const reload=(event,file)=>{
        if(!['add','change','unlink'].includes(event) || (!paths.has(file) && !/\.(md|ya?ml)$/i.test(file)))return
        if(![...paths].some(path=>file===path||file.startsWith(path+sep)))return
        clearTimeout(timer)
        timer=setTimeout(()=>{
          const mod=dev.moduleGraph.getModuleById('\0'+id)
          if(mod) dev.moduleGraph.invalidateModule(mod)
          dev.ws.send({type:'full-reload'})
        },100)
      }
      dev.watcher.on('all',reload)
      dev.httpServer?.once('close',()=>{clearTimeout(timer);dev.watcher.off('all',reload)})
    }
  }
}

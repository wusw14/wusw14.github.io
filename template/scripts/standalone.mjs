import { readFileSync, writeFileSync } from 'node:fs'
import { basename, extname } from 'node:path'

const read = path => readFileSync(path, 'utf8')
const types = {'.woff2':'font/woff2','.jpg':'image/jpeg','.svg':'image/svg+xml','.ttf':'font/ttf'}
const inline = file => 'data:' + types[extname(file)] + ';base64,' + readFileSync('dist/'+file).toString('base64')
const licences = ['three','lucide','@fontsource-variable/dm-sans','@fontsource-variable/newsreader',
  'markdown-it','entities','mdurl','linkify-it','punycode.js','uc.micro'].map(pkg=>
  pkg+'\n'+read('node_modules/'+pkg+'/'+({'punycode.js':'LICENSE-MIT.txt','uc.micro':'LICENSE.txt'}[pkg]||'LICENSE'))).join('\n\n')
writeFileSync('dist/licenses.txt',licences)
function standalone(input,output) {
  const html=read('dist/'+input)
    .replace(/<script type="module" crossorigin src="(.+?)"><\/script>/,(_,file)=>{
      const js=read('dist/'+file).replaceAll('</script','<\\/script')
      return '<script type="module">'+js+'</script>'
    })
    .replace(/<link rel="stylesheet" crossorigin href="(.+?)">/,(_,file)=>{
      const css=read('dist/'+file).replace(/url\(["']?([^)"']+)["']?\)/g,(_,path)=>{
        if(path.startsWith('data:'))return 'url('+path+')'
        const asset=path.startsWith('../')?basename(path):'assets/'+basename(path)
        return 'url('+inline(asset)+')'
      })
      return '<style>'+css+'</style>'
    })
    .replaceAll(/\.\/(seal\.svg|crane\.svg|redbird\.svg|(?:portrait|shaoxing)-(?:day|moon)\.jpg|towpath(?:-tall)?(?:-moon)?\.jpg)/g,(_,file)=>inline(file))
    .replaceAll('./scene.html','./jiangnan.html')
    .replace('</body>',()=> '<!--\n'+licences+'\n'+read('dist/OFL.txt')+'\n-->\n</body>')
  if(html.includes('./assets/')) throw new Error('Standalone build still has external references')
  writeFileSync('dist/'+output,html)
}
standalone('scene.html','jiangnan.html')
standalone('index.html','portfolio.html')

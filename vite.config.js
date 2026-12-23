import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {defineConfig} from 'vite'
import {contentPlugin} from './template/scripts/content.mjs'

const site=fileURLToPath(new URL('.',import.meta.url))
const template=resolve(site,'template')

export default defineConfig(({mode})=>({
  root:template,
  base:'./',
  plugins:[contentPlugin(site)],
  build:{
    outDir:resolve(site,'dist'),
    emptyOutDir:mode!=='scene',
    rollupOptions:{input:resolve(template,mode==='scene'?'scene.html':'index.html')}
  }
}))

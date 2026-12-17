import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker from './entry.mjs'
const env = {ASSETS:{fetch:()=>new Response('home')}}
test('brand and previews serve the same landing page', async ()=>{
  for (const host of ['bottingham.com','localhost','preview.workers.dev'])
    assert.equal(await worker.fetch(new Request('https://'+host+'/'), env).text(),'home')
})
test('aliases have a temporary fixed destination', ()=>{
  for (const host of ['www.bottingham.com','bottingham.work','www.bottingham.work']) {
    for(const path of ['/','/demo/','//example.org']){
      const r=worker.fetch(new Request('https://'+host+path+'?private=value'),env)
      assert.equal(r.status,302)
      assert.equal(r.headers.get('location'),'https://bottingham.com'+path)
    }
    assert.equal(worker.fetch(new Request('https://'+host+'/',{method:'POST'}),env).status,405)
  }
})

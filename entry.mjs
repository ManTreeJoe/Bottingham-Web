// Only document requests need host routing. Images and fonts stay on the static CDN.
const aliases = new Set(['www.bottingham.com', 'bottingham.work', 'www.bottingham.work'])
export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (aliases.has(url.hostname)) {
      if (!['GET','HEAD'].includes(request.method)) return new Response(null, {status:405})
      // Temporary while hosted accounts are unavailable. Do not forward query secrets.
      const destination = new URL('https://bottingham.com/')
      destination.pathname = url.pathname
      return new Response(null, {status:302, headers:{
        Location: destination.href, 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer'
      }})
    }
    return env.ASSETS.fetch(request)
  }
}

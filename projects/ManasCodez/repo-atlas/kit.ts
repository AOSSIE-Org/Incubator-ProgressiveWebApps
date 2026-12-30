import adapter from '@sveltejs/adapter-static'
export default {
  adapter: adapter(),
  paths: { base: (process.env.BASE_PATH || '') as '' | `/${string}` },
}

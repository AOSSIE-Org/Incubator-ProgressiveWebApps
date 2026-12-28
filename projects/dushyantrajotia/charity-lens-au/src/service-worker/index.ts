import { version } from '$app/environment';
import { assets, immutable, prerendered } from '$app/manifest';
import { asset, resolve } from '$app/paths';
import { self } from '$app/service-worker';

const CACHE_NAME = `charity-lens-au-${version}`;
const PRECACHE_URLS = [
	...immutable.map((item) => asset(item.path)),
	...assets.map((item) => asset(item.path)),
	...prerendered.map((item) => resolve(`/${item.path}` as '/'))
];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE_NAME)
			.then((cache) => cache.addAll(PRECACHE_URLS))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key.startsWith('charity-lens-au-') && key !== CACHE_NAME)
						.map((key) => caches.delete(key))
				)
			)
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') return;

	const url = new URL(event.request.url);
	if (url.origin !== self.location.origin) return;

	event.respondWith(
		caches.match(event.request).then(async (cached) => {
			if (cached) return cached;
			try {
				const response = await fetch(event.request);
				if (response.ok && response.type === 'basic') {
					const cache = await caches.open(CACHE_NAME);
					void cache.put(event.request, response.clone());
				}
				return response;
			} catch {
				if (event.request.mode === 'navigate') {
					const fallback = await caches.match(resolve('/'));
					if (fallback) return fallback;
				}
				return new Response('Offline — cached asset not found.', {
					status: 503,
					statusText: 'Service Unavailable'
				});
			}
		})
	);
});

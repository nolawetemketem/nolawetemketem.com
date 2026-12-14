import { defineConfig } from 'vite';

export default defineConfig({
    build: {
        rollupOptions: {
            input: { home: 'index.html', about: 'about.html' },
        },
    },
    plugins: [
        {
            // The build rewrites the page script's tag and drops blocking="render". Put it back, so the home
            // pages are laid out before the first frame and the video morphs back into the right thumbnail.
            name: 'render-blocking-page-script',
            apply: 'build',
            transformIndexHtml: {
                order: 'post',
                handler: html => html.replace(/<script type="module"(?![^>]*blocking=)/, '<script type="module" blocking="render"'),
            },
        },
    ],
});

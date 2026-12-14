// Every project's media, imported so Vite ships it with the site.
const assets = import.meta.glob<string>('/assets/projects/*.{mp4,mov,png}', {
    eager: true,
    query: '?url',
    import: 'default',
});

/** A project: its title, its video, and its GitHub repo if it has one. */
type Project = {
    title: string;
    video: string;
    repo?: string;
};

const projects: Record<string, Project> = {
    flock: { title: 'Flock', video: 'flock.mp4', repo: 'https://github.com/nolawetemketem/MyShikigami' },
    adventuretime: { title: 'Adventure Time', video: 'adventuretime.mov', repo: 'https://github.com/nolawetemketem/AudioReactiveSpeaker' },
    'i-am': { title: 'I-Am', video: 'i-am.mp4' },
    fireworks: { title: 'Fireworks', video: 'fireworks.mp4', repo: 'https://github.com/nolawetemketem/Fireworks' },
    thebigbangtheory: { title: 'The Big Bang Theory', video: 'thebigbangtheory.mp4' },
    octavia: { title: 'Octavia', video: 'octavia.mov' },
};

/** The project for a `?v=` key, or undefined if there's no such project. */
function projectFor(key: string | null | undefined) {
    return key && Object.prototype.hasOwnProperty.call(projects, key) ? projects[key] : undefined;
}

// The page transitions (the thumbnail morph, the entrance animation) live in public/transitions.js.

// Each card gets its project's name, which slides up on hover.
document.querySelectorAll<HTMLAnchorElement>('.project-link').forEach(link => {
    const project = projectFor(link.dataset.project);
    if (!project) return;
    const name = document.createElement('span');
    name.className = 'project-name';
    name.textContent = project.title;
    link.append(name);
});

// Home: as many whole rows of cards as fit make a page, scrolling snaps a page at a time, and dots show
// the page you're on. Pages are 100lvh tall (bars tucked away), so a phone's address bar never moves them.
const scroller = document.querySelector<HTMLElement>('#projects');
if (scroller) {
    const cards = Array.from(scroller.querySelectorAll<HTMLAnchorElement>('.project-link'));
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const dots = document.createElement('nav');
    dots.className = 'page-dots';
    dots.setAttribute('aria-label', 'Pages');
    const screen = document.createElement('div');
    screen.className = 'screen-size';
    screen.setAttribute('aria-hidden', 'true');
    document.body.append(dots, screen);
    let pageHeight = screen.offsetHeight;
    let pageCount = 1;

    const currentPage = () => Math.min(pageCount - 1, Math.round(scrollY / pageHeight));
    const showCurrentPage = () => {
        const current = currentPage();
        dots.querySelectorAll('button').forEach((dot, index) => dot.setAttribute('aria-current', String(index === current)));
    };

    const layout = () => {
        const page = currentPage();
        // --- Measure: clear the old spacing; a row is the cards that share a top edge.
        for (const card of cards) {
            card.style.marginTop = '';
            card.style.height = '';
        }
        // Whole-pixel heights, so 4:3 cards don't land between pixels.
        for (const card of cards) {
            card.style.height = `${Math.floor(card.getBoundingClientRect().height)}px`;
        }
        scroller.style.paddingBottom = '';
        const rows: HTMLAnchorElement[][] = [];
        for (const card of cards) {
            const row = rows[rows.length - 1];
            if (row && row[0]!.offsetTop === card.offsetTop) row.push(card);
            else rows.push([card]);
        }
        if (!rows.length) return;

        pageHeight = screen.offsetHeight;
        const top = rows[0]![0]!.offsetTop;
        const bottomSpace = parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
        const fits = rows.filter(row => row[0]!.offsetTop + row[0]!.offsetHeight <= pageHeight - bottomSpace).length;
        const rowsPerPage = Math.max(1, fits);

        // --- Center each page's rows by pushing its first row down (never up into the dots).
        const gap = parseFloat(getComputedStyle(scroller).rowGap) || 0;
        const naturalTops = rows.map(row => row[0]!.offsetTop);
        let shift = 0;
        rows.forEach((row, index) => {
            if (index % rowsPerPage) return;
            const page = index / rowsPerPage;
            const pageRows = rows.slice(index, index + rowsPerPage);
            const contentHeight = pageRows.reduce((sum, r) => sum + r[0]!.offsetHeight, 0) + gap * (pageRows.length - 1);
            const offset = Math.round(Math.max(top, (pageHeight - contentHeight) / 2));
            const extra = Math.round(Math.max(0, page * pageHeight + offset - (naturalTops[index]! + shift)));
            shift += extra;
            for (const card of row) {
                if (extra) card.style.marginTop = `${extra}px`;
            }
        });

        // --- The last page is a full screen tall too, so it can snap to the top.
        pageCount = Math.ceil(rows.length / rowsPerPage);
        const lastCard = cards[cards.length - 1]!;
        const contentEnd = lastCard.offsetTop + lastCard.offsetHeight;
        scroller.style.paddingBottom = `${Math.max(bottomSpace, pageCount * pageHeight - contentEnd)}px`;

        // --- Snap to an invisible marker per page, not to the cards: a card lifted on hover would move
        //     its snap point, and the page would scroll along with it, cancelling the lift.
        scroller.querySelectorAll('.page-snap').forEach(marker => marker.remove());
        for (let page = 0; page < pageCount; page++) {
            const marker = document.createElement('div');
            marker.className = 'page-snap';
            marker.setAttribute('aria-hidden', 'true');
            marker.style.top = `${page * pageHeight - scroller.offsetTop}px`;
            marker.style.height = `${pageHeight}px`;
            scroller.append(marker);
        }

        dots.replaceChildren(...Array.from({ length: pageCount }, (_, page) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.setAttribute('aria-label', `Page ${page + 1}`);
            dot.addEventListener('click', () => scrollTo({ top: page * pageHeight, behavior: reduceMotion.matches ? 'auto' : 'smooth' }));
            return dot;
        }));
        dots.hidden = pageCount < 2;
        // Stay on the same page after a rotation.
        scrollTo({ top: Math.min(page, pageCount - 1) * pageHeight, behavior: 'instant' });
        showCurrentPage();
    };

    layout();

    // Back from a project lands on the page it was opened from. The browser's own restoration can land
    // before the pages are laid out, so the page is saved on leaving and restored here. This script is
    // render-blocking (see index.html), so it's done before the first frame the morph lands on.
    const navigationEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    let savedPage = 0;
    try { savedPage = Number(sessionStorage.getItem('home-page')) || 0; } catch { /* optional storage */ }
    if (navigationEntry?.type === 'back_forward' && savedPage > 0) {
        scrollTo({ top: Math.min(savedPage, pageCount - 1) * pageHeight, behavior: 'instant' });
        showCurrentPage();
    }
    addEventListener('pagehide', () => {
        try { sessionStorage.setItem('home-page', String(currentPage())); } catch { /* optional storage */ }
    });

    // Re-lay out when the screen changes size (rotation, a window resize), watched with a ResizeObserver
    // because a phone's resize event can fire mid-rotation with the old size.
    let pending = 0;
    let laidOutSize = `${screen.offsetWidth}x${screen.offsetHeight}`;
    new ResizeObserver(() => {
        const size = `${screen.offsetWidth}x${screen.offsetHeight}`;
        if (size === laidOutSize) return;
        laidOutSize = size;
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(layout);
    }).observe(screen);
    addEventListener('scroll', showCurrentPage, { passive: true });
}

// The fireflies behind the home page, loaded only there.
const background = document.querySelector<HTMLCanvasElement>('#background');
if (background && document.documentElement.id === 'home') {
    void import('./fireflies').then(({ startFireflies }) => startFireflies(background));
}

const player = document.querySelector<HTMLVideoElement>('#video-player');
const formatter = document.querySelector<HTMLDivElement>('#video-formatter');

if (player && formatter) {
    const requested = new URLSearchParams(window.location.search).get('v');
    const key = projectFor(requested) ? requested! : 'flock';
    const project = projects[key]!;
    document.title = project.title;

    // A spinner until the first frame is ready, then the video fades in.
    const frame = player.closest<HTMLElement>('#video-placeholder')!;
    const reveal = () => frame.classList.add('is-ready');
    player.addEventListener('loadeddata', reveal, { once: true });
    player.addEventListener('playing', reveal, { once: true });
    player.src = assets[`/assets/projects/${project.video}`]!;
    try { sessionStorage.setItem('selected-project', key); } catch { /* optional storage */ }

    const muteToggle = document.querySelector<HTMLButtonElement>('#mute-toggle')!;
    const showSoundState = () => {
        muteToggle.classList.toggle('is-muted', player.muted);
        muteToggle.setAttribute('aria-label', player.muted ? 'Unmute' : 'Mute');
    };
    const toggleSound = () => {
        player.muted = !player.muted;
        if (!player.muted && player.paused) void player.play().catch(() => {});
    };
    muteToggle.addEventListener('click', toggleSound);
    player.addEventListener('click', toggleSound);
    player.addEventListener('volumechange', showSoundState);
    showSoundState();

    document.querySelector('#project-title')!.textContent = project.title;
    const repoLink = document.querySelector<HTMLAnchorElement>('#repo-link')!;
    if (project.repo) {
        repoLink.href = project.repo;
    } else {
        repoLink.removeAttribute('href');
        repoLink.setAttribute('aria-disabled', 'true');
        repoLink.title = 'No repository for this project';
    }

    // Back to the home page you came from, where you left it, instead of a fresh one at the top.
    document.querySelector<HTMLAnchorElement>('#back-link')!.addEventListener('click', event => {
        const fromHome = document.referrer && new URL(document.referrer).origin === location.origin;
        if (fromHome && history.length > 1) {
            event.preventDefault();
            history.back();
        }
    });
}
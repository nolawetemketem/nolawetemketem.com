// Import every project's media so Vite includes it in GitHub deployments.
const assets = import.meta.glob<string>('/assets/projects/*.{mp4,mov,png}', {
    eager: true,
    query: '?url',
    import: 'default',
});

type Project = {
    title: string;
    video: string;
    repo?: string; // Opitional GitHub repo
};

const projects: Record<string, Project> = {
    flock: { title: 'Flock', video: 'flock.mp4', repo: 'https://github.com/nolawetemketem/MyShikigami' },
    adventuretime: { title: 'Adventure Time', video: 'adventuretime.mov', repo: 'https://github.com/nolawetemketem/AudioReactiveSpeaker' },
    'i-am': { title: 'I-Am', video: 'i-am.mp4' },
    valentinesdayfireworks: { title: 'Valentine’s Day Fireworks', video: 'valentinesdayfireworks.mp4', repo: 'https://github.com/nolawetemketem/ValentinesDayFireworks' },
    thebigbangtheory: { title: 'The Big Bang Theory', video: 'thebigbangtheory.mp4' },
    octavia: { title: 'Octavia', video: 'octavia.mov' },
};

function projectFor(key: string | null | undefined) {
    return key && Object.prototype.hasOwnProperty.call(projects, key) ? projects[key] : undefined;
}

// thumbnail naming and entrance animations for page transitions live in transitions.js

// each card gets its project name, which slides up on hover.
document.querySelectorAll<HTMLAnchorElement>('.project-link').forEach(link => {
    const project = projectFor(link.dataset.project);
    if (!project) return;
    const name = document.createElement('span');
    name.className = 'project-name';
    name.textContent = project.title;
    link.append(name);
});

// Home: each page holds as many whole card rows as fit; 
//  - scrolling snapping is page by page (see style.css),
//  - dots at the top show the current page and jump to any page.
const scroller = document.querySelector<HTMLElement>('#projects');
if (scroller) {
    const cards = Array.from(scroller.querySelectorAll<HTMLAnchorElement>('.project-link'));
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const dots = document.createElement('nav');
    dots.className = 'page-dots';
    dots.setAttribute('aria-label', 'Pages');
    document.body.append(dots);
    let pageHeight = innerHeight;
    let pageCount = 1;

    const currentPage = () => Math.min(pageCount - 1, Math.round(scrollY / pageHeight));
    const showCurrentPage = () => {
        const current = currentPage();
        dots.querySelectorAll('button').forEach((dot, index) => dot.setAttribute('aria-current', String(index === current)));
    };

    const layout = () => {
        // measure natural layout first: rows are cards sharing a top edge.
        for (const card of cards) {
            card.style.marginTop = '';
            card.style.height = '';
            card.classList.remove('page-start');
        }
        // correct 4:3 card ratio's  fractions by rounding
        for (const card of cards) {
            card.style.height = `${Math.floor(card.getBoundingClientRect().height)}px`;
            // card.style.width = `${Math.floor(card.getBoundingClientRect().width)}px`;

        }   
        scroller.style.paddingBottom = '';
        const rows: HTMLAnchorElement[][] = [];
        for (const card of cards) {
            const row = rows[rows.length - 1];
            if (row && row[0]!.offsetTop === card.offsetTop) row.push(card);
            else rows.push([card]);
        }
        if (!rows.length) return;

        pageHeight = innerHeight;
        const top = rows[0]![0]!.offsetTop;
        const bottomSpace = parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
        const fits = rows.filter(row => row[0]!.offsetTop + row[0]!.offsetHeight <= pageHeight - bottomSpace).length;
        const rowsPerPage = Math.max(1, fits);

        // center each page's rows (never closer to the top than the first row already sits)  
        // leaves room for dots, by pushing the page's first row down.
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
                card.classList.add('page-start');
                card.style.scrollMarginTop = `${offset}px`;
                if (extra) card.style.marginTop = `${extra}px`;
            }
        });

        // last page is full screen tall so it can snap to the top 
        pageCount = Math.ceil(rows.length / rowsPerPage);
        const contentEnd = scroller.offsetTop + scroller.offsetHeight - bottomSpace;
        scroller.style.paddingBottom = `${Math.max(bottomSpace, pageCount * pageHeight - contentEnd)}px`;

        dots.replaceChildren(...Array.from({ length: pageCount }, (_, page) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.setAttribute('aria-label', `Page ${page + 1}`);
            dot.addEventListener('click', () => scrollTo({ top: page * pageHeight, behavior: reduceMotion.matches ? 'auto' : 'smooth' }));
            return dot;
        }));
        dots.hidden = pageCount < 2;
        showCurrentPage();
    };

    layout();

    // a phone's address bar sliding in and out only changes the height; re-laying out then would move the snap points mid-swipe
    let pending = 0;
    let laidOutWidth = innerWidth;
    addEventListener('resize', () => {
        if (innerWidth === laidOutWidth) return;
        laidOutWidth = innerWidth;
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(layout);
    });
    addEventListener('scroll', showCurrentPage, { passive: true });
}

// fireflies on homepage background canvas.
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

    // loading animation until the first frame is ready, then video fades in.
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

    // returns to the same scroll position if came from home page.
    document.querySelector<HTMLAnchorElement>('#back-link')!.addEventListener('click', event => {
        const fromHome = document.referrer && new URL(document.referrer).origin === location.origin;
        if (fromHome && history.length > 1) {
            event.preventDefault();
            history.back();
        }
    });
}
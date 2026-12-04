// Import every project's media so Vite includes it in GitHub deployments.
const assets = import.meta.glob<string>('/assets/projects/*.{mp4,mov,png}', {
    eager: true,
    query: '?url',
    import: 'default',
});

type Project = {
    title: string;
    video: string;
    // Leave out when a project has no public repository; its GitHub button is then shown disabled.
    repo?: string;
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

// Thumbnail naming and entrance animations for page transitions live in the inline <head> script of each page.

// Home: each card gets its project name, which slides in on hover.
document.querySelectorAll<HTMLAnchorElement>('.project-link').forEach(link => {
    const project = projectFor(link.dataset.project);
    if (!project) return;
    const name = document.createElement('span');
    name.className = 'project-name';
    name.textContent = project.title;
    link.append(name);
});

const player = document.querySelector<HTMLVideoElement>('#video-player');
if (player) {
    const requested = new URLSearchParams(window.location.search).get('v');
    const key = projectFor(requested) ? requested! : 'flock';
    const project = projects[key]!;
    document.title = project.title;

    // The frame stays black with a loader until the first frame is ready, then the video fades in.
    const frame = player.closest<HTMLElement>('.player')!;
    const reveal = () => frame.classList.add('is-ready');
    player.addEventListener('loadeddata', reveal, { once: true });
    player.addEventListener('playing', reveal, { once: true });
    player.src = assets[`/assets/projects/${project.video}`]!;
    try { sessionStorage.setItem('selected-project', key); } catch { /* Storage is optional. */ }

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

    // Coming from the home page, go back through history so it returns to the same scroll position.
    document.querySelector<HTMLAnchorElement>('#back-link')!.addEventListener('click', event => {
        const fromHome = document.referrer && new URL(document.referrer).origin === location.origin;
        if (fromHome && history.length > 1) {
            event.preventDefault();
            history.back();
        }
    });
}

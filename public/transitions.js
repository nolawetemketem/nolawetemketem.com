// The home <-> project page transitions: the thumbnail morphs into the video and back.
// A plain script in <head>, so it's listening before the first paint and never misses an event.

(function () {

    function store(key , value ) { 
        try { sessionStorage.setItem(key, value); } catch (e) {} 
    }
    function recall(key ) { 
        try { return sessionStorage.getItem(key); } catch (e) { return null; } 
    }
    function projectOf(url ) {
        if (!url) return null;
        try { return new URL(url).searchParams.get('v'); } catch (e) { return null; } 
    }

    // Only the chosen thumbnail is named media-content, the name it shares with the video frame.
    function nameThumbnail(project ) {
        document.querySelectorAll('.project-link').forEach(function (link) {
            var image = link.querySelector('img');
            if (image) image.style.viewTransitionName = link.dataset.project === project ? 'media-content' : 'none';
        });
    }
    addEventListener('pageswap', function (event) {
        var project = event.activation && projectOf(event.activation.entry.url);
        if (!project) return;
        store('selected-project', project);
        if (event.viewTransition) nameThumbnail(project);
    });
    addEventListener('pagereveal', function (event) {
        var scroller = document.querySelector('#projects');
        if (event.viewTransition) {
            var from = window.navigation && navigation.activation && navigation.activation.from;
            nameThumbnail((from && projectOf(from.url)) || recall('selected-project'));
            // The entrance animation would move the cards mid-morph.
            document.querySelectorAll('.fade-in').forEach(function (el) { el.classList.remove('fade-in'); });
        } else if (scroller && recall('hasAnimated')) {
            scroller.classList.remove('fade-in');
        }
        store('hasAnimated', 'true');
    });
})();
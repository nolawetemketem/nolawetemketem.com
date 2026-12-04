// home to about page-transition setup for :
// - runs before first paint to never miss events.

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

    //  assigns the shared cross-doc view transition name "media-content", 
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
            // Entrance animations would move elements while the browser is measuring them.
            document.querySelectorAll('.fade-in').forEach(function (el) { el.classList.remove('fade-in'); });
        } else if (scroller && recall('hasAnimated')) {
            scroller.classList.remove('fade-in');
        }
        store('hasAnimated', 'true');
    });
})();
import { mountPageScroll } from './mount-page.mjs';
if (!new URLSearchParams(location.search).has('nosmooth')) mountPageScroll({ header: '.top', content: ['main', 'footer.end'], gap: 0 });

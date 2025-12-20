// Initialize before deferred chat dependencies so the controls work while they load.
(() => {
    const mobile = window.matchMedia('(max-width: 768px)');
    const sidebar = document.getElementById('chat-sidebar');
    const main = document.querySelector('.main-content');
    const toggle = document.getElementById('sidebar-toggle');
    const menu = document.getElementById('menu-toggle');
    const overlay = document.getElementById('sidebar-overlay');
    let collapsed = false;
    try { collapsed = localStorage.getItem('sidebarCollapsed') === 'true'; } catch {}

    function render(open = false, animate = false) {
        const folded = !mobile.matches && collapsed;
        const drawer = mobile.matches && open;
        sidebar.parentElement.classList.toggle('sidebar-motion', animate);
        sidebar.classList.toggle('sidebar-collapsed', folded);
        sidebar.classList.toggle('active', drawer);
        main.classList.toggle('main-content-expanded', folded);
        toggle.classList.toggle('collapsed', folded);
        overlay.classList.toggle('active', drawer);
        toggle.title = folded ? '展开侧边栏' : '折叠侧边栏';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('aria-expanded', String(!folded));
        menu.title = drawer ? '关闭对话列表' : '打开对话列表';
        menu.setAttribute('aria-label', menu.title);
        menu.setAttribute('aria-expanded', String(drawer));
        const hidden = mobile.matches ? !drawer : folded;
        if (hidden && sidebar.contains(document.activeElement)) {
            (mobile.matches ? menu : toggle).focus({ preventScroll: true });
        }
        // Desktop folding must not use inert: a CSS conflict can leave the
        // sidebar visually present, and inert would make visible buttons dead.
        sidebar.inert = mobile.matches && !drawer;
        sidebar.setAttribute('aria-hidden', String(hidden));
    }

    toggle.addEventListener('click', () => {
        if (mobile.matches) return;
        collapsed = !collapsed;
        render(false, true);
        try { localStorage.setItem('sidebarCollapsed', String(collapsed)); } catch {}
    });
    window.setMobileSidebarOpen = open => {
        if (mobile.matches) render(open, true);
    };
    menu.addEventListener('click', () => setMobileSidebarOpen(!sidebar.classList.contains('active')));
    overlay.addEventListener('click', () => setMobileSidebarOpen(false));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && sidebar.classList.contains('active')
            && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
            setMobileSidebarOpen(false);
        }
    });
    mobile.addEventListener('change', () => render());
    render();
})();

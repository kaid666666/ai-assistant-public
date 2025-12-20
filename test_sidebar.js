const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('static/sidebar.js', 'utf8');

function element() {
    const classes = new Set();
    return {
        classList: {
            toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
            contains: name => classes.has(name)
        },
        contains: () => false,
        setAttribute(name, value) { this[name] = value; },
        addEventListener(name, fn) { this[name] = fn; }
    };
}

for (const initial of [true, false]) {
    const sidebar = element(), main = element(), toggle = element(), menu = element(), overlay = element();
    sidebar.parentElement = element();
    const media = element();
    media.matches = false;
    const nodes = { 'chat-sidebar': sidebar, 'sidebar-toggle': toggle, 'menu-toggle': menu, 'sidebar-overlay': overlay };
    const context = {
        document: { ...element(), getElementById: id => nodes[id], querySelector: () => main },
        matchMedia: () => media,
        localStorage: new Map([['sidebarCollapsed', String(initial)]])
    };
    context.window = context;
    context.localStorage.getItem = context.localStorage.get;
    context.localStorage.setItem = context.localStorage.set;
    vm.runInNewContext(source, context);
    function desktop(folded) {
        assert.equal(sidebar.classList.contains('sidebar-collapsed'), folded);
        assert.equal(main.classList.contains('main-content-expanded'), folded);
        assert.equal(toggle.classList.contains('collapsed'), folded);
        assert.equal(toggle['aria-expanded'], String(!folded));
        assert.equal(sidebar.inert, false);
        assert.equal(overlay.classList.contains('active'), false);
    }
    desktop(initial);
    for (let i = 0; i < 6; i++) {
        toggle.click();
        const folded = toggle.classList.contains('collapsed');
        assert.equal(folded, i % 2 ? initial : !initial);
        media.matches = true;
        media.change();
        assert.equal(sidebar.inert, true);
        menu.click();
        assert.equal(sidebar.inert, false);
        assert.equal(overlay.classList.contains('active'), true);
        if (i % 2) overlay.click();
        media.matches = false;
        media.change();
        desktop(folded);
        assert.equal(context.localStorage.get('sidebarCollapsed'), String(folded));
    }
}
